/**
 * Field-level differences between two revisions of the agreement terms (AGR-02), for the bank
 * checker's review. Pure: no database, so the review screen and unit tests share it.
 */
import type { AgreementTerms } from "@/contracts/agreement";

export type TermsChange = { path: string; before: string | null; after: string | null };

function flatten(value: unknown, prefix: string, out: Map<string, string>): void {
  if (value === null || value === undefined) return;
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      // Stable keys so reordering is not reported as a change.
      const key =
        item && typeof item === "object"
          ? ((item as Record<string, unknown>)["moduleId"] ??
              [
                (item as Record<string, unknown>)["scope"],
                (item as Record<string, unknown>)["transactionType"],
                (item as Record<string, unknown>)["metric"],
                (item as Record<string, unknown>)["period"],
                (item as Record<string, unknown>)["minMinor"],
              ]
                .filter((part) => part !== undefined)
                .join("/")) || String(index)
          : String(item);
      flatten(item && typeof item === "object" ? item : true, `${prefix}[${String(key)}]`, out);
    });
    return;
  }
  if (typeof value === "object") {
    for (const [key, inner] of Object.entries(value as Record<string, unknown>)) flatten(inner, prefix ? `${prefix}.${key}` : key, out);
    return;
  }
  out.set(prefix, String(value));
}

/** Field-level differences between two versions of the terms, for the checker's review. */
export function diffTerms(before: AgreementTerms | null, after: AgreementTerms): TermsChange[] {
  const a = new Map<string, string>();
  const b = new Map<string, string>();
  if (before) flatten(before, "", a);
  flatten(after, "", b);
  const changes: TermsChange[] = [];
  for (const path of new Set([...a.keys(), ...b.keys()])) {
    const left = a.get(path) ?? null;
    const right = b.get(path) ?? null;
    if (left !== right) changes.push({ path, before: left, after: right });
  }
  return changes.sort((x, y) => x.path.localeCompare(y.path));
}
