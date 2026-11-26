import { test } from "@playwright/test";
import { SECTIONS, loadEverything } from "./helpers";

const OUT = "../docs/screenshots";

test("capture screenshots", async ({ page }, info) => {
  const tag = info.project.name.split("-")[1]; // 375 | 1440
  await loadEverything(page);
  await page.addStyleTag({ content: "header{position:static !important}" });
  await page.screenshot({ path: `${OUT}/${tag}-full.png`, fullPage: true });
  for (const [i, id] of SECTIONS.entries()) {
    const el = page.locator(`#${id}`);
    await el.scrollIntoViewIfNeeded();
    await page.waitForTimeout(80);
    await el.screenshot({ path: `${OUT}/${tag}-${String(i + 1).padStart(2, "0")}-${id}.png` });
  }
  // Explorer opened three levels deep.
  await page.goto("/?industry=medical");
  await page.addStyleTag({ content: "header{position:static !important}" });
  await page.locator("#ind-panel-medical").getByRole("button", { name: /View checkers/ }).filter({ hasNotText: /(^|[^0-9])0 checkers/ }).first().click();
  await page.locator("#ind-panel-medical li button[aria-expanded]").first().click();
  await page.locator("#explore").screenshot({ path: `${OUT}/${tag}-04b-explore-open.png` });
});
