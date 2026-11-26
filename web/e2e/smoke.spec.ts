import { expect, test } from "@playwright/test";
import { SECTIONS, loadEverything } from "./helpers";

test("every section renders, with the disclaimer and the mock banner", async ({ page }) => {
  await loadEverything(page);
  for (const id of SECTIONS) await expect(page.locator(`#${id}`)).toBeVisible();
  await expect(page.getByText("Not affiliated with or endorsed by Seamflow").first()).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Mock data" })).toBeVisible();
  await expect(page.locator("img[src*='seamflow' i]")).toHaveCount(0);
});

test("industry → product type → checker in three clicks", async ({ page }) => {
  await loadEverything(page);
  await page.locator("#explore").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: /Medical devices/ }).first().click(); // 1
  await page.locator("#ind-panel-medical").getByRole("button", { name: /View checkers/ }).filter({ hasNotText: /(^|[^0-9])0 checkers/ }).first().click(); // 2
  await page.locator("#ind-panel-medical li button[aria-expanded]").first().click(); // 3
  await expect(page.locator("#ind-panel-medical [id^='chk-']").first()).toBeVisible();
  await expect(page).toHaveURL(/industry=medical&product=.+&checker=nb_/);
});

test("a shared URL restores the explorer view", async ({ page }) => {
  await page.goto("/?industry=machinery&product=mach_lifts");
  await expect(page.getByText("← Back to product types")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toContainText("Lifts");
});

test("keyboard: tab reaches the nav and focus is visible", async ({ page, isMobile }) => {
  await page.goto("/");
  await page.locator("#top").waitFor();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  const focused = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement;
    return { text: el.textContent, outline: getComputedStyle(el).outlineStyle };
  });
  expect(focused.text).toMatch(isMobile ? /TIC MARKET MAP|Menu/ : /TIC MARKET MAP/);
  expect(focused.outline).not.toBe("none");
});
