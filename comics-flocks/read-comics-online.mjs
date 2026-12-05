import index from './read-comics-online-index.json';
import { plainText } from './western.mjs';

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

async function activeIndex() {
  if (Date.now() < expires) return live || saved;
  try {
    const response = await fetch(source + '/sitemap-comics.xml', {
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
      id, key: 'readcomics:' + id, title, cover, source: 'readcomics', provider: 'Read Comics Online',
    })),
    more: page * pageSize < filtered.length,
    notice: (fallback ? 'Showing the saved Read Comics Online index.' : 'Catalog relayed from Read Comics Online.') +
      ' Issue pages are unavailable through the relay.',
  };
}

export async function readComicsDetail(id, fetchRelayedHtml, fallbackChapters = []) {
  const entry = live?.byId.get(id) || savedEntries.find(item => item.id === id);
  if (!entry) return null;
  if (fetchRelayedHtml) {
    try {
      const html = await fetchRelayedHtml(source + '/comic/' + encodeURIComponent(id), source + '/');
      const chapters = [];
      const seen = new Set();
      for (const [, href, label] of html.matchAll(/<a\b[^>]*href="([^"]*\/comic\/[a-z0-9-]+\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)) {
        const u = new URL(href, source);
        const chId = u.pathname.replace(/^\/comic\//, '');
        const chTitle = plainText(label);
        if (!chTitle || /^(?:Read First|Read Latest)$/i.test(chTitle) || seen.has(chId)) continue;
        seen.add(chId);
        chapters.push({ id: chId, title: chTitle, url: u.href, source: 'readcomics' });
      }
      if (chapters.length) {
        return { listingOnly: false, chapters, summary: entry.date ? 'Index updated ' + entry.date : '', notice: '' };
      }
    } catch {
      // Cloudflare challenge on issue page; fall back below
    }
  }
  if (fallbackChapters.length) {
    return {
      listingOnly: false,
      chapters: fallbackChapters,
      summary: (entry.date ? 'Index updated ' + entry.date + ' · ' : '') +
        'Read Comics Online challenged the direct request; showing readable Internet Archive issues (or configure RELAY_URL).',
      notice: 'Read Comics Online challenged the direct request; showing readable fallback issues.',
    };
  }
  return { listingOnly: true, chapters: [], summary: entry.date ? 'Index updated ' + entry.date : '',
    notice: 'Read Comics Online blocks the issue page request without RELAY_URL.' };
}

export async function readComicsPages(id, fetchRelayedHtml, proxyImage) {
  if (!fetchRelayedHtml || !/^[a-z0-9-]+\/[a-z0-9._-]+$/i.test(id || '')) return null;
  const html = await fetchRelayedHtml(source + '/comic/' + id, source + '/');
  const urls = [];
  const seen = new Set();
  for (const [, raw] of html.matchAll(/<img\b[^>]*?(?:data-src|src)=['"]([^'"]+)['"][^>]*>/gi)) {
    const clean = raw.trim();
    if (/cdn\.readcomicsonline\.ru\/uploads\/manga\//i.test(clean) && !/\/cover\//i.test(clean) && !seen.has(clean)) {
      seen.add(clean);
      urls.push(proxyImage(clean));
    }
  }
  return urls.length ? { regular: urls, saver: [] } : null;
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
