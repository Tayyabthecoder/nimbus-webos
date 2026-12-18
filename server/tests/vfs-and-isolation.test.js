import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import { deleteNodePermanent, updateNode } from '../src/controllers/fsController.js';
import {
  createShareLink,
  getPublicShare,
  streamPublicShare,
} from '../src/controllers/shareController.js';
import AuditLog from '../src/models/AuditLog.js';
import FsNode from '../src/models/FsNode.js';
import ShareLink from '../src/models/ShareLink.js';

function makeMockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    setHeader(k, v) {
      this.headers[k] = v;
    },
    set(k, v) {
      this.headers[k] = v;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    send(payload) {
      this.body = payload;
      return this;
    },
  };
}

test('fsController prevents renaming or deleting protected system root folders', async () => {
  const userId = new mongoose.Types.ObjectId();
  const folderId = new mongoose.Types.ObjectId();
  const origFindOne = FsNode.findOne;

  FsNode.findOne = async () => ({
    _id: folderId,
    userId,
    name: 'Documents',
    type: 'folder',
    parentId: null,
  });

  try {
    const res1 = makeMockRes();
    await updateNode(
      { params: { id: String(folderId) }, user: { _id: userId }, body: { name: 'Renamed' } },
      res1
    );
    assert.equal(res1.statusCode, 400);
    assert.match(res1.body.message, /cannot be renamed, moved, or trashed/i);

    const res2 = makeMockRes();
    await deleteNodePermanent(
      { params: { id: String(folderId) }, user: { _id: userId } },
      res2
    );
    assert.equal(res2.statusCode, 400);
    assert.match(res2.body.message, /cannot be deleted/i);
  } finally {
    FsNode.findOne = origFindOne;
  }
});

test('fsController enforces tenant isolation (returns 404 when node belongs to another user)', async () => {
  const userB = new mongoose.Types.ObjectId();
  const nodeA = new mongoose.Types.ObjectId();
  const origFindOne = FsNode.findOne;

  FsNode.findOne = async (query) => {
    // Simulate DB lookup scoped by userId failing for User B
    assert.equal(String(query.userId), String(userB));
    return null;
  };

  try {
    const res = makeMockRes();
    await updateNode(
      { params: { id: String(nodeA) }, user: { _id: userB }, body: { name: 'Hacked' } },
      res
    );
    assert.equal(res.statusCode, 404);
    assert.match(res.body.message, /not found/i);
  } finally {
    FsNode.findOne = origFindOne;
  }
});

test('shareController rejects expired links and blocks download on view-only text shares', async () => {
  const origShareFindOne = ShareLink.findOne;
  const origFsFindOne = FsNode.findOne;
  const origAuditCreate = AuditLog.create;

  AuditLog.create = async () => ({});

  try {
    // Expired link
    ShareLink.findOne = async () => ({
      token: 'expired_tok',
      userId: new mongoose.Types.ObjectId(),
      nodeId: new mongoose.Types.ObjectId(),
      permission: 'download',
      expiresAt: new Date(Date.now() - 60_000),
      revokedAt: null,
    });

    await assert.rejects(
      () => getPublicShare({ params: { token: 'expired_tok' } }, makeMockRes()),
      (err) => err.statusCode === 410 && /expired/i.test(err.message)
    );

    // Active view-only text share blocks stream download
    ShareLink.findOne = async () => ({
      token: 'view_only_tok',
      userId: new mongoose.Types.ObjectId(),
      nodeId: new mongoose.Types.ObjectId(),
      permission: 'view',
      expiresAt: null,
      revokedAt: null,
      accessCount: 0,
      async save() {},
    });
    FsNode.findOne = async () => ({
      _id: new mongoose.Types.ObjectId(),
      name: 'secret.txt',
      type: 'file',
      mimeType: 'text/plain',
      extension: '.txt',
      size: 5,
      content: 'hello',
      gridFsId: null,
      isTrashed: false,
    });

    const streamRes = makeMockRes();
    await streamPublicShare(
      { params: { token: 'view_only_tok' }, query: { download: '1' } },
      streamRes
    );
    assert.equal(streamRes.statusCode, 403);
    assert.match(streamRes.body.message, /disabled/i);

    // Non-owned / trashed file cannot be shared
    FsNode.findOne = async () => null;
    const createRes = makeMockRes();
    await createShareLink(
      {
        user: { _id: new mongoose.Types.ObjectId() },
        body: { nodeId: String(new mongoose.Types.ObjectId()), permission: 'view' },
      },
      createRes
    );
    assert.equal(createRes.statusCode, 404);
  } finally {
    ShareLink.findOne = origShareFindOne;
    FsNode.findOne = origFsFindOne;
    AuditLog.create = origAuditCreate;
  }
});
