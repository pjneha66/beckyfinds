import index from './read-comics-online-index.json';

const origin = 'https://cdn.readcomicsonline.ru';
const pageSize = 24;
const covers = /^\/uploads\/manga\/[a-z0-9-]{1,180}\/cover\/[a-z0-9_-]{1,80}\.(?:jpe?g|webp|png)(?:\?v=\d{1,14})?$/i;
const entries = index.items.map(([id, title, cover, date]) => ({
  id, title, date, searchable: (title + ' ' + id.replaceAll('-', ' ')).toLowerCase(),
  cover: covers.test(cover) ? '/api/readcomics/cover?' + new URLSearchParams({ path: cover }) : '',
}));
const byId = new Map(entries.map(entry => [entry.id, entry]));
const latest = index.latest.map(i => entries[i]);

export function readComicsCatalog(query, feed, page) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const directory = feed === 'popular' ? entries : latest;
  const filtered = words.length ? directory.filter(entry => words.every(word => entry.searchable.includes(word))) : directory;
  return {
    items: filtered.slice((page - 1) * pageSize, page * pageSize).map(({ id, title, cover }) => ({
      id, key: 'readcomics:' + id, title, cover, source: 'readcomics', provider: 'Read Comics Online',
    })),
    more: page * pageSize < filtered.length,
    notice: 'Read Comics Online index. Issue pages are unavailable through the relay.',
  };
}

export function readComicsDetail(id) {
  const entry = byId.get(id);
  return entry ? { listingOnly: true, chapters: [], summary: entry.date ? 'Index updated ' + entry.date : '',
    notice: 'Read Comics Online blocks the issue page request.' } : null;
}

export async function readComicsCover(path) {
  if (!covers.test(path)) return null;
  const upstream = await fetch(origin + path, {
    redirect: 'manual',
    signal: AbortSignal.timeout(7000),
    headers: { Accept: 'image/*', Referer: 'https://readcomicsonline.ru/' },
    cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 86400, '400-599': 0 } },
  });
  const type = upstream.headers.get('Content-Type')?.split(';')[0];
  if (!upstream.ok || !/^image\/(?:jpeg|webp|png)$/i.test(type)) {
    await upstream.body?.cancel();
    return null;
  }
  return new Response(upstream.body, { headers: {
    'Content-Type': type, 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff',
  } });
}
