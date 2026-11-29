/**
 * "Test as…" (DEC-044): the demo workflows, step by step, with the demo people who can take
 * each step. Testers choose in the product's vocabulary ("approve the payment") rather than by
 * name; the full directory stays on the same screen for everything else. People are referred to
 * by their sign-in handle; a handle that is not a testable person is simply not offered.
 */
export type TesterJourney = { key: string; steps: Array<{ key: string; handles: string[] }> };

export const TESTER_JOURNEYS: readonly TesterJourney[] = [
  {
    key: "agreement",
    steps: [
      { key: "proposeAgreement", handles: ["bank.maker"] },
      { key: "approveAgreement", handles: ["bank.checker"] },
    ],
  },
  {
    key: "payment",
    steps: [
      { key: "createPayment", handles: ["a.maker", "a.treasurer"] },
      { key: "approvePayment", handles: ["a.checker1", "a.checker2"] },
      { key: "auditPayment", handles: ["a.admin"] },
    ],
  },
  {
    key: "payroll",
    steps: [
      { key: "submitPayroll", handles: ["a.payroll"] },
      { key: "approvePayroll", handles: ["a.checker1"] },
    ],
  },
  {
    key: "deposit",
    steps: [
      { key: "captureDeposit", handles: ["teller1"] },
      { key: "approveDeposit", handles: ["manager1"] },
    ],
  },
  {
    key: "operations",
    steps: [
      { key: "resolveUnknown", handles: ["ops"] },
      { key: "bankAudit", handles: ["compliance"] },
    ],
  },
  {
    key: "boundaries",
    steps: [
      { key: "selfApproval", handles: ["a.dual"] },
      { key: "otherCompany", handles: ["b.maker"] },
      { key: "readOnly", handles: ["a.viewer"] },
    ],
  },
];
