/**
 * The products page prints the catalogue's limit basis and rail names in the page's language:
 * every value in the 33-module catalogue has a message in English and Arabic, or is a rail's
 * proper name that reads the same in both (found by the pre-handoff sweep, IMP-12).
 */
import { describe, expect, it } from "vitest";
import { MODULE_REGISTRY } from "@/contracts/modules";
import { LIMIT_BASIS_KEY, RAIL_NAME_KEY, RAIL_PROPER_NAMES } from "@/features/products/catalogue-labels";
import { MESSAGES } from "@/i18n/messages";

type Products = { basis: Record<string, string>; railNames: Record<string, string> };
const products = (locale: "en" | "ar") => (MESSAGES[locale] as unknown as { corp: { products: Products } }).corp.products;

describe("catalogue labels", () => {
  const bases = [...new Set(MODULE_REGISTRY.map((definition) => definition.limitBasis))];
  const rails = [...new Set(MODULE_REGISTRY.flatMap((definition) => definition.rails))];

  it("every limit basis has a label in both languages", () => {
    expect(bases.length).toBeGreaterThan(5);
    for (const basis of bases) {
      const key = LIMIT_BASIS_KEY[basis];
      expect(key, basis).toBeDefined();
      for (const locale of ["en", "ar"] as const) expect(products(locale).basis[key as string]?.trim(), `${locale} ${basis}`).toBeTruthy();
    }
  });

  it("every rail has a label in both languages or is a proper name", () => {
    for (const rail of rails) {
      if (RAIL_PROPER_NAMES.has(rail)) continue;
      const key = RAIL_NAME_KEY[rail];
      expect(key, rail).toBeDefined();
      for (const locale of ["en", "ar"] as const) expect(products(locale).railNames[key as string]?.trim(), `${locale} ${rail}`).toBeTruthy();
    }
  });
});
