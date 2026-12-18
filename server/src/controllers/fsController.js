import path from 'path';
import mongoose from 'mongoose';
import FsNode from '../models/FsNode.js';
import { logAudit } from '../services/auditService.js';
import { cloneGridFsFile, deleteGridFsFile } from '../services/gridfsService.js';
import { assertWithinQuota, getUserQuotaLimit } from '../services/quotaService.js';
import { emitUserEvent } from '../services/realtimeService.js';

const PROTECTED_ROOT_NAMES = new Set(['Desktop', 'Documents', 'Media', 'Trash']);

function extractExtension(name, type) {
  if (type === 'folder') return '';
  return path.extname(name).toLowerCase();
}

function inferMimeType(ext, type) {
  if (type === 'folder') return 'inode/directory';
  const map = {
    '.txt': 'text/plain',
    '.md': 'text/markdown',
    '.json': 'application/json',
    '.js': 'text/javascript',
    '.log': 'text/plain',
    '.csv': 'text/csv',
    '.wdoc': 'application/vnd.webos.doc+json',
    '.wsheet': 'application/vnd.webos.sheet+json',
    '.wslide': 'application/vnd.webos.slide+json',
  };
  return map[ext] || 'text/plain';
}

/**
 * Collect a node and all descendant node documents recursively (for move validation and deletion).
 */
async function collectSubtree(userId, rootNodeId) {
  const allNodes = await FsNode.find({ userId }).select('_id parentId gridFsId type');
  const childrenMap = new Map();
  for (const n of allNodes) {
    const key = n.parentId ? String(n.parentId) : 'root';
    if (!childrenMap.has(key)) childrenMap.set(key, []);
    childrenMap.get(key).push(n);
  }

  const visited = [];
  const queue = [String(rootNodeId)];
  const nodeById = new Map(allNodes.map((n) => [String(n._id), n]));

  while (queue.length > 0) {
    const currentId = queue.shift();
    const doc = nodeById.get(currentId);
    if (!doc) continue;
    visited.push(doc);
    const kids = childrenMap.get(currentId) || [];
    for (const kid of kids) {
      queue.push(String(kid._id));
    }
  }

  return visited;
}

/**
 * Ensure sibling name uniqueness under parentId (excluding trashed items and optional node id).
 */
async function assertUniqueSiblingName(userId, parentId, name, excludeId = null) {
  const query = {
    userId,
    parentId: parentId || null,
    name,
    isTrashed: false,
  };
  if (excludeId) {
    query._id = { $ne: excludeId };
  }
  const conflict = await FsNode.findOne(query);
  if (conflict) {
    const err = new Error(`An item named "${name}" already exists in this folder`);
    err.statusCode = 409;
    throw err;
  }
}

/**
 * GET /api/fs/tree
 */
export async function getFsTree(req, res) {
  const nodes = await FsNode.find({ userId: req.user._id }).sort({ type: -1, name: 1 });
  res.json({ nodes });
}

/**
 * GET /api/fs/stats
 */
export async function getFsStats(req, res) {
  const nodes = await FsNode.find({ userId: req.user._id }).select('type size isTrashed gridFsId');
  let totalBytes = 0;
  let fileCount = 0;
  let folderCount = 0;
  let trashCount = 0;
  let mediaCount = 0;

  for (const n of nodes) {
    if (n.isTrashed) {
      trashCount += 1;
    } else if (n.type === 'folder') {
      folderCount += 1;
    } else {
      fileCount += 1;
    }
    if (n.type === 'file') {
      totalBytes += n.size || 0;
      if (n.gridFsId) mediaCount += 1;
    }
  }

  res.json({
    stats: {
      totalBytes,
      fileCount,
      folderCount,
      trashCount,
      mediaCount,
      storageLimitBytes: getUserQuotaLimit(req.user),
      plan: req.user.plan || (req.user.role === 'guest' ? 'guest' : 'free'),
    },
  });
}

/**
 * POST /api/fs/node
 */
export async function createNode(req, res) {
  const { name, type, parentId = null, content = '', mimeType, extension } = req.body;

  if (!name || !name.trim()) {
    return res.status(400).json({ message: 'Name is required' });
  }
  if (!['folder', 'file'].includes(type)) {
    return res.status(400).json({ message: 'Type must be "folder" or "file"' });
  }

  const trimmedName = name.trim();
  let resolvedParentId = null;

  if (parentId) {
    if (!mongoose.Types.ObjectId.isValid(parentId)) {
      return res.status(400).json({ message: 'Invalid parentId' });
    }
    const parent = await FsNode.findOne({
      _id: parentId,
      userId: req.user._id,
      type: 'folder',
    });
    if (!parent) {
      return res.status(404).json({ message: 'Parent folder not found' });
    }
    resolvedParentId = parent._id;
  }

  await assertUniqueSiblingName(req.user._id, resolvedParentId, trimmedName);

  const ext = extension !== undefined ? extension.toLowerCase() : extractExtension(trimmedName, type);
  const resolvedMime = mimeType || inferMimeType(ext, type);
  const safeContent = type === 'folder' ? '' : String(content || '');
  const size = type === 'folder' ? 0 : Buffer.byteLength(safeContent, 'utf8');

  if (size > 0) {
    await assertWithinQuota(req.user, size);
  }

  const node = await FsNode.create({
    userId: req.user._id,
    name: trimmedName,
    type,
    parentId: resolvedParentId,
    mimeType: resolvedMime,
    extension: ext,
    size,
    content: safeContent,
  });

  emitUserEvent(req.user._id, 'vfs:changed', { reason: 'create', nodeId: node._id });
  res.status(201).json({ node });
}

/**
 * PATCH /api/fs/node/:id
 */
export async function updateNode(req, res) {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid node ID' });
  }

  const node = await FsNode.findOne({ _id: id, userId: req.user._id });
  if (!node) {
    return res.status(404).json({ message: 'File or folder not found' });
  }

  const isSystemRoot =
    node.parentId === null && node.type === 'folder' && PROTECTED_ROOT_NAMES.has(node.name);

  const { name, parentId, content, isTrashed } = req.body;

  if (isSystemRoot && (name !== undefined || isTrashed === true || parentId !== undefined)) {
    return res.status(400).json({ message: `System folder "${node.name}" cannot be renamed, moved, or trashed` });
  }

  const nextParentId =
    parentId === undefined
      ? node.parentId
      : parentId === null
        ? null
        : new mongoose.Types.ObjectId(parentId);

  if (parentId !== undefined && nextParentId !== null) {
    if (!mongoose.Types.ObjectId.isValid(parentId)) {
      return res.status(400).json({ message: 'Invalid target parentId' });
    }
    const targetFolder = await FsNode.findOne({
      _id: nextParentId,
      userId: req.user._id,
      type: 'folder',
      isTrashed: false,
    });
    if (!targetFolder) {
      return res.status(404).json({ message: 'Target folder not found' });
    }
    if (node.type === 'folder') {
      const subtree = await collectSubtree(req.user._id, node._id);
      if (subtree.some((item) => String(item._id) === String(nextParentId))) {
        return res.status(400).json({ message: 'Cannot move a folder into itself or its subfolder' });
      }
    }
  }

  const nextName = name !== undefined ? name.trim() : node.name;
  if (!nextName) {
    return res.status(400).json({ message: 'Name cannot be empty' });
  }

  const willBeTrashed = isTrashed !== undefined ? Boolean(isTrashed) : node.isTrashed;
  if (!willBeTrashed && (name !== undefined || parentId !== undefined || isTrashed === false)) {
    await assertUniqueSiblingName(req.user._id, nextParentId, nextName, node._id);
  }

  node.name = nextName;
  node.parentId = nextParentId;
  if (node.type === 'file' && name !== undefined && !node.gridFsId) {
    const nextExt = extractExtension(nextName, 'file');
    node.extension = nextExt;
    node.mimeType = inferMimeType(nextExt, 'file');
  }

  if (content !== undefined && node.type === 'file') {
    const nextContent = String(content);
    const nextSize = Buffer.byteLength(nextContent, 'utf8');
    const delta = nextSize - (node.size || 0);
    if (delta > 0) {
      await assertWithinQuota(req.user, delta);
    }
    node.content = nextContent;
    node.size = nextSize;
  }

  if (isTrashed !== undefined) {
    node.isTrashed = Boolean(isTrashed);
    node.trashedAt = node.isTrashed ? new Date() : null;

    if (node.type === 'folder') {
      const subtree = await collectSubtree(req.user._id, node._id);
      const descendantIds = subtree
        .filter((item) => String(item._id) !== String(node._id))
        .map((item) => item._id);
      if (descendantIds.length > 0) {
        await FsNode.updateMany(
          { _id: { $in: descendantIds }, userId: req.user._id },
          { $set: { isTrashed: node.isTrashed, trashedAt: node.trashedAt } }
        );
      }
    }
  }

  await node.save();
  const nodes = await FsNode.find({ userId: req.user._id }).sort({ type: -1, name: 1 });
  emitUserEvent(req.user._id, 'vfs:changed', { reason: 'update', nodeId: node._id });
  res.json({ node, nodes });
}

/**
 * POST /api/fs/node/:id/copy
 */
export async function copyNode(req, res) {
  const { id } = req.params;
  const { targetParentId } = req.body || {};

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid node ID' });
  }

  const source = await FsNode.findOne({ _id: id, userId: req.user._id });
  if (!source) {
    return res.status(404).json({ message: 'Source item not found' });
  }

  const destParentId = targetParentId !== undefined ? targetParentId : source.parentId;
  if (destParentId) {
    const destFolder = await FsNode.findOne({
      _id: destParentId,
      userId: req.user._id,
      type: 'folder',
    });
    if (!destFolder) {
      return res.status(404).json({ message: 'Destination folder not found' });
    }
  }

  async function buildUniqueName(parentId, desiredName) {
    const ext = path.extname(desiredName);
    const base = ext ? desiredName.slice(0, -ext.length) : desiredName;
    let candidate = desiredName;
    let counter = 1;
    while (
      await FsNode.exists({
        userId: req.user._id,
        parentId: parentId || null,
        name: candidate,
        isTrashed: false,
      })
    ) {
      candidate = counter === 1 ? `${base} (copy)${ext}` : `${base} (copy ${counter})${ext}`;
      counter += 1;
    }
    return candidate;
  }

  async function computeSubtreeSize(rootItem) {
    let total = rootItem.type === 'file' ? rootItem.size || 0 : 0;
    if (rootItem.type === 'folder') {
      const children = await FsNode.find({
        userId: req.user._id,
        parentId: rootItem._id,
        isTrashed: false,
      });
      for (const child of children) {
        total += await computeSubtreeSize(child);
      }
    }
    return total;
  }

  const copySize = await computeSubtreeSize(source);
  if (copySize > 0) {
    await assertWithinQuota(req.user, copySize);
  }

  async function cloneRecursive(item, newParentId, overrideName = null) {
    const finalName = overrideName || item.name;
    let clonedGridFsId = null;
    if (item.type === 'file' && item.gridFsId) {
      clonedGridFsId = await cloneGridFsFile(item.gridFsId, finalName, {
        userId: String(req.user._id),
        copiedFrom: String(item._id),
      });
    }

    const cloned = await FsNode.create({
      userId: req.user._id,
      name: finalName,
      type: item.type,
      parentId: newParentId || null,
      mimeType: item.mimeType,
      extension: item.extension,
      size: item.size,
      content: item.content,
      gridFsId: clonedGridFsId,
      isTrashed: false,
    });

    if (item.type === 'folder') {
      const children = await FsNode.find({
        userId: req.user._id,
        parentId: item._id,
        isTrashed: false,
      });
      for (const child of children) {
        await cloneRecursive(child, cloned._id);
      }
    }
    return cloned;
  }

  const uniqueTopName = await buildUniqueName(destParentId, source.name);
  const created = await cloneRecursive(source, destParentId, uniqueTopName);
  const nodes = await FsNode.find({ userId: req.user._id }).sort({ type: -1, name: 1 });
  emitUserEvent(req.user._id, 'vfs:changed', { reason: 'copy', nodeId: created._id });
  res.status(201).json({ node: created, nodes });
}

/**
 * DELETE /api/fs/node/:id
 */
export async function deleteNodePermanent(req, res) {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid node ID' });
  }

  const node = await FsNode.findOne({ _id: id, userId: req.user._id });
  if (!node) {
    return res.status(404).json({ message: 'File or folder not found' });
  }

  const isSystemRoot =
    node.parentId === null && node.type === 'folder' && PROTECTED_ROOT_NAMES.has(node.name);
  if (isSystemRoot) {
    return res.status(400).json({ message: `System folder "${node.name}" cannot be deleted` });
  }

  const subtree = await collectSubtree(req.user._id, node._id);
  for (const item of subtree) {
    if (item.gridFsId) {
      await deleteGridFsFile(item.gridFsId);
    }
  }

  const idsToDelete = subtree.map((item) => item._id);
  await FsNode.deleteMany({ _id: { $in: idsToDelete }, userId: req.user._id });

  await logAudit({
    userId: req.user._id,
    action: 'fs.delete_permanent',
    targetType: node.type,
    targetId: node._id,
    summary: `Permanently deleted "${node.name}" (${idsToDelete.length} node(s))`,
    req,
  });
  emitUserEvent(req.user._id, 'vfs:changed', { reason: 'delete', nodeId: node._id });

  const nodes = await FsNode.find({ userId: req.user._id }).sort({ type: -1, name: 1 });
  res.json({ deletedCount: idsToDelete.length, nodes });
}

/**
 * DELETE /api/fs/trash
 */
export async function emptyTrash(req, res) {
  const trashedNodes = await FsNode.find({ userId: req.user._id, isTrashed: true });
  for (const item of trashedNodes) {
    if (item.gridFsId) {
      await deleteGridFsFile(item.gridFsId);
    }
  }
  const result = await FsNode.deleteMany({ userId: req.user._id, isTrashed: true });
  await logAudit({
    userId: req.user._id,
    action: 'fs.empty_trash',
    targetType: 'folder',
    summary: `Emptied Trash (${result.deletedCount} node(s) removed)`,
    req,
  });
  emitUserEvent(req.user._id, 'vfs:changed', { reason: 'empty_trash' });
  const nodes = await FsNode.find({ userId: req.user._id }).sort({ type: -1, name: 1 });
  res.json({ deletedCount: result.deletedCount, nodes });
}
