import { describe, expect, it } from "vitest";
import type { Assumptions, Checker, Group, Industry } from "../types";
import { applySliders, industryValue, marketModel, platformDeal, presetSliders } from "./market";

const A: Assumptions = {
  capacity_pain_max_checkers: 5,
  competition_pain_min_checkers: 20,
  experts_per_checker: {
    S: { low: 5, mid: 10, high: 20 },
    M: { low: 20, mid: 40, high: 70 },
    L: { low: 70, mid: 120, high: 200 },
    XL: { low: 200, mid: 350, high: 600 },
    unknown: { low: 5, mid: 15, high: 40 },
  },
  price_per_expert_per_year_eur: { low: 3000, mid: 6000, high: 12000 },
  realistic_share_3yr: { low: 0.05, mid: 0.1, high: 0.2 },
  score_weights: { industry_fit: 0.25, size: 0.2, pain: 0.2, platform_reach: 0.2, proximity: 0.15 },
  rationale: {},
};

const ind = (id: string, depth: Industry["depth"], nCheckers: number | null = null): Industry => ({
  id, name: id, plainDescription: "", subSectors: [], depth, legallyRequired: "yes",
  nCheckers, nGroups: null, nProductTypes: null, marketEstimateEur: null, upcomingRules: [], sources: [],
});
const chk = (id: string, industryIds: string[], sizeBand: Checker["sizeBand"], parentGroupId = "g1"): Checker => ({
  id, name: id, nbNumber: null, country: "DE", industryIds, productTypeIds: [], parentGroupId,
  checkerType: "specialist", legallyRequired: true, ukApproved: "unknown", sizeBand, sizeBasis: "manual",
  targetScore: 0, scoreBreakdown: [], scoreReasons: [], firstCallQuestions: [], sourceUrl: "",
});

describe("market model", () => {
  const industries = [ind("medical", "full"), ind("machinery", "full"), ind("other_regulated", "full"), ind("management_systems", "count", 10), ind("automotive", "next")];
  const checkers = [chk("a", ["medical"], "S"), chk("b", ["medical", "machinery"], "M"), chk("c", ["other_regulated"], "L", "g2")];

  it("sums experts per checker × price, pairing low/mid/high", () => {
    expect(industryValue(industries[0], checkers, A)).toEqual({ low: 25 * 3000, mid: 50 * 6000, high: 90 * 12000 });
  });
  it("counts COUNT ONLY industries as size unknown and NEXT STEP as null", () => {
    expect(industryValue(industries[3], checkers, A)).toEqual({ low: 50 * 3000, mid: 150 * 6000, high: 400 * 12000 });
    expect(industryValue(industries[4], checkers, A)).toBeNull();
  });
  it("splits total, core and upside", () => {
    const r = marketModel(industries, checkers, A);
    expect(r.byIndustry.map((x) => x.id)).toEqual(["medical", "machinery", "other_regulated", "management_systems"]);
    expect(r.upside).toEqual({ low: 70 * 3000, mid: 120 * 6000, high: 200 * 12000 });
    expect(r.total.mid).toBe(r.core.mid + r.upside.mid);
  });
  it("takes the 3-year slice from the top two industries by mid", () => {
    const r = marketModel(industries, checkers, A);
    expect(r.sliceIndustries).toEqual(["management_systems", "other_regulated"]);
    expect(r.slice3yr.mid).toBeCloseTo((150 * 6000 + 120 * 6000) * 0.1);
  });
  it("computes platform deals per group", () => {
    const g = { id: "g1" } as Group;
    expect(platformDeal(g, checkers, A).mid).toBe(50 * 6000);
  });
  it("sliders keep ranges and presets reset the experts multiplier", () => {
    expect(presetSliders(A, "low")).toEqual({ e: 1, p: 3000, s: 0.05 });
    const b = applySliders(A, { e: 2, p: 9000, s: 0.15 });
    expect(b.experts_per_checker.S).toEqual({ low: 10, mid: 20, high: 40 });
    expect(b.price_per_expert_per_year_eur).toEqual({ low: 4500, mid: 9000, high: 18000 });
    expect(b.realistic_share_3yr.mid).toBeCloseTo(0.15);
    expect(b.realistic_share_3yr.high).toBeCloseTo(0.3);
  });
});
