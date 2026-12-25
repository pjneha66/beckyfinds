import { getComics, batCave, plainText, westernUrl, card, coverUrl, batCards, batDetail } from './public/sources.mjs';
export { batPages, westernUrl } from './public/sources.mjs';
const weeklyCovers = {
  '/other-comics/2026-11-25-weekly-pack/': '/share/uploads/2026/11/2026.11.25-Weekly-Pack.jpg',
  '/other-comics/2026-11-18-weekly-pack/': '/share/uploads/2026/11/2026.11.18-Weekly-Pack.jpg',
};
export function dedupeGetComics(items) {
  const unique = new Map();
  for (const item of items) {
    const url = new URL(item.url);
    if (url.pathname.startsWith('/news/')) continue;
    const coverPath = Object.hasOwn(weeklyCovers, url.pathname) ? weeklyCovers[url.pathname] : '';
    const candidate = item.cover || !coverPath ? item : card('getcomics', item.title, url, getComics + coverPath);
    const existing = unique.get(item.url);
    if (!existing || (!existing.cover && candidate.cover)) unique.set(item.url, candidate);
  }
  return [...unique.values()].sort((a,b) => Number(/weekly pack/i.test(a.title)) - Number(/weekly pack/i.test(b.title)));
}

function getComicsCards(html) {
  return [...html.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/gi)].flatMap(([, article]) => {
    const heading = article.match(/<h[1-6]\b[^>]*class="[^"]*\bpost-title\b[^"]*"[^>]*>[\s\S]*?<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    const url = westernUrl(heading?.[1], 'getcomics');
    const title = plainText(heading?.[2]);
    if (!url || !title) return [];
    return [card('getcomics', title, url, coverUrl(article.match(/<img\b[^>]*src="([^"]+)"/i)?.[1], 'getcomics'))];
  });
}

export async function westernCatalog(source, query, page, fetchPage) {
  if (source === 'getcomics') {
    const url = new URL(page > 1 ? '/page/' + page + '/' : '/', getComics);
    if (query) url.searchParams.set('s', query);
    const html = await fetchPage(url);
    const items = dedupeGetComics(getComicsCards(html));
    const more = items.length > 0 && /class="[^"]*(?:next\s+page-numbers|pagination-older)/i.test(html);
    return { items, more, notice: !query && items.length ? 'Showing the latest GetComics listings.' : '' };
  }
  if (page > 1) return { items: [], more: false };
  const url = new URL(query ? '/index.php' : '/', batCave);
  if (query) url.search = new URLSearchParams({ do: 'search', subaction: 'search', story: query });
  let denied = false;
  try {
    const items = batCards(await fetchPage(url));
    if (items.length || query) return { items, more: false };
  } catch (error) { denied = error.status === 403; }
  return { items: [], more: false, sourceUrl: url.href, denied,
    notice: denied ? 'BatCave denied catalog access (403). You can still try a direct issue link in search.' : 'BatCave did not return its catalog.' };
}

export async function westernDetail(source, url, fetchPage) {
  if (source === 'batcave') return batDetail(url, fetchPage);
  const html = await fetchPage(url);
  const title = plainText(html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i)?.[1]);
  const published = html.match(/<meta\s+property="article:published_time"\s+content="(\d{4}-\d{2}-\d{2})/i)?.[1];
  const online = html.match(/href=["'](https:\/\/readcomicsonline\.ru\/comic\/[a-z0-9-]+\/[a-z0-9._-]+\/?)["']/i)?.[1];
  const available = !!issueDownload(html);
  return { summary: published ? 'Posted ' + published : title, online,
    chapters: available ? [{ id: url.pathname, source, title: 'Read issue', url: url.href, online }] : [],
    listingOnly: !available, notice: available ? '' : online ? 'Use Read online for this issue.' : 'Open the source listing for available files, or choose a CBZ or CBR from your device.' };
}

function issueDownload(html, part = 1) {
  let order = 0;
  for (const [, href, label] of html.matchAll(/<a\b[^>]*href=["'](https:\/\/getcomics\.org\/dls\/[a-z0-9+/:=%_-]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const button = /^(?:download now\s*[-–:]?\s*)?(?:\(?part\s*#?(\d+)\)?)?$/i.exec(plainText(label));
    if (!button?.[0]) continue;
    order++;
    if (Number(button[1] || order) === part) return href;
  }
}

const issueLinks = new Map();

export async function issueRange(listing, range, fetchPage, fetchFile = fetch, part = 1) {
  if (!Number.isInteger(part) || part < 1 || part > 999) return new Response(null, { status: 416 });
  const match = /^bytes=(\d{1,10})-(\d{1,10})$/.exec(range);
  if (!listing || !match || +match[2] < +match[1] || +match[2] - +match[1] >= 32 * 1024 * 1024) {
    return new Response(null, { status: 416 });
  }
  const key = listing.href + '#' + part;
  const cached = issueLinks.get(key);
  let target = cached?.target;
  if (!target || cached.expires <= Date.now()) {
    const download = issueDownload(await fetchPage(listing), part);
    if (!download) return new Response(null, { status: 404 });
    const redirect = await fetchFile(download, { redirect: 'manual', signal: AbortSignal.timeout(8500) });
    await redirect.body?.cancel();
    if (redirect.status === 429 || redirect.status >= 500) return new Response(null, { status: 503 });
    const location = redirect.headers.get('location');
    target = location && new URL(location, download);
    if (!target || !/^https:\/\/fs\d+\.comicfiles\.ru$/.test(target.origin) || target.username || target.password ||
        !/(?:\.cb[rz]|\.rar|\.r\d{2})$/i.test(target.pathname)) return new Response(null, { status: 415 });
    if (issueLinks.size >= 128) issueLinks.delete(issueLinks.keys().next().value);
    issueLinks.set(key, { target, expires: Date.now() + 300000 });
  }
  const response = await fetchFile(target, { redirect: 'manual', headers: { Range: range, 'Accept-Encoding': 'identity' }, signal: AbortSignal.timeout(30000) });
  const span = response.headers.get('content-range') || '';
  const total = Number(span.split('/')[1]);
  if (response.status !== 206 || !Number.isSafeInteger(total) || total <= +match[1] ||
      span !== 'bytes ' + match[1] + '-' + Math.min(+match[2], total - 1) + '/' + total) {
    issueLinks.delete(key);
    await response.body?.cancel();
    return new Response(null, { status: 502 });
  }
  return new Response(response.body, { status: 206, headers: {
    'Content-Type': 'application/octet-stream', 'Content-Range': span, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store',
  } });
}
