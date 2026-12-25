import assert from 'node:assert/strict';
import { test } from 'node:test';
import worker from '../worker.mjs';

const env = { RELAY_URL: 'https://relay.example/reader' };
const request = (path, config = env) => worker.fetch(new Request('https://flocks.example' + path), config);

for (const [source, id, issue, image] of [
  ['readcomics', 'example/2', 'https://readcomicsonline.ru/comic/example/2', 'https://cdn.readcomicsonline.ru/uploads/manga/example/2/1.png'],
  ['batcave', '/reader/123/4', 'https://batcave.biz/reader/123/4', 'https://batcave.biz/uploads/4/1.png'],
]) {
  test(source + ' relays the selected issue and its original image only', async t => {
    const urls = [];
    t.mock.method(globalThis, 'fetch', async (url, options) => {
      assert.equal(url.origin + url.pathname, env.RELAY_URL);
      assert.equal(options.redirect, 'manual');
      const target = url.searchParams.get('url');
      urls.push(target);
      if (target === issue) return new Response('<img src="' + image + '"><img src="https://getcomics.org/other.jpg">', { headers: { 'Content-Type': 'text/html' } });
      assert.equal(target, image);
      return new Response('page', { headers: { 'Content-Type': 'image/png' } });
    });
    const pages = await (await request('/api/pages?' + new URLSearchParams({ source, id }))).json();
    assert.equal(pages.regular.length, 1);
    assert.equal(await (await request(pages.regular[0])).text(), 'page');
    assert.deepEqual(urls, [issue, image]);
  });
}

test('denied relay responses never produce substitute issues', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response('<title>Just a moment...</title>', { headers: { 'Content-Type': 'text/html' } }));
  const response = await request('/api/pages?source=readcomics&id=example/1');
  assert.equal(response.status, 403);
  assert.equal((await response.json()).regular, undefined);
});

test('browser cannot set the relay or send arbitrary URLs through it', async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async url => {
    calls.push(String(url));
    return new Response('', { status: 403 });
  });
  assert.equal((await request('/api/image?url=https://example.org/other.png')).status, 400);
  assert.equal((await request('/api/pages?source=batcave&id=/reader/../admin')).status, 404);
  assert.equal((await request('/api/pages?source=readcomics&id=example/1&RELAY_URL=https://example.org', {})).status, 403);
  assert.deepEqual(calls, ['https://readcomicsonline.ru/comic/example/1']);
});

import relay from '../reader-relay.mjs';
const privateEnv = { READER_RELAY: { fetch: (url, options) => relay.fetch(new Request(url, options)) } };

test('private binding serves both sources and strips cookies', async t => {
  const seen = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    seen.push(url.href);
    assert.deepEqual(Object.keys(options.headers), ['Accept']);
    assert.equal(options.redirect, 'manual');
    const image = options.headers.Accept === 'image/*';
    const src = url.hostname === 'batcave.biz' ? '/uploads/page.jpg' : '/uploads/manga/example/2/page.jpg';
    return new Response(image ? 'page' : '<img src="' + src + '">', { headers: {
      'Content-Type': image ? 'image/jpeg' : 'text/html', 'Set-Cookie': 'test=private',
    } });
  });
  for (const query of ['source=readcomics&id=example/2', 'source=batcave&id=/reader/123/4']) {
    const pages = await (await request('/api/pages?' + query, privateEnv)).json();
    const page = await request(pages.regular[0], privateEnv);
    assert.equal(await page.text(), 'page');
    assert.equal(page.headers.has('Set-Cookie'), false);
  }
  assert.deepEqual(seen, ['https://readcomicsonline.ru/comic/example/2', 'https://cdn.readcomicsonline.ru/uploads/manga/example/2/page.jpg',
    'https://batcave.biz/reader/123/4', 'https://batcave.biz/uploads/page.jpg']);
});

test('private binding rejects unknown targets, redirects and challenges', async t => {
  const send = t.mock.method(globalThis, 'fetch', async () => Response.redirect('https://example.org'));
  for (const url of ['https://example.org/', 'https://batcave.biz/admin', 'http://batcave.biz/', 'https://batcave.biz/uploads/x%2Ftest.png']) {
    assert.equal((await relay.fetch(new Request(url))).status, 400);
  }
  assert.equal(send.mock.callCount(), 0);
  assert.equal((await relay.fetch(new Request('https://batcave.biz/'))).status, 502);
  send.mock.mockImplementation(async () => new Response('challenge', { headers: { 'cf-mitigated': 'challenge' } }));
  const catalog = await (await request('/api/catalog?source=batcave&q=hello', privateEnv)).json();
  assert.equal(catalog.denied, true);
  assert.deepEqual(catalog.items, []);
});
