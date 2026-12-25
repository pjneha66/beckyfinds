import { instagramCaption } from '../instagram-caption.mjs';
import { DurableObject } from 'cloudflare:workers';
import { catalogId, featuredShelves, searchTitles, titleDetails } from './moctale.mjs';
import { artwork } from './artwork.mjs';

const verdicts = ['essential', 'worth', 'mixed', 'pass'];

function json(value, status = 200, maxAge = 0) {
  return Response.json(value, { status, headers: {
    'Cache-Control': maxAge ? 'public, max-age=' + maxAge : 'no-store',
    'X-Content-Type-Options': 'nosniff',
  } });
}

export class TitleTaste extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS tastings (
      voter TEXT PRIMARY KEY,
      verdict TEXT NOT NULL,
      review TEXT NOT NULL,
      updated INTEGER NOT NULL
    )`);
    this.sql.exec('CREATE INDEX IF NOT EXISTS tasting_verdict ON tastings (verdict)');
    this.sql.exec("CREATE INDEX IF NOT EXISTS tasting_reviews ON tastings (updated DESC) WHERE review <> ''");
  }

  async fetch(request) {
    const token = request.headers.get('X-Flockpie-Key') || '';
    if ((token || request.method === 'PUT') && !/^[a-f0-9]{32}$/.test(token)) {
      return json({ error: 'Reload FlockPie to vote.' }, 400);
    }
    const voter = token ? Array.from(new Uint8Array(await crypto.subtle.digest(
      'SHA-256', new TextEncoder().encode(token),
    )), byte => byte.toString(16).padStart(2, '0')).join('') : '';

    if (request.method === 'PUT') {
      let input;
      try {
        const raw = await request.text();
        if (raw.length > 2000) return json({ error: 'The review is too long.' }, 413);
        input = JSON.parse(raw);
      } catch {
        return json({ error: 'Invalid verdict.' }, 400);
      }
      const review = typeof input?.review === 'string' ? input.review.trim() : '';
      if (!verdicts.includes(input?.verdict) || review.length > 400) {
        return json({ error: 'Choose a verdict and keep the review to 400 characters.' }, 400);
      }
      this.sql.exec(`INSERT INTO tastings (voter, verdict, review, updated) VALUES (?, ?, ?, ?)
        ON CONFLICT (voter) DO UPDATE SET verdict = excluded.verdict, review = excluded.review, updated = excluded.updated`,
      voter, input.verdict, review, Date.now());
    }
    const counts = Object.fromEntries(verdicts.map(verdict => [verdict, 0]));
    for (const { verdict, amount } of this.sql.exec('SELECT verdict, COUNT(*) AS amount FROM tastings GROUP BY verdict')) {
      counts[verdict] = amount;
    }
    const reviews = [...this.sql.exec("SELECT verdict, review, updated FROM tastings WHERE review <> '' ORDER BY updated DESC LIMIT 20")];
    const mine = voter ? this.sql.exec('SELECT verdict, review FROM tastings WHERE voter = ?', voter).toArray()[0] ?? null : null;
    return json({ counts, reviews, mine });
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/instagram-caption') return instagramCaption(request, env.AI);
    const taste = url.pathname.match(/^\/api\/taste\/([^/]+)$/);
    if (taste) {
      let id;
      try { id = decodeURIComponent(taste[1]); } catch { return json({ error: 'Invalid title.' }, 400); }
      if (!catalogId.test(id)) return json({ error: 'Invalid title.' }, 400);
      if (!['GET', 'PUT'].includes(request.method)) return json({ error: 'Method not allowed.' }, 405);
      if (request.method === 'PUT' && request.headers.get('Origin') !== url.origin) {
        return json({ error: 'Open the title in FlockPie to vote.' }, 403);
      }
      return env.TASTES.getByName(id).fetch(request);
    }
    if (request.method !== 'GET') return json({ error: 'Method not allowed.' }, 405);
    try {
      if (url.pathname === '/api/art') return artwork(url.searchParams);
      if (url.pathname === '/api/search') {
        const query = url.searchParams.get('q')?.trim() || '';
        if (query.length < 2 || query.length > 100) return json({ error: 'Enter 2–100 characters.' }, 400);
        return json({ items: await searchTitles(query) }, 200, 120);
      }
      if (url.pathname === '/api/catalog') return json(await featuredShelves(), 200, 300);
      const detail = url.pathname.match(/^\/api\/title\/(movie|series)\/([^/]+)$/);
      if (detail) {
        const [, type, rawId] = detail;
        let id;
        try { id = decodeURIComponent(rawId); } catch { return json({ error: 'Invalid title.' }, 400); }
        if (!catalogId.test(id)) return json({ error: 'Invalid title.' }, 400);
        const item = await titleDetails(type, id);
        return item ? json({ item }, 200, 300) : json({ error: 'Title unavailable.' }, 404);
      }
      return json({ error: 'Not found.' }, 404);
    } catch {
      return json({ error: 'The movie catalog is unavailable. Try again shortly.' }, 502);
    }
  },
};
