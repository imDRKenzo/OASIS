import { HttpException, HttpStatus } from '@nestjs/common';

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 40;

type Bucket = { count: number; windowStart: number };

const buckets = new Map<string, Bucket>();

function keyFor(ip: string | undefined, username: string) {
  return `${ip ?? 'unknown'}:${username.toLowerCase()}`;
}

/** In-memory sliding-window limiter for login attempts (per IP + username). */
export function assertLoginNotRateLimited(
  ip: string | undefined,
  username: string,
): void {
  const key = keyFor(ip, username);
  const now = Date.now();
  let b = buckets.get(key);
  if (!b || now - b.windowStart > WINDOW_MS) {
    b = { count: 0, windowStart: now };
    buckets.set(key, b);
  }
  b.count += 1;
  if (b.count > MAX_ATTEMPTS) {
    throw new HttpException(
      'Too many login attempts. Please try again later.',
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}

export function resetLoginRateLimit(ip: string | undefined, username: string) {
  buckets.delete(keyFor(ip, username));
}
