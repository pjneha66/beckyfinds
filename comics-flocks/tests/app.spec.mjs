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

test('BatCave and ReadComics return covers and readable fallback chapters', async ({ request }) => {
  for (const src of ['batcave', 'readcomics']) {
    const cat = await request.get(`/api/catalog?source=${src}`);
    expect(cat.status()).toBe(200);
    const data = await cat.json();
    expect(data.items.length).toBeGreaterThan(0);

    const first = data.items[0];
    expect(first.cover).toBeTruthy();
    const covRes = await request.get(first.cover);
    expect(covRes.status()).toBe(200);
    expect(covRes.headers()['content-type']).toMatch(/^image\//);

    const detailUrl = src === 'batcave'
      ? `/api/title?source=batcave&url=${encodeURIComponent(first.url)}`
      : `/api/title?source=readcomics&id=${encodeURIComponent(first.id)}`;
    const detRes = await request.get(detailUrl);
    expect(detRes.status()).toBe(200);
    const det = await detRes.json();
    expect(det.chapters.length).toBeGreaterThan(0);

    const ch = det.chapters[0];
    const pgRes = await request.get(`/api/pages?source=${ch.source}&id=${encodeURIComponent(ch.id)}`);
    expect(pgRes.status()).toBe(200);
    const pg = await pgRes.json();
    expect(pg.regular.length).toBeGreaterThan(0);
  }
});
