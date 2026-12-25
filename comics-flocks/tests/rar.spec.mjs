import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

// Four generated PNGs compressed with rar -s -qo-, also split with -v15k.
for (const split of [false, true]) test('solid CBR ranges, seek and rewind, split=' + split, async ({ page }) => {
  const ranges = [];
  await page.route('**/api/issue?*', async route => {
    const part = Number(new URL(route.request().url()).searchParams.get('part') || 1);
    const file = await readFile(new URL(split ? './split.part' + part + '.rar' : './solid.rar', import.meta.url));
    const [start, last] = route.request().headers().range.slice(6).split('-').map(Number);
    const end = Math.min(last + 1, file.length);
    ranges.push({ part, start, end });
    await route.fulfill({ status: 206, headers: { 'Content-Range': 'bytes ' + start + '-' + (end - 1) + '/' + file.length },
      body: file.subarray(start, end) });
  });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(async () => {
    window.controller = new AbortController();
    window.issue = await (await import('./cbz.js?v=7')).openIssue('/test/', controller.signal);
  });
  const read = index => page.evaluate(async i => {
    const blob = await issue.page(i);
    const image = await createImageBitmap(blob);
    image.close();
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()))).slice(0, 4);
  }, index);
  expect(await read(0)).toEqual([155,184,169,112]);
  expect(ranges.every(r => r.part === 1 && r.end < 12000)).toBe(true);
  expect(await page.evaluate(async () => {
    while (await issue.advance()) {}
    return issue.length;
  })).toBe(4);
  expect(await read(1)).toEqual([79,22,137,128]);
  expect(await read(3)).toEqual([114,65,25,79]);
  expect(await read(0)).toEqual([155,184,169,112]);
  await page.evaluate(() => controller.abort());
});
