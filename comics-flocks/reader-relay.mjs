// Private service binding. Accept only the source paths used by Comics Flocks.
function resource(url) {
  const { origin, username, password, pathname, searchParams } = url;
  if (username || password || url.href.length > 2200 || /%(?:2f|5c|00)/i.test(pathname)) return;
  const bat = origin === 'https://batcave.biz';
  if ((bat && pathname.startsWith('/uploads/')) ||
      (origin === 'https://cdn.readcomicsonline.ru' && pathname.startsWith('/uploads/manga/'))) {
    if (/\.(?:jpe?g|png|webp|gif|avif)$/i.test(pathname)) return 'image/*';
    return;
  }
  if (bat && pathname === '/index.php' && searchParams.size === 3 &&
      searchParams.get('do') === 'search' && searchParams.get('subaction') === 'search' &&
      searchParams.get('story')?.length <= 100) return 'text/html';
  if (url.search || pathname.includes('..')) return;
  if (bat && (pathname === '/' || /^\/(?:[a-z0-9-]+\/)*[a-z0-9-]+\.html$/i.test(pathname) ||
      /^\/reader\/[a-z0-9_-]+(?:\/[a-z0-9._-]+)*\/?$/i.test(pathname))) return 'text/html';
  if (origin === 'https://readcomicsonline.ru' && /^\/comic\/[a-z0-9-]+(?:\/[a-z0-9_-][a-z0-9._-]*)?$/i.test(pathname)) return 'text/html';
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const accept = resource(url);
    if (request.method !== 'GET' || !accept) return new Response(null, { status: 400 });
    const response = await fetch(url, {
      headers: { Accept: accept }, redirect: 'manual', signal: AbortSignal.timeout(8000),
    });
    const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
    const challenge = response.headers.get('cf-mitigated') === 'challenge';
    const matches = accept === 'text/html' ? type === accept : /^image\/(?:jpeg|png|webp|gif|avif)$/.test(type);
    if (challenge || response.status !== 200 || !matches) {
      await response.body?.cancel();
      return new Response(null, { status: challenge ? 403 : response.status >= 400 ? response.status : 502 });
    }
    return new Response(response.body, { headers: { 'Content-Type': type } });
  },
};
