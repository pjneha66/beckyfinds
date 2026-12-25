import assert from 'node:assert/strict';
import { test } from 'node:test';
import { issueRange, westernDetail, westernUrl } from '../western.mjs';

const listing = westernUrl('/marvel/example-1/', 'getcomics');
const page = async () => '<a href="https://getcomics.org/dls/abc"><i></i>DOWNLOAD NOW</a>' +
  '<a href="https://readcomicsonline.ru/comic/example/1">READ ONLINE</a>';

test('GetComics exposes the issue and its exact online alternative', async () => {
  const result = await westernDetail('getcomics', listing, page);
  assert.equal(result.chapters[0].id, listing.pathname);
  assert.equal(result.online, 'https://readcomicsonline.ru/comic/example/1');
  const pack = await westernDetail('getcomics', listing, async () => '<p>Pack</p>');
  assert.equal(pack.chapters.length, 0);
});

test('only bounded CBZ ranges from the issue host are streamed', async () => {
  const mock = destination => async (url, options) => {
    assert.equal(options.redirect, 'manual');
    if (typeof url === 'string') return Response.redirect(destination);
    assert.equal(options.headers.Range, 'bytes=0-3');
    return new Response('test', { status: 206, headers: { 'Content-Range': 'bytes 0-3/100' } });
  };
  const good = mock('https://fs3.comicfiles.ru/example.cbz');
  assert.equal((await issueRange(listing, 'bytes=0-3', page, good)).status, 206);
  const cached = await issueRange(listing, 'bytes=0-3', page, (url, options) => {
    assert.equal(url.href, 'https://fs3.comicfiles.ru/example.cbz');
    return good(url, options);
  });
  assert.equal(cached.status, 206);
  assert.equal((await issueRange(listing, 'bytes=0-33554432', page, good)).status, 416);
  for (const target of ['https://other.example/file.cbz','https://fs3.comicfiles.ru/pack.zip']) {
    assert.equal((await issueRange(new URL(target.includes('zip') ? 'pack/' : 'other/', listing), 'bytes=0-3', page, mock(target))).status, 415);
  }
});

test('GetComics streams CBR from the approved host', async () => {
  const cbr = async () => (await page()).replace('abc', 'rar');
  const result = await issueRange(new URL('rar/', listing), 'bytes=0-3', cbr, async url =>
    typeof url === 'string' ? Response.redirect('https://fs3.comicfiles.ru/example.CBR') :
      new Response('Rar!', { status: 206, headers: { 'Content-Range': 'bytes 0-3/100' } }));
  assert.equal(result.status, 206);
  assert.equal(await result.text(), 'Rar!');
});

test('volumes use numbered listing links and fail closed for missing parts', async () => {
  const url = new URL('parts/', listing);
  const links = async () => '<a href="https://getcomics.org/dls/b">Download Now - Part 02</a>' +
    '<a href="https://getcomics.org/dls/a">Part 01</a>';
  const file = async target => {
    if (typeof target === 'string') {
      assert.equal(target, 'https://getcomics.org/dls/b');
      return Response.redirect('https://fs3.comicfiles.ru/book.part2.rar');
    }
    assert.equal(target.pathname, '/book.part2.rar');
    return new Response('Rar!', { status: 206, headers: { 'Content-Range': 'bytes 0-3/100' } });
  };
  assert.equal((await issueRange(url, 'bytes=0-3', links, file, 2)).status, 206);
  assert.equal((await issueRange(url, 'bytes=0-3', links, file, 3)).status, 404);
  assert.equal((await issueRange(url, 'bytes=0-3', links, file, -1)).status, 416);
});
