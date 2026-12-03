import { expect, test } from "@playwright/test";
import { PAGES, loadPage } from "./helpers";

test("every page renders its sections, the next-page link and the footer with the disclaimer", async ({ page }) => {
  const isMock = !!(await (await page.request.get("/data/checkers.json")).json())._mock;
  for (const p of PAGES) {
    await loadPage(page, p.path);
    for (const id of p.sections) await expect(page.locator(`#${id}`)).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Next page" })).toBeVisible();
    await expect(page.locator("h1")).toHaveCount(1); // one headline per page (D-43)
    await expect(page.locator("footer").getByText("Not affiliated with or endorsed by Seamflow")).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "Mock data" })).toHaveCount(isMock ? 1 : 0);
    await expect(page.locator("img[src*='seamflow' i]")).toHaveCount(0);
  }
});

test("pages: nav moves between them, the title and URL follow, back works, direct links load", async ({ page, isMobile }) => {
  await page.goto("/");
  await page.locator("#top").waitFor();
  if (isMobile) await page.getByRole("button", { name: "Menu" }).click();
  const links = isMobile ? page.locator("#mobile-menu") : page.getByRole("navigation", { name: "Pages" });
  await links.getByRole("link", { name: /Targets$/ }).click();
  await expect(page).toHaveURL(/\/targets$/);
  await expect(page.locator("#targets")).toBeVisible();
  await expect(page).toHaveTitle(/Targets/);
  await expect(page.locator("h1")).toContainText(/\d/); // the page headline states a number from the data
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("#top")).toBeVisible();
  await page.goto("/market");
  await expect(page.locator("#market")).toBeVisible();
  await page.goto("/method#m-score");
  await expect(page.locator("#m-score")).toBeInViewport();
});

test("every key number has an ⓘ with its source and date", async ({ page }) => {
  await loadPage(page, "/");
  const n = await page.locator("#numbers button[aria-label]").count();
  expect(n).toBeGreaterThanOrEqual(5);
  const tip = page.locator("#numbers button[aria-label]").first();
  await tip.focus();
  await expect(page.locator("#numbers [role='tooltip']").first()).toContainText(/\d{4}|20\d\d/);
});

test("search finds a checker and opens it", async ({ page }) => {
  const checkers = (await (await page.request.get("/data/checkers.json")).json()).data as { id: string; name: string }[];
  const target = checkers.find((c) => c.name.length > 8)!;
  await loadPage(page, "/checkers");
  const box = page.getByRole("combobox").first();
  await box.fill(target.name.slice(0, 12));
  await expect(page.getByRole("option").first()).toBeVisible();
  await box.press("Enter");
  await expect(page).toHaveURL(/(checker|group)=/);
});

test("shared URLs restore the group panel and the market sliders, old one-page links included", async ({ page }) => {
  const groups = (await (await page.request.get("/data/groups.json")).json()).data as { id: string; name: string; nCheckers: number }[];
  const g = groups.sort((a, b) => b.nCheckers - a.nCheckers)[0];
  for (const url of [`/targets?group=${g.id}`, `/?group=${g.id}`, `/where-to-sell?group=${g.id}`]) {
    await page.goto(url);
    await expect(page.getByRole("dialog")).toContainText(g.name);
    await expect(page).toHaveURL(/\/targets\?group=/);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  await page.goto("/?p=12000&s=0.2&e=1.5");
  await expect(page).toHaveURL(/\/market\?/);
  await expect(page.locator("#market input[type='range']").nth(1)).toHaveValue("12000");
});

test("from the landing page: industry → product type → checker in three clicks", async ({ page }) => {
  await loadPage(page, "/");
  await page.locator("#industries").getByRole("link", { name: /Medical devices/ }).click(); // 1
  await expect(page).toHaveURL(/\/checkers\?industry=medical/);
  await expect(page.getByRole("tab", { name: /Medical devices/ })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("combobox", { name: "Product type" }).click(); // 2
  await page.getByRole("option").nth(1).click();
  await page.locator("#checker-table li button[aria-expanded]").first().click(); // 3
  await expect(page.locator("#checker-table [id^='chk-']").first()).toBeVisible();
  await expect(page).toHaveURL(/industry=medical&product=.+&checker=nb_/);
});

test("a page change starts at the top, even from far down another page (F-037)", async ({ page, isMobile }) => {
  test.skip(isMobile, "desktop nav");
  await page.goto("/method");
  await page.locator("#method").waitFor();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight / 2));
  await page.getByRole("navigation", { name: "Pages" }).getByRole("link", { name: "Targets" }).click();
  await expect(page).toHaveURL(/\/targets$/);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("the filter dropdown works from the keyboard and shows its own list (F-038)", async ({ page }) => {
  await page.goto("/targets");
  const box = page.getByRole("combobox", { name: "Industry" });
  await box.focus();
  await page.keyboard.press("ArrowDown"); // opens
  await expect(page.getByRole("listbox", { name: "Industry" })).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/f_industry=/);
  await expect(page.getByRole("listbox", { name: "Industry" })).toHaveCount(0);
});

test("Targets has two lists: top checkers and group deals (F-041, F-051)", async ({ page }) => {
  await page.goto("/targets");
  await expect(page.locator("#targets")).toBeVisible();
  await expect(page.locator("#groups")).toHaveCount(0);
  await page.getByRole("group", { name: "View" }).getByRole("button", { name: "Group deals" }).click();
  await expect(page.locator("#groups")).toBeVisible();
  await expect(page.locator("#targets")).toHaveCount(0);
  await expect(page).toHaveURL(/view=groups/);
  await page.goto("/#top");
  await page.goto("/targets#groups"); // the Overview's 'group deals' link
  await expect(page.locator("#groups")).toBeVisible();
});

test("Checkers filters by country and type; UK is not shown as a type (F-044, F-045)", async ({ page }) => {
  await page.goto("/checkers?industry=machinery");
  const table = page.locator("#checker-table");
  await expect(table.locator("li").first()).toBeVisible();
  await page.getByRole("combobox", { name: "Country" }).click();
  await page.getByRole("option", { name: /^Germany/ }).click();
  await expect(page).toHaveURL(/f_country=DE/);
  await expect(table).toContainText("Germany");
  await expect(table).not.toContainText("Italy");
  await page.getByRole("combobox", { name: "Checker type" }).click();
  await page.getByRole("option", { name: /^Specialist/ }).click();
  await expect(page).toHaveURL(/f_type=specialist/);
  await expect(table.getByText("Global group", { exact: true })).toHaveCount(0);
  // the UK marker lives in the row's sub-line, never next to the type tag
  await page.goto("/checkers?industry=machinery");
  await expect(table.getByText("Group also on UK register").first()).toBeVisible();
  await expect(table.getByText("UK", { exact: true })).toHaveCount(0);
});

test("Market: the reviewers slider shows head-counts, and reset restores the starting guesses (F-060, F-061)", async ({ page }) => {
  await page.goto("/market?e=1.5&p=9000&s=0.2");
  const reviewers = page.getByLabel("Reviewers at a medium-sized checker");
  await expect(reviewers).toHaveAttribute("aria-valuetext", "60 reviewers");
  await page.getByRole("button", { name: "Reset to starting guesses" }).click();
  await expect(page).not.toHaveURL(/[?&](e|p|s)=/);
  await expect(reviewers).toHaveAttribute("aria-valuetext", "40 reviewers");
  await expect(page.getByRole("button", { name: "Reset to starting guesses" })).toHaveCount(0);
});

test("opening a checker row doesn't move the page (F-034)", async ({ page }) => {
  await page.goto("/checkers?industry=medical");
  const row = page.locator("#checker-table li button[aria-expanded]").nth(2);
  await row.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const before = await page.evaluate(() => window.scrollY);
  await row.click();
  await expect(row).toHaveAttribute("aria-expanded", "true");
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
});

test("a shared URL restores the explorer view (new and old links)", async ({ page }) => {
  for (const url of ["/checkers?industry=machinery&product=mach_lifts", "/?industry=machinery&product=mach_lifts", "/explore?industry=machinery&product=mach_lifts"]) {
    await page.goto(url);
    await expect(page.getByRole("tab", { name: /Machinery/ })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("combobox", { name: "Product type" })).toContainText("Lifts");
    await expect(page.locator("#checker-table")).toContainText("Lifts");
    await expect(page).toHaveURL(/\/checkers\?/);
  }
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
