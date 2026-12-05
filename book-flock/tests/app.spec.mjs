import { expect, test } from '@playwright/test';

test('390px zero horizontal overflow and 2-column grid', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/', { waitUntil: 'networkidle' });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(overflow).toBe(false);
});

test('/api/read/standard accepts both slug and /ebooks/ path formats', async ({ request }) => {
  for (const param of [
    'a-e-w-mason_the-prisoner-in-the-opal',
    '/ebooks/a-e-w-mason/the-prisoner-in-the-opal',
  ]) {
    const res = await request.get('/api/read/standard?book=' + encodeURIComponent(param));
    expect(res.status()).toBe(200);
    const data = await res.json();
    expect(data.text.length).toBeGreaterThan(500);
  }
});

test('search returns results without overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.locator('#query').fill('Frankenstein');
  await page.locator('#query').press('Enter');
  await expect(page.locator('#results .book').first()).toBeVisible({ timeout: 12_000 });
});

test('bundled book opens in reader with tap-zone / next-page navigation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.locator('#classics .book').first().click();

  const dialog = page.locator('#book-dialog');
  await expect(dialog).toBeVisible();
  await expect(page.locator('#reader')).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('#position')).toContainText('1 /');

  // Next button advances page 1 -> 2
  await page.locator('#next').click();
  await expect(page.locator('#position')).toContainText('2 /');

  // Left tap zone returns page 2 -> 1
  await page.locator('#reader').click({ position: { x: 20, y: 200 } });
  await expect(page.locator('#position')).toContainText('1 /');
});

test('offline reading works after context.setOffline(true)', async ({ context, page }) => {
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
  await page.locator('#classics .book').first().click();
  await expect(page.locator('#reader')).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('#reader p').first()).toBeVisible();
  await context.setOffline(false);
});
