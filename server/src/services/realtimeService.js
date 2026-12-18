const clientsByUser = new Map();

/**
 * Register an authenticated SSE response stream for a user so multi-tab / multi-device clients sync live.
 */
export function registerRealtimeClient(userId, res) {
  const key = String(userId);
  if (!clientsByUser.has(key)) {
    clientsByUser.set(key, new Set());
  }
  const set = clientsByUser.get(key);
  set.add(res);

  res.write(`event: connected\ndata: ${JSON.stringify({ timestamp: Date.now() })}\n\n`);

  const heartbeat = setInterval(() => {
    try {
      res.write(': keep-alive\n\n');
    } catch {
      clearInterval(heartbeat);
      set.delete(res);
    }
  }, 25_000);

  return () => {
    clearInterval(heartbeat);
    set.delete(res);
    if (set.size === 0) {
      clientsByUser.delete(key);
    }
  };
}

/**
 * Broadcast an event to all active SSE connections belonging to a specific user.
 */
export function emitUserEvent(userId, eventName, payload = {}) {
  if (!userId) return;
  const set = clientsByUser.get(String(userId));
  if (!set || set.size === 0) return;

  const message = `event: ${eventName}\ndata: ${JSON.stringify({ ...payload, timestamp: Date.now() })}\n\n`;
  for (const res of set) {
    try {
      res.write(message);
    } catch {
      set.delete(res);
    }
  }
}
