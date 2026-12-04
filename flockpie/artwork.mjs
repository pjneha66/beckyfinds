import { catalogId } from './moctale.mjs';

const hosts = new Set(['images.metahub.space', 'live.metahub.space', 'media.moctale.in', 'image.tmdb.org', 'm.media-amazon.com']);
const types = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']);
const maxSize = 7 * 1024 * 1024;

function allowed(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.port && !url.username && !url.password && hosts.has(url.hostname);
  } catch {
    return false;
  }
}

async function fetchImage(value, hops = 0) {
  if (!allowed(value)) return null;
  try {
    const response = await fetch(value, {
      redirect: 'manual',
      signal: AbortSignal.timeout(4000),
      cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 86400, '400-599': 0 } },
    });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get('Location');
      await response.body?.cancel();
      return location && hops < 2 ? fetchImage(new URL(location, value).href, hops + 1) : null;
    }
    const type = response.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase();
    if (!response.ok || !response.body || !types.has(type) || Number(response.headers.get('Content-Length')) > maxSize) {
      await response.body?.cancel();
      return null;
    }
    let bytes = 0;
    const body = response.body.pipeThrough(new TransformStream({
      transform(chunk, controller) {
        bytes += chunk.byteLength;
        if (bytes > maxSize) controller.error(new Error('Artwork exceeds size limit'));
        else controller.enqueue(chunk);
      },
    }));
    return new Response(body, { headers: {
      'Content-Type': type, 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff',
    } });
  } catch {
    return null;
  }
}

function normalize(value) {
  return value.normalize('NFKC').toLowerCase().replace(/^marvel['’]s\s+/i, '')
    .replace(/[^\p{L}\p{N}]+/gu, '');
}

async function matchArtwork(title, year, type) {
  if (title.length < 2 || title.length > 100 || !/^\d{4}$/.test(year) || !['movie', 'series'].includes(type)) return null;
  try {
    const response = await fetch('https://v3-cinemeta.strem.io/catalog/' + type + '/top/search=' + encodeURIComponent(title) + '.json', {
      signal: AbortSignal.timeout(4500),
      redirect: 'manual',
    });
    if (!response.ok) return null;
    const result = await response.json();
    return result.metas?.find(item =>
      typeof item.name === 'string' && normalize(item.name) === normalize(title) &&
      String(item.releaseInfo || item.year || '').slice(0, 4) === year
    )?.poster;
  } catch {
    return null;
  }
}

export async function artwork(search) {
  const id = search.get('id') || '';
  const type = search.get('type') || '';
  const kind = search.get('kind');
  const original = search.get('url') || '';
  if (!catalogId.test(id) || !['poster', 'background'].includes(kind) || original.length > 2048) {
    return new Response(null, { status: 400 });
  }
  const candidates = [original];
  if (/^tt\d{7,12}$/.test(id)) {
    const imagePath = '/' + kind + '/medium/' + id + '/img';
    candidates.push('https://images.metahub.space' + imagePath, 'https://live.metahub.space' + imagePath);
    if (kind === 'background') candidates.push('https://images.metahub.space/poster/medium/' + id + '/img');
  }
  for (const candidate of new Set(candidates)) {
    const result = await fetchImage(candidate);
    if (result) return result;
  }
  if (id.startsWith('moctale:')) {
    const backup = await matchArtwork(search.get('title') || '', search.get('year') || '', type);
    const result = backup && await fetchImage(backup);
    if (result) return result;
  }
  return new Response(null, { status: 404, headers: { 'Cache-Control': 'public, max-age=180' } });
}
