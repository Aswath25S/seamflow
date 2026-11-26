import { expect, test } from "@playwright/test";
import { SECTIONS, loadEverything } from "./helpers";

test("every section renders, with the disclaimer; mock banner only on mock data", async ({ page }) => {
  await loadEverything(page);
  for (const id of SECTIONS) await expect(page.locator(`#${id}`)).toBeVisible();
  await expect(page.getByText("Not affiliated with or endorsed by Seamflow").first()).toBeVisible();
  const isMock = !!(await (await page.request.get("/data/checkers.json")).json())._mock;
  await expect(page.getByRole("status").filter({ hasText: "Mock data" })).toHaveCount(isMock ? 1 : 0);
  await expect(page.locator("img[src*='seamflow' i]")).toHaveCount(0);
});

test("every key number has an ⓘ with its source and date", async ({ page }) => {
  await loadEverything(page);
  const n = await page.locator("#numbers button[aria-label]").count();
  expect(n).toBeGreaterThanOrEqual(5);
  const tip = page.locator("#numbers button[aria-label]").first();
  await tip.focus();
  await expect(page.locator("#numbers [role='tooltip']").first()).toContainText(/\d{4}|20\d\d/);
});

test("search finds a checker and opens it", async ({ page }) => {
  const checkers = (await (await page.request.get("/data/checkers.json")).json()).data as { id: string; name: string }[];
  const target = checkers.find((c) => c.name.length > 8)!;
  await loadEverything(page);
  await page.locator("#explore").scrollIntoViewIfNeeded();
  const box = page.getByRole("combobox").first();
  await box.fill(target.name.slice(0, 12));
  await expect(page.getByRole("option").first()).toBeVisible();
  await box.press("Enter");
  await expect(page).toHaveURL(/(checker|group)=/);
});

test("shared URLs restore the group panel and the market sliders", async ({ page }) => {
  const groups = (await (await page.request.get("/data/groups.json")).json()).data as { id: string; name: string; nCheckers: number }[];
  const g = groups.sort((a, b) => b.nCheckers - a.nCheckers)[0];
  await page.goto(`/?group=${g.id}`);
  await expect(page.getByRole("dialog")).toContainText(g.name);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goto("/?p=12000&s=0.2&e=1.5");
  await expect(page.locator("#market input[type='range']").nth(1)).toHaveValue("12000");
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
