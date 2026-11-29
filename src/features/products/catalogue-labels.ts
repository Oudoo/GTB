/**
 * Message keys for the catalogue's informational "limit basis" and rail names, which
 * `src/contracts/modules.ts` stores in English (they are also mirrored into the database, so the
 * stored values stay as they are). The products page shows them through these keys so an
 * Arabic page never prints the English catalogue text.
 */
export const LIMIT_BASIS_KEY: Readonly<Record<string, string>> = {
  Amount: "amount",
  "Amount, items": "amountItems",
  "Amount per currency": "amountPerCurrency",
  "Batch total, items": "batchTotalItems",
  "Amount per deposit": "amountPerDeposit",
  Items: "items",
  "Amount held": "amountHeld",
  Exposure: "exposure",
  "Credit limit": "creditLimit",
  Calls: "calls",
  "n/a": "none",
};

/** Rail names that are proper names and read the same in both languages. */
export const RAIL_PROPER_NAMES: ReadonlySet<string> = new Set(["LYPay", "ACH", "RTGS"]);

export const RAIL_NAME_KEY: Readonly<Record<string, string>> = {
  SWIFT: "swift",
  Internal: "internal",
  Branch: "branch",
  card: "card",
  "Card network": "cardNetwork",
  API: "api",
  File: "file",
};
