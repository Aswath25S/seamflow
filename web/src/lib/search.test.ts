import { describe, expect, it } from "vitest";
import { matchScore, normalize, search } from "./search";

describe("search", () => {
  it("normalises accents and punctuation", () => {
    expect(normalize("TÜV SÜD Product-Service")).toBe("tuv sud product service");
  });
  it("ranks prefix above word-prefix above substring above fuzzy", () => {
    expect(matchScore("tuv", "TÜV SÜD")).toBeGreaterThan(matchScore("sud", "TÜV SÜD"));
    expect(matchScore("sud", "TÜV SÜD")).toBeGreaterThan(matchScore("ud", "TÜV SÜD"));
    expect(matchScore("dekar", "DEKRA")).toBeGreaterThan(0);
    expect(matchScore("zzzz", "DEKRA")).toBe(0);
  });
  it("searches across fields and limits results", () => {
    const items = [{ n: "Alpha Cert" }, { n: "Beta Test" }, { n: "Alphabet" }];
    expect(search(items, "alpha", (i) => [i.n], 1)).toEqual([{ n: "Alpha Cert" }]);
    expect(search(items, " ", (i) => [i.n])).toEqual([]);
  });
});
