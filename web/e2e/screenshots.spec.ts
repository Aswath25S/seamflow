import { test } from "@playwright/test";
import { PAGES, loadPage } from "./helpers";

const OUT = "../docs/screenshots";

test("capture screenshots", async ({ page }, info) => {
  const tag = info.project.name.split("-")[1]; // 375 | 1440
  let n = 0;
  for (const p of PAGES) {
    await loadPage(page, p.path);
    await page.addStyleTag({ content: ".site-nav{position:static !important}" });
    const name = p.path === "/" ? "overview" : p.path.slice(1);
    await page.screenshot({ path: `${OUT}/${tag}-page-${name}-full.png`, fullPage: true });
    for (const id of p.sections) {
      const el = page.locator(`#${id}`);
      await el.scrollIntoViewIfNeeded();
      await page.waitForTimeout(80);
      await el.screenshot({ path: `${OUT}/${tag}-${String(++n).padStart(2, "0")}-${id}.png` });
    }
  }
  // Explorer opened three levels deep.
  await page.goto("/checkers?industry=medical");
  await page.addStyleTag({ content: ".site-nav{position:static !important}" });
  await page.locator("#ind-panel-medical").getByRole("button", { name: /View checkers/ }).filter({ hasNotText: /(^|[^0-9])0 checkers/ }).first().click();
  await page.locator("#ind-panel-medical li button[aria-expanded]").first().click();
  await page.locator("#explore").screenshot({ path: `${OUT}/${tag}-explore-open.png` });
});
