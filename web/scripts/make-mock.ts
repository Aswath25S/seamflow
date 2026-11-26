// M0 mock data. Every file is flagged `_mock: true` and every organisation name is an
// obvious placeholder ("Example Checker 014"), so nothing here can be read as a claim about a
// real organisation. Replaced by pipeline output in M5.
// Run: node scripts/make-mock.ts   (Node >= 23 strips TypeScript types natively)
import { writeFileSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { marketModel, platformDeal } from "../src/lib/market.ts";
import type {
  Assumptions,
  Charts,
  Checker,
  CheckerType,
  Finding,
  Group,
  Industry,
  Meta,
  OpenQuestion,
  PainType,
  ProductType,
  SizeBand,
} from "../src/types.ts";

const here = dirname(fileURLToPath(import.meta.url));
const OUT = join(here, "..", "public", "data");
const SNAPSHOT = "2026-11-25";

// ---------- deterministic PRNG ----------
let seed = 20261125;
function rand(): number {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
}
const pick = <T>(xs: T[]): T => xs[Math.floor(rand() * xs.length)];
function pickWeighted<T>(xs: T[], w: number[]): T {
  const total = w.reduce((a, b) => a + b, 0);
  let r = rand() * total;
  for (let i = 0; i < xs.length; i++) if ((r -= w[i]) < 0) return xs[i];
  return xs[xs.length - 1];
}

// ---------- assumptions (copied from the seed file) ----------
// Minimal YAML reader for the flat structure of assumptions.yaml.
function readAssumptions(): Assumptions {
  const text = readFileSync(join(here, "..", "..", "data", "seed", "assumptions.yaml"), "utf8");
  const num = (k: string) => Number(new RegExp(`^${k}:\\s*([0-9.]+)`, "m").exec(text)![1]);
  const range = (line: string) => {
    const m = /\{low:\s*([0-9.]+),\s*mid:\s*([0-9.]+),\s*high:\s*([0-9.]+)\}/.exec(line)!;
    return { low: Number(m[1]), mid: Number(m[2]), high: Number(m[3]) };
  };
  const lineOf = (k: string) => new RegExp(`^\\s*${k}:.*$`, "m").exec(text)![0];
  const weights = /score_weights:\s*\{([^}]*)\}/.exec(text)![1];
  const rationale: Record<string, string> = {};
  for (const m of text.matchAll(/^\s{2}(\w+):\s*"([^"]*)"/gm)) rationale[m[1]] = m[2];
  return {
    capacity_pain_max_checkers: num("capacity_pain_max_checkers"),
    competition_pain_min_checkers: num("competition_pain_min_checkers"),
    experts_per_checker: {
      S: range(lineOf("S")),
      M: range(lineOf("M")),
      L: range(lineOf("L")),
      XL: range(lineOf("XL")),
      unknown: range(lineOf("unknown")),
    },
    price_per_expert_per_year_eur: range(lineOf("price_per_expert_per_year_eur")),
    realistic_share_3yr: range(lineOf("realistic_share_3yr")),
    score_weights: Object.fromEntries(
      weights.split(",").map((kv) => kv.split(":").map((s) => s.trim())).map(([k, v]) => [k, Number(v)]),
    ) as Assumptions["score_weights"],
    rationale,
  };
}
const A = readAssumptions();

// ---------- industries ----------
const NANDO = { label: "NANDO (EU Single Market Compliance Space) — MOCK", url: "https://webgate.ec.europa.eu/single-market-compliance-space/", accessed: SNAPSHOT };
const UKAS = { label: "UKAS directory — MOCK", url: "https://www.ukas.com/", accessed: SNAPSHOT };

type PtSeed = [id: string, name: string, basis: string, weight: number];
const PT: Record<string, PtSeed[]> = {
  medical: [
    ["med_active_implants", "Active implants", "MDR", 0.08],
    ["med_nonactive_implants", "Non-active implants", "MDR", 2],
    ["med_surgical", "Surgical & wound-care devices", "MDR", 6],
    ["med_imaging", "Imaging & monitoring equipment", "MDR", 4],
    ["med_software", "Medical software", "MDR", 3],
    ["med_sterile", "Sterile & single-use devices", "MDR", 5],
    ["med_medicinal", "Devices with medicinal substances", "MDR", 0.15],
    ["ivd_high_risk", "High-risk lab tests", "IVDR", 0.1],
    ["ivd_self_test", "Self-tests & near-patient tests", "IVDR", 1.2],
    ["ivd_companion", "Companion diagnostics", "IVDR", 0.06],
    ["ivd_other", "Other lab tests", "IVDR", 1.5],
  ],
  machinery: [
    ["mach_high_risk", "High-risk machines", "Machinery", 6],
    ["mach_safety_components", "Machine safety components", "Machinery", 4],
    ["mach_lifts", "Lifts", "Lifts", 5],
    ["mach_lift_components", "Lift safety components", "Lifts", 3],
    ["mach_cableways", "Cableway subsystems", "Cableways", 0.1],
    ["mach_outdoor", "Outdoor equipment noise", "Outdoor noise", 2.5],
  ],
  electrical: [
    ["elec_radio", "Radio & connected devices", "RED", 5],
    ["elec_emc", "Electromagnetic compatibility", "EMC", 6],
    ["elec_atex_equipment", "Explosion-proof equipment", "ATEX", 3],
    ["elec_atex_systems", "Protective systems for explosive atmospheres", "ATEX", 0.15],
  ],
  energy: [
    ["en_pressure", "Pressure equipment", "PED", 8],
    ["en_pressure_materials", "Pressure equipment materials", "PED", 3],
    ["en_simple_vessels", "Simple pressure vessels", "SPVD", 4],
    ["en_gas", "Gas appliances", "GAR", 2],
    ["en_transportable", "Gas cylinders & tanks", "TPED", 0.25],
  ],
  other_regulated: [
    ["oth_ppe", "Personal protective equipment", "PPE", 4],
    ["oth_toys", "Toys", "Toys", 2],
    ["oth_measuring", "Measuring instruments", "MID", 5],
    ["oth_marine", "Marine equipment", "MED", 1.5],
    ["oth_craft", "Recreational craft", "RCD", 0.2],
  ],
};

const industrySeeds: Omit<Industry, "nCheckers" | "nGroups" | "nProductTypes" | "marketEstimateEur">[] = [
  { id: "medical", name: "Medical devices", plainDescription: "Devices, lab tests and medical software that need a certificate before they can be sold in the EU.", subSectors: ["Devices", "Lab tests (IVD)", "Medical software"], depth: "full", legallyRequired: "yes", upcomingRules: [], sources: [NANDO] },
  { id: "machinery", name: "Machinery & industrial safety", plainDescription: "Machines, lifts, cableways and outdoor equipment that must be checked for safety before sale.", subSectors: ["Machine safety", "Lifts", "Cableways", "Outdoor equipment"], depth: "full", legallyRequired: "yes", upcomingRules: [{ date: "2027-01-20", text: "MOCK — upcoming rule shown only once verified.", sourceUrl: "#", verified: true }], sources: [NANDO] },
  { id: "electrical", name: "Electrical, electronics & connectivity", plainDescription: "Wireless and connected devices, electromagnetic compatibility and equipment for explosive atmospheres.", subSectors: ["Wireless/connected devices", "EMC", "Equipment for explosive atmospheres"], depth: "full", legallyRequired: "yes", upcomingRules: [], sources: [NANDO] },
  { id: "energy", name: "Energy & infrastructure", plainDescription: "Pressure equipment for oil, gas and power, gas appliances and transportable pressure equipment.", subSectors: ["Pressure equipment (oil & gas, power)", "Gas appliances", "Transportable pressure equipment"], depth: "full", legallyRequired: "yes", upcomingRules: [], sources: [NANDO] },
  { id: "other_regulated", name: "Other regulated products", plainDescription: "Regulated products beyond Seamflow's listed industries, shown as upside.", subSectors: ["PPE", "Toys", "Measuring instruments", "Marine", "Recreational craft"], depth: "full", legallyRequired: "yes", upcomingRules: [], sources: [NANDO] },
  { id: "management_systems", name: "Management systems", plainDescription: "Not an industry: ISO certificates are issued to companies in every industry.", subSectors: ["ISO 9001 quality", "ISO 27001 information security", "ISO 45001 workplace safety"], depth: "count", legallyRequired: "no", upcomingRules: [], sources: [UKAS] },
  { id: "food", name: "Food, health & nutrition", plainDescription: "Food-safety certification such as ISO 22000 and FSSC 22000.", subSectors: ["Food-safety certification (ISO 22000 / FSSC 22000)"], depth: "count", legallyRequired: "mixed", upcomingRules: [], sources: [UKAS] },
  { id: "automotive", name: "Automotive", plainDescription: "Vehicle type approval by approved technical services.", subSectors: ["Vehicle type approval"], depth: "next", legallyRequired: "yes", upcomingRules: [], sources: [], nextStep: { dataNeeded: "The list of technical services each type-approval authority has designated, per country.", whereItLives: "National type-approval authorities publish these lists separately; there is no single EU register." } },
  { id: "aerospace", name: "Aerospace & defence", plainDescription: "Aerospace quality certification.", subSectors: ["Aerospace quality certification"], depth: "next", legallyRequired: "mixed", upcomingRules: [], sources: [], nextStep: { dataNeeded: "Certification bodies accredited for aerospace quality-management standards.", whereItLives: "Aerospace quality-certification registers (to be verified)." } },
  { id: "ai_assurance", name: "Emerging: AI assurance", plainDescription: "Checking AI systems are safe and work as claimed.", subSectors: ["AI system assurance"], depth: "next", legallyRequired: "emerging", upcomingRules: [], sources: [], nextStep: { dataNeeded: "An official list of bodies approved to assess AI systems. No counts until one exists.", whereItLives: "Narrative only for now: the UK AI assurance consortium and EU conformity-assessment rules for AI systems." } },
];

// ---------- groups and checkers ----------
const COUNTRIES = ["DE", "FR", "IT", "ES", "NL", "BE", "PL", "CZ", "AT", "SE", "FI", "DK", "IE", "PT", "GR", "HU", "SK", "SI", "HR", "RO", "NO", "CH", "TR"];
const CW = [14, 9, 12, 8, 6, 4, 6, 5, 4, 3, 2, 2, 2, 2, 2, 3, 2, 2, 2, 2, 1, 1, 3];
const FULL = ["medical", "machinery", "electrical", "energy", "other_regulated"];
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

interface GroupSeed { id: string; name: string; countries: number; entities: number; industries: number; band: SizeBand }
const bigGroups: GroupSeed[] = [];
for (let i = 0; i < 14; i++) {
  const countries = i < 5 ? 6 + Math.floor(rand() * 8) : i < 9 ? 2 + Math.floor(rand() * 3) : 1;
  bigGroups.push({
    id: `grp_example_${LETTERS[i].toLowerCase()}`,
    name: `Example Group ${LETTERS[i]}`,
    countries,
    entities: Math.max(countries, Math.round(countries * (1 + rand()))),
    industries: i < 5 ? 4 + Math.floor(rand() * 2) : i < 9 ? 2 + Math.floor(rand() * 2) : 2,
    band: i < 3 ? "XL" : i < 6 ? "L" : i < 10 ? "M" : "unknown",
  });
}

const checkers: Checker[] = [];
let n = 0;
function newChecker(groupId: string, country: string, industries: string[], band: SizeBand | null): Checker {
  n++;
  const id = `nb_${String(1000 + n * 7).padStart(4, "0")}`;
  const productTypeIds: string[] = [];
  for (const ind of industries) {
    const pts = PT[ind];
    const k = 1 + Math.floor(rand() * Math.min(pts.length, 5));
    for (let j = 0; j < k; j++) {
      const pt = pickWeighted(pts, pts.map((p) => p[3]));
      if (!productTypeIds.includes(pt[0])) productTypeIds.push(pt[0]);
    }
  }
  const breadth = productTypeIds.length;
  const sizeBand: SizeBand = band ?? (breadth >= 15 ? "L" : breadth >= 6 ? "M" : breadth >= 1 ? "S" : "unknown");
  return {
    id,
    name: `Example Checker ${String(n).padStart(3, "0")}`,
    nbNumber: id.slice(3),
    country,
    industryIds: industries,
    productTypeIds,
    parentGroupId: groupId,
    checkerType: "specialist",
    legallyRequired: true,
    ukApproved: rand() < 0.08 ? true : "unknown",
    sizeBand,
    sizeBasis: band ? "manual" : "scope_breadth",
    targetScore: 0,
    scoreBreakdown: [],
    scoreReasons: [],
    firstCallQuestions: [],
    sourceUrl: "#mock-official-record",
  };
}

for (const g of bigGroups) {
  const countries = new Set<string>();
  while (countries.size < g.countries) countries.add(pickWeighted(COUNTRIES, CW));
  const inds = new Set<string>();
  while (inds.size < g.industries) inds.add(pick(FULL));
  const cl = [...countries];
  for (let i = 0; i < g.entities; i++) {
    const subset = [...inds].filter(() => rand() < 0.7);
    if (!subset.length) subset.push([...inds][0]);
    checkers.push(newChecker(g.id, cl[i % cl.length], subset, g.band));
  }
}
// Independent single-entity checkers.
while (checkers.length < 230) {
  const k = rand() < 0.75 ? 1 : 2;
  const inds = new Set<string>();
  while (inds.size < k) inds.add(pickWeighted(FULL, [3, 3, 2, 2.5, 2]));
  checkers.push(newChecker(`grp_own_${n + 1}`, pickWeighted(COUNTRIES, CW), [...inds], null));
}

// ---------- product types + pain ----------
const productTypes: ProductType[] = [];
for (const [industryId, pts] of Object.entries(PT)) {
  for (const [id, name, basis] of pts) {
    const nCheckers = checkers.filter((c) => c.productTypeIds.includes(id)).length;
    const painType: PainType =
      nCheckers <= A.capacity_pain_max_checkers ? "capacity" : nCheckers >= A.competition_pain_min_checkers ? "competition" : "none";
    productTypes.push({ id, industryId, name, legalBasis: basis, nCheckers, painType, sourceCodes: ["MOCK"] });
  }
}
const ptById = new Map(productTypes.map((p) => [p.id, p]));

// ---------- groups ----------
const groupIds = [...new Set(checkers.map((c) => c.parentGroupId))];
const groups: Group[] = groupIds.map((gid) => {
  const cs = checkers.filter((c) => c.parentGroupId === gid);
  const countries = [...new Set(cs.map((c) => c.country))].sort();
  const industryIds = [...new Set(cs.flatMap((c) => c.industryIds))];
  const checkerType: CheckerType = countries.length >= 5 ? "global_group" : countries.length >= 2 ? "regional" : "specialist"; // 1 country, any number of industries: see DECISIONS D-06
  const seedG = bigGroups.find((g) => g.id === gid);
  const g: Group = {
    id: gid,
    name: seedG?.name ?? cs[0].name,
    checkerType,
    nCheckers: cs.length,
    industryIds,
    countries,
    nProductTypes: new Set(cs.flatMap((c) => c.productTypeIds)).size,
    sizeBand: seedG?.band ?? cs[0].sizeBand,
    platformDealEur: { low: 0, mid: 0, high: 0 },
  };
  g.platformDealEur = platformDeal(g, checkers, A);
  for (const c of cs) c.checkerType = checkerType;
  return g;
});
const groupById = new Map(groups.map((g) => [g.id, g]));

// ---------- score, reasons, questions ----------
const W = A.score_weights;
const SIZE_SCORE: Record<SizeBand, number> = { XL: 100, L: 80, M: 55, S: 30, unknown: 45 };
const prox = (cc: string) => (cc === "GB" ? 100 : ["DE", "FR", "NL", "IE"].includes(cc) ? 80 : ["CH", "TR"].includes(cc) ? 40 : 60);
for (const c of checkers) {
  const g = groupById.get(c.parentGroupId)!;
  const fit = c.industryIds.includes("medical") ? 100 : 70;
  const painPts = c.productTypeIds.filter((id) => ptById.get(id)!.painType !== "none");
  const pain = c.productTypeIds.length ? (painPts.length / c.productTypeIds.length) * 100 : 0;
  const reach = Math.min(100, 20 + 20 * (g.industryIds.length - 1) + 10 * (g.countries.length - 1));
  const factors = [
    { factor: "Industry fit", value: fit, weight: W.industry_fit, note: fit === 100 ? "Medical devices: Seamflow's lead industry" : "Other full-detail industry" },
    { factor: "Size", value: SIZE_SCORE[c.sizeBand], weight: W.size, note: `Size band ${c.sizeBand} (${c.sizeBasis === "manual" ? "from public pages" : "from scope breadth"})` },
    { factor: "Pain exposure", value: Math.round(pain), weight: W.pain, note: `${painPts.length} of ${c.productTypeIds.length} product types in capacity or competition pain` },
    { factor: "Platform reach", value: reach, weight: W.platform_reach, note: `Group spans ${g.industryIds.length} industries and ${g.countries.length} countries` },
    { factor: "Proximity", value: prox(c.country), weight: W.proximity, note: `Based in ${c.country}` },
  ];
  c.scoreBreakdown = factors;
  c.targetScore = Math.round(factors.reduce((s, f) => s + f.value * f.weight, 0));
  const top = [...factors].sort((a, b) => b.value * b.weight - a.value * a.weight).slice(0, 3);
  c.scoreReasons = top.slice(0, 2 + (rand() < 0.5 ? 1 : 0)).map((f) => {
    if (f.factor === "Pain exposure") return `Approved for ${painPts.length} of its ${c.productTypeIds.length} product types where checkers are either scarce or crowded.`;
    if (f.factor === "Platform reach") return `Part of a group present in ${g.countries.length} countries and ${g.industryIds.length} industries, so one platform decision could cover many sites.`;
    if (f.factor === "Industry fit") return fit === 100 ? "Certifies medical devices, where approvals can take more than a year." : "Works in an industry Seamflow already lists.";
    if (f.factor === "Size") return `Size band ${c.sizeBand}, a team large enough to feel reviewer-capacity limits.`;
    return `Based in ${c.country}, within easy reach of a London team.`;
  });
  const cap = c.productTypeIds.map((id) => ptById.get(id)!).find((p) => p.painType === "capacity");
  const comp = c.productTypeIds.some((id) => ptById.get(id)!.painType === "competition");
  const qs = [
    "Which workflow would you pilot first: intake and completeness checks, technical review, or reporting?",
    "Who would sponsor this, and which number would they judge it on: cycle time, backlog, or reviewer hours?",
  ];
  if (cap) qs.push(`How long is your current queue for ${cap.name.toLowerCase()}, and what limits it: reviewers, auditors, or client back-and-forth?`);
  else if (comp) qs.push("When you win or lose a renewal, how much is turnaround and visibility versus price?");
  else if (c.checkerType === "global_group") qs.push("Are you standardising one platform across countries, and who owns that decision?");
  else qs.push("Where must human sign-off stay, and how do you evidence it to your designating authority?");
  c.firstCallQuestions = qs;
}

// ---------- industries with counts + market ----------
const industries: Industry[] = industrySeeds.map((s) => {
  if (s.depth === "full") {
    const cs = checkers.filter((c) => c.industryIds.includes(s.id));
    return {
      ...s,
      nCheckers: cs.length,
      nGroups: new Set(cs.map((c) => c.parentGroupId)).size,
      nProductTypes: PT[s.id].length,
      marketEstimateEur: null,
    };
  }
  if (s.depth === "count") {
    const breakdown = s.id === "management_systems"
      ? [{ country: "GB", scheme: "ISO 9001", n: 61 }, { country: "GB", scheme: "ISO 27001", n: 44 }, { country: "GB", scheme: "ISO 45001", n: 38 }]
      : [{ country: "GB", scheme: "ISO 22000", n: 9 }, { country: "GB", scheme: "FSSC 22000", n: 14 }];
    return { ...s, nCheckers: s.id === "management_systems" ? 78 : 17, nGroups: null, nProductTypes: null, marketEstimateEur: null, countBreakdown: breakdown };
  }
  return { ...s, nCheckers: null, nGroups: null, nProductTypes: null, marketEstimateEur: null };
});
const market = marketModel(industries, checkers, A);
for (const ind of industries) ind.marketEstimateEur = market.byIndustry.find((r) => r.id === ind.id)?.value ?? null;

// ---------- meta, findings, charts ----------
const meta: Meta = {
  snapshotDate: SNAPSHOT,
  buildCostUsd: 0,
  counts: {
    industries: industries.filter((i) => i.depth !== "next").length,
    productTypes: productTypes.length,
    checkers: checkers.length,
    groups: groups.length,
  },
  sources: [NANDO, UKAS],
  seamflowPosts: [
    { label: "What separates successful AI adoption in TIC", url: "https://www.seamflow.com/blog/what-separates-successful-ai-adoption-in-tic", accessed: SNAPSHOT },
    { label: "Leadership mindset for AI transformation in TIC", url: "https://www.seamflow.com/blog/leadership-mindset-ai-transformation-tic", accessed: SNAPSHOT },
    { label: "AI and the competitive landscape in TIC", url: "https://www.seamflow.com/blog/ai-competitive-landscape-tic-five-years", accessed: SNAPSHOT },
  ],
};

const byPain = (t: PainType) => productTypes.filter((p) => p.painType === t);
const tightest = [...byPain("capacity")].sort((a, b) => a.nCheckers - b.nCheckers)[0];
const crowded = [...byPain("competition")].sort((a, b) => b.nCheckers - a.nCheckers)[0];
const biggestInd = [...market.byIndustry].sort((a, b) => b.value.mid - a.value.mid)[0];
const biggestGroup = [...groups].sort((a, b) => b.platformDealEur.mid - a.platformDealEur.mid)[0];
const eur = (v: number) => `€${(v / 1e6).toFixed(1)}M`;
const findings: Finding[] = [
  { eyebrow: "Biggest industry", headline: `${biggestInd.name}: ${eur(biggestInd.value.mid)} a year`, body: "MOCK — the largest estimated market by reviewer headcount × price.", deepLink: `?industry=${biggestInd.id}#explore` },
  { eyebrow: "Tightest bottleneck", headline: `${tightest.nCheckers} checkers for ${tightest.name.toLowerCase()}`, body: "MOCK — the product type with the fewest approved checkers.", deepLink: `?industry=${tightest.industryId}&product=${tightest.id}#explore` },
  { eyebrow: "Most crowded", headline: `${crowded.nCheckers} checkers for ${crowded.name.toLowerCase()}`, body: "MOCK — the most checkers chasing the same manufacturers.", deepLink: `?industry=${crowded.industryId}&product=${crowded.id}#explore` },
  { eyebrow: "Biggest platform deal", headline: `${biggestGroup.name}: ${biggestGroup.nCheckers} checkers`, body: `MOCK — ${biggestGroup.countries.length} countries, ${biggestGroup.industryIds.length} industries under one group.`, deepLink: `?group=${biggestGroup.id}#groups` },
];

const totalEntities = checkers.length;
const topGroups = [...groups].sort((a, b) => b.nCheckers - a.nCheckers).slice(0, 10);
let cum = 0;
const chartBase = { source: "NANDO — MOCK", sourceUrl: NANDO.url, snapshotDate: SNAPSHOT };
const charts: Charts = {
  checkersPerIndustry: {
    ...chartBase,
    title: "Approved checkers per industry",
    takeaway: "MOCK — takeaway written from the real data in M5.",
    rows: industries.filter((i) => i.nCheckers != null && i.depth === "full").map((i) => ({ industryId: i.id, name: i.name, n: i.nCheckers! })).sort((a, b) => b.n - a.n),
  },
  painStrip: {
    ...chartBase,
    title: "Capacity vs competition pain by product type",
    takeaway: "MOCK — takeaway written from the real data in M5.",
    rows: productTypes.map((p) => ({ productTypeId: p.id, name: p.name, industryId: p.industryId, nCheckers: p.nCheckers, painType: p.painType })),
  },
  concentration: {
    ...chartBase,
    title: "How concentrated the market is",
    takeaway: "MOCK — takeaway written from the real data in M5.",
    rows: topGroups.map((g) => {
      const share = g.nCheckers / totalEntities;
      cum += share;
      return { groupId: g.id, name: g.name, nCheckers: g.nCheckers, share, cumulativeShare: cum };
    }),
  },
};

// Open questions come from the real seed file (they are not mock data), converted to camelCase.
const oqText = readFileSync(join(here, "..", "..", "data", "seed", "open_questions.yaml"), "utf8");
const openQuestions: OpenQuestion[] = [...oqText.matchAll(/- question: (.*)\n\s+why_it_matters: (.*)\n\s+what_would_settle_it: (.*)/g)].map((m) => ({
  question: m[1].trim(),
  whyItMatters: m[2].trim(),
  whatWouldSettleIt: m[3].trim(),
}));

// ---------- write ----------
const write = (file: string, data: unknown, mock = true) =>
  writeFileSync(join(OUT, file), JSON.stringify(mock ? { _mock: true, data } : { data }) + "\n");
write("meta.json", meta);
write("industries.json", industries);
write("product_types.json", productTypes);
write("checkers.json", checkers);
write("groups.json", groups);
write("assumptions.json", A, false);
write("findings.json", findings);
write("charts.json", charts);
write("open_questions.json", openQuestions, false);

const header = "checker_id,checker_name,nb_number,country,parent_group,checker_type,industry_id,product_type_id,product_type,legal_basis,pain_type,size_band,size_basis,target_score,uk_approved,source_url";
const rows = checkers.flatMap((c) =>
  c.productTypeIds.map((pid) => {
    const p = ptById.get(pid)!;
    const cells = [c.id, c.name, c.nbNumber ?? "", c.country, groupById.get(c.parentGroupId)!.name, c.checkerType, p.industryId, p.id, p.name, p.legalBasis, p.painType, c.sizeBand, c.sizeBasis, c.targetScore, String(c.ukApproved), c.sourceUrl];
    return cells.map((v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v)).join(",");
  }),
);
writeFileSync(join(OUT, "tic_market_map.csv"), `# MOCK DATA (M0) — replaced by pipeline output in M5\n${header}\n${rows.join("\n")}\n`);

console.log(
  `mock: ${checkers.length} checkers, ${groups.length} groups, ${productTypes.length} product types; ` +
    `capacity=${byPain("capacity").length} competition=${byPain("competition").length}; total mid=${eur(market.total.mid)}`,
);
