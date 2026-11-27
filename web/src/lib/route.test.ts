import { describe, expect, it } from "vitest";
import { PAGES, nextPage, normalisePath, pageForId, resolveHref } from "./route";

const at = (pathname: string, search = "") => ({ pathname, search });

describe("pages (D-42)", () => {
  it("every section belongs to exactly one page", () => {
    const ids = PAGES.flatMap((p) => p.sections);
    expect(new Set(ids).size).toBe(ids.length);
    expect(pageForId("targets")).toBe("/where-to-sell");
    expect(pageForId("m-market")).toBe("/method");
    expect(pageForId("nope")).toBeNull();
  });

  it("unknown paths fall back to the overview", () => {
    expect(normalisePath("/explore/")).toBe("/explore");
    expect(normalisePath("/whatever")).toBe("/");
  });

  it("pages run in order and the last one has no next", () => {
    expect(nextPage("/")?.path).toBe("/explore");
    expect(nextPage("/method")).toBeNull();
  });
});

describe("resolveHref", () => {
  it("sends an anchor on another page to that page, keeping the URL state", () => {
    expect(resolveHref("#targets", at("/", "?f_country=DE"))).toBe("/where-to-sell?f_country=DE#targets");
  });
  it("leaves same-page anchors to the browser", () => {
    expect(resolveHref("#m-score", at("/method"))).toBeNull();
    expect(resolveHref("#main", at("/explore"))).toBeNull();
  });
  it("maps old one-page deep links", () => {
    expect(resolveHref("?industry=medical#explore", at("/"))).toBe("/explore?industry=medical#explore");
    expect(resolveHref("?group=tuv_sud#groups", at("/"))).toBe("/where-to-sell?group=tuv_sud#groups");
  });
  it("routes page paths but not files or external links", () => {
    expect(resolveHref("/explore?industry=medical", at("/"))).toBe("/explore?industry=medical");
    expect(resolveHref("/data/tic_market_map.csv", at("/"))).toBeNull();
    expect(resolveHref("https://example.org", at("/"))).toBeNull();
    expect(resolveHref("mailto:someone@example.org", at("/"))).toBeNull();
  });
});
