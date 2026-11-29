/**
 * Account labels in right-to-left text: "name (masked number)" keeps the number as one
 * left-to-right run that never breaks across lines (pre-handoff sweep, Arabic phone layout).
 */
import { describe, expect, it } from "vitest";
import { accountLabel } from "@/lib/format";

const LRI = String.fromCodePoint(0x2066);
const PDI = String.fromCodePoint(0x2069);
const WORD_JOINER = String.fromCodePoint(0x2060);

describe("account label", () => {
  it("isolates the masked number and joins it across its hyphens", () => {
    const label = accountLabel("حساب الاحتياطي", "DEMO-LY-••2002");
    expect(label).toBe(`حساب الاحتياطي (${LRI}DEMO-${WORD_JOINER}LY-${WORD_JOINER}••2002${PDI})`);
  });

  it("reads as the plain number once the invisible formatting is removed", () => {
    const label = accountLabel("Reserve account", "DEMO-LY-••2002");
    expect(label.replaceAll(LRI, "").replaceAll(PDI, "").replaceAll(WORD_JOINER, "")).toBe("Reserve account (DEMO-LY-••2002)");
  });
});
