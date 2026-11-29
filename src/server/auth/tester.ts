/**
 * Sandbox tester (DEC-044).
 *
 * One seeded demo identity, `testing@demo.alqarib.test`, may sign in without a workspace of its
 * own and act as any demo person, so a tester can take one workflow through several people
 * without signing out and in. While it acts as someone, the session carries exactly that
 * person's memberships, roles, account rights and limits — nothing of the tester's — and every
 * audited action also names the tester. It exists only in sandbox mode: sign-in, every request
 * and every switch check the mode, so the same database under any other mode lets nobody in
 * this way.
 */
import { DomainError } from "@/contracts/errors";
import { writeSecurityEvent } from "@/server/audit/audit";
import type { Deps } from "@/server/deps";

/** Tester sign-in, sessions and switches exist in sandbox mode only. */
export function testerAllowed(deps: Pick<Deps, "appMode">): boolean {
  return deps.appMode === "sandbox";
}

/** Who a tester may act as: active demo people — never a tester, never a real identity. */
export const TESTABLE_PERSON = { isDemo: true, sandboxTester: false, status: "ACTIVE" } as const;

export type TestablePerson = {
  id: string;
  name: string;
  nameAr: string | null;
  email: string;
  memberships: Array<{
    kind: "BANK" | "CORPORATE";
    organisation: string;
    organisationAr: string;
    roles: string[];
    branch: string | null;
  }>;
};

type MembershipRow = {
  id: string;
  kind: "BANK" | "CORPORATE";
  bankId: string;
  corporateId: string | null;
  roles: string[];
  bank: { name: string; nameAr: string };
  corporate: { legalName: string; legalNameAr: string; status: string } | null;
  branch: { code: string } | null;
};

/** Memberships a person can work in right now (the same rule as session resolution). */
function usable(memberships: MembershipRow[]): MembershipRow[] {
  return memberships.filter((row) => row.kind === "BANK" || (row.corporate !== null && row.corporate.status !== "CLOSED"));
}

async function testablePeople(deps: Deps, personId?: string) {
  const rows = await deps.db.person.findMany({
    where: { ...TESTABLE_PERSON, ...(personId ? { id: personId } : {}) },
    orderBy: { email: "asc" },
    include: {
      memberships: {
        where: { status: "ACTIVE" },
        orderBy: [{ kind: "asc" }, { createdAt: "asc" }],
        include: { bank: true, corporate: true, branch: true },
      },
    },
  });
  return rows
    .map((row) => ({ person: row, memberships: usable(row.memberships as unknown as MembershipRow[]) }))
    .filter((entry) => entry.memberships.length > 0);
}

/** Every demo person a tester may act as, with where they work and their roles. */
export async function listTestablePeople(deps: Deps): Promise<TestablePerson[]> {
  if (!testerAllowed(deps)) throw new DomainError("RESOURCE_NOT_FOUND");
  return (await testablePeople(deps)).map(({ person, memberships }) => ({
    id: person.id,
    name: person.name,
    nameAr: person.nameAr,
    email: person.email,
    memberships: memberships.map((membership) => ({
      kind: membership.kind,
      organisation: membership.kind === "BANK" ? membership.bank.name : (membership.corporate?.legalName ?? ""),
      organisationAr: membership.kind === "BANK" ? membership.bank.nameAr : (membership.corporate?.legalNameAr ?? ""),
      roles: membership.roles,
      branch: membership.branch?.code ?? null,
    })),
  }));
}

/**
 * Point a tester session at a demo person. Their single workspace is selected at once; with
 * several, the person chooses as usual. Recorded as a security event naming both.
 */
export async function actAs(
  deps: Deps,
  input: { sessionId: string; testerId: string; personId: string; correlationId: string },
): Promise<{ home: "/dashboard" | "/bank" | "/select-workspace" }> {
  if (!testerAllowed(deps)) throw new DomainError("RESOURCE_NOT_FOUND");
  const [entry] = await testablePeople(deps, input.personId);
  // Not a demo person, a tester, suspended or without a workspace: indistinguishable from unknown.
  if (!entry) throw new DomainError("RESOURCE_NOT_FOUND");
  const only = entry.memberships.length === 1 ? (entry.memberships[0] as MembershipRow) : null;
  await deps.db.authSession.update({
    where: { id: input.sessionId },
    data: { actingPersonId: entry.person.id, activeMembershipId: only ? only.id : null },
  });
  await writeSecurityEvent(deps.db, {
    kind: "TESTER_ACTING_AS",
    personId: input.testerId,
    bankId: only?.bankId ?? null,
    corporateId: only?.corporateId ?? null,
    correlationId: input.correlationId,
    detail: { actingPersonId: entry.person.id },
  });
  return { home: only ? (only.kind === "BANK" ? "/bank" : "/dashboard") : "/select-workspace" };
}
