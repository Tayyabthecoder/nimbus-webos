const buckets = new Map();

/**
 * Create a lightweight sliding-window IP rate limiter middleware.
 */
export function createRateLimiter({ windowMs = 60_000, max = 30, message } = {}) {
  return (req, res, next) => {
    const key = `${req.baseUrl}${req.path}:${req.ip || req.socket?.remoteAddress || 'unknown'}`;
    const now = Date.now();
    const entry = buckets.get(key);

    if (!entry || now > entry.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (entry.count >= max) {
      const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.set('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        message: message || `Too many requests. Try again in ${retryAfterSec}s.`,
      });
    }

    entry.count += 1;
    return next();
  };
}
