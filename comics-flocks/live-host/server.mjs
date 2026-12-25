import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { isAllowedNavUrl, isAllowedStartUrl, signToken, verifyToken } from './auth.mjs';
import { upgradeWebSocket } from './ws.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VIEWER_HTML = readFileSync(path.join(__dirname, 'viewer.html'), 'utf8');
const MAX_SESSIONS = Number(process.env.LIVE_HOST_MAX_SESSIONS || 3);
const IDLE_TIMEOUT_MS = Number(process.env.LIVE_HOST_IDLE_MS || 5 * 60 * 1000);
const SESSION_TTL_MS = Number(process.env.LIVE_HOST_SESSION_TTL_MS || 60 * 60 * 1000);

async function loadChromium() {
  try {
    return (await import('@playwright/test')).chromium;
  } catch {
    return (await import('playwright-core')).chromium;
  }
}

async function defaultBrowserFactory() {
  const chromium = await loadChromium();
  const profileDir = process.env.LIVE_HOST_PROFILE || path.join(__dirname, '..', '.live-host-profile');
  const headless = process.env.LIVE_HOST_HEADLESS === '1' || (process.platform === 'linux' && !process.env.DISPLAY);
  const context = await chromium.launchPersistentContext(profileDir, {
    headless,
    executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || undefined,
    viewport: { width: 390, height: 700 },
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  return {
    async openPage() {
      const page = await context.newPage();
      page.on('popup', popup => popup.close().catch(() => {}));
      await page.route('**/*', route => {
        const req = route.request();
        if (req.isNavigationRequest() && req.frame() === page.mainFrame() && !isAllowedNavUrl(req.url())) {
          return route.abort();
        }
        return route.continue();
      });
      return page;
    },
    async close() {
      await context.close().catch(() => {});
    },
  };
}

function readJsonBody(req, limit = 8192) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', chunk => {
      total += chunk.length;
      if (total > limit) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        resolve(null);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(body);
}

/**
 * Create the self-hosted Live View browser server with signed session management and CDP streaming.
 */
export function createLiveHostServer({ secret, browserFactory = defaultBrowserFactory, publicUrl = '', getPublicUrl } = {}) {
  if (!secret) throw new Error('LIVE_HOST_SECRET is required.');

  const sessions = new Map();
  let browserPromise = null;

  async function ensureBrowser() {
    browserPromise ??= browserFactory().catch(error => {
      browserPromise = null;
      throw error;
    });
    return browserPromise;
  }

  async function closeSession(id) {
    const entry = sessions.get(id);
    if (!entry) return false;
    sessions.delete(id);
    clearTimeout(entry.idleTimer);
    entry.ws?.close(1000, 'Session ended');
    await entry.cdp?.detach?.().catch(() => {});
    await entry.page?.close?.().catch(() => {});
    return true;
  }

  function touchSession(entry) {
    clearTimeout(entry.idleTimer);
    entry.idleTimer = setTimeout(() => {
      closeSession(entry.id).catch(() => {});
    }, IDLE_TIMEOUT_MS);
  }

  async function startScreencast(entry) {
    await entry.cdp.send('Page.startScreencast', {
      format: 'jpeg',
      quality: 78,
      maxWidth: entry.width * entry.dpr,
      maxHeight: entry.height * entry.dpr,
      everyNthFrame: 1,
    });
  }

  async function attachScreencast(entry) {
    if (entry.cdp || !entry.page?.context) return;
    const cdp = await entry.page.context().newCDPSession(entry.page);
    entry.cdp = cdp;
    cdp.on('Page.screencastFrame', async frame => {
      await cdp.send('Page.screencastFrameAck', { sessionId: frame.sessionId }).catch(() => {});
      if (entry.ws && frame.data) {
        entry.ws.sendText(JSON.stringify({ type: 'frame', data: frame.data }));
      }
    });
    entry.page.on('framenavigated', frame => {
      if (frame === entry.page.mainFrame() && entry.ws) {
        entry.page.title().then(title => {
          entry.ws?.sendText(JSON.stringify({ type: 'meta', url: entry.page.url(), title }));
        }).catch(() => {});
      }
    });
    await startScreencast(entry);
  }

  function navigateInitial(entry) {
    if (entry.navigated) return;
    entry.navigated = true;
    entry.page.goto(entry.targetUrl, { waitUntil: 'domcontentloaded', timeout: 25000 }).catch(() => {});
  }

  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (req.method === 'GET' && url.pathname === '/healthz') {
      return sendJson(res, 200, { ok: true, sessions: sessions.size });
    }
    if (req.method === 'GET' && url.pathname === '/view') {
      const payload = verifyToken(url.searchParams.get('token'), secret);
      const entry = payload && sessions.get(payload.sessionId);
      if (!entry) {
        res.writeHead(403, { 'Content-Type': 'text/plain' });
        res.end('Session expired or invalid.');
        return;
      }
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
        'Content-Security-Policy': "default-src 'self'; connect-src 'self' ws: wss:; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; form-action 'self'; base-uri 'none'",
      });
      res.end(VIEWER_HTML);
      return;
    }

    const auth = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    const caller = verifyToken(auth, secret);
    if (!caller) return sendJson(res, 401, { error: 'Unauthorized.' });

    if (req.method === 'POST' && url.pathname === '/api/session') {
      const body = await readJsonBody(req).catch(() => null);
      if (!body || !isAllowedStartUrl(body.url) || body.url !== caller.url) {
        return sendJson(res, 400, { error: 'Unsupported target URL.' });
      }
      if (sessions.size >= MAX_SESSIONS) {
        return sendJson(res, 429, { error: 'Too many active browser sessions.' });
      }
      try {
        const browser = await ensureBrowser();
        const page = await browser.openPage(body.url);
        const id = randomUUID();
        const entry = {
          id,
          page,
          targetUrl: body.url,
          navigated: false,
          cdp: null,
          ws: null,
          width: 390,
          height: 700,
          dpr: 1,
          idleTimer: null,
        };
        sessions.set(id, entry);
        touchSession(entry);
        const viewToken = signToken({ sessionId: id, exp: Date.now() + SESSION_TTL_MS }, secret);
        const resolvedPublicUrl = getPublicUrl?.() || publicUrl;
        const origin = (resolvedPublicUrl || `${req.headers['x-forwarded-proto'] || 'http'}://${req.headers.host}`).replace(/\/$/, '');
        return sendJson(res, 200, { sessionId: id, viewUrl: `${origin}/view?token=${encodeURIComponent(viewToken)}` });
      } catch (error) {
        return sendJson(res, 503, { error: error.message || 'Could not start browser.' });
      }
    }

    if (req.method === 'POST' && url.pathname === '/api/close') {
      const body = await readJsonBody(req).catch(() => null);
      if (!body?.sessionId || body.sessionId !== caller.sessionId) {
        return sendJson(res, 400, { error: 'Invalid session.' });
      }
      const closed = await closeSession(body.sessionId);
      return sendJson(res, 200, { closed });
    }

    sendJson(res, 404, { error: 'Not found.' });
  });

  server.on('upgrade', async (req, socket, head) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname !== '/ws') {
      socket.destroy();
      return;
    }
    const payload = verifyToken(url.searchParams.get('token'), secret);
    const entry = payload && sessions.get(payload.sessionId);
    if (!entry) {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }
    if (entry.ws) entry.ws.close(1000, 'Replaced by new viewer');
    const ws = upgradeWebSocket(req, socket, head, {
      async onMessage(raw) {
        touchSession(entry);
        let msg;
        try { msg = JSON.parse(raw); } catch { return; }
        if (msg.type === 'ping') return;
        const cdp = entry.cdp;
        try {
          if (msg.type === 'resize') {
            const width = Math.max(320, Math.min(1440, Number(msg.width) || 390));
            const height = Math.max(320, Math.min(1600, Number(msg.height) || 700));
            const dpr = Math.max(1, Math.min(2, Number(msg.dpr) || 1));
            const changed = width !== entry.width || height !== entry.height || dpr !== entry.dpr;
            entry.width = width;
            entry.height = height;
            entry.dpr = dpr;
            if (changed && entry.page.setViewportSize) {
              await entry.page.setViewportSize({ width, height });
              if (cdp) await startScreencast(entry);
            }
            navigateInitial(entry);
            return;
          }
          if (!cdp) return;
          if (msg.type === 'tap') {
            const x = Number(msg.x) || 0;
            const y = Number(msg.y) || 0;
            await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
            await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
            await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
          } else if (msg.type === 'wheel') {
            await cdp.send('Input.dispatchMouseEvent', {
              type: 'mouseWheel',
              x: Number(msg.x) || Math.floor(entry.width / 2),
              y: Number(msg.y) || Math.floor(entry.height / 2),
              deltaX: Math.max(-600, Math.min(600, Number(msg.dx) || 0)),
              deltaY: Math.max(-800, Math.min(800, Number(msg.dy) || 0)),
            });
          } else if (msg.type === 'text' && typeof msg.text === 'string') {
            await cdp.send('Input.insertText', { text: msg.text.slice(0, 200) });
          } else if (msg.type === 'key' && (msg.key === 'Enter' || msg.key === 'Backspace')) {
            await entry.page.keyboard.press(msg.key);
          } else if (msg.type === 'nav') {
            if (msg.action === 'back') await entry.page.goBack().catch(() => {});
            else if (msg.action === 'forward') await entry.page.goForward().catch(() => {});
            else if (msg.action === 'reload') await entry.page.reload().catch(() => {});
            else if (msg.action === 'goto' && isAllowedNavUrl(msg.url)) {
              await entry.page.goto(msg.url, { waitUntil: 'domcontentloaded', timeout: 25000 }).catch(() => {});
            }
          }
        } catch {
          // Ignore transient input errors during navigation.
        }
      },
      onClose() {
        if (entry.ws === ws) entry.ws = null;
      },
    });
    entry.ws = ws;
    touchSession(entry);
    try {
      const hadCdp = Boolean(entry.cdp);
      await attachScreencast(entry);
      const title = await entry.page.title().catch(() => '');
      ws.sendText(JSON.stringify({ type: 'meta', url: entry.page.url(), title }));
      if (hadCdp && entry.cdp) {
        const snap = await entry.cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 78 }).catch(() => null);
        if (snap?.data && entry.ws === ws) {
          ws.sendText(JSON.stringify({ type: 'frame', data: snap.data }));
        }
      }
      setTimeout(() => navigateInitial(entry), 350);
    } catch (error) {
      ws.sendText(JSON.stringify({ type: 'error', message: error.message || 'Screencast unavailable.' }));
    }
  });

  async function shutdown() {
    for (const id of [...sessions.keys()]) await closeSession(id);
    if (browserPromise) {
      const browser = await browserPromise.catch(() => null);
      await browser?.close?.();
    }
    await new Promise(resolve => server.close(resolve));
  }

  return { server, sessions, closeSession, shutdown };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 4199);
  const host = process.env.HOST || '127.0.0.1';
  const instance = createLiveHostServer({
    secret: process.env.LIVE_HOST_SECRET,
    publicUrl: process.env.LIVE_HOST_PUBLIC_URL || '',
  });
  instance.server.listen(port, host, () => {
    console.log(`Live Host listening on http://${host}:${port}`);
  });
  for (const sig of ['SIGINT', 'SIGTERM']) {
    process.on(sig, () => instance.shutdown().then(() => process.exit(0)));
  }
}
