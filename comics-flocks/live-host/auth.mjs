import { createHmac, timingSafeEqual } from 'node:crypto';

export const ALLOWED_START_ORIGINS = new Set([
  'https://readcomicsonline.ru',
  'https://batcave.biz',
]);

/**
 * Validate whether a user-requested initial Live View URL is a supported source or issue page.
 */
export function isAllowedStartUrl(raw) {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return false;
    if (!ALLOWED_START_ORIGINS.has(url.origin)) return false;
    if (url.pathname.includes('..') || url.search || url.hash) return false;
    if (url.pathname === '/') return true;
    if (url.hostname === 'batcave.biz') {
      return /^\/reader\/[a-z0-9._/-]+$/i.test(url.pathname);
    }
    return /^\/comic\/[a-z0-9-]+\/[a-z0-9._-]+\/?$/i.test(url.pathname);
  } catch {
    return false;
  }
}

/**
 * Validate whether top-level browser navigation is allowed inside a Live Host session.
 */
export function isAllowedNavUrl(raw) {
  if (raw === 'about:blank') return true;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.username || url.password) return false;
    const host = url.hostname.toLowerCase();
    return (
      host === 'batcave.biz' ||
      host.endsWith('.batcave.biz') ||
      host === 'readcomicsonline.ru' ||
      host.endsWith('.readcomicsonline.ru') ||
      host === 'challenges.cloudflare.com'
    );
  } catch {
    return false;
  }
}

function toBase64Url(input) {
  return Buffer.from(input).toString('base64url');
}

/**
 * Sign a JSON payload with HMAC-SHA256 for short-lived Live Host tokens.
 */
export function signToken(payload, secret) {
  if (!secret || typeof secret !== 'string') {
    throw new Error('Missing signing secret.');
  }
  const encoded = toBase64Url(JSON.stringify(payload));
  const mac = createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${mac}`;
}

/**
 * Verify and decode an HMAC-SHA256 token, enforcing expiration.
 */
export function verifyToken(token, secret, now = Date.now()) {
  if (!secret || typeof token !== 'string') return null;
  const dot = token.indexOf('.');
  if (dot <= 0 || dot !== token.lastIndexOf('.')) return null;
  const encoded = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  const expected = createHmac('sha256', secret).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload || typeof payload !== 'object') return null;
    if (typeof payload.exp !== 'number' || payload.exp <= now) return null;
    return payload;
  } catch {
    return null;
  }
}
