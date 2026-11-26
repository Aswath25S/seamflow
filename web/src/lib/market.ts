// Market-size model. SPEC 6.7. Mirrored in pipeline/tic/model/market.py; a test (M4)
// checks both produce identical results on the real data, so keep the arithmetic and
// the iteration order exactly as written here.
import type { Assumptions, Checker, Group, Industry, Range } from "../types";

export const CORE_EXCLUDED = new Set(["other_regulated", "ai_assurance"]);
export const UPSIDE_INDUSTRY = "other_regulated";

export const ZERO: Range = { low: 0, mid: 0, high: 0 };

export function add(a: Range, b: Range): Range {
  return { low: a.low + b.low, mid: a.mid + b.mid, high: a.high + b.high };
}
export function mul(a: Range, b: Range): Range {
  return { low: a.low * b.low, mid: a.mid * b.mid, high: a.high * b.high };
}
export function scale(a: Range, k: number): Range {
  return { low: a.low * k, mid: a.mid * k, high: a.high * k };
}

/** Experts for one checker × price. */
export function checkerValue(c: Pick<Checker, "sizeBand">, a: Assumptions): Range {
  return mul(a.experts_per_checker[c.sizeBand], a.price_per_expert_per_year_eur);
}

/**
 * Value of one industry.
 * - FULL DETAIL: Σ over its checkers (experts[size_band]) × price.
 * - COUNT ONLY: there are no checker records, only a count; each counts as size `unknown`.
 * - NEXT STEP: null (never a number).
 */
export function industryValue(ind: Industry, checkers: Checker[], a: Assumptions): Range | null {
  if (ind.depth === "next") return null;
  if (ind.depth === "count") {
    if (ind.nCheckers == null) return null;
    return mul(scale(a.experts_per_checker.unknown, ind.nCheckers), a.price_per_expert_per_year_eur);
  }
  let experts = ZERO;
  for (const c of checkers) {
    if (c.industryIds.includes(ind.id)) experts = add(experts, a.experts_per_checker[c.sizeBand]);
  }
  return mul(experts, a.price_per_expert_per_year_eur);
}

export function platformDeal(group: Group, checkers: Checker[], a: Assumptions): Range {
  let experts = ZERO;
  for (const c of checkers) {
    if (c.parentGroupId === group.id) experts = add(experts, a.experts_per_checker[c.sizeBand]);
  }
  return mul(experts, a.price_per_expert_per_year_eur);
}

export interface MarketResult {
  byIndustry: { id: string; name: string; value: Range }[];
  total: Range;
  core: Range;
  upside: Range;
  slice3yr: Range;
  sliceIndustries: string[];
}

export function marketModel(industries: Industry[], checkers: Checker[], a: Assumptions): MarketResult {
  const byIndustry: MarketResult["byIndustry"] = [];
  for (const ind of industries) {
    const v = industryValue(ind, checkers, a);
    if (v) byIndustry.push({ id: ind.id, name: ind.name, value: v });
  }
  let total = ZERO;
  let core = ZERO;
  let upside = ZERO;
  for (const row of byIndustry) {
    total = add(total, row.value);
    if (!CORE_EXCLUDED.has(row.id)) core = add(core, row.value);
    if (row.id === UPSIDE_INDUSTRY) upside = add(upside, row.value);
  }
  // Top two by mid value; ties broken by id so Python and TS agree.
  const top = [...byIndustry]
    .sort((x, y) => y.value.mid - x.value.mid || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0))
    .slice(0, 2);
  let topSum = ZERO;
  for (const row of top) topSum = add(topSum, row.value);
  return {
    byIndustry,
    total,
    core,
    upside,
    slice3yr: mul(topSum, a.realistic_share_3yr),
    sliceIndustries: top.map((r) => r.id),
  };
}

// ---------- sliders (browser only) ----------

export type Preset = "low" | "mid" | "high";
export interface SliderState {
  e: number; // experts multiplier on the size-band table, 0.5–2
  p: number; // price per expert per year, €1k–€20k
  s: number; // 3-year share, 0.01–0.30
}
export const SLIDER_BOUNDS = {
  e: { min: 0.5, max: 2, step: 0.05 },
  p: { min: 1000, max: 20000, step: 500 },
  s: { min: 0.01, max: 0.3, step: 0.01 },
} as const;

/**
 * Presets move price and share to the assumption file's low/mid/high values and reset the
 * experts multiplier to 1×: the size-band table already carries the experts low–high spread.
 */
export function presetSliders(a: Assumptions, preset: Preset): SliderState {
  return { e: 1, p: a.price_per_expert_per_year_eur[preset], s: a.realistic_share_3yr[preset] };
}

/**
 * Apply slider values to the assumptions. The slider sets the MID; LOW and HIGH keep the same
 * ratio to MID as in assumptions.yaml, so every output stays a range.
 */
export function applySliders(a: Assumptions, s: SliderState): Assumptions {
  const experts = Object.fromEntries(
    Object.entries(a.experts_per_checker).map(([band, r]) => [band, scale(r, s.e)]),
  ) as Assumptions["experts_per_checker"];
  return {
    ...a,
    experts_per_checker: experts,
    price_per_expert_per_year_eur: scale(a.price_per_expert_per_year_eur, s.p / a.price_per_expert_per_year_eur.mid),
    realistic_share_3yr: scale(a.realistic_share_3yr, s.s / a.realistic_share_3yr.mid),
  };
}
