import fallback from './comix-snapshot.json';

const origin = 'https://comix.to';
const titlePath = /^\/title\/([a-z0-9]{3,12}-[a-z0-9-]{1,175})\/?$/i;
const coverPath = /^\/images\/covers\/[a-f0-9]{2}\/[a-f0-9]{2}\/[a-f0-9]{20,64}(?:@\d{2,4})?\.(?:jpe?g|webp|png)$/i;
const readableRatings = new Set(['safe', 'suggestive']);
const size = 24;

export function comixData(html) {
  const data = html.match(/<script\b[^>]*\bid="initial-data"[^>]*>([\s\S]*?)<\/script>/i)?.[1];
  if (!data) throw new Error('Comix did not return any catalog data.');
  return JSON.parse(data);
}

function catalogItem(record) {
  const id = titlePath.exec(record?.url)?.[1];
  if (!id || typeof record.title !== 'string' || !readableRatings.has(record.contentRating)) return null;
  const poster = record.poster?.medium || record.poster?.large;
  const cover = coverPath.test(poster) ? '/api/comix/cover?' + new URLSearchParams({ path: poster }) : '';
  return {
    id, title: record.title, source: 'Comix', cover,
    altTitles: Array.isArray(record.altTitles) ? record.altTitles.filter(title => typeof title === 'string').slice(0, 20) : [],
    chapter: Number.isFinite(record.latestChapter) ? record.latestChapter : null,
    author: record.authors?.map(author => author.name).filter(Boolean).join(', ') || '',
    description: typeof record.synopsis === 'string' ? record.synopsis.slice(0, 1700) : '',
    year: record.year, status: record.status,
  };
}

export function comixShelves(data) {
  const feeds = { popular: [], latest: [] };
  for (const [key, value] of Object.entries(data.queries || {})) {
    const [type, query, params] = JSON.parse(key);
    if (type !== 'manga') continue;
    if (query === 'top' && params?.type === 'trending' && Array.isArray(value)) {
      feeds.popular = value.map(catalogItem).filter(Boolean);
    }
    if (query === 'list' && params?.scope === 'hot' && Array.isArray(value?.items)) {
      feeds.latest = value.items.map(catalogItem).filter(Boolean);
    }
  }
  return feeds;
}

async function fetchComix(path, accept = 'text/html') {
  const response = await fetch(origin + path, {
    redirect: 'manual', signal: AbortSignal.timeout(7500), headers: { Accept: accept, Referer: origin + '/' },
    cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 120, '400-599': 0 } },
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error('Comix HTTP ' + response.status);
  }
  return response;
}

export async function comixCatalog(query, feed, offset) {
  let shelves;
  let saved = false;
  try {
    shelves = comixShelves(comixData(await (await fetchComix('/')).text()));
    if (!shelves[feed]?.length) throw new Error('Empty Comix catalog');
  } catch (error) {
    console.warn('Comix catalog:', error.message);
    shelves = fallback;
    saved = true;
  }
  const pool = query ? [...shelves.popular, ...shelves.latest] : shelves[feed];
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const items = [...new Map(pool.map(item => [item.id, item])).values()].filter(item => {
    const text = [item.title, ...item.altTitles].join(' ').toLowerCase();
    return words.every(word => text.includes(word));
  });
  const notice = saved ? 'Showing saved Comix shelves.' : query ? 'Search covers titles on the latest and popular Comix shelves.' : '';
  return { items: items.slice(offset, offset + size), more: offset + size < items.length, notice };
}

export async function comixTitle(id) {
  if (!titlePath.test('/title/' + id)) return null;
  try {
    const data = comixData(await (await fetchComix('/title/' + id)).text());
    for (const [key, value] of Object.entries(data.queries || {})) {
      const [type, query] = JSON.parse(key);
      if (type === 'manga' && query === 'detail' && catalogItem(value)?.id === id) return catalogItem(value);
    }
  } catch (error) {
    console.warn('Comix title:', error.message);
  }
  return [...fallback.popular, ...fallback.latest].find(item => item.id === id) ?? null;
}

export async function comixCover(path) {
  if (!coverPath.test(path)) return null;
  const image = await fetchComix(path, 'image/*');
  const contentType = image.headers.get('content-type')?.split(';')[0];
  if (!/^image\/(?:jpeg|webp|png)$/i.test(contentType)) {
    await image.body?.cancel();
    return null;
  }
  return new Response(image.body, { headers: {
    'Content-Type': contentType, 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff',
  } });
}
