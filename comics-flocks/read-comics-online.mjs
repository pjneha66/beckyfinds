import index from './read-comics-online-index.json' with { type: 'json' };
import { plainText } from './public/sources.mjs';
export { readComicsPages } from './public/sources.mjs';

const source = 'https://readcomicsonline.ru';
const origin = 'https://cdn.readcomicsonline.ru';
const pageSize = 24;
const covers = /^\/uploads\/manga\/[a-z0-9-]{1,180}\/cover\/[a-z0-9_-]{1,80}\.(?:jpe?g|webp|png)(?:\?v=\d{1,14})?$/i;
const cachePeriod = 10 * 60 * 1000;
let live = null;
let expires = 0;

function indexedEntry(id, title, cover, date) {
  return {
    id, title, date, searchable: (title + ' ' + id.replaceAll('-', ' ')).toLowerCase(),
    cover: covers.test(cover) ? '/api/readcomics/cover?' + new URLSearchParams({ path: cover }) : '',
  };
}

const savedEntries = index.items.map(row => indexedEntry(...row));
const saved = { entries: savedEntries, latest: index.latest.map(i => savedEntries[i]), fallback: true };

export function parseSitemap(xml) {
  const entries = new Map();
  const dates = new Map();
  for (const [, record] of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const id = record.match(/<loc>https:\/\/readcomicsonline\.ru\/comic\/([a-z0-9-]{1,180})<\/loc>/i)?.[1];
    const title = plainText(record.match(/<image:caption>([\s\S]*?)<\/image:caption>/i)?.[1]);
    const cover = plainText(record.match(/<image:loc>https:\/\/cdn\.readcomicsonline\.ru([^<]+)<\/image:loc>/i)?.[1]);
    const date = record.match(/<lastmod>(\d{4}-\d{2}-\d{2})/i)?.[1] || '';
    if (!id || !title || entries.has(id)) continue;
    const entry = indexedEntry(id, title, cover, date);
    entries.set(id, entry);
    if (!dates.has(date)) dates.set(date, []);
    dates.get(date).push(entry);
  }
  const latest = [...dates.keys()].sort().reverse().flatMap(date => dates.get(date));
  return { entries: [...entries.values()], latest, byId: entries };
}

async function sitemap(name) {
  const response = await fetch(source + '/sitemap-' + name + '.xml', {
    redirect: 'manual',
    signal: AbortSignal.timeout(6500),
    headers: { Accept: 'application/xml, text/xml' },
    cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 600, '400-599': 0 } },
  });
  if (!response.ok || !response.headers.get('content-type')?.includes('xml')) {
    await response.body?.cancel();
    throw new Error('Sitemap HTTP ' + response.status);
  }
  const xml = await response.text();
  if (xml.length > 8_000_000) throw new Error('Sitemap exceeds the size limit.');
  return xml;
}

async function activeIndex() {
  if (Date.now() < expires) return live || saved;
  try {
    const xml = await sitemap('comics');
    const parsed = parseSitemap(xml);
    if (!parsed.entries.length) throw new Error('Sitemap contained no usable titles.');
    live = parsed;
    expires = Date.now() + cachePeriod;
  } catch (error) {
    console.warn('Read Comics Online sitemap:', error.message);
    expires = Date.now() + 60000;
  }
  return live || saved;
}

export async function readComicsCatalog(query, feed, page) {
  const { entries, latest, fallback } = await activeIndex();
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const directory = feed === 'popular' ? entries : latest;
  const filtered = words.length ? directory.filter(entry => words.every(word => entry.searchable.includes(word))) : directory;
  return {
    items: filtered.slice((page - 1) * pageSize, page * pageSize).map(({ id, title, cover }) => ({
      id, url: source + '/comic/' + id, key: 'readcomics:' + id, title, cover, source: 'readcomics', provider: 'Read Comics Online',
    })),
    more: page * pageSize < filtered.length,
    notice: fallback ? 'Showing the saved Read Comics Online index.' : '',
  };
}

export async function readComicsDetail(id, fetchPage, getMap = sitemap) {
  if (!/^[a-z0-9-]{1,180}$/i.test(id || '')) return null;
  const entry = live?.byId.get(id) || savedEntries.find(item => item.id === id);
  const html = await fetchPage(source + '/comic/' + id).catch(() => '');
  const chapters = new Map();
  for (const [, href, label] of html.matchAll(/<a\b[^>]*href=["']([^"']*\/comic\/[a-z0-9-]+\/[a-z0-9._-]+\/?)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const link = new URL(href, source);
    if (link.origin !== source || !link.pathname.startsWith('/comic/' + id + '/')) continue;
    const key = link.pathname.slice(7).replace(/\/$/, '');
    const title = plainText(label) || key.split('/')[1];
    chapters.set(key, { id: key, title, url: link.href, source: 'readcomics' });
  }
  if (!chapters.size) {
    const maps = await Promise.all([1, 2].map(n => getMap('chapters-' + n).catch(() => '')));
    const prefix = '<loc>' + source + '/comic/' + id + '/';
    for (const xml of maps.reverse()) {
      for (const part of xml.split(prefix).slice(1).reverse()) {
        const issue = part.match(/^([a-z0-9_-][a-z0-9._-]*)\/?<\/loc>/i)?.[1];
        if (!issue || issue === '..') continue;
        const key = id + '/' + issue;
        chapters.set(key, { id: key, title: 'Issue #' + issue, url: source + '/comic/' + key, source: 'readcomics' });
      }
    }
  }
  return { listingOnly: !chapters.size, chapters: [...chapters.values()],
    summary: entry?.date ? 'Index updated ' + entry.date : '',
    notice: chapters.size ? '' : 'Read Comics Online could not provide chapters for this title.' };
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
