import { test, expect } from '@playwright/test';

test.describe('Edit Flocks E2E (390x844)', () => {
  test('1. Initial load: zero console errors, zero overflow, single-row header, zero upload requests', async ({ page }) => {
    const errors = [];
    const uploadRequests = [];

    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('request', (req) => {
      if (['POST', 'PUT', 'PATCH'].includes(req.method())) {
        uploadRequests.push(`${req.method()} ${req.url()}`);
      }
    });

    await page.goto('/', { waitUntil: 'networkidle' });

    const layout = await page.evaluate(() => {
      const header = document.querySelector('.topbar-inner');
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        headerHeight: header ? header.getBoundingClientRect().height : 0,
      };
    });

    expect(layout.scrollWidth).toBeLessThanOrEqual(layout.innerWidth);
    expect(layout.headerHeight).toBeLessThanOrEqual(72);

    await page.getByRole('button', { name: 'Load Sample Photo' }).click();
    await expect(page.locator('#stage-active')).toBeVisible();
    await expect(page.locator('#download-btn')).toBeEnabled();

    expect(uploadRequests).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('2. Crop & Compress to 100 KB target size', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Load Sample Photo' }).click();
    await expect(page.locator('#stage-active')).toBeVisible();

    await page.locator('.chip-btn[data-kb="100"]').click();
    await expect(page.locator('#download-btn')).toBeEnabled();

    const kbText = await page.locator('#export-kb').textContent();
    const kbVal = parseFloat((kbText || '999').replace(/[^0-9.]/g, ''));
    expect(kbVal).toBeGreaterThan(0);
    expect(kbVal).toBeLessThanOrEqual(105);
  });

  test('3. Passport 300 DPI Sheet (India 35x45 + 4x6 = 1800x1200)', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Load Sample Photo' }).click();
    await page.getByRole('button', { name: 'Passport 300 DPI' }).click();

    await page.locator('#passport-preset').selectOption('india');
    await page.locator('#passport-sheet').selectOption('4x6');

    await expect(page.locator('#export-dims')).toContainText('1800 × 1200');
    await expect(page.locator('#download-btn')).toBeEnabled();
  });

  test('4. Screenshot Beautifier renders non-blank output with caption', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Load Sample Photo' }).click();
    await expect(page.locator('#stage-active')).toBeVisible();
    await page.getByRole('button', { name: 'Beautifier' }).click();

    await page.locator('#beautify-caption').fill('Shipped locally');
    await expect(page.locator('#export-dims')).toContainText('996 ×');
    await expect(page.locator('#download-btn')).toBeEnabled();

    const dims = await page.evaluate(() => {
      const c = document.getElementById('after-canvas');
      return c ? { w: c.width, h: c.height } : { w: 0, h: 0 };
    });
    expect(dims.w).toBeGreaterThan(900);
    expect(dims.h).toBeGreaterThan(675);
  });

  test('5. Offline AI drawer + Magic Eraser brush stroke & inpaint', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Offline AI' }).click();
    await expect(page.locator('#offline-ai-modal')).toBeVisible();
    await expect(page.locator('#offline-cache-status')).toContainText(/Not cached|Ready offline/);
    await page.getByRole('button', { name: 'Close Offline AI drawer' }).click();

    await page.getByRole('button', { name: 'Load Sample Photo' }).click();
    await page.getByRole('button', { name: 'Magic Eraser (AI)' }).click();

    const maskBox = await page.locator('#mask-canvas').boundingBox();
    expect(maskBox).not.toBeNull();
    if (maskBox) {
      await page.mouse.move(maskBox.x + maskBox.width * 0.4, maskBox.y + maskBox.height * 0.4);
      await page.mouse.down();
      await page.mouse.move(maskBox.x + maskBox.width * 0.6, maskBox.y + maskBox.height * 0.5);
      await page.mouse.up();
    }

    await page.getByRole('button', { name: 'Erase Masked Area' }).click();
    await expect(page.locator('#download-btn')).toBeEnabled({ timeout: 25_000 });
  });

  test('6. Real AI Background Remove completes with 0 network errors and transparent output', async ({ page }) => {
    const netErrors = [];
    page.on('requestfailed', (req) => netErrors.push(`FAILED ${req.url()} (${req.failure()?.errorText || 'err'})`));
    page.on('response', (res) => {
      if (res.status() >= 400) netErrors.push(`HTTP_${res.status()} ${res.url()}`);
    });

    await page.goto('/', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Load Sample Photo' }).click();
    await expect(page.locator('#stage-active')).toBeVisible();

    await page.getByRole('button', { name: 'BG Remove (AI)' }).click();
    await page.getByRole('button', { name: 'Remove Background On-Device' }).click();

    await expect(page.locator('#ai-progress-bar')).toBeHidden({ timeout: 60_000 });
    await expect(page.locator('#download-btn')).toBeEnabled();
    await expect(page.locator('#toast')).toBeHidden();

    const cornerAlpha = await page.evaluate(() => {
      const c = document.getElementById('after-canvas');
      if (!c) return 255;
      const ctx = c.getContext('2d');
      return ctx ? ctx.getImageData(2, 2, 1, 1).data[3] : 255;
    });

    expect(netErrors).toEqual([]);
    expect(cornerAlpha).toBeLessThan(200);
  });
});

test('downloads and batch actions follow the current tool', async ({ page }) => {
  await page.goto('/');
  await page.click('#load-sample-btn');
  const download = page.locator('#download-btn');
  const batch = page.locator('#apply-batch-btn');
  await expect(download).toBeEnabled();
  await page.click('[data-tool="upscale"]');
  await expect(download).toBeDisabled();
  await expect(batch).toBeDisabled();
  await page.click('#run-upscale-btn');
  await expect(page.locator('#export-dims')).toHaveText('1800 × 1350', { timeout: 25000 });
  await expect(download).toBeEnabled();
  await page.click('[data-tool="magic-eraser"]');
  await expect(download).toBeDisabled();
  await page.click('[data-tool="compress"]');
  await expect(download).toBeEnabled();
  await expect(batch).toBeEnabled();
});

test('eraser follows the visible portrait image', async ({ page }) => {
  await page.goto('/');
  const data = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 200;
    canvas.height = 400;
    return canvas.toDataURL().split(',')[1];
  });
  await page.setInputFiles('#file-input', {
    name: 'portrait.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64')
  });
  await expect(page.locator('#stage-active')).toBeVisible();
  await page.click('[data-tool="magic-eraser"]');
  const mask = await page.locator('#mask-canvas').boundingBox();
  const stage = await page.locator('#before-canvas').boundingBox();
  expect(mask.width / mask.height).toBeCloseTo(0.5, 2);
  expect(mask.height).toBeCloseTo(stage.height, 0);
  expect(mask.x + mask.width / 2).toBeCloseTo(stage.x + stage.width / 2, 0);
});
