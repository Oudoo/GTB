/**
 * The bank checker's review of an agreement revision (AGR-02): the readable list leaves out
 * only fields that repeat an entry's own label, and never a real change.
 */
import { describe, expect, it } from "vitest";
import type { AgreementTerms } from "@/contracts/agreement";
import { parseTermsPath, reviewRows } from "@/features/agreement/terms-diff-rows";
import { diffTerms } from "@/server/domain/agreements/diff";
import { segmentTemplate } from "@/server/domain/agreements/templates";

const OPERATING = "00000000-0000-4000-8000-000000000001";
const PAYROLL = "00000000-0000-4000-8000-000000000002";
const SAVINGS = "00000000-0000-4000-8000-000000000003";
const template = (): AgreementTerms => segmentTemplate("MEDIUM", { all: [OPERATING, PAYROLL, SAVINGS], payments: [OPERATING], payroll: [PAYROLL], collections: [OPERATING] });

/** The entry a leaf belongs to: its path without the last plain field. */
const entryOf = (path: string) => {
  const steps = parseTermsPath(path);
  const last = steps.at(-1);
  return (last && last.key === undefined ? steps.slice(0, -1) : steps).map((step) => (step.key === undefined ? step.name : `${step.name}[${step.key}]`)).join(".");
};

describe("agreement review rows", () => {
  it("reads keys that contain dots and slashes", () => {
    expect(parseTermsPath("moduleTerms[1.1].approvalBands[INSTANT_ACCOUNT_CREDIT/0].checkerCount")).toEqual([
      { name: "moduleTerms", key: "1.1" },
      { name: "approvalBands", key: "INSTANT_ACCOUNT_CREDIT/0" },
      { name: "checkerCount" },
    ]);
    expect(parseTermsPath(`linkedAccounts[${OPERATING}]`)).toEqual([{ name: "linkedAccounts", key: OPERATING }]);
  });

  it("a first revision keeps every entry visible while dropping the repeated identity fields", () => {
    const all = diffTerms(null, template());
    const shown = reviewRows(all);
    expect(all.length).toBeGreaterThan(100);
    expect(shown.length).toBeLessThan(all.length);
    // No entry of the terms disappears from the review.
    const entries = new Set(all.map((change) => entryOf(change.path)));
    const visible = new Set(shown.map((change) => entryOf(change.path)));
    expect([...entries].filter((entry) => !visible.has(entry))).toEqual([]);
    // Every amount, count and checker number is still there.
    for (const change of all) {
      if (/(minor|Minor|checkerCount|count|rowCap|provenance|moduleId)$/.test(change.path) && !change.path.endsWith("minMinor")) {
        expect(shown, change.path).toContainEqual(change);
      }
    }
  });

  it("a one-field change shows exactly that field", () => {
    const before = template();
    const after = structuredClone(before);
    const band = after.moduleTerms.find((entry) => entry.moduleId === "1.1")?.approvalBands[0];
    if (!band) throw new Error("template has no band for 1.1");
    band.checkerCount = 2;
    const shown = reviewRows(diffTerms(before, after));
    expect(shown).toEqual([{ path: "moduleTerms[1.1].approvalBands[INSTANT_ACCOUNT_CREDIT/0].checkerCount", before: "1", after: "2" }]);
  });

  it("moving a band boundary shows both bands with their limits and checkers", () => {
    const before = template();
    const after = structuredClone(before);
    const bands = after.moduleTerms.find((entry) => entry.moduleId === "1.1")?.approvalBands;
    if (!bands || bands.length < 2) throw new Error("template has two bands for 1.1");
    const boundary = String(BigInt(bands[0]?.maxExclusiveMinor as string) + 500_000n);
    (bands[0] as { maxExclusiveMinor: string | null }).maxExclusiveMinor = boundary;
    (bands[1] as { minMinor: string }).minMinor = boundary;
    const shown = reviewRows(diffTerms(before, after));
    const paths = shown.map((change) => change.path);
    // First band: its upper bound changes. Second band: removed at the old start, added at the new one.
    expect(paths).toContain("moduleTerms[1.1].approvalBands[INSTANT_ACCOUNT_CREDIT/0].maxExclusiveMinor");
    expect(paths.filter((path) => path.endsWith(".checkerCount"))).toHaveLength(2);
    expect(shown.find((change) => change.path.endsWith(`/${boundary}].checkerCount`))).toMatchObject({ before: null, after: "2" });
  });

  it("removing a service with no other terms still shows the removal", () => {
    const before = template();
    const after = structuredClone(before);
    after.moduleTerms = after.moduleTerms.filter((entry) => entry.moduleId !== "12.1");
    const shown = reviewRows(diffTerms(before, after));
    expect(shown).toContainEqual({ path: "moduleTerms[12.1].moduleId", before: "12.1", after: null });
    expect(shown.some((change) => change.path === "moduleTerms[12.1].currency")).toBe(false);
  });
});
