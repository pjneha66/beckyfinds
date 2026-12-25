const CINEMETA_V3 = 'https://v3-cinemeta.strem.io';
const CINEMETA_CATALOGS = 'https://cinemeta-catalogs.strem.io';
const METAHUB = 'https://images.metahub.space';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function isValidCinemetaPath(path) {
  if (/^\/catalog\/(movie|series)\/top\.json$/.test(path)) return true;
  if (/^\/catalog\/(movie|series)\/top\/search=[^/?#]{1,200}\.json$/.test(path)) return true;
  if (/^\/meta\/(movie|series)\/[a-zA-Z0-9:_-]{2,80}\.json$/.test(path)) return true;
  return false;
}

async function fetchWithTimeout(url, ttlSeconds, timeoutMs = 10000) {
  return fetch(url, {
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      'Accept': 'application/json, */*',
      'User-Agent': 'Beckyfinds/1.0 (+https://beckyfinds.prahabrowser.workers.dev)',
    },
    cf: {
      cacheEverything: true,
      cacheTtlByStatus: { '200-299': ttlSeconds, '400-599': 0 },
    },
  });
}

async function handleCinemeta(path) {
  if (!isValidCinemetaPath(path)) {
    return Response.json({ error: 'Invalid Cinemeta path' }, {
      status: 400,
      headers: { ...CORS_HEADERS, 'X-Content-Type-Options': 'nosniff' },
    });
  }

  const isTop = /^\/catalog\/(movie|series)\/top\.json$/.test(path);
  const upstreams = isTop
    ? [`${CINEMETA_CATALOGS}/top${path}`, `${CINEMETA_V3}${path}`]
    : [`${CINEMETA_V3}${path}`];

  let lastStatus = 502;
  for (const upstream of upstreams) {
    try {
      const res = await fetchWithTimeout(upstream, isTop ? 1800 : 900);
      if (!res.ok) {
        lastStatus = res.status;
        continue;
      }
      const text = await res.text();
      return new Response(text, {
        status: 200,
        headers: {
          ...CORS_HEADERS,
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': `public, max-age=${isTop ? 1800 : 900}`,
          'X-Content-Type-Options': 'nosniff',
        },
      });
    } catch {
      lastStatus = 504;
    }
  }

  return Response.json({ error: 'Upstream Cinemeta unavailable' }, {
    status: lastStatus,
    headers: { ...CORS_HEADERS, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}

async function handlePoster(pathname) {
  const m = pathname.match(/^\/api\/poster\/(small|medium)\/(tt\d+)$/);
  if (!m) {
    return new Response('Not found', { status: 404, headers: CORS_HEADERS });
  }
  const [, size, id] = m;
  try {
    const res = await fetchWithTimeout(`${METAHUB}/poster/${size}/${id}/img`, 86400, 8000);
    if (!res.ok) return new Response('Not found', { status: res.status, headers: CORS_HEADERS });
    const headers = new Headers(CORS_HEADERS);
    headers.set('Content-Type', res.headers.get('Content-Type') || 'image/jpeg');
    headers.set('Cache-Control', 'public, max-age=86400');
    headers.set('X-Content-Type-Options', 'nosniff');
    return new Response(res.body, { status: 200, headers });
  } catch {
    return new Response('Upstream error', { status: 504, headers: CORS_HEADERS });
  }
}

const BROWSER_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function isValidAddonTarget(raw) {
  let u;
  try { u = new URL(raw); } catch { return null; }
  if (u.protocol !== 'https:') return null;
  const host = u.hostname.toLowerCase();
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return null;
  if (/^(\d+\.){3}\d+$/.test(host) || host.includes(':')) return null;
  if (!/\/(?:manifest\.json|stream\/(?:movie|series)\/[^/?#]+\.json)$/.test(u.pathname)) return null;
  return u;
}

async function handleAddon(rawUrl) {
  const target = isValidAddonTarget(rawUrl);
  if (!target) {
    return Response.json({ error: 'Invalid addon URL' }, {
      status: 400,
      headers: { ...CORS_HEADERS, 'X-Content-Type-Options': 'nosniff' },
    });
  }
  try {
    const res = await fetch(target.toString(), {
      signal: AbortSignal.timeout(16000),
      headers: { 'Accept': 'application/json, */*', 'User-Agent': BROWSER_UA },
    });
    const text = await res.text();
    if (!res.ok) {
      return new Response(text || JSON.stringify({ error: 'Upstream error' }), {
        status: res.status,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
      });
    }
    return new Response(text, {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return Response.json({ error: 'Addon unreachable' }, {
      status: 504,
      headers: { ...CORS_HEADERS, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
    });
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS' && url.pathname.startsWith('/api/')) {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (request.method === 'GET' || request.method === 'HEAD') {
      if (url.pathname.startsWith('/api/cinemeta/')) {
        const subPath = url.pathname.slice('/api/cinemeta'.length);
        return handleCinemeta(subPath);
      }
      if (url.pathname.startsWith('/api/poster/')) {
        return handlePoster(url.pathname);
      }
      if (url.pathname === '/api/addon') {
        return handleAddon(url.searchParams.get('url') || '');
      }
    }

    return env.ASSETS.fetch(request);
  },
};
