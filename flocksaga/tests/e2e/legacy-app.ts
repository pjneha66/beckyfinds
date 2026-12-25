import { test, expect, type Page } from '@playwright/test';

const BASE = '/';

async function expectNoOverflow(page: Page) {
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement;
    return doc.scrollWidth - doc.clientWidth;
  });
  expect(overflow, 'page should not overflow horizontally').toBeLessThanOrEqual(2);
}

test.describe('FlockSaga core navigation', () => {
  test('home, franchise overview, explorer tabs and key pages load without console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });

    await page.goto(`${BASE}#/`);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Every universe');
    await expect(page.getByRole('heading', { name: 'Arrowverse' }).first()).toBeVisible();

    await page.goto(`${BASE}#/franchises`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('All franchises');
    await expect(page.getByText('Marvel Cinematic Universe').first()).toBeVisible();

    await page.goto(`${BASE}#/franchise/arrowverse`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Arrowverse');
    await expect(page.getByText('Orders available for this franchise')).toBeVisible();

    await page.goto(`${BASE}#/franchise/arrowverse/explorer`);
    await expect(page.getByRole('heading', { name: /Recommended Watch Order|Complete Multiverse Order/ })).toBeVisible();
    // Every chart tab renders a working view.
    for (const tab of ['Order List', 'EraGrid', 'SeasonMatrix', 'EventChain', 'EarthMatrix', 'CanonTree', 'TimeFracture', 'HeroJourney', 'UniversePulse']) {
      await page.getByRole('tab', { name: tab }).click();
      await expect(page.locator('.chart-header h2')).toBeVisible();
    }
    await page.getByRole('tab', { name: 'Order List' }).click();
    await expect(page.locator('.entry-row').first()).toBeVisible();
    await page.getByRole('tab', { name: 'ChronoRiver' }).click();
    await expect(page.locator('.river-block').first()).toBeVisible();

    await page.goto(`${BASE}#/franchise/arrowverse/multiverse`);
    await expect(page.getByText('EarthMatrix').first()).toBeVisible();
    await page.goto(`${BASE}#/franchise/arrowverse/multiverse?view=orbit`);
    await expect(page.locator('.orbit-shell canvas')).toBeVisible();
    await page.goto(`${BASE}#/franchise/arrowverse/multiverse?view=canon`);
    await expect(page.getByText('CanonTree').first()).toBeVisible();
    await page.goto(`${BASE}#/franchise/arrowverse/multiverse?view=fracture`);
    await expect(page.getByText('Superman & Lois Earth split').first()).toBeVisible();

    await page.goto(`${BASE}#/franchise/arrowverse/crossovers`);
    await expect(page.locator('.event-card').first()).toBeVisible();
    await page.goto(`${BASE}#/franchise/arrowverse/series/arrow`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Arrow');
    await page.goto(`${BASE}#/franchise/arrowverse/series/arrow/season/1`);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('S01');
    await page.goto(`${BASE}#/franchise/arrowverse/series/arrow/season/1/episode/1`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pilot');
    await page.goto(`${BASE}#/franchise/arrowverse/movie/man-of-steel`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Man of Steel');
    await page.goto(`${BASE}#/franchise/arrowverse/character/char-superman`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Superman');
    await page.goto(`${BASE}#/atlas`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Every franchise. One atlas.');
    await page.goto(`${BASE}#/sources`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sources & credits');

    expect(errors).toEqual([]);
  });

  test('audit seed invariants stay intact: no invented episodes and duplicate rows share a canonical record', async ({ page }) => {
    await page.goto(`${BASE}#/sources`);
    await expect(page.locator('.kpi-card').filter({ hasText: 'Episodic rows' }).locator('.kpi-value')).toHaveText('830');
    await expect(page.locator('.kpi-card').filter({ hasText: 'Canonical episodes' }).locator('.kpi-value')).toHaveText('827');
    await expect(page.getByText('Stargirl Season 1 has no episode row for E11.')).toBeVisible();
    await expect(page.getByText('Missing episode title and original air date for Superman & Lois S04E2.')).toBeVisible();
    await page.goto(`${BASE}#/franchise/arrowverse/series/stargirl/season/1`);
    await expect(page.getByText('Duplicate candidate').first()).toBeVisible();
    const episodeRows = page.locator('tbody tr');
    await expect(episodeRows).toHaveCount(12);
    // Stargirl S01E11 is a source gap, not an invented episode.
    await page.goto(`${BASE}#/franchise/arrowverse/series/stargirl/season/1/episode/11`);
    await expect(page.getByText('No source row for this episode')).toBeVisible();
  });
});

test.describe('Progress, order list and watchlist', () => {
  test('guest progress persists, range completion works and watchlist add/remove works', async ({ page }) => {
    await page.goto(`${BASE}#/franchise/arrowverse/series/arrow/season/1/episode/1`);
    await page.getByRole('button', { name: 'Mark watched', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Mark unwatched', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Add to watchlist', exact: true }).click();
    await expect(page.getByRole('button', { name: 'In watchlist', exact: true })).toBeVisible();

    // Reload proves IndexedDB persistence.
    await page.reload();
    await expect(page.getByRole('button', { name: 'Mark unwatched', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'In watchlist', exact: true })).toBeVisible();

    await page.goto(`${BASE}#/progress`);
    await expect(page.getByText('Watched episodes').first()).toBeVisible();
    await expect(page.locator('.kpi-card').filter({ hasText: 'Watched episodes' }).locator('.kpi-value')).toHaveText('1');

    await page.goto(`${BASE}#/watchlist`);
    await expect(page.getByText('Arrow S01E01').first()).toBeVisible();
    await page.getByRole('button', { name: 'Remove Arrow S01E01 from watchlist' }).click();
    await expect(page.getByText('Your watchlist is empty')).toBeVisible();

    // Range completion from ChronoRiver drawer.
    await page.goto(`${BASE}#/franchise/arrowverse/explorer?mode=recommended&chart=chronoriver`);
    const firstArrowBlock = page.locator('.river-block').filter({ hasText: 'S1 E1–23' }).first();
    await firstArrowBlock.click();
    await expect(page.getByRole('dialog', { name: 'Timeline entry details' })).toBeVisible();
    await page.getByRole('button', { name: 'Mark range watched' }).click();
    await expect(page.getByText('23 of 23 episodes watched')).toBeVisible();
    await page.keyboard.press('Escape');

    await page.goto(`${BASE}#/progress`);
    await expect(page.locator('.kpi-card').filter({ hasText: 'Watched episodes' }).locator('.kpi-value')).toHaveText('23');
    await expect(page.getByText('Arrow S01E01 · Pilot').first()).toBeVisible();

    // Export progress JSON.
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Export progress/ }).first().click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/flocksaga-progress-\d{4}-\d{2}-\d{2}\.json/);
  });

  test('global search overlay finds crossover events and focuses them', async ({ page }) => {
    await page.goto(`${BASE}#/`);
    await page.getByRole('button', { name: 'Open global search' }).click();
    const dialog = page.getByRole('dialog', { name: 'Search FlockSaga' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('textbox', { name: 'Search FlockSaga' }).fill('Crisis on Earth-X');
    await expect(dialog.getByText('Crisis on Earth-X').first()).toBeVisible();
    await dialog.getByText('Crisis on Earth-X').first().click();
    await expect(page).toHaveURL(/crossovers\?event=event-crisis-on-earth-x/);
    await expect(page.locator('#event-event-crisis-on-earth-x')).toBeVisible();
    await expect(page.getByText('Focused event:').first()).toBeVisible();

    await page.goto(`${BASE}#/search?q=Pilot`);
    await expect(page.getByText(/results? for/)).toBeVisible();
    await expect(page.getByRole('link', { name: /Arrow S01E01/ }).first()).toBeVisible();
  });
});

test.describe('Custom timelines', () => {
  test('build, add episodes, reorder and mark progress', async ({ page }) => {
    await page.goto(`${BASE}#/custom-timelines`);
    await page.locator('#ct-name').fill('E2E Custom Order');
    await page.locator('#ct-franchise').selectOption({ label: 'Arrowverse' }).catch(async () => {
      await page.locator('#ct-franchise').selectOption({ index: 0 });
    });
    await page.getByRole('button', { name: 'Create timeline' }).click();
    await expect(page.getByRole('button', { name: 'Copy share link' })).toBeVisible();
    await expect(page.locator('#edit-name')).toHaveValue('E2E Custom Order');

    await page.locator('#add-work').selectOption('arrow');
    const episodeSelect = page.locator('#add-episode');
    const options = await episodeSelect.locator('option').allTextContents();
    await episodeSelect.selectOption({ index: 1 });
    await page.getByRole('button', { name: 'Add to timeline' }).click();
    await episodeSelect.selectOption({ index: 2 });
    await page.getByRole('button', { name: 'Add to timeline' }).click();
    await expect(page.getByText('Timeline items (2)')).toBeVisible();
    const firstTitleBefore = await page.locator('[id^="ct-item-"]').first().innerText();
    await page.locator('[id^="ct-item-"]').nth(1).getByRole('button', { name: /Move .* up/ }).click();
    const firstTitleAfter = await page.locator('[id^="ct-item-"]').first().innerText();
    expect(firstTitleAfter).not.toEqual(firstTitleBefore);
    expect(options.length).toBeGreaterThan(2);

    await page.locator('[id^="ct-item-"]').first().getByRole('button', { name: /Mark watched/ }).click();
    await expect(page.getByText(/1 of 2 units watched/)).toBeVisible();
  });
});

test.describe('Admin workflows', () => {
  test('adds a second franchise via CSV import, blocks duplicate import, publishes and renders it without code changes', async ({ page }) => {
    await page.goto(`${BASE}#/admin?tab=franchises`);
    await page.locator('#ff-name').fill('Testverse');
    await page.locator('#ff-short').fill('Testverse');
    await page.locator('#ff-tag').fill('A test franchise created in Admin.');
    await page.locator('#ff-era').fill('Test Eras');
    await page.getByRole('button', { name: 'Create franchise in draft' }).click();
    await expect(page.locator('.admin-list').getByText('Testverse').first()).toBeVisible();

    const csv = [
      'Year,Title,Series/Film,Episode Numbers,Notes',
      'Year One,Test Show Season 1,Series,Ep 1 - 2,Opening arc',
      'Year One,Test Show Season 1,Series,Ep 3,Finale',
      'Year Two,Test Movie,Film,,A film entry',
    ].join('\n');

    await page.goto(`${BASE}#/admin?tab=imports`);
    await page.locator('#imp-franchise').selectOption('testverse');
    const fileInput = page.locator('input[type="file"]').first();
    await fileInput.setInputFiles({ name: 'testverse.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    await expect(page.getByText('Choose sheet and map columns')).toBeVisible();
    await expect(page.locator('#imp-order-name')).toHaveValue(/Testverse|testverse/);
    await page.locator('#imp-order-name').fill('Testverse Curated Order');
    await expect(page.getByText('Test Show Season 1').first()).toBeVisible();
    await page.getByRole('button', { name: 'Commit import to draft' }).click();
    await expect(page.getByText('Import committed to draft').first()).toBeVisible();
    await expect(page.getByText(/Order "Testverse Curated Order" imported/).first()).toBeVisible().catch(async () => {
      await expect(page.getByText('Imported 3 order rows').first()).toBeVisible();
    });

    // Re-upload the identical CSV: duplicate detection must block the commit until overridden.
    await fileInput.setInputFiles({ name: 'testverse.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    await expect(page.getByText('Possible duplicate import').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Commit import to draft' })).toBeDisabled();
    await page.getByText('Import anyway and create a new order').click();
    await expect(page.getByRole('button', { name: 'Commit import to draft' })).toBeEnabled();
    await page.getByRole('button', { name: 'Commit import to draft' }).click();
    await expect(page.getByText('Import committed to draft').first()).toBeVisible();

    // Publish the new franchise's status in draft, then publish the draft catalog.
    await page.goto(`${BASE}#/admin?tab=franchises`);
    const testverseRow = page.locator('.admin-list-item').filter({ hasText: 'Testverse' }).first();
    await testverseRow.getByRole('button', { name: 'Publish', exact: true }).click();
    await page.goto(`${BASE}#/admin?tab=publish`);
    await page.locator('#publish-message').fill('Add Testverse via E2E');
    await page.getByRole('button', { name: 'Publish draft to live catalog' }).click();
    await expect(page.getByText('Draft published. The live catalog now matches the draft', { exact: false }).first()).toBeVisible();

    // Visitor-facing pages now render the second franchise using the same engine.
    await page.goto(`${BASE}#/franchises`);
    await expect(page.locator('.franchise-card').filter({ hasText: 'Testverse' }).first()).toBeVisible();
    await page.goto(`${BASE}#/franchise/testverse`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Testverse');
    await expect(page.getByText('Orders available for this franchise')).toBeVisible();
    await page.getByRole('link', { name: 'Interactive Timeline Explorer' }).click();
    await expect(page.locator('.river-block').first()).toBeVisible();
    await page.getByRole('tab', { name: 'Order List' }).click();
    await expect(page.locator('.entry-row').filter({ hasText: 'Test Show' }).first()).toBeVisible();
    await page.getByRole('tab', { name: 'EraGrid' }).click();
    await expect(page.locator('.era-column').filter({ hasText: 'Year One' }).first()).toBeVisible();
    await page.goto(`${BASE}#/admin?tab=publish`);
    await expect(page.locator('.audit-table')).toContainText('Add Testverse via E2E');
  });

  test('order editor, audit resolution, poster upload and backup export all work', async ({ page }) => {
    page.on('dialog', (dialog) => dialog.accept(dialog.type() === 'prompt' ? 'Reviewed in E2E' : undefined));

    await page.goto(`${BASE}#/admin?tab=audit`);
    await expect(page.getByText('Audit queue')).toBeVisible();
    const openBefore = await page.locator('.tag').filter({ hasText: /^\d+ open$/ }).first().textContent();
    await page.getByRole('button', { name: 'Mark resolved' }).first().click();
    await expect(page.getByText(/marked resolved/).first()).toBeVisible();
    const openAfter = await page.locator('.tag').filter({ hasText: /^\d+ open$/ }).first().textContent();
    expect(openAfter).not.toEqual(openBefore);

    // Poster upload for an existing work.
    await page.goto(`${BASE}#/admin?tab=content`);
    await expect(page.getByText(/Works \(/).first()).toBeVisible();
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
    await page.locator('input[type="file"][accept="image/*"]').setInputFiles({ name: 'authorized-poster.png', mimeType: 'image/png', buffer: png });
    await expect(page.getByText(/Poster uploaded for/).first()).toBeVisible();
    const posterImg = page.locator('img[src^="data:image/png"]').first();
    await expect(posterImg).toBeVisible();

    // Create a custom order with an episode range in the draft.
    await page.goto(`${BASE}#/admin?tab=orders`);
    await page.locator('#ord-franchise').selectOption('arrowverse');
    await page.locator('#new-order-name').fill('E2E Range Order');
    await page.getByRole('button', { name: 'Create order in draft' }).click();
    await expect(page.getByText(/Order “E2E Range Order” created/).first()).toBeVisible();
    await page.getByRole('button', { name: 'Add entry / episode range' }).click();
    await page.locator('#ee-kind').selectOption('episode-range');
    await page.locator('#ee-work').selectOption('arrow');
    await page.locator('#ee-year').fill('Year One');
    await page.locator('#ee-season').fill('1');
    await page.locator('#ee-ep-start').fill('1');
    await page.locator('#ee-ep-end').fill('2');
    await page.getByRole('button', { name: 'Add entry to order' }).click();
    await expect(page.locator('.admin-list').getByText(/Arrow · Season 1 · Episodes 1–2/).first()).toBeVisible();
    await page.getByRole('button', { name: 'Add entry / episode range' }).click();
    await page.locator('#ee-work').selectOption('arrow');
    await page.locator('#ee-season').fill('1');
    await page.locator('#ee-ep-start').fill('3');
    await page.locator('#ee-ep-end').fill('3');
    await page.locator('#ee-kind').selectOption('single-episode');
    await page.getByRole('button', { name: 'Add entry to order' }).click();
    await expect(page.locator('.admin-list .admin-list-item').nth(1)).toContainText('Arrow S01E03');
    await page.locator('.admin-list .admin-list-item').nth(1).getByRole('button', { name: /Move entry 2 up/ }).click();

    // Publish this order and confirm it works in the Explorer under the unique mode.
    await page.goto(`${BASE}#/admin?tab=publish`);
    await page.locator('#publish-message').fill('Add E2E range order');
    await page.getByRole('button', { name: 'Publish draft to live catalog' }).click();
    await expect(page.getByText('Draft published. The live catalog now matches the draft', { exact: false }).first()).toBeVisible();
    await page.goto(`${BASE}#/admin?tab=orders`);
    await page.locator('#ord-franchise').selectOption('arrowverse');
    await expect(page.locator('#ord-existing')).toContainText('E2E Range Order');

    // Export full backup.
    await page.goto(`${BASE}#/admin?tab=publish`);
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export full backup' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/flocksaga-backup-\d{4}-\d{2}-\d{2}\.json/);
  });

  test('unpublishing a franchise hides it from visitors until republished', async ({ page }) => {
    page.on('dialog', (dialog) => dialog.accept(dialog.type() === 'prompt' ? 'E2E' : undefined));
    await page.goto(`${BASE}#/admin?tab=franchises`);
    const arrowRow = page.locator('.admin-list-item').filter({ hasText: 'Arrowverse' }).first();
    await arrowRow.getByRole('button', { name: 'Unpublish', exact: true }).click();
    await page.goto(`${BASE}#/admin?tab=publish`);
    await page.locator('#publish-message').fill('Temporarily hide Arrowverse');
    await page.getByRole('button', { name: 'Publish draft to live catalog' }).click();
    await expect(page.getByText('Draft published. The live catalog now matches the draft', { exact: false }).first()).toBeVisible();
    await page.goto(`${BASE}#/franchise/arrowverse`);
    await expect(page.getByText('Franchise not found')).toBeVisible();
    // Restore by publishing from draft (draft still has Arrowverse status unpublished; set published again).
    await page.goto(`${BASE}#/admin?tab=franchises`);
    await page.locator('.admin-list-item').filter({ hasText: 'Arrowverse' }).first().getByRole('button', { name: 'Publish', exact: true }).click();
    await page.goto(`${BASE}#/admin?tab=publish`);
    await page.getByRole('button', { name: 'Publish draft to live catalog' }).click();
    await page.goto(`${BASE}#/franchise/arrowverse`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Arrowverse');
  });
});

test.describe('Mobile layout', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('mobile navigation, drawer and key pages fit the viewport without horizontal overflow', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const routes = [
      '#/',
      '#/franchise/arrowverse',
      '#/franchise/arrowverse/explorer',
      '#/franchise/arrowverse/explorer?chart=seasonmatrix',
      '#/franchise/arrowverse/watch-orders',
      '#/franchise/arrowverse/multiverse',
      '#/franchise/arrowverse/crossovers',
      '#/franchise/arrowverse/series/arrow/season/1',
      '#/franchise/arrowverse/series/arrow/season/1/episode/1',
      '#/progress',
      '#/search?q=crisis',
      '#/admin?tab=audit',
    ];
    for (const hash of routes) {
      await page.goto(`${BASE}${hash}`);
      await page.waitForTimeout(350);
      await expectNoOverflow(page);
      await expect(page.locator('h1').first()).toBeVisible();
    }
    await page.goto(`${BASE}#/`);
    await expect(page.locator('.mobile-bottom-nav')).toBeVisible();
    await page.getByRole('button', { name: 'Open menu' }).click();
    await expect(page.getByRole('dialog', { name: 'Mobile navigation' })).toBeVisible();
    await page.getByRole('dialog', { name: 'Mobile navigation' }).getByRole('link', { name: 'Timeline Atlas' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Every franchise. One atlas.');
    expect(errors).toEqual([]);
  });
});
