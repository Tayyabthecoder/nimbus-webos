import assert from 'node:assert/strict';
import test from 'node:test';
import { emitUserEvent, registerRealtimeClient } from '../src/services/realtimeService.js';

test('realtimeService registers SSE client, broadcasts events, and cleans up', () => {
  const chunks = [];
  const mockRes = {
    write(data) {
      chunks.push(data);
    },
  };

  const cleanup = registerRealtimeClient('user_123', mockRes);
  assert.equal(chunks.length, 1);
  assert.match(chunks[0], /^event: connected/);

  emitUserEvent('user_123', 'vfs:changed', { reason: 'create', nodeId: 'abc' });
  assert.equal(chunks.length, 2);
  assert.match(chunks[1], /^event: vfs:changed/);
  assert.match(chunks[1], /"reason":"create"/);

  // Event for another user must not leak to user_123
  emitUserEvent('user_other', 'vfs:changed', { reason: 'delete' });
  assert.equal(chunks.length, 2);

  cleanup();
  emitUserEvent('user_123', 'vfs:changed', { reason: 'after_cleanup' });
  assert.equal(chunks.length, 2);
});
