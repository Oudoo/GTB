/**
 * Which flattened term changes a reviewer reads (AGR-02). Pure, so a unit test can prove the
 * rule never hides a real change.
 */
import type { TermsChange } from "@/server/domain/agreements/diff";

export type PathStep = { name: string; key?: string };

/** `moduleTerms[1.1].approvalBands[INSTANT_ACCOUNT_CREDIT/0].checkerCount` → named steps with keys. */
export function parseTermsPath(path: string): PathStep[] {
  return [...path.matchAll(/([A-Za-z]+)(?:\[([^\]]*)\])?/g)].map((match) => (match[2] === undefined ? { name: match[1] as string } : { name: match[1] as string, key: match[2] }));
}

/**
 * Fields that only repeat what a keyed entry's own label already says: a limit's type and
 * period, a fee's or band's transaction type, a band's lower bound, the fixed currency.
 */
const IDENTITY: Readonly<Record<string, ReadonlySet<string>>> = {
  limits: new Set(["scope", "transactionType", "metric", "period", "currency"]),
  corporateLimits: new Set(["metric", "period", "currency"]),
  feeRules: new Set(["transactionType", "currency"]),
  approvalBands: new Set(["transactionType", "currency", "minMinor"]),
  moduleTerms: new Set(["currency"]),
};

/**
 * The rows the checker reads. An identity field is left out only when its whole entry is added
 * or removed (the entry's label names it and its other fields carry the change). A field whose
 * value changes from one value to another is always shown, so no real difference is hidden.
 */
export function reviewRows(changes: readonly TermsChange[]): TermsChange[] {
  return changes.filter((change) => {
    if (change.before !== null && change.after !== null) return true;
    const steps = parseTermsPath(change.path);
    const field = steps.at(-1);
    const owner = steps.at(-2);
    if (!field || field.key !== undefined || !owner || owner.key === undefined) return true;
    return !IDENTITY[owner.name]?.has(field.name);
  });
}
