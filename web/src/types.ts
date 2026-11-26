// Mirrors SPEC.md section 5. Additions beyond section 5 are marked ADDITION and logged
// in docs/DECISIONS.md.

export type Depth = "full" | "count" | "next";
export type LegalStatus = "yes" | "no" | "mixed" | "emerging";
export type CheckerType = "global_group" | "regional" | "specialist";
export type SizeBand = "S" | "M" | "L" | "XL" | "unknown";
export type PainType = "capacity" | "competition" | "none";
export type Range = { low: number; mid: number; high: number };

export interface Source {
  label: string;
  url: string;
  accessed: string; // YYYY-MM-DD
}

export interface Industry {
  id: string;
  name: string;
  plainDescription: string;
  subSectors: string[];
  depth: Depth;
  legallyRequired: LegalStatus;
  nCheckers: number | null;
  nGroups: number | null;
  nProductTypes: number | null;
  marketEstimateEur: Range | null; // null for "next" depth
  upcomingRules: { date: string; text: string; sourceUrl: string; verified: boolean }[];
  sources: Source[];
  /** ADDITION: COUNT ONLY industries show counts by country and scheme (SPEC 11.4). */
  countBreakdown?: { country: string; scheme: string; n: number }[];
  /** ADDITION: NEXT STEP industries show what data is needed and where it lives (SPEC 11.4). */
  nextStep?: { dataNeeded: string; whereItLives: string; url?: string };
}

export interface ProductType {
  id: string;
  industryId: string;
  name: string; // plain English
  legalBasis: string; // e.g. "MDR"
  nCheckers: number;
  painType: PainType;
  sourceCodes: string[];
}

export interface ScoreFactor {
  factor: string;
  value: number;
  weight: number;
  note: string;
}

export interface Checker {
  id: string;
  name: string;
  nbNumber: string | null;
  country: string; // ISO-2
  industryIds: string[];
  productTypeIds: string[];
  parentGroupId: string;
  checkerType: CheckerType;
  legallyRequired: boolean;
  ukApproved: boolean | "unknown";
  sizeBand: SizeBand;
  sizeBasis: "manual" | "scope_breadth";
  targetScore: number; // 0–100
  scoreBreakdown: ScoreFactor[];
  scoreReasons: string[]; // 2–3 plain sentences
  firstCallQuestions: string[]; // 2–3
  sourceUrl: string; // official record
}

export interface Group {
  id: string;
  name: string;
  checkerType: CheckerType;
  nCheckers: number;
  industryIds: string[];
  countries: string[];
  nProductTypes: number;
  sizeBand: SizeBand;
  platformDealEur: Range;
}

export interface Meta {
  snapshotDate: string;
  buildCostUsd: 0;
  counts: { industries: number; productTypes: number; checkers: number; groups: number };
  sources: Source[];
  seamflowPosts: Source[];
}

/** assumptions.json is a copy of data/seed/assumptions.yaml. */
export interface Assumptions {
  capacity_pain_max_checkers: number;
  competition_pain_min_checkers: number;
  experts_per_checker: Record<SizeBand, Range>;
  price_per_expert_per_year_eur: Range;
  realistic_share_3yr: Range;
  score_weights: Record<"industry_fit" | "size" | "pain" | "platform_reach" | "proximity", number>;
  rationale: Record<string, string>;
}

export interface Finding {
  eyebrow: string;
  headline: string;
  body: string;
  deepLink: string;
}

export interface OpenQuestion {
  question: string;
  whyItMatters: string;
  whatWouldSettleIt: string;
}

export interface ChartMeta {
  title: string;
  takeaway: string;
  source: string;
  sourceUrl: string;
  snapshotDate: string;
}

export interface Charts {
  checkersPerIndustry: ChartMeta & { rows: { industryId: string; name: string; n: number }[] };
  painStrip: ChartMeta & {
    rows: { productTypeId: string; name: string; industryId: string; nCheckers: number; painType: PainType }[];
  };
  concentration: ChartMeta & {
    rows: { groupId: string; name: string; nCheckers: number; share: number; cumulativeShare: number }[];
  };
}

/**
 * ADDITION: every JSON file is wrapped in an envelope so mock data can be flagged
 * (`_mock: true`, SPEC 15 M0) without changing the section 5 shapes inside `data`.
 */
export interface Envelope<T> {
  _mock?: boolean;
  data: T;
}
