import { test } from 'node:test';
import assert from 'node:assert/strict';
import { batPages, westernDetail, westernCatalog } from '../western.mjs';
import { readComicsDetail, readComicsPages } from '../read-comics-online.mjs';

test('Read Comics uses direct title and chapter URLs, keeps only selected series pages', async () => {
  const detail = await readComicsDetail('example', async url => {
    assert.equal(url, 'https://readcomicsonline.ru/comic/example');
    return '<a href="/comic/other/1">Other</a><a href="/comic/example/2">Read Latest</a><a href="/comic/example/2">#2</a>';
  });
  assert.deepEqual(detail.chapters.map(c => c.id), ['example/2']);
  const pages = await readComicsPages('example/2', async url => {
    assert.equal(url, 'https://readcomicsonline.ru/comic/example/2');
    return '<img src="/uploads/manga/example/cover/1.jpg"><img src="/uploads/manga/other/2/1.jpg"><img src="blank" data-src="/uploads/manga/example/2/1.jpg">';
  });
  assert.deepEqual(pages.regular, ['/api/image?url=' + encodeURIComponent('https://cdn.readcomicsonline.ru/uploads/manga/example/2/1.jpg')]);
});

test('BatCave opens direct reader links with same-site images and rejects external links', async () => {
  const detail = await westernDetail('batcave', new URL('https://batcave.biz/1-test.html'), async () =>
    '<a href="/reader/123/4">#4</a><a href="https://example.org/reader/1/4">Other</a>');
  assert.deepEqual(detail.chapters.map(c => c.id), ['/reader/123/4']);
  const pages = await batPages('/reader/123/4', async url => {
    assert.equal(url.href, 'https://batcave.biz/reader/123/4');
    return '<img src="/uploads/4/1.jpg"><img src="https://example.org/uploads/4/1.jpg"><img data-src="/uploads/4/1.jpg">';
  });
  assert.deepEqual(pages.regular, ['/api/image?url=' + encodeURIComponent('https://batcave.biz/uploads/4/1.jpg')]);
  assert.equal(await batPages('/reader/123/../4', assert.fail), null);
});

test('blocked sources never supply unrelated chapters and BatCave retains the search', async () => {
  const blocked = async () => { throw new Error('403'); };
  assert.deepEqual((await readComicsDetail('example', blocked, blocked)).chapters, []);
  assert.deepEqual((await westernDetail('batcave', new URL('https://batcave.biz/1-test.html'), blocked)).chapters, []);
  const urls = [];
  const result = await westernCatalog('batcave', 'example', 1, async url => {
    urls.push(url.href);
    return blocked();
  });
  assert.deepEqual(urls, ['https://batcave.biz/index.php?do=search&subaction=search&story=example']);
  assert.equal(result.sourceUrl, urls[0]);
  assert.deepEqual(result.items, []);
});

test('direct issue links come from the selected series in both chapter sitemaps', async () => {
  const detail = await readComicsDetail('example', async () => '', async name =>
    '<loc>https://readcomicsonline.ru/comic/other/3</loc><loc>https://readcomicsonline.ru/comic/example/' + name.at(-1) + '</loc>');
  assert.deepEqual(detail.chapters.map(c => c.id), ['example/2', 'example/1']);
});
