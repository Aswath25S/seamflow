import type { Page } from "@playwright/test";

export const SECTIONS = ["top", "numbers", "how", "explore", "pain", "groups", "targets", "market", "charts", "method", "questions", "about"];

/** Scroll through the page so lazy data and charts load, then return to the top. */
export async function loadEverything(page: Page) {
  await page.goto("/");
  await page.locator("#top").waitFor();
  const h = await page.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y < h; y += 700) {
    await page.evaluate((yy) => window.scrollTo(0, yy), y);
    await page.waitForTimeout(40);
  }
  await page.locator("#charts canvas").first().waitFor({ timeout: 15_000 });
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => window.scrollTo(0, 0));
}
