import { describe, expect, it } from "vitest";
import { PAGES, nextPage, normalisePath, oldPathTarget, pageForId, resolveHref } from "./route";

const at = (pathname: string, search = "") => ({ pathname, search });

describe("pages (D-43)", () => {
  it("seven pages with short labels, Method and About last", () => {
    expect(PAGES.map((p) => p.label)).toEqual(["Overview", "Checkers", "Bottlenecks", "Targets", "Market", "Method", "About"]);
  });
  it("every section belongs to exactly one page", () => {
    const ids = PAGES.flatMap((p) => p.sections);
    expect(new Set(ids).size).toBe(ids.length);
    expect(pageForId("explore")).toBe("/checkers");
    expect(pageForId("groups")).toBe("/targets");
    expect(pageForId("m-market")).toBe("/method");
    expect(pageForId("nope")).toBeNull();
  });
  it("unknown paths fall back to the overview; earlier paths map to their new page", () => {
    expect(normalisePath("/checkers/")).toBe("/checkers");
    expect(normalisePath("/whatever")).toBe("/");
    expect(oldPathTarget("/explore")).toBe("/checkers");
    expect(oldPathTarget("/where-to-sell/")).toBe("/targets");
  });
  it("pages run in order and the last one has no next", () => {
    expect(nextPage("/")?.path).toBe("/checkers");
    expect(nextPage("/about")).toBeNull();
  });
});

describe("resolveHref", () => {
  it("sends an anchor on another page to that page, keeping the URL state", () => {
    expect(resolveHref("#groups", at("/", "?f_country=DE"))).toBe("/targets?f_country=DE#groups");
  });
  it("leaves same-page anchors to the browser", () => {
    expect(resolveHref("#m-score", at("/method"))).toBeNull();
    expect(resolveHref("#main", at("/checkers"))).toBeNull();
  });
  it("maps old one-page deep links", () => {
    expect(resolveHref("?industry=medical#explore", at("/"))).toBe("/checkers?industry=medical#explore");
    expect(resolveHref("?group=tuv_sud#groups", at("/"))).toBe("/targets?group=tuv_sud#groups");
  });
  it("maps the earlier page paths, using the anchor when it names another page", () => {
    expect(resolveHref("/explore?industry=medical", at("/"))).toBe("/checkers?industry=medical");
    expect(resolveHref("/where-to-sell#pain", at("/"))).toBe("/bottlenecks#pain");
    expect(resolveHref("/pain", at("/"))).toBe("/bottlenecks");
    expect(resolveHref("/scarce-crowded", at("/"))).toBe("/bottlenecks");
    expect(resolveHref("/hotspots", at("/"))).toBe("/bottlenecks");
    expect(resolveHref("/where-to-sell?group=x#groups", at("/"))).toBe("/targets?group=x#groups");
  });
  it("routes page paths but not files or external links", () => {
    expect(resolveHref("/checkers?industry=medical", at("/"))).toBe("/checkers?industry=medical");
    expect(resolveHref("/data/tic_market_map.csv", at("/"))).toBeNull();
    expect(resolveHref("https://example.org", at("/"))).toBeNull();
    expect(resolveHref("mailto:someone@example.org", at("/"))).toBeNull();
  });
});
