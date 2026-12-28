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

test('only bounded comic archive ranges from the issue host are streamed', async () => {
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
  assert.equal((await issueRange(new URL('wrapped/', listing), 'bytes=0-3', page, mock('https://one.comicfiles.ru/file.zip'))).status, 206);
  for (const target of ['https://other.example/file.cbz','https://fs3.comicfiles.ru/pack.exe']) {
    assert.equal((await issueRange(new URL(target.includes('exe') ? 'pack/' : 'other/', listing), 'bytes=0-3', page, mock(target))).status, 415);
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

test('all 501 Secret Wars selections have direct GetComics listings', async () => {
  const { secretWars, issueCover, getComicsListing } = await import('../public/secret-wars.js');
  const issues = Object.values(secretWars).flat();
  assert.equal(issues.length, 501);
  assert.equal(new Set(issues).size, 501);
  assert.equal(new Set(issues.map(issueCover)).size, 501);
  for (const title of issues) {
    assert.equal(new URL(issueCover(title)).hostname, 'static.wikia.nocookie.net', title);
    const { slug } = getComicsListing(title);
    assert.match(slug, /^[a-z0-9-]+$/, title);
    assert.ok(westernUrl('/marvel/' + slug + '/', 'getcomics'), title);
  }
  assert.equal(getComicsListing('Secret Wars #9').slug, 'secret-wars-9');
  assert.notEqual(getComicsListing('Avengers #241').slug, getComicsListing('Avengers #41').slug);
});

test('Secret Wars matches the selected edition, not other volumes or whole collections', async () => {
  const { matchesIssue } = await import('../public/cbz.js');
  const { secretWars, issueEdition } = await import('../public/secret-wars.js');
  for (const issue of Object.values(secretWars).flat()) {
    const chapter = { issue, ...issueEdition(issue) };
    const [title, number] = issue.replace('1/2', '½').split(' #');
    assert.ok(matchesIssue(title + ' v' + chapter.volume + ' ' + number + '.cbz', chapter), issue);
    assert.ok(!matchesIssue(title + ' v99 ' + number + '.cbz', chapter), issue);
    assert.ok(!matchesIssue(title + ' 9999.cbz', chapter), issue);
    assert.ok(!matchesIssue(title + ' ' + number + ' (1999).cbz', chapter), issue);
  }
  const chapter = { issue: 'Secret Wars #9', ...issueEdition('Secret Wars #9') };
  assert.ok(matchesIssue('Secret Wars 009 (2016) GetComics.INFO.cbz', chapter));
  assert.ok(!matchesIssue('Secret Wars 009-012.cbz', chapter));
  assert.ok(!matchesIssue('Secret Wars II 009.cbz', chapter));
});

test('Secret Wars selects event issues and skips standalone covers', async () => {
  const { matchesIssue } = await import('../public/cbz.js');
  const chapter = { issue: 'New Avengers #13', years: [2014] };
  assert.ok(matchesIssue('New Avengers 013.INH (2014).cbr', chapter));
  assert.ok(!matchesIssue('Variant Covers/New Avengers 013.INH (2014).cbz', chapter));
  assert.ok(!matchesIssue('New Avengers 013 (2014) (Cover ONLY).cbz', chapter));
  assert.ok(matchesIssue('Avengers 024.NOW (2014).cbr', { issue: 'Avengers #24' }));
});

test('The Thing uses numbered main archives, skipping mirrors and extras', async () => {
  const { issueEdition } = await import('../public/secret-wars.js');
  const url = westernUrl('/marvel/the-thing-vol-1-2-extras/', 'getcomics');
  const html = [1,2,3].map(i => '<a href="https://getcomics.org/dls/' + i + '"><span>Main Server</span></a>' +
    '<a href="https://getcomics.org/dls/other">Mega</a>').join('') + await page();
  for (const [i, title] of ['Thing #12','Thing #13','The Thing #30'].entries()) {
    const part = issueEdition(title).archivePart;
    assert.equal(part, i + 1);
    const res = await issueRange(url, 'bytes=0-3', async () => html, async target => {
      if (typeof target === 'string') {
        assert.equal(target, 'https://getcomics.org/dls/' + part);
        return Response.redirect('https://twlv.comicfiles.ru/test.zip');
      }
      return new Response('test', { status: 206, headers: { 'Content-Range': 'bytes 0-3/100' } });
    }, part);
    assert.equal(res.status, 206);
  }
});

test('Secret Wars II checks the issue number after the archive reading order prefix', async () => {
  const { matchesIssue } = await import('../public/cbz.js');
  const { issueEdition, getComicsListing } = await import('../public/secret-wars.js');
  const issue = 'Fantastic Four #285';
  const chapter = { issue, ...issueEdition(issue) };
  assert.equal(chapter.archivePart, 2);
  assert.equal(getComicsListing(issue).slug, 'secret-wars-ii-story-arc-1985-1997');
  assert.ok(matchesIssue('013 Fantastic Four 285 (1985) (Digital).cbr', chapter));
  assert.ok(!matchesIssue('285 Fantastic Four 013 (1985).cbr', chapter));
});

test('archive subtitles and issue counts preserve the year check', async () => {
  const { issueEdition } = await import('../public/secret-wars.js');
  const { matchesIssue } = await import('../public/cbz.js');
  const issue = 'Ultimate Fallout #2';
  assert.ok(matchesIssue('Ultimate Fallout - Spider-Man No more 02 (2011).cbz', { issue, ...issueEdition(issue) }));
  const chapter = { issue: 'Infinity #1', years: [2013] };
  assert.ok(matchesIssue('Infinity 01 (of 6) (2013).cbr', chapter));
  assert.ok(!matchesIssue('Infinity 01 (of 6) (2019).cbr', chapter));
});

test('ordered crossover entries and fractional issues keep their exact numbers', async () => {
  const { matchesIssue } = await import('../public/cbz.js');
  const issue = { issue: 'Original Sin #3', years: [2014] };
  assert.ok(matchesIssue('005 - Original Sin 03 (of 08) (2014).cbr', issue));
  assert.ok(!matchesIssue('006 - Original Sin 03.1 (2014).cbr', issue));
  assert.ok(matchesIssue('Armor Wars 0.5 (2015).cbz', { issue: 'Armor Wars #1/2' }));
  assert.ok(!matchesIssue('Armor Wars 0.5 (2015).cbz', { issue: 'Armor Wars #1' }));
});

test('named GetComics buttons select the requested archive only', async () => {
  for (const [slug, labels, part, expected] of [
    ['korvac-saga-3-4', ['Korvac Saga #3', 'Korvac Saga #4'], 2, 1],
    ['uncanny-x-men-vol-1-1-544-extras', ['Uncanny X-Men 101-150 - 1 GB', 'Uncanny X-Men 151-200 - 2.2 GB'], 1, 1],
    ['captain-america-001-025-free-download', ['Main Server', 'Mega', 'Main Server'], 2, 2],
    ['thor-vol-1-126-502', ['Download Now', 'Mirror Download'], 1, 1]
  ]) {
    const html = labels.map((label, i) => '<a href="https://getcomics.org/dls/' + i + '">' + label + '</a>').join('');
    const res = await issueRange(westernUrl('/marvel/' + slug + '/', 'getcomics'), 'bytes=0-3', async () => html, async url => {
      assert.equal(url, 'https://getcomics.org/dls/' + expected);
      return new Response(null, { status: 429 });
    }, part);
    assert.equal(res.status, 429);
  }
});

test('classic issues use the right archive range and annual', async () => {
  const { issueEdition, getComicsListing } = await import('../public/secret-wars.js');
  const { matchesIssue } = await import('../public/cbz.js');
  for (const [issue, part] of [['Fantastic Four #265', 6], ['Fantastic Four #318', 7], ['Fantastic Four #351', 8], ['Hulk #294', 3]]) {
    assert.equal(issueEdition(issue).archivePart, part);
  }
  const issue = 'Fantastic Four Annual #23';
  assert.equal(getComicsListing(issue).slug, 'days-of-future-present-story-arc-1990');
  const file = '01 - X-Men - Days of Future Present (Arc+) (1990)_01 - Fantastic Four Annual 023 (1990) (digital).cbz';
  assert.ok(matchesIssue(file, { issue, ...issueEdition(issue) }));
  assert.ok(!matchesIssue(file, { issue: 'Fantastic Four #23' }));
});

test('collected editions stop at the next issue', async () => {
  const { issueEdition } = await import('../public/secret-wars.js');
  for (const number of [240, 242]) {
    const first = issueEdition('Avengers #' + number).pageRange;
    const next = issueEdition('Avengers #' + (number + 1)).pageRange;
    assert.deepEqual(first.slice(0, 2), next.slice(0, 2));
    assert.equal(first[3], next[2]);
    assert.equal(first[3] - first[2], 23);
  }
  assert.deepEqual(issueEdition('Captain America #292').pageRange.slice(2), [276, 300]);
});
