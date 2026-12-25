import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const posterDir = resolve(root, 'public/posters');
mkdirSync(posterDir, { recursive: true });

interface PosterResult {
  workId: string;
  url: string;
  credit: string;
  source: 'tvmaze' | 'wikipedia';
}

const TVMAZE_SHOWS: Array<{ workId: string; showId: number; label: string }> = [
  { workId: 'arrow', showId: 4, label: 'Arrow' },
  { workId: 'the-flash', showId: 13, label: 'The Flash' },
  { workId: 'constantine', showId: 15, label: 'Constantine' },
  { workId: 'vixen', showId: 2752, label: 'Vixen' },
  { workId: 'supergirl', showId: 1850, label: 'Supergirl' },
  { workId: 'legends-of-tomorrow', showId: 1851, label: "DC's Legends of Tomorrow" },
  { workId: 'freedom-fighters-the-ray', showId: 20003, label: 'Freedom Fighters: The Ray' },
  { workId: 'black-lightning', showId: 20683, label: 'Black Lightning' },
  { workId: 'batwoman', showId: 37776, label: 'Batwoman' },
  { workId: 'stargirl', showId: 37809, label: "DC's Stargirl" },
  { workId: 'superman-and-lois', showId: 44751, label: 'Superman & Lois' },
  { workId: 'smallville', showId: 435, label: 'Smallville' },
  { workId: 'the-flash-1990', showId: 528, label: 'The Flash (1990)' },
  { workId: 'birds-of-prey-2002', showId: 480, label: 'Birds of Prey' },
  { workId: 'batman-66', showId: 975, label: 'Batman (1966)' },
];

const WIKIPEDIA_FILMS: Array<{ workId: string; page: string }> = [
  { workId: 'man-of-steel', page: 'Man of Steel (film)' },
  { workId: 'batman-v-superman', page: 'Batman v Superman: Dawn of Justice' },
  { workId: 'suicide-squad-2016', page: 'Suicide Squad (2016 film)' },
  { workId: 'wonder-woman-2017', page: 'Wonder Woman (2017 film)' },
  { workId: 'zack-snyders-justice-league', page: "Zack Snyder's Justice League" },
  { workId: 'aquaman-2018', page: 'Aquaman (film)' },
  { workId: 'shazam-2019', page: 'Shazam! (film)' },
  { workId: 'birds-of-prey-2020', page: 'Birds of Prey (2020 film)' },
  { workId: 'wonder-woman-1984', page: 'Wonder Woman 1984' },
  { workId: 'the-suicide-squad-2021', page: 'The Suicide Squad (film)' },
  { workId: 'black-adam-2022', page: 'Black Adam (film)' },
  { workId: 'shazam-fury-of-the-gods-2023', page: 'Shazam! Fury of the Gods' },
  { workId: 'the-flash-2023', page: 'The Flash (film)' },
  { workId: 'blue-beetle-2023', page: 'Blue Beetle (film)' },
  { workId: 'aquaman-and-the-lost-kingdom-2023', page: 'Aquaman and the Lost Kingdom' },
  { workId: 'green-lantern-2011', page: 'Green Lantern (film)' },
  { workId: 'superman-1978', page: 'Superman (1978 film)' },
  { workId: 'superman-2-1980', page: 'Superman II' },
  { workId: 'superman-returns-2006', page: 'Superman Returns' },
  { workId: 'batman-1989', page: 'Batman (1989 film)' },
  { workId: 'batman-returns-1992', page: 'Batman Returns' },
];

const EXTRA_TVMAZE_QUERIES: Array<{ workId: string; query: string; expectedName: RegExp; year?: string }> = [
  { workId: 'titans', query: 'Titans', expectedName: /titans/i, year: '2018' },
  { workId: 'doom-patrol', query: 'Doom Patrol', expectedName: /doom patrol/i, year: '2019' },
  { workId: 'lucifer', query: 'Lucifer', expectedName: /lucifer/i, year: '2016' },
  { workId: 'peacemaker', query: 'Peacemaker', expectedName: /peacemaker/i, year: '2022' },
  { workId: 'swamp-thing', query: 'Swamp Thing', expectedName: /swamp thing/i, year: '2019' },
  { workId: 'green-hornet', query: 'Green Hornet', expectedName: /green hornet/i },
];

const sleep = (ms: number) => new Promise((resolveSleep) => setTimeout(resolveSleep, ms));
const results: PosterResult[] = [];

function savePoster(workId: string, bytes: ArrayBuffer, contentType: string, extHint: string): string {
  const isPng = contentType.includes('png') || /\.png(\?|$)/i.test(extHint);
  const ext = isPng ? '.png' : '.jpg';
  const filename = `${workId}${ext}`;
  writeFileSync(resolve(posterDir, filename), Buffer.from(bytes));
  return `./posters/${filename}`;
}

async function fetchTvmazeShow(showId: number, label: string, workId: string): Promise<void> {
  const res = await fetch(`https://api.tvmaze.com/shows/${showId}`);
  if (!res.ok) throw new Error(`TVmaze show ${showId} failed: ${res.status}`);
  const show = (await res.json()) as { name: string; image?: { original?: string; medium?: string }; url?: string };
  const imgUrl = show.image?.original ?? show.image?.medium;
  if (!imgUrl) {
    console.warn(`No TVmaze artwork for ${label}`);
    return;
  }
  const img = await fetch(imgUrl);
  if (!img.ok) throw new Error(`Image fetch failed for ${imgUrl}: ${img.status}`);
  const bytes = await img.arrayBuffer();
  const contentType = img.headers.get('content-type') ?? '';
  const url = savePoster(workId, bytes, contentType, extname(new URL(imgUrl).pathname));
  results.push({
    workId,
    url,
    credit: `Artwork via TVmaze — ${show.name}${show.url ? ` (${show.url})` : ''}`,
    source: 'tvmaze',
  });
  console.log(`TVmaze  ${workId} <- ${imgUrl}`);
}

async function fetchWikipediaPoster(page: string, workId: string): Promise<void> {
  const api = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(page.replace(/ /g, '_'))}`;
  const res = await fetch(api, { headers: { 'User-Agent': 'FlockSagaDemo/1.0 (local dev; poster attribution)' } });
  if (!res.ok) throw new Error(`Wikipedia summary failed for ${page}: ${res.status}`);
  const data = (await res.json()) as { thumbnail?: { source?: string }; originalimage?: { source?: string }; title?: string };
  const imgUrlRaw = data.thumbnail?.source ?? data.originalimage?.source;
  if (!imgUrlRaw) {
    console.warn(`No Wikipedia image for ${page}`);
    return;
  }
  const imgUrl = (data.thumbnail?.source ?? data.originalimage?.source ?? '').split('?')[0];
  let img: Response | null = null;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    img = await fetch(imgUrl, {
      headers: {
        'User-Agent': 'FlockSagaDemo/1.0 (https://example.local; poster attribution) curl/8',
        Accept: 'image/avif,image/webp,image/png,image/jpeg,*/*',
        Referer: 'https://en.wikipedia.org/',
      },
    });
    if (img.ok) break;
    if (img.status === 429) {
      await sleep(2500 * (attempt + 1));
      continue;
    }
    break;
  }
  if (!img || !img.ok) throw new Error(`Image fetch failed for ${imgUrl}: ${img?.status}`);
  const bytes = await img.arrayBuffer();
  const contentType = img.headers.get('content-type') ?? '';
  const url = savePoster(workId, bytes, contentType, extname(new URL(imgUrl).pathname));
  results.push({
    workId,
    url,
    credit: `Poster thumbnail via Wikipedia — ${encodeURIComponent(page.replace(/ /g, '_'))} (https://en.wikipedia.org/wiki/${encodeURIComponent(page.replace(/ /g, '_'))})`,
    source: 'wikipedia',
  });
  console.log(`Wiki    ${workId} <- ${data.title ?? page}`);
}

async function main(): Promise<void> {
  const filmsOnly = process.argv.includes('--films-only');
  if (!filmsOnly) {
    for (const show of TVMAZE_SHOWS) {
      try {
        await fetchTvmazeShow(show.showId, show.label, show.workId);
      } catch (error) {
        console.warn(`Failed ${show.workId}:`, (error as Error).message);
      }
      await sleep(150);
    }
    for (const extra of EXTRA_TVMAZE_QUERIES) {
      try {
        const res = await fetch(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(extra.query)}`);
        const list = (await res.json()) as Array<{ show: { id: number; name: string; premiered?: string } }>;
        const match =
          list.find((item) => extra.expectedName.test(item.show.name) && (!extra.year || (item.show.premiered ?? '').startsWith(extra.year))) ??
          list.find((item) => extra.expectedName.test(item.show.name));
        if (!match) {
          console.warn(`No TVmaze match for extra query ${extra.query}`);
          continue;
        }
        await fetchTvmazeShow(match.show.id, match.show.name, extra.workId);
      } catch (error) {
        console.warn(`Failed extra ${extra.workId}:`, (error as Error).message);
      }
      await sleep(200);
    }
  }
  for (const film of WIKIPEDIA_FILMS) {
    try {
      await fetchWikipediaPoster(film.page, film.workId);
    } catch (error) {
      console.warn(`Failed ${film.workId}:`, (error as Error).message);
    }
    await sleep(1400);
  }
  const existingPath = resolve(root, 'src/data/posters.json');
  let existing: Record<string, PosterResult> = {};
  try {
    existing = JSON.parse((await import('node:fs')).readFileSync(existingPath, 'utf8')) as Record<string, PosterResult>;
  } catch {
    existing = {};
  }
  const merged = { ...existing };
  for (const item of results) merged[item.workId] = item;
  writeFileSync(existingPath, JSON.stringify(merged, null, 2));
  console.log(`Saved ${results.length} posters and updated src/data/posters.json`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
