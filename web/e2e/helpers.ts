import type { Page } from "@playwright/test";

// The site's pages and the sections on each (D-43; mirrors src/lib/route.ts).
export const PAGES: { path: string; sections: string[] }[] = [
  { path: "/", sections: ["top", "numbers", "industries"] },
  { path: "/checkers", sections: ["explore"] },
  { path: "/bottlenecks", sections: ["pain"] },
  { path: "/targets", sections: ["targets"] }, // platform deals are the second view (F-041)
  { path: "/market", sections: ["market", "charts"] },
  { path: "/method", sections: ["method", "questions"] },
  { path: "/about", sections: ["about"] },
];
export const SECTIONS = PAGES.flatMap((p) => p.sections);

/** Open a page and scroll through it so lazy data and charts load, then return to the top. */
export async function loadPage(page: Page, path: string) {
  await page.goto(path);
  const first = PAGES.find((p) => p.path === path)?.sections[0] ?? "top";
  await page.locator(`#${first}`).waitFor();
  const h = await page.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y < h; y += 700) {
    await page.evaluate((yy) => window.scrollTo(0, yy), y);
    await page.waitForTimeout(40);
  }
  if (path === "/market") await page.locator("#charts canvas").first().waitFor({ timeout: 15_000 });
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => window.scrollTo(0, 0));
}
