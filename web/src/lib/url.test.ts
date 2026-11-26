import { describe, expect, it } from "vitest";
import { merge, parse } from "./url";

describe("url state", () => {
  it("parses only known keys and drops empty values", () => {
    expect(parse("?industry=medical&product=&foo=bar")).toEqual({ industry: "medical" });
  });
  it("merges patches and removes nulls", () => {
    expect(merge("?industry=medical&product=x", { product: null, checker: "nb_1" })).toBe("?industry=medical&checker=nb_1");
    expect(merge("?q=a", { q: "" })).toBe("");
  });
  it("round-trips the explorer state", () => {
    const s = merge("", { industry: "medical", product: "med_active_implants", checker: "nb_0123" });
    expect(parse(s)).toEqual({ industry: "medical", product: "med_active_implants", checker: "nb_0123" });
  });
});
