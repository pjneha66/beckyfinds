export async function mobileLive(request, env) {
  const reply = (body, status = 200, headers = {}) => Response.json(body, {
    status, headers: { 'Cache-Control': 'private, no-store', ...headers }
  });
  if (request.method !== 'POST' || request.headers.get('Origin') !== new URL(request.url).origin ||
      request.headers.get('Content-Type') !== 'application/json') return reply({ error: 'Invalid request.' }, 403);
  if (!env.LIVE_SIGNING_KEY) return reply({ error: 'Live View unavailable.' }, 503);
  const encode = value => new TextEncoder().encode(value);
  const key = await crypto.subtle.importKey('raw', encode(env.LIVE_SIGNING_KEY),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign','verify']);
  const body = await request.json().catch(() => null);
  const browser = env.BROWSER;
  let session;
  try {
    if (body?.close || body?.check) {
      const [handle, signature] = String(body.close || body.check).split('.');
      const [id, tab] = handle.split(':');
      if (!/^[a-f0-9-]{36}$/i.test(id) || !/^[a-z0-9+/]{43}=$/i.test(signature || '') ||
          !await crypto.subtle.verify('HMAC', key, Uint8Array.from(atob(signature), c => c.charCodeAt(0)), encode(handle)))
        return reply({ error: 'Invalid session.' }, 403);
      if (!body.close) {
        if (!tab) return reply({ error: 'Missing tab.' }, 400);
        const { title } = await browser.devtools.getTarget(id, tab);
        const state = /^(403\b|access denied|attention required!)/i.test(title) ? 'blocked'
          : /^(just a moment|verifying you are human|checking your browser)/i.test(title) ? 'verifying' : 'other';
        return reply({ state });
      }
      await browser.closeSession(id);
      return reply({ closed: true });
    }
    const target = URL.parse(body?.url);
    if (!target || !['https://readcomicsonline.ru','https://batcave.biz'].includes(target.origin) ||
        target.username || target.password || target.protocol !== 'https:' ||
        !(target.pathname === '/' || (target.hostname === 'batcave.biz'
          ? /^\/reader\/[a-z0-9._/-]+$/i : /^\/comic\/[a-z0-9-]+\/[a-z0-9._-]+\/?$/i).test(target.pathname)))
      return reply({ error: 'Select a supported source or issue.' }, 400);
    const limit = await env.LIVE_STARTS.limit({ key: request.headers.get('CF-Connecting-IP') || 'local' });
    if (!limit.success) return reply({ error: 'Wait a minute before starting another session.' }, 429);
    session = await browser.acquire({
      keepAlive: 60000,
      guardrails: { allowedDomains: [target.hostname, '*.' + target.hostname, 'challenges.cloudflare.com'] }
    });
    const { id } = await browser.devtools.newTarget(session.sessionId, target.origin + target.pathname);
    const view = await browser.getLiveView(session.sessionId, { targetId: id, mode: 'tab', expiresInMs: 120000 });
    if (!view.devtoolsFrontendUrl) throw Error('No view');
    const handle = session.sessionId + ':' + id;
    const mac = await crypto.subtle.sign('HMAC', key, encode(handle));
    const token = handle + '.' + btoa(String.fromCharCode(...new Uint8Array(mac)));
    return reply({ link: view.devtoolsFrontendUrl, session: token }, 200, {
      'Set-Cookie': '__Host-flocks=; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'
    });
  } catch (error) {
    if (session) await browser.closeSession(session.sessionId).catch(() => {});
    console.warn('Live View failed', error.name, error.status, typeof browser?.acquire);
    if (/429|limit|quota/i.test(error.message)) return reply({ error: 'Browser limit reached. Wait before retrying or check the daily quota.' }, 429);
    return reply({ error: 'Live View unavailable. Wait a minute and try again.' }, 503);
  }
}
