import { chromium, expect, test as base, type Browser } from "@playwright/test";

const origin = process.env.MOKSHA_TEST_ORIGIN ?? "http://127.0.0.1:4400";
const endpoint = process.env.MOKSHA_TEST_CDP;
const test = endpoint ? base.extend<object, { browser: Browser }>({
  browser: [async ({}, use) => {
    const browser = await chromium.connectOverCDP(endpoint);
    await use(browser);
    await browser.close();
  }, { scope: "worker" }],
  context: async ({ browser }, use) => {
    const context = browser.contexts()[0];
    await context.setOffline(false);
    try { await use(context); } finally { await context.setOffline(false); }
  },
  page: async ({ context }, use) => { await use(context.pages()[0]); },
}) : base;

for (const width of [320, 360, 375, 390, 430, 768, 1280]) {
  test(`home and Jaap fit ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`${origin}/en/`);
    await expect(page.getByRole("heading", { name: "Ancient Wisdom. Eternal Peace." })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.getByRole("navigation").getByRole("link", { name: "Jaap" }).click();
    const counter = page.getByRole("button", { name: "Count one Jaap" });
    await expect(counter).toBeEnabled();
    expect((await counter.boundingBox())?.height).toBeGreaterThanOrEqual(48);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

test("library covers fit mobile and bottom nav does not cover footer", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${origin}/en/read/`);
  await expect(page.locator("img").first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.goto(`${origin}/en/`);
  const heroImg = page.locator("section picture img").first();
  await expect(heroImg).toBeVisible();
  const dims = await heroImg.evaluate((el: HTMLImageElement) => ({
    complete: el.complete,
    nw: el.naturalWidth,
    nh: el.naturalHeight,
  }));
  expect(dims.complete && dims.nw > 0 && dims.nh > 0).toBe(true);
  const footer = page.locator("footer");
  await footer.scrollIntoViewIfNeeded();
  const footerBox = await footer.boundingBox();
  const navBox = await page.getByRole("navigation").boundingBox();
  expect(footerBox && navBox ? footerBox.y + footerBox.height <= navBox.y + 4 : true).toBe(true);
});

test("welcome flow can be skipped, Rashi carousel scrolls on mobile, and Jaap bell is muted by default", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${origin}/en/`);
  const skip = page.getByRole("button", { name: "Skip" });
  await expect(skip).toBeVisible();
  await skip.click();
  await expect(skip).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("button", { name: "Skip" })).toHaveCount(0);

  await page.goto(`${origin}/en/rashi/`);
  const carousel = page.getByRole("group", { name: "Select Rashi" });
  const scrollable = await carousel.evaluate((el) => el.scrollWidth > el.clientWidth);
  expect(scrollable).toBe(true);

  await page.goto(`${origin}/en/jaap/`);
  const bellBtn = page.getByRole("button", { name: /Bell off/i });
  await expect(bellBtn).toHaveAttribute("aria-pressed", "false");
});

test("downloaded reading and Jaap work offline and retain local state", async ({ page, context }) => {
  const session = await context.newCDPSession(page);
  await session.send("Storage.clearDataForOrigin", { origin, storageTypes: "all" });
  await session.detach();
  await page.goto(`${origin}/en/read/bhagavad-gita/?chapter=2&verse=47`);
  await expect(page.locator("article")).toContainText("कर्मण्येवाधिकारस्ते");
  const bookmark = page.getByRole("button", { name: "Bookmark", exact: true });
  const saved = page.getByRole("button", { name: "Saved", exact: true });
  await expect(bookmark.or(saved)).toBeVisible();
  if (await bookmark.isVisible()) await bookmark.click();
  await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();
  await page.getByRole("button", { name: "Download chapter" }).click();
  await expect(page.getByRole("button", { name: "Chapter downloaded" })).toBeVisible();
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("article")).toContainText("कर्मण्येवाधिकारस्ते");
  await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();
  await page.goto(`${origin}/en/`);
  const offlineHero = await page.locator("section picture img").first().evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0);
  expect(offlineHero).toBe(true);
  await page.goto(`${origin}/en/jaap/`);
  await page.getByRole("button", { name: "Count one Jaap" }).click();
  await expect(page.getByText("1", { exact: true }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByText("1", { exact: true }).first()).toBeVisible();
});


test("locale switching keeps the current scripture passage", async ({ page }) => {
  await page.goto(`${origin}/en/read/bhagavad-gita/?chapter=2&verse=47`);
  await expect(page.locator("article")).toContainText("कर्मण्येवाधिकारस्ते");
  await page.getByRole("combobox", { name: "Interface language" }).selectOption("hi");
  await expect(page).toHaveURL(/\/hi\/read\/bhagavad-gita\/\?chapter=2&verse=47$/);
  await expect(page.locator("article")).toContainText("कर्मण्येवाधिकारस्ते");
});

test("the library opens full chapters and can read the book in order", async ({ page }) => {
  await page.goto(`${origin}/en/read/bhagavad-gita/`);
  await page.getByRole("link", { name: /Chapter 2 ·/ }).click();
  const chapter = page.getByRole("region", { name: "Sankhya Yoga" });
  await expect(chapter.getByText("Full chapter · 72 verses")).toBeVisible();
  await expect(chapter.locator("[data-passage]")).toHaveCount(72);
  await chapter.getByRole("link", { name: "Jump to chapter end" }).click();
  await expect(chapter.getByText("End of chapter · 72 verses")).toBeInViewport();
  await page.getByRole("link", { name: "Table of contents" }).click();
  await page.getByRole("link", { name: "Read full book" }).click();
  await expect(page.getByRole("heading", { name: "Arjuna Visada Yoga" })).toBeVisible();
  await page.getByRole("button", { name: "Load next chapter" }).click();
  await expect(page.getByRole("heading", { name: "Sankhya Yoga" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Arjuna Visada Yoga" })).toBeVisible();
});

for (const [scripture, lastChapter] of [["ramayana", "vol-iv-111"], ["mahabharata", "vol-ix-316"]]) {
  test(`${scripture} has readable content through its final imported chapter`, async ({ page }) => {
    await page.goto(`${origin}/en/read/${scripture}/?chapter=${lastChapter}`);
    await expect(page.locator('article [data-passage="1"] p[lang=sa]')).toBeVisible();
    await expect(page.locator("article p[lang=en]").first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Next chapter" })).toHaveCount(0);
  });
}


test("a verse link exposes both tabs and keeps the selected verse", async ({ page }) => {
  await page.goto(`${origin}/en/read/bhagavad-gita/?chapter=2&verse=47`);
  const views = page.getByRole("navigation", { name: "Reader view" });
  await expect(views.getByRole("link", { name: "Single verse" })).toHaveAttribute("aria-current", "page");
  await views.getByRole("link", { name: "Full chapter" }).click();
  await expect(views.getByRole("link", { name: "Full chapter" })).toHaveAttribute("aria-current", "page");
  await expect(page.locator("article [data-passage]")).toHaveCount(72);
  await views.getByRole("link", { name: "Single verse" }).click();
  await expect(page.getByRole("heading", { name: "Verse 47" })).toBeVisible();
});

test("Ask the Gita displays a sourced verse and can open it in context", async ({ page }) => {
  await page.goto(`${origin}/en/ask/`);
  await page.getByLabel("What are you working through?").fill("I studied for an exam, but now I cannot stop worrying about my results.");
  await page.getByRole("button", { name: "Find a verse" }).click();
  await expect(page.getByRole("heading", { name: "Bhagavad Gita 2.47" })).toBeVisible();
  await expect(page.locator("article")).toContainText("कर्मण्येवाधिकारस्ते");
  await page.getByRole("link", { name: "Read this verse in context" }).click();
  await expect(page.getByRole("navigation", { name: "Reader view" })).toBeVisible();
});


test("on a phone the Gita opens as a continuous 47-verse chapter", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 760 });
  await page.goto(`${origin}/en/read/bhagavad-gita/?chapter=1`);
  const chapter = page.getByRole("region", { name: "Arjuna Visada Yoga" });
  await expect(chapter.getByText("Full chapter · 47 verses")).toBeVisible();
  await expect(chapter.locator("[data-passage]")).toHaveCount(47);
  await expect(chapter.getByRole("link", { name: /^Verse/ })).toHaveCount(0);
  await chapter.getByRole("link", { name: "Jump to chapter end" }).click();
  await expect(chapter.getByText("End of chapter · 47 verses")).toBeInViewport();
});
