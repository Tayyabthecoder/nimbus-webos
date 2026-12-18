import crypto from 'crypto';
import mongoose from 'mongoose';
import FsNode from '../models/FsNode.js';
import ShareLink from '../models/ShareLink.js';
import { logAudit } from '../services/auditService.js';
import { streamGridFsToResponse } from '../services/gridfsService.js';

async function resolveActiveShare(token) {
  if (!token) {
    const err = new Error('Share token is required');
    err.statusCode = 400;
    throw err;
  }

  const link = await ShareLink.findOne({ token, revokedAt: null });
  if (!link) {
    const err = new Error('Share link not found or has been revoked');
    err.statusCode = 404;
    throw err;
  }

  if (link.expiresAt && link.expiresAt.getTime() < Date.now()) {
    const err = new Error('Share link has expired');
    err.statusCode = 410;
    throw err;
  }

  const node = await FsNode.findOne({
    _id: link.nodeId,
    userId: link.userId,
    isTrashed: false,
  });

  if (!node || node.type !== 'file') {
    const err = new Error('Shared file is no longer available');
    err.statusCode = 404;
    throw err;
  }

  return { link, node };
}

/**
 * POST /api/share
 */
export async function createShareLink(req, res) {
  const { nodeId, permission = 'download', expiresInHours = 24 } = req.body || {};

  if (!nodeId || !mongoose.Types.ObjectId.isValid(nodeId)) {
    return res.status(400).json({ message: 'Valid nodeId is required' });
  }
  if (!['view', 'download'].includes(permission)) {
    return res.status(400).json({ message: 'Permission must be "view" or "download"' });
  }

  const node = await FsNode.findOne({
    _id: nodeId,
    userId: req.user._id,
    type: 'file',
    isTrashed: false,
  });

  if (!node) {
    return res.status(404).json({ message: 'File not found or currently in Trash' });
  }

  const hours = Number(expiresInHours);
  const expiresAt =
    Number.isFinite(hours) && hours > 0
      ? new Date(Date.now() + hours * 60 * 60 * 1000)
      : null;

  const token = crypto.randomBytes(16).toString('hex');
  const link = await ShareLink.create({
    token,
    userId: req.user._id,
    nodeId: node._id,
    permission,
    expiresAt,
  });

  await logAudit({
    userId: req.user._id,
    action: 'share.created',
    targetType: 'file',
    targetId: node._id,
    summary: `Created ${permission} share link for "${node.name}"`,
    req,
  });

  res.status(201).json({ link });
}

/**
 * GET /api/share
 */
export async function listShareLinks(req, res) {
  const links = await ShareLink.find({
    userId: req.user._id,
    revokedAt: null,
  })
    .populate('nodeId', 'name extension mimeType size isTrashed')
    .sort({ createdAt: -1 });

  res.json({ links });
}

/**
 * DELETE /api/share/:id
 */
export async function revokeShareLink(req, res) {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid share link ID' });
  }

  const link = await ShareLink.findOne({ _id: id, userId: req.user._id });
  if (!link) {
    return res.status(404).json({ message: 'Share link not found' });
  }

  link.revokedAt = new Date();
  await link.save();

  await logAudit({
    userId: req.user._id,
    action: 'share.revoked',
    targetType: 'share_link',
    targetId: link._id,
    summary: `Revoked share link (${link.token.slice(0, 8)}...)`,
    req,
  });

  res.json({ revoked: true, id: link._id });
}

/**
 * GET /api/share/public/:token
 */
export async function getPublicShare(req, res) {
  const { link, node } = await resolveActiveShare(req.params.token);

  link.accessCount += 1;
  await link.save();

  res.json({
    share: {
      token: link.token,
      permission: link.permission,
      expiresAt: link.expiresAt,
      accessCount: link.accessCount,
      file: {
        name: node.name,
        extension: node.extension,
        mimeType: node.mimeType,
        size: node.size,
        content: node.gridFsId ? '' : node.content,
        isBinary: Boolean(node.gridFsId),
        updatedAt: node.updatedAt,
      },
    },
  });
}

/**
 * GET /api/share/public/:token/stream
 */
export async function streamPublicShare(req, res) {
  const { link, node } = await resolveActiveShare(req.params.token);

  if (node.gridFsId) {
    if (link.permission === 'download' && req.query.download === '1') {
      res.set('Content-Disposition', `attachment; filename="${encodeURIComponent(node.name)}"`);
    }
    return streamGridFsToResponse(node.gridFsId, node.mimeType, req, res);
  }

  if (link.permission !== 'download') {
    return res.status(403).json({ message: 'Downloads are disabled for this share link' });
  }

  res.setHeader('Content-Type', node.mimeType || 'text/plain; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(node.name)}"`);
  return res.send(node.content || '');
}
