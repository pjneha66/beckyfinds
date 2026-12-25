import { expect, test } from "@playwright/test";

for (const width of [320, 390, 1360]) {
  test("Timeline controls at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 840 });
    await page.goto("/");
    await page.locator(".poster").first().click();
    await expect(page.locator(".check")).toHaveCount(83);
    await page.locator(".check").first().click();
    await page.reload();
    await expect(page.locator("[aria-pressed=true]")).toHaveCount(1);
    await page.getByRole("button", { name: "Collapse all" }).click();
    await expect(page.locator(".check").first()).toBeHidden();
    await page.getByRole("button", { name: "Expand all" }).click();
    await page
      .getByLabel("Year", { exact: true })
      .selectOption({ label: "Year One" });
    await expect(page.locator(".check")).toHaveCount(1);
    await page.getByText("Clear", { exact: true }).click();
    await page.locator("input[type=search]").fill("crossover");
    await expect(page.locator(".red").first()).toBeVisible();
    await page.locator('a[href*="arrow-2"]').click();
    await expect(page.locator(".check")).toHaveCount(830);
    await page.getByLabel("Toggle theme").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.locator(".brand").click();
    await page.locator(".poster").nth(1).click();
    await page.getByLabel("Content type").selectOption({ label: "Film" });
    await expect(page.locator(".check").first()).toBeVisible();
    await expect(page.locator("[aria-pressed=true]")).toHaveCount(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await page.getByLabel("My progress").click();
    await expect(page.locator(".resume")).toHaveCount(1);
  });
}

test("All orders fit on a narrow phone and the correct series cover loads", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/#/timeline/arrow/arrow-1");
  await expect(page.locator(".cover").first()).toHaveAttribute(
    "src",
    "./posters/the-flash-1990.jpg",
  );
  await page.goto("/#/timeline/mcu/mcu-2");
  await expect(page.locator(".loki-art")).toBeVisible();
  await expect(page.locator(".tabs a")).toHaveCount(5);
  expect(
    await page.locator(".tabs").evaluate((n) => n.scrollWidth - n.clientWidth),
  ).toBe(0);
  await page.getByLabel("Reference sheets").selectOption({ label: "Credits" });
  await expect(page.getByText("CREDITS FOR", { exact: true })).toBeAttached();
  await page.locator('a[href*="mcu-6"]').click();
  await expect(page.locator(".check").first()).toBeVisible();
});

test("MCU mobile posters and scroll glow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#/timeline/mcu/mcu-2");
  const branches = page.locator(".mcu .group summary");
  const cover = page.locator(".cover").first();
  await expect(cover).toHaveAttribute("src", /tt13968252.webp$/);
  await expect(cover).toHaveJSProperty("naturalWidth", 120);
  for (const i of [0, 3]) {
    const branch = branches.nth(i);
    await branch.evaluate((node) => node.scrollIntoView({ block: "center" }));
    await expect(branch).toHaveClass(/charged/);
    await expect
      .poll(() =>
        branch.evaluate((node) => getComputedStyle(node, "::after").filter),
      )
      .toContain("drop-shadow");
  }
  await expect(branches.first()).not.toHaveClass(/charged/);
  await page.locator("input[type=search]").fill("Iron Man 2");
  await expect(
    page.locator('img[src$="tt1228705.webp"]').first(),
  ).toBeVisible();
});

test("Main MCU Earth aliases keep Earth-616B separate", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/#/timeline/mcu/mcu-4");
  await expect(page.locator(".earth-note")).toContainText("Earth-199999");
  const explanation = page.locator(".earth-note details");
  await expect(explanation.getByText(/Iman Vellani/)).toBeHidden();
  await explanation.locator("summary").click();
  await expect(explanation.getByText(/Iman Vellani/)).toBeVisible();
  const earth = page.locator('td[data-col="EARTH"]');
  for (const name of ["Earth-616", "Earth-199999"]) {
    await page.locator("input[type=search]").fill(name);
    await expect(earth.first()).toHaveText("616 / 199999");
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.goto("/#/timeline/mcu/mcu-1");
  await expect(earth.filter({ hasText: /^616B$/ })).toHaveCount(1);
  await expect(earth.filter({ hasText: "616 / 199999" })).toHaveCount(1);
});

test("Journey left tracks watch time across Jurassic orders", async ({page}) => {
  await page.setViewportSize({width:320,height:760});
  await page.goto("/#/timeline/jurassicworld/jurassicworld-0");
  const time = page.locator(".journey b").first();
  await expect(time).toHaveText("49h 26m");
  await page.locator(".check").first().click();
  await expect(time).toHaveText("47h 19m");
  await page.locator(".check").nth(3).click();
  await expect(time).toHaveText("47h 19m");
  await page.reload();
  await expect(page.locator(".journey b").last()).toHaveText("18");
  await page.locator('a[href*="jurassicworld-1"]').click();
  await expect(time).toHaveText("12h 34m");
  await page.locator(".check").first().click();
  await expect(time).toHaveText("14h 41m");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});
