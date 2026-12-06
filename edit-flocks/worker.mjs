const HF_ORIGIN = 'https://huggingface.co';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': '*',
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/hf/')) {
      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: CORS_HEADERS });
      }

      const targetPath = url.pathname.slice('/api/hf/'.length);
      const targetUrl = `${HF_ORIGIN}/${targetPath}${url.search}`;

      const upstream = await fetch(targetUrl, {
        method: request.method,
        redirect: 'follow',
        headers: {
          'User-Agent': 'edit-flocks-worker/1.0',
          Accept: request.headers.get('Accept') || '*/*',
        },
      });

      const headers = new Headers(upstream.headers);
      headers.set('Access-Control-Allow-Origin', '*');
      headers.set('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
      headers.delete('content-security-policy');
      headers.delete('cross-origin-opener-policy');
      if (upstream.ok && !headers.has('Cache-Control')) {
        headers.set('Cache-Control', 'public, max-age=86400');
      }

      return new Response(upstream.body, {
        status: upstream.status,
        statusText: upstream.statusText,
        headers,
      });
    }

    return env.ASSETS.fetch(request);
  },
};
