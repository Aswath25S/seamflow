// NANDO collection with a headless browser (DECISIONS D-01, option C, approved by the builder
// on 2026-11-26). It loads the same public pages a visitor sees and reads what they display.
//
// Politeness: one tab, ≥ 2 s between page loads, identifying User-Agent, stop on 403/429,
// every result cached in data/raw/nando/ so a rerun never reloads a page it already read.
// Privacy: only organisation fields (NB number, name, country, NANDO reference) and scope lines
// are saved. Address, phone, fax and email shown on body pages are never read.
//
// Usage (from the repo root):
//   node pipeline/browser/nando_crawl.mjs targets.json [--limit N]
// targets.json = [{ "code": "2017/745" }, …] (written by `tic fetch nando --source browser`).
import { chromium } from "../../web/node_modules/playwright/index.mjs";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = join(ROOT, "data", "raw", "nando");
const BASE = "https://webgate.ec.europa.eu/single-market-compliance-space/";
const GAP_MS = 2000;
const UA = process.env.SCRAPER_USER_AGENT || "Mozilla/5.0 (compatible; TICMarketMapBot/1.0; +https://aswath.app)";

const [targetsFile, ...rest] = process.argv.slice(2);
const limit = rest.includes("--limit") ? Number(rest[rest.indexOf("--limit") + 1]) : Infinity;
const targets = JSON.parse(readFileSync(targetsFile, "utf8")); // [{code, countOnly?}]
mkdirSync(OUT, { recursive: true });

const today = new Date().toISOString().slice(0, 10);
const save = (name, data) => writeFileSync(join(OUT, name), JSON.stringify(data, null, 1) + "\n");
const load = (name) => (existsSync(join(OUT, name)) ? JSON.parse(readFileSync(join(OUT, name), "utf8")) : null);
const safe = (s) => s.replace(/[^A-Za-z0-9_-]+/g, "_");

const browser = await chromium.launch();
const ctx = await browser.newContext({ userAgent: UA });
ctx.setDefaultTimeout(30_000); // Playwright's action default is no timeout
const page = await ctx.newPage();
let refused = null;
page.on("response", (r) => {
  if (r.url().startsWith("https://webgate.ec.europa.eu/") && (r.status() === 403 || r.status() === 429)) refused = `${r.status()} ${r.url().split("?")[0]}`;
});

let last = 0;
let loads = 0;
async function settle() {
  await page.waitForLoadState("networkidle", { timeout: 60_000 }).catch(() => {});
  await page.waitForTimeout(800);
  if (refused) throw new Error(`Refused (${refused}). Stopping, per SPEC rule 4.`);
}
async function go(url) {
  const wait = last + GAP_MS - Date.now();
  if (wait > 0) await page.waitForTimeout(wait);
  last = Date.now();
  loads++;
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await settle();
}
async function click(locator) {
  const wait = last + GAP_MS - Date.now();
  if (wait > 0) await page.waitForTimeout(wait);
  last = Date.now();
  loads++;
  await locator.click();
  await settle();
}

// Results tables: rows of {cells[], href of the first link}.
const tableRows = () =>
  page.$$eval("table tbody tr", (trs) =>
    trs.map((tr) => ({
      cells: [...tr.querySelectorAll("td")].map((td) => td.innerText.replace(/\s+/g, " ").trim()),
      href: tr.querySelector("a")?.getAttribute("href") ?? null,
      colspan: !!tr.querySelector("td[colspan]"),
    })),
  );

// Notification pages render their tables after the page settles, and MDR/IVDR pages have two
// ("Notified items" and "Horizontal technical competence") that can arrive at different times.
// Wait for rows, for both tables on medical pages, then until the row count stops changing.
const itemRows = async (medical = false) => {
  await page.waitForSelector("table tbody tr td", { timeout: 30_000 }).catch(() => {});
  if (medical) await page.waitForFunction(() => document.querySelectorAll("table tbody tr td").length > 0 &&
    document.querySelectorAll("table").length >= 2, null, { timeout: 30_000 }).catch(() => {});
  let prev = -1;
  for (let i = 0; i < 15; i++) {
    const n = await page.$$eval("table tbody tr", (t) => t.length);
    if (n === prev && n > 0) break;
    prev = n;
    await page.waitForTimeout(1500);
  }
  // Only the scope tables. Pages can also carry "Procedures sub-contracted to other bodies", whose
  // rows are procedures, not products (DECISIONS D-39). Each table sits under its own <h4>.
  const tables = await page.$$eval("table", (ts) => ts.map((t) => {
    const hs = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")]
      .filter((h) => h.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING);
    return {
      heading: hs.length ? hs[hs.length - 1].innerText.replace(/\s+/g, " ").trim() : "",
      rows: [...t.querySelectorAll("tbody tr")].map((tr) => ({
        first: tr.querySelector("td")?.innerText.replace(/\s+/g, " ").trim() ?? "",
        colspan: !!tr.querySelector("td[colspan]"),
      })),
    };
  }));
  // Sub-lines ("- Protective systems", "- Category 2 equipment") sit under a full-width heading row
  // ("Group II gas non-electrical:"). Keep the heading with the line, or gas vs dust is lost (D-40).
  const items = [];
  for (const t of tables) {
    if (!ITEM_TABLES.has(t.heading)) { otherTables.add(t.heading || "(no heading)"); continue; }
    let heading = "";
    for (const r of t.rows) {
      if (r.colspan) { heading = r.first.replace(/^[-\s]+/, ""); continue; }
      if (!r.first) continue;
      const line = /^-/.test(r.first) && heading ? `${heading} ${r.first}` : r.first;
      if (!items.includes(line)) items.push(line);
    }
  }
  return items;
};
const ITEM_TABLES = new Set(["Notified items", "Horizontal technical competence"]);
const otherTables = new Set();
// Lines that look like procedure names: possibly read from a sub-contracting table before D-39.
const PROCEDURE_LIKE = /^(EU[ -]?type[ -]?examination|(Conformity|Quality assurance|Supervised|Internal production|Full quality|Unit verification|Product verification|Approval of|Acknowledgement|Assessment of|Re-?assessment|Verification|Production quality|Product quality|EU-type|Module [A-H]|Design examination|Testing|Periodic|Intermediate|Exceptional|Initial inspection|Type examination)\b)/i;
const needsTableReread = (n) => n.url && !n.itemTables && n.items.some((i) => PROCEDURE_LIKE.test(i.trim()));
// Read before D-40: sub-lines saved without their heading.
const needsHeadings = (n) => n.url && !n.headings && n.items.some((i) => /^-/.test(i.trim()));
const isMedical = (legName) => /2017\/74[56]/.test(legName);
// A notification that looks incompletely read: no lines, or a medical page missing one of its two tables.
const incomplete = (n) => {
  if (!n.items.length) return true;
  const fam = new Set(n.items.map((i) => i.slice(0, 3)));
  if (/2017\/745/.test(n.legislation)) return !(fam.has("MDA") || fam.has("MDN")) || !(fam.has("MDS") || fam.has("MDT"));
  if (/2017\/746/.test(n.legislation)) return !fam.has("IVR") || !["IVS", "IVT", "IVP", "IVD"].some((f) => fam.has(f));
  return false;
};

// A body can be listed under one law more than once, e.g. as RTPO and as NB under PED. Open the NB
// row when there is one (DECISIONS D-40); otherwise the first row for the law.
let lastRowType = null; // body type of the row lawCell picked
const lawCell = async (leg) => {
  const any = page.locator("table tbody td").getByText(leg.name, { exact: false });
  await any.first().waitFor({ timeout: 15_000 }).catch(() => {}); // the body page renders its rows late
  const nbRow = page.locator("table tbody tr")
    .filter({ has: page.locator("td:first-child", { hasText: /^\s*NB\s*$/ }) })
    .filter({ hasText: leg.name });
  if ((await nbRow.count()) > 0) { lastRowType = "NB"; return nbRow.first().locator("td").getByText(leg.name, { exact: false }).first(); }
  lastRowType = (await any.count()) ? "other" : null;
  return any.first();
};

const firstHref = () => page.$eval("table tbody tr a", (a) => a.getAttribute("href")).catch(() => null);

async function nextPage() {
  const next = page.locator("button[aria-label='Go to next page']:visible").first();
  if ((await next.count()) === 0 || (await next.isDisabled())) return false;
  const before = await firstHref();
  await click(next);
  await page.waitForFunction(
    (b) => document.querySelector("table tbody tr a")?.getAttribute("href") !== b, before, { timeout: 30_000 },
  );
  return true;
}

async function resultCount() {
  await page.waitForFunction(() => /Search results \((\d+)\)/.test(document.body.innerText), null, { timeout: 30_000 });
  return Number((await page.innerText("body")).match(/Search results \((\d+)\)/)[1]);
}

async function show100() {
  const sel = page.locator("select[aria-label='Items per page']:visible").first();
  if ((await sel.count()) === 0) return;
  const wait = last + GAP_MS - Date.now();
  if (wait > 0) await page.waitForTimeout(wait);
  last = Date.now();
  loads++;
  await sel.selectOption("100");
  await settle();
}

// ---------- 1. legislations ----------
let legislations = load("legislations.json");
if (!legislations) {
  await go(BASE + "notified-bodies/by-legislation");
  await show100();
  legislations = [];
  for (let i = 0; i < 10; i++) {
    const found = await page.$$eval("a[href*='legislationId']", (as) =>
      as.map((a) => ({ name: a.textContent.replace(/\s+/g, " ").trim(), id: (a.getAttribute("href").match(/legislationId:(\d+)/) || [])[1] })),
    );
    const fresh = found.filter((f) => f.id && !legislations.some((l) => l.id === f.id));
    if (!fresh.length) break;
    legislations.push(...fresh);
    if (!(await nextPage())) break;
  }
  save("legislations.json", { accessed: today, url: BASE + "notified-bodies/by-legislation", legislations });
  legislations = load("legislations.json");
}
const legs = legislations.legislations;
const legFor = (code) => legs.find((l) => l.name.includes(code));
const missing = targets.filter((t) => !legFor(t.code));
if (missing.length) console.log("Not found in NANDO's legislation list:", missing.map((t) => t.code).join(", "));

// ---------- 2. bodies per legislation ----------
const bodies = new Map(); // orgRef -> {orgRef, nb, name, country, legislationIds:Set}
for (const t of targets) {
  const leg = legFor(t.code);
  if (!leg) continue;
  const file = `bodies_${leg.id}.json`;
  let list = load(file);
  if (!list) {
    const url = `${BASE}notified-bodies/notified-body-list?filter=legislationId:${leg.id},notificationStatusId:1`;
    await go(url);
    const total = await resultCount();
    if (total > 30) await show100();
    const rows = [];
    let seenRows = 0; // NANDO counts rows; one organisation can appear once per body type (NB, RTPO, UI)
    for (let i = 0; i < 50 && seenRows < total; i++) {
      await page.waitForFunction(
        (want) => document.querySelectorAll("table tbody tr a[href*='organizationRefeCd']").length >= want,
        Math.min(total - seenRows, total > 30 ? 100 : 30),
        { timeout: 30_000 },
      ).catch(() => {});
      for (const r of await tableRows()) {
        const ref = r.href?.match(/organizationRefeCd=([^&]+)/)?.[1];
        if (!ref) continue;
        seenRows++;
        const type = (r.cells[0] ?? "").replace(/\s*\d{4}\s*/g, " ").trim();
        const nb = r.cells[0]?.match(/\b(\d{4})\b/)?.[1] ?? null;
        const prev = rows.find((x) => x.orgRef === ref);
        if (prev) {
          if (!prev.types.includes(type)) prev.types.push(type);
          prev.nb ??= nb;
          continue;
        }
        rows.push({ orgRef: ref, nb, name: r.cells[1] ?? "", country: r.cells[2] ?? "", types: [type] });
      }
      if (seenRows >= total || !(await nextPage())) break;
    }
    if (seenRows !== total) throw new Error(`${t.code}: read ${seenRows} rows but NANDO says ${total}. Not saving.`);
    list = { accessed: today, url, legislation: leg, total, rows: seenRows, bodies: rows };
    save(file, list);
    console.log(`${t.code} (${leg.name}): ${total} rows, ${rows.length} organisations`);
  }
  if (t.countOnly) continue;
  for (const b of list.bodies) {
    const e = bodies.get(b.orgRef) ?? { ...b, legislationIds: new Set() };
    e.legislationIds.add(leg.id);
    bodies.set(b.orgRef, e);
  }
}

// ---------- 3. scope: each body's notifications for the target legislations ----------
let done = 0;
for (const b of bodies.values()) {
  if (done >= limit) break;
  const file = `scope_${safe(b.orgRef)}.json`;
  const prev = load(file);
  if (prev?.legislationIds && [...b.legislationIds].every((id) => prev.legislationIds.includes(id))) continue;
  const listUrl = `${BASE}notified-bodies/notifications?organizationRefeCd=${b.orgRef}&filter=notificationStatusId:1`;
  await go(listUrl);
  const wanted = legs.filter((l) => b.legislationIds.has(l.id));
  const notifications = [];
  const covered = [];
  for (const leg of wanted) {
    const text = await lawCell(leg);
    if ((await text.count()) === 0) {
      notifications.push({ legislation: leg.name, legislationId: leg.id, url: null, items: [], note: "not listed on the body page" });
      covered.push(leg.id);
      continue;
    }
    await click(text);
    const url = page.url();
    if (!/\/notifications\/\d+/.test(url)) {
      console.log(`  could not open ${leg.name} for ${b.name}; will retry on the next run`);
      await go(listUrl);
      continue;
    }
    const rowType = lastRowType;
    const items = await itemRows(isMedical(leg.name));
    notifications.push({ legislation: leg.name, legislationId: leg.id, url, items, itemTables: true, headings: true, rowType });
    covered.push(leg.id);
    if (leg !== wanted[wanted.length - 1]) await go(listUrl);
  }
  save(file, { accessed: today, orgRef: b.orgRef, nb: b.nb, name: b.name, country: b.country, listUrl,
    legislationIds: covered, notifications });
  done++;
  if (done % 10 === 0) console.log(`scope: ${done} bodies read (${loads} page loads)`);
}

// ---------- 4. refill: notifications saved with no lines (read before the table rendered) ----------
// Body/law pairs where NANDO lists the body under more than one role (e.g. RTPO and NB under PED).
const multiRole = new Set();
for (const t of targets) {
  const leg = legFor(t.code);
  const list = leg && load(`bodies_${leg.id}.json`);
  for (const b of list?.bodies ?? []) if (b.types.length > 1 && b.types.includes("NB")) multiRole.add(`${b.orgRef}|${leg.id}`);
}
let refilled = 0;
for (const b of bodies.values()) {
  const file = `scope_${safe(b.orgRef)}.json`;
  const prev = load(file);
  if (!prev) continue;
  let changed = false;
  for (const n of prev.notifications) {
    const reopen = !n.url || (multiRole.has(`${b.orgRef}|${n.legislationId}`) && !n.rowType);
    if (!((incomplete(n) && !n.rechecked2) || needsTableReread(n) || needsHeadings(n) || reopen)) continue;
    if (reopen) {
      // open the law from the body page: not found on the first pass, or listed under more roles than NB (D-40)
      await go(prev.listUrl);
      const text = await lawCell(legs.find((l) => l.id === n.legislationId));
      if ((await text.count()) === 0) { n.rechecked2 = today; changed = true; console.log(`  ${prev.name}: ${n.legislation} still not listed`); continue; }
      try { await click(text); } catch (e) { console.log(`  ${prev.name}: could not click ${n.legislation} (${e.message.split("\n")[0]})`); continue; }
      if (!/\/notifications\/\d+/.test(page.url())) { console.log(`  ${prev.name}: ${n.legislation} did not open`); continue; }
      n.url = page.url();
      n.rowType = lastRowType;
      delete n.note;
    } else {
      await go(n.url);
    }
    const before = n.items.length;
    n.items = await itemRows(isMedical(n.legislation));
    console.log(`  ${prev.name}: ${n.legislation.slice(0, 30)} -> ${n.items.length} lines (was ${before})`);
    n.rechecked2 = today; // read with the stable wait; what's left is NANDO's own answer
    n.itemTables = true; // read from the scope tables only (D-39)
    n.headings = true; // sub-lines carry their heading (D-40)
    changed = true;
    refilled++;
  }
  if (changed) save(file, prev);
}
if (refilled) console.log(`refill: ${refilled} notifications re-read`);
if (otherTables.size) console.log(`tables skipped (not scope tables): ${[...otherTables].join(" | ")}`);

console.log(`Done. ${bodies.size} bodies in scope, ${done} read this run, ${loads} page loads.`);
await browser.close();
