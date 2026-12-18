import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import { createRateLimiter } from '../src/middleware/rateLimitMiddleware.js';
import FsNode from '../src/models/FsNode.js';
import User, { PLAN_QUOTA_BYTES } from '../src/models/User.js';
import { assertWithinQuota, getUserQuotaLimit } from '../src/services/quotaService.js';

test('PLAN_QUOTA_BYTES defines guest < free < pro tiers', () => {
  assert.ok(PLAN_QUOTA_BYTES.guest < PLAN_QUOTA_BYTES.free);
  assert.ok(PLAN_QUOTA_BYTES.free < PLAN_QUOTA_BYTES.pro);
});

test('getUserQuotaLimit respects explicit storageLimitBytes and falls back by role/plan', () => {
  assert.equal(getUserQuotaLimit({ storageLimitBytes: 12345 }), 12345);
  assert.equal(getUserQuotaLimit({ role: 'guest' }), PLAN_QUOTA_BYTES.guest);
  assert.equal(getUserQuotaLimit({ role: 'user', plan: 'pro' }), PLAN_QUOTA_BYTES.pro);
  assert.equal(getUserQuotaLimit({ role: 'user' }), PLAN_QUOTA_BYTES.free);
});

test('User schema includes plan and storageLimitBytes defaults', () => {
  const doc = new User({
    username: 'tester',
    email: 'tester@example.com',
    passwordHash: 'hash',
  });
  assert.equal(doc.plan, 'free');
  assert.equal(doc.storageLimitBytes, PLAN_QUOTA_BYTES.free);
});

test('assertWithinQuota rejects mutations that exceed user storageLimitBytes', async () => {
  const originalAggregate = FsNode.aggregate;
  FsNode.aggregate = async () => [{ _id: null, totalBytes: 90 * 1024 * 1024 }];

  try {
    const user = {
      _id: new mongoose.Types.ObjectId(),
      role: 'user',
      plan: 'free',
      storageLimitBytes: 100 * 1024 * 1024,
    };

    await assertWithinQuota(user, 5 * 1024 * 1024);

    await assert.rejects(
      () => assertWithinQuota(user, 15 * 1024 * 1024),
      (err) => err.statusCode === 413 && /Storage quota exceeded/i.test(err.message)
    );
  } finally {
    FsNode.aggregate = originalAggregate;
  }
});

test('createRateLimiter blocks requests exceeding max within window', () => {
  const limiter = createRateLimiter({ windowMs: 10_000, max: 2, message: 'Rate limited' });
  const req = { baseUrl: '/api/auth', path: '/login', ip: '127.0.0.1' };

  let nextCount = 0;
  const next = () => {
    nextCount += 1;
  };
  let statusCode = null;
  let body = null;
  const res = {
    set() {},
    status(code) {
      statusCode = code;
      return {
        json(payload) {
          body = payload;
        },
      };
    },
  };

  limiter(req, res, next);
  limiter(req, res, next);
  limiter(req, res, next);

  assert.equal(nextCount, 2);
  assert.equal(statusCode, 429);
  assert.equal(body.message, 'Rate limited');
});
