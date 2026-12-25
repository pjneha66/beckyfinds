import { expect, test } from '@playwright/test';

test('390px zero horizontal overflow and direct Open CBZ button', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/', { waitUntil: 'networkidle' });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(overflow).toBe(false);
  await expect(page.getByRole('button', { name: 'Open CBZ' })).toBeVisible();
});

test('Archive catalog cover returns 200 and real issue loads reader pages', async ({ request }) => {
  const cat = await request.get('/api/catalog?source=archive');
  expect(cat.status()).toBe(200);
  const data = await cat.json();
  expect(data.items.length).toBeGreaterThan(0);

  const first = data.items[0];
  const coverRes = await request.get(first.cover);
  expect(coverRes.status()).toBe(200);
  expect(coverRes.headers()['content-type']).toMatch(/^image\//);

  const pagesRes = await request.get(
    `/api/pages?source=archive&id=${encodeURIComponent(first.id)}`
  );
  expect(pagesRes.status()).toBe(200);
  const pagesData = await pagesRes.json();
  expect(pagesData.regular.length).toBeGreaterThan(0);
});

test('Pepper&Carrot reader opens with tap-zone navigation and 1-row footer', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.locator('#source').selectOption('peppercarrot');
  await page.locator('#catalog-grid .card').first().click();
  await page.locator('#title-detail .chapter-list button').first().click();

  const reader = page.locator('#reader');
  await expect(reader).toBeVisible();
  await expect(page.locator('#reader-pages img')).toBeVisible({ timeout: 15_000 });

  // Tap right zone (x = 340, y = 400) to advance from page 1 -> 2
  const pageSelect = page.locator('#reader-page');
  await expect(pageSelect).toHaveValue('0');
  await page.mouse.click(340, 400);
  await expect(pageSelect).toHaveValue('1');

  // Tap center zone (x = 195, y = 400) to toggle chrome-hidden
  await page.mouse.click(195, 400);
  await expect(reader).toHaveClass(/chrome-hidden/);
});

test('offline app shell loads after context.setOffline(true) with Open CBZ visible', async ({
  context,
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.evaluate(async () => {
    if ('serviceWorker' in navigator) {
      await navigator.serviceWorker.ready;
    }
  });
  await page.reload({ waitUntil: 'networkidle' });

  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('button', { name: 'Open CBZ' })).toBeVisible();
  await context.setOffline(false);
});

test('source order and blocked titles stay on the chosen site', async ({ page }) => {
  const requests = [];
  await page.route('**/api/catalog?*', route => {
    const source = new URL(route.request().url()).searchParams.get('source');
    requests.push(source);
    const data = source === 'batcave' ? { items: [], notice: 'Blocked', sourceUrl: 'https://batcave.biz/' } :
      { items: [{ source, title: 'Example', id: 'example', key: source, provider: source, url: 'https://readcomicsonline.ru/comic/example' }] };
    return route.fulfill({ json: data });
  });
  await page.route('**/api/title?*', route => route.fulfill({ json: { chapters: [], listingOnly: true, notice: 'Unavailable.' } }));
  await page.goto('/');
  expect(await page.locator('#source option').evaluateAll(opts => opts.slice(0,3).map(o => o.value))).toEqual(['getcomics','readcomics','batcave']);
  await expect(page.locator('#catalog-grid .card')).toHaveCount(1);
  await page.selectOption('#source', 'batcave');
  await expect(page.locator('#catalog-status a')).toHaveJSProperty('target', '');
  await expect(page.locator('#catalog-status a')).toHaveAttribute('href','https://batcave.biz/');
  await expect(page.locator('#catalog-grid .card, #spotlight .card')).toHaveCount(0);
  await page.selectOption('#source', 'readcomics');
  await page.locator('#catalog-grid .card').first().click();
  await expect(page.locator('.chapter-status')).toHaveText('Unavailable.');
  await expect(page.locator('.detail-actions a')).toHaveJSProperty('target', '');
  await expect(page.locator('.detail-actions a')).toHaveAttribute('href','https://readcomicsonline.ru/comic/example');
  expect(requests).toEqual(['getcomics','batcave','readcomics']);
});

test('GetComics CBR and offline shelf use the same two-page reader', async ({ page, context }) => {
  const { readFile } = await import('node:fs/promises');
  const file = await readFile(new URL('./two-pages.cbr', import.meta.url));
  await page.route('**/api/issue?*', route => {
    const [start, end] = route.request().headers().range.slice(6).split('-').map(Number);
    return route.fulfill({ status: 206, body: file.subarray(start, end + 1),
      headers: { 'Content-Range': `bytes ${start}-${end}/${file.length}` } });
  });
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    const { openReader } = await import('./reader.js?v=10');
    await openReader({ title: 'Test' }, { source: 'getcomics', id: '/marvel/test/', title: 'CBR' }, 0, () => {});
  });
  await expect(page.locator('#reader-page option')).toHaveCount(2);
  await expect(page.locator('#reader-pages img')).toBeVisible();
  await page.click('#next-page');
  await expect(page.locator('#reader-page')).toHaveValue('1');
  await expect(page.locator('#reader-pages img')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect.poll(() => page.workers().length).toBe(0);
  await context.setOffline(true);
  await page.reload();
  await page.setInputFiles('#shelf-cbz-input', { name: 'sample.cbr', mimeType: 'application/vnd.rar', buffer: file });
  await expect(page.locator('#reader-pages img')).toBeVisible();
});

test('270 MiB indexed CBR opens and preloads the next page without downloading padding', async ({ page }) => {
  const { readFile } = await import('node:fs/promises');
  // RAR5 with two tiny PNGs and a stored pad.bin, omitting its 270 MiB of zeros.
  const head = await readFile(new URL('./large-head.bin', import.meta.url));
  const tail = await readFile(new URL('./large-tail.bin', import.meta.url));
  const offset = head.length + 270 * 1024 ** 2;
  const requests = [];
  await page.route('**/api/issue?*', route => {
    const [start, end] = route.request().headers().range.slice(6).split('-').map(Number);
    requests.push([start, end]);
    if (end - start > 512) return route.abort();
    const body = start >= offset ? tail.subarray(start - offset, end - offset + 1) :
      Buffer.concat([head, Buffer.alloc(512)]).subarray(start, end + 1);
    return route.fulfill({ status: 206, body,
      headers: { 'Content-Range': `bytes ${start}-${end}/${offset + tail.length}` } });
  });
  await page.goto('/');
  await page.evaluate(async () => {
    const { openReader } = await import('./reader.js?v=10');
    await openReader({ title: 'Large' }, { source: 'getcomics', id: '/marvel/test/', title: 'CBR' }, 0, () => {});
  });
  await expect(page.locator('#reader-pages img')).toBeVisible();
  await expect.poll(() => requests.length).toBe(2);
  await page.click('#next-page');
  await expect(page.locator('#reader-pages img')).toBeVisible();
  expect(requests).toHaveLength(2);
});

test('legacy CBR opens before the next header arrives and skips non-image data', async ({ page }) => {
  const { readFile } = await import('node:fs/promises');
  const file = await readFile(new URL('./two-pages.cbr', import.meta.url));
  const firstEnd = 20 + file.readUInt16LE(25) + file.readUInt32LE(27);
  const padding = Buffer.from(file.subarray(20, 20 + file.readUInt16LE(25)));
  padding.write('10.bin', 32);
  padding.writeUInt32LE(1024 ** 2, 7);
  padding.writeUInt32LE(1024 ** 2, 11);
  const offset = firstEnd + padding.length + 1024 ** 2;
  const head = Buffer.concat([file.subarray(0, firstEnd), padding, Buffer.alloc(512)]);
  const tail = file.subarray(firstEnd);
  const ranges = [];
  let release;
  const delayed = new Promise(resolve => { release = resolve; });
  await page.route('**/api/issue?*', async route => {
    const [start, end] = route.request().headers().range.slice(6).split('-').map(Number);
    ranges.push([start, end]);
    if (start >= offset) await delayed;
    const body = start >= offset ? tail.subarray(start - offset, end - offset + 1) : head.subarray(start, end + 1);
    return route.fulfill({ status: 206, body,
      headers: { 'Content-Range': `bytes ${start}-${end}/${offset + tail.length}` } });
  });
  await page.goto('/');
  await page.evaluate(async () => {
    const { openReader } = await import('./reader.js?v=10');
    void openReader({ title: 'Legacy' }, { source: 'getcomics', id: '/test/legacy/', title: 'CBR' }, 0, () => {});
  });
  try {
    await expect(page.locator('#reader-pages img')).toBeVisible();
    await expect(page.locator('#reader-page option')).toHaveCount(1);
  } finally { release(); }
  await expect(page.locator('#reader-page option')).toHaveCount(2);
  await page.click('#next-page');
  await expect(page.locator('#reader-pages img')).toBeVisible();
  expect(ranges.every(([start, end]) => end < 512 || start >= offset)).toBe(true);
});

test('Read in app loads the selected issue, and blocked BatCave links allow local pages', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const item = { source: 'readcomics', key: 'readcomics:example', id: 'example', title: 'Example', provider: 'Read Comics Online', url: 'https://readcomicsonline.ru/comic/example' };
  const chapter = { source: item.source, title: 'Issue #1', id: 'example/1', url: item.url + '/1' };
  await page.route('**/api/catalog?*', route => route.fulfill({ json: { items: route.request().url().includes('source=readcomics') ? [item] : [] } }));
  await page.route('**/api/title?*', route => route.fulfill({ json: { chapters: [chapter] } }));
  const requests = [];
  await page.route('**/api/pages?*', route => {
    const params = new URL(route.request().url()).searchParams;
    requests.push([params.get('source'), params.get('id')]);
    return params.get('source') === 'batcave' ? route.fulfill({ status: 404, json: { error: 'Blocked' } }) :
      route.fulfill({ json: { regular: ['/icon-192.png'], saver: [] } });
  });
  await page.goto('/');
  await page.selectOption('#source', 'readcomics');
  await page.locator('#catalog-grid .card').click();
  await page.getByRole('button', { name: 'Read Issue #1', exact: true }).click();
  await expect(page.locator('#reader-pages img')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.selectOption('#source', 'batcave');
  await page.fill('#query', 'https://batcave.biz/reader/123/4');
  await page.press('#query', 'Enter');
  const chooser = page.waitForEvent('filechooser');
  await page.locator('#reader-status button').first().click();
  await (await chooser).setFiles(['public/icon-512.png', 'public/icon-192.png']);
  await expect(page.locator('#reader-page option')).toHaveCount(2);
  await expect.poll(() => page.locator('#reader-pages img').first().evaluate(img => img.naturalWidth)).toBe(192);
  expect(requests).toEqual([['readcomics','example/1'], ['batcave','/reader/123/4']]);
  expect(new URL(page.url()).pathname).toBe('/');
});

test('Android reader opens the selected source directly in the current view', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'userAgent', { value: 'Android; wv)' }));
  const item = { source: 'readcomics', key: 'readcomics:example', id: 'example', title: 'Example', provider: 'Read Comics Online', url: 'https://readcomicsonline.ru/comic/example' };
  const chapter = { source: item.source, title: 'Issue #1', id: 'example/1', url: item.url + '/1' };
  await page.route('**/api/catalog?*', route => route.fulfill({ json: route.request().url().includes('source=batcave')
    ? { items: [], sourceUrl: 'https://batcave.biz/' } : { items: [item] } }));
  await page.route('**/api/title?*', route => route.fulfill({ json: { chapters: [chapter] } }));
  for (const url of [chapter.url, 'https://readcomicsonline.ru/', 'https://batcave.biz/', 'https://batcave.biz/reader/123/4']) {
    await page.route(url, route => route.fulfill({ body: 'Reader' }));
  }
  await page.goto('/?androidReader=1');
  await page.selectOption('#source', 'readcomics');
  await expect(page.getByRole('button', { name: 'Open Read Comics Online in app' })).toBeVisible();
  await page.locator('#catalog-grid .card').click();
  await page.getByRole('button', { name: 'Read in app', exact: true }).click();
  await expect(page).toHaveURL(chapter.url);
  await page.goto('/?androidReader=1');
  await page.selectOption('#source', 'readcomics');
  await page.getByRole('button', { name: 'Open Read Comics Online in app' }).click();
  await expect(page).toHaveURL('https://readcomicsonline.ru/');
  await page.goto('/?androidReader=1');
  await page.selectOption('#source', 'batcave');
  await page.getByRole('button', { name: 'Read BatCave in app' }).click();
  await expect(page).toHaveURL('https://batcave.biz/');
  await page.goto('/?androidReader=1');
  await page.selectOption('#source', 'batcave');
  await page.fill('#query', 'https://batcave.biz/reader/123/4');
  await page.press('#query', 'Enter');
  await expect(page).toHaveURL('https://batcave.biz/reader/123/4');
});

test('BatCave opens an allowed catalog, listing and page directly after Worker denial', async ({ page }) => {
  const headers = { 'Access-Control-Allow-Origin': '*' };
  await page.route('**/api/catalog?*', route => route.fulfill({ json: route.request().url().includes('source=batcave')
    ? { items: [], denied: true, sourceUrl: 'https://batcave.biz/' } : { items: [] } }));
  await page.route('**/api/title?*', route => route.fulfill({ json: { chapters: [] } }));
  await page.route('**/api/pages?*', route => route.fulfill({ status: 403, json: { error: 'Denied' } }));
  await page.route('https://batcave.biz/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/uploads/page.png') return route.fulfill({ headers, path: 'public/icon-192.png' });
    const body = { '/': '<a href="/1-example.html">Example</a>', '/1-example.html': '<a href="/reader/123/4">Issue 4</a>',
      '/reader/123/4': '<img src="/uploads/page.png">' }[path];
    return route.fulfill({ headers, contentType: 'text/html', body });
  });
  await page.goto('/');
  await page.selectOption('#source', 'batcave');
  await page.locator('#catalog-grid .card').click();
  await page.getByRole('button', { name: 'Read in app', exact: true }).click();
  await expect.poll(() => page.locator('#reader-pages img').first().evaluate(img => img.naturalWidth)).toBe(192);
  await expect(page).toHaveURL('/');
});

test('Read Comics Online stays on site through denial and a permitted retry', async ({ page }) => {
  await page.route('**/api/catalog?*', route => route.fulfill({ json: { items: [] } }));
  await page.route('**/api/pages?*', route => route.fulfill({ status: 403, json: { error: 'Denied (403)' } }));
  const headers = { 'Access-Control-Allow-Origin': '*' };
  let attempts = 0;
  await page.route('https://readcomicsonline.ru/comic/example/1', route => ++attempts === 1
    ? route.fulfill({ status: 403, body: 'Blocked' })
    : route.fulfill({ headers, contentType: 'text/html', body: '<img src="/uploads/manga/example/1/page.png">' }));
  await page.route('https://cdn.readcomicsonline.ru/uploads/manga/example/1/page.png', route => route.fulfill({ headers, path: 'public/icon-192.png' }));
  await page.goto('/');
  await page.selectOption('#source', 'readcomics');
  await page.fill('#query', 'https://readcomicsonline.ru/comic/example/1');
  await page.press('#query', 'Enter');
  await expect(page.locator('#reader-status')).toContainText('Denied (403)');
  await page.getByRole('button', { name: 'Retry issue' }).click();
  await expect(page.locator('#reader-pages img')).toBeVisible();
  await expect(page).toHaveURL('/');
});

test('mobile Live View launches the selected issue and disconnects', async ({ page }) => {
  await page.setViewportSize({width:390,height:815});
  const issue = 'https://readcomicsonline.ru/comic/example/1';
  const item = {source:'readcomics',id:'example',title:'Example',provider:'Read Comics Online',url:issue.slice(0,-2)};
  await page.route('**/api/catalog?*', route => route.fulfill({json:{items:[item]}}));
  await page.route('**/api/title?*', route => route.fulfill({json:{chapters:[{source:item.source,id:'example/1',title:'Issue #1',url:issue}]}}));
  await page.route('https://live.browser.run/**', route => route.fulfill({body:'Test browser'}));
  let closed = false;
  await page.route('**/api/live', route => {
    const body = route.request().postDataJSON();
    if (body.close) {
      closed = true;
      return route.fulfill({json:{closed:true}});
    }
    expect(body.url).toBe(issue);
    expect(route.request().headers()['x-live-code']).toBeUndefined();
    return route.fulfill({json:{session:'test',link:'https://live.browser.run/ui/view?mode=tab&wss=live.browser.run/api/devtools/browser/test/page/a?jwt=test'}});
  });
  await page.goto('/');
  await page.selectOption('#source','readcomics');
  await expect(page.locator('#live-launch')).toBeVisible();
  await page.locator('#catalog-grid .card').first().click();
  await page.getByRole('button',{name:'Live View',exact:true}).click();
  await expect(page.locator('#code')).toHaveCount(0);
  await expect(page.locator('iframe')).toBeVisible();
  await expect(page.locator('nav')).toBeHidden();
  expect((await page.locator('iframe').boundingBox()).width).toBeCloseTo(390,0);
  await page.locator('#zoom').click();
  expect((await page.locator('iframe').boundingBox()).width).toBe(900);
  await page.locator('#zoom').click();
  await page.locator('#end').click();
  await expect(page).toHaveURL('/live');
  expect(closed).toBe(true);
});

for (const issue of ['https://readcomicsonline.ru/comic/example/1', 'https://batcave.biz/reader/example/1']) {
  test('Live View stays open during manual verification on ' + new URL(issue).hostname, async ({page}) => {
    await page.clock.install();
    let checks = 0, closes = 0, launches = 0;
    await page.route('https://live.browser.run/**', route => route.fulfill({body:'Verifying you are human'}));
    await page.route('**/api/live', route => {
      const body = route.request().postDataJSON();
      if (body.check) {
        checks++;
        return route.fulfill({json:{state:'verifying'}});
      }
      if (body.close) return route.fulfill({json:{closed:++closes}});
      launches++;
      return route.fulfill({json:{session:'test',link:'https://live.browser.run/ui/view?wss=live.browser.run/api/devtools/browser/test/page/a?jwt=test'}});
    });
    await page.goto('/live?url=' + encodeURIComponent(issue));
    await page.locator('#launch button').click();
    await expect(page.locator('iframe')).toBeVisible();
    await page.clock.runFor(90000);
    await expect(page.locator('iframe')).toBeVisible();
    await expect(page.locator('#site')).toHaveValue(issue);
    expect([launches,checks,closes]).toEqual([1,0,0]);
    await page.locator('#end').click();
    await expect.poll(() => closes).toBe(1);
  });
}

test('Live View shows on-device links for both Read Comics Online and BatCave', async ({ page }) => {
  await page.goto('/live');
  const deviceLink = page.locator('#device a');
  await expect(deviceLink).toBeVisible();
  await expect(deviceLink).toHaveText('Open Read Comics Online on this device');
  await expect(deviceLink).toHaveAttribute('href', 'https://readcomicsonline.ru/');
  await page.selectOption('#site', 'https://batcave.biz/');
  await expect(deviceLink).toHaveText('Open BatCave on this device');
  await expect(deviceLink).toHaveAttribute('href', 'https://batcave.biz/');
});
