import { expect, test } from "@playwright/test";

const ALL_ROUTES = [
  "/",
  "/bible",
  "/bible-study",
  "/calendar",
  "/characters",
  "/children",
  "/devotional",
  "/explore",
  "/jesus",
  "/journal",
  "/listen",
  "/maps",
  "/meditation",
  "/memorization",
  "/pilgrimage",
  "/pray",
  "/quiz",
  "/reading-plans",
  "/routine",
  "/saints",
  "/settings",
  "/share",
  "/timeline",
];

test("all 23 routes return 200 with 0 console errors and 0 horizontal overflow at 390px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ALL_ROUTES) {
    const errors: string[] = [];
    const onConsole = (msg: { type: () => string; text: () => string }) => {
      if (msg.type() === "error") errors.push(msg.text());
    };
    const onPageError = (err: Error) => errors.push(String(err));
    page.on("console", onConsole);
    page.on("pageerror", onPageError);

    const res = await page.goto(route, { waitUntil: "networkidle" });
    expect(res?.status(), `${route} HTTP status`).toBe(200);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflow, `${route} horizontal overflow`).toBe(false);
    expect(errors, `${route} console/page errors`).toEqual([]);

    page.off("console", onConsole);
    page.off("pageerror", onPageError);
  }
});

test("welcome sheet appears after idle and can be skipped", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/", { waitUntil: "networkidle" });
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible({ timeout: 5000 });
  await page.getByRole("button", { name: "Skip for now" }).click();
  await expect(dialog).toBeHidden();
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  await expect(dialog).toBeHidden();
});

test("Rosary and Prayer chime starts muted and persists toggle", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/pray", { waitUntil: "networkidle" });
  await page.getByRole("tab", { name: "Digital Rosary" }).click();
  const chimeBtn = page.getByRole("button", { name: /Chime (off|on)/i });
  await expect(chimeBtn).toHaveAttribute("aria-pressed", "false");
  await chimeBtn.click();
  await expect(chimeBtn).toHaveAttribute("aria-pressed", "true");
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("tab", { name: "Digital Rosary" }).click();
  await expect(page.getByRole("button", { name: /Chime on/i })).toHaveAttribute(
    "aria-pressed",
    "true"
  );
});

test("offline Bible reading works after context.setOffline(true)", async ({
  context,
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/bible", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: /Psalms 23/i })).toBeVisible();
  // Wait for service worker to become active & cache precache shell
  await page.evaluate(async () => {
    if ("serviceWorker" in navigator) {
      await navigator.serviceWorker.ready;
    }
  });
  // Reload once while online so SW caches all Next.js static chunks for /bible
  await page.reload({ waitUntil: "networkidle" });

  await context.setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: /Psalms 23/i })).toBeVisible();
  await expect(page.getByText(/Yahweh is my shepherd/i)).toBeVisible();
  await context.setOffline(false);
});
