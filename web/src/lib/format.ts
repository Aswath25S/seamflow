import type { CheckerType, Depth, LegalStatus, Range, SizeBand } from "../types";

const intFmt = new Intl.NumberFormat("en-GB");

export function formatInt(n: number | null | undefined): string {
  return n == null || Number.isNaN(n) ? "—" : intFmt.format(n);
}

export function plural(n: number | null | undefined, word: string): string {
  return `${formatInt(n)} ${n === 1 ? word : `${word}s`}`;
}

/** The parent-group label for a checker, or "" when the checker is its own group (same name). */
export function groupLabel(c: { name: string }, group: string): string {
  const norm = (x: string) => x.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  return !group || group === "—" || norm(group) === norm(c.name) ? "" : group;
}

/** Split a euro amount into a display number and unit, e.g. 12_300_000 -> {value:"12.3", unit:"M"}. */
export function eurParts(n: number | null | undefined): { prefix: string; value: string; unit: string } {
  if (n == null || Number.isNaN(n)) return { prefix: "", value: "—", unit: "" };
  const abs = Math.abs(n);
  const [div, unit] = abs >= 1e9 ? [1e9, "B"] : abs >= 1e6 ? [1e6, "M"] : abs >= 1e3 ? [1e3, "k"] : [1, ""];
  const v = n / div;
  const digits = Math.abs(v) >= 100 || div === 1 ? 0 : 1;
  return { prefix: "€", value: v.toFixed(digits).replace(/\.0$/, ""), unit };
}

export function formatEur(n: number | null | undefined): string {
  const p = eurParts(n);
  return p.value === "—" ? "—" : `${p.prefix}${p.value}${p.unit}`;
}

export function formatRange(r: Range | null | undefined): string {
  if (!r) return "—";
  return `${formatEur(r.low)}–${formatEur(r.high)}`;
}

export function formatPct(x: number, digits = 0): string {
  return `${(x * 100).toFixed(digits)}%`;
}

let regionNames: Intl.DisplayNames | null = null;
export function countryName(iso2: string): string {
  try {
    regionNames ??= new Intl.DisplayNames(["en-GB"], { type: "region" });
    return regionNames.of(iso2.toUpperCase()) ?? iso2;
  } catch {
    return iso2;
  }
}

export function formatDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export const DEPTH_LABEL: Record<Depth, string> = { full: "Full detail", count: "Count only", next: "Next step" };
export const LEGAL_LABEL: Record<LegalStatus, string> = {
  yes: "Legally required",
  no: "Voluntary",
  mixed: "Mixed",
  emerging: "Emerging",
};
export const TYPE_LABEL: Record<CheckerType, string> = {
  global_group: "Global group",
  regional: "Regional",
  specialist: "Specialist",
};
export const SIZE_LABEL: Record<SizeBand, string> = { S: "S", M: "M", L: "L", XL: "XL", unknown: "Size unknown" };
