/**
 * Sandbox tester (DEC-044): `testing@demo.alqarib.test` acts as any demo person.
 *
 *  - before choosing it has no access of any kind;
 *  - while acting it has exactly the chosen person's access — compared field by field with that
 *    person's own session — and the maker-checker rule still separates demo people;
 *  - every audited action names both the person and the tester;
 *  - nobody else can use the tester operations, and outside sandbox mode the tester cannot sign
 *    in, keeps no session and cannot switch.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { personId, TESTER } from "@/server/seed/fixtures";
import { approve, paymentBody, submitPayment, type PaymentData } from "./support/payments";
import { Actor, createWorld, TEST_PASSWORD, type World } from "./support/world";

const pendingApproval = (payment: PaymentData) => (payment.approval as NonNullable<PaymentData["approval"]>).id;

type SessionView = {
  tester: { email: string; choosing: boolean } | null;
  person: { id: string };
  memberships: unknown[];
  context: { workspace: string; roles: string[]; permissions: string[]; accounts: unknown[]; userLimits: unknown; branchId: string | null; corporateId: string | null } | null;
};

describe("sandbox tester (DEC-044)", () => {
  let world: World;

  beforeAll(async () => {
    world = await createWorld();
    await world.activateAgreement("A");
  });
  afterAll(async () => {
    await world.close();
  });

  it("signs in with no access of its own and lists only demo people", async () => {
    const tester = await world.signIn(TESTER.key);
    const session = await tester.get<SessionView>("/session");
    expect(session.status).toBe(200);
    expect(session.data.tester).toMatchObject({ email: TESTER.email, choosing: true });
    expect(session.data.context).toBeNull();
    expect(session.data.memberships).toEqual([]);
    // Nothing of a workspace before a person is chosen.
    expect((await tester.get("/accounts")).status).toBe(403);
    expect((await tester.get("/bank/corporates")).status).toBe(403);

    const people = await tester.get<{ actingPersonId: string | null; people: Array<{ id: string; email: string }> }>("/session/tester/people");
    expect(people.status).toBe(200);
    expect(people.data.actingPersonId).toBeNull();
    const emails = people.data.people.map((person) => person.email);
    expect(emails).toEqual(expect.arrayContaining(["a.maker@demo.alqarib.test", "a.checker1@demo.alqarib.test", "bank.checker@demo.alqarib.test", "teller1@demo.alqarib.test"]));
    expect(emails).not.toContain(TESTER.email);
  });

  it("acts with exactly the chosen person's access", async () => {
    const tester = await world.signIn(TESTER.key);
    for (const key of ["aViewer", "aMaker", "aChecker1", "aPayroll", "bankChecker", "teller1", "ops"]) {
      const switched = await tester.post<{ home: string }>("/session/tester/act-as", { personId: personId(key) });
      expect(switched.status, key).toBe(200);
      const asTester = await tester.get<SessionView>("/session");
      const own = await (await world.as(key)).get<SessionView>("/session");
      expect(asTester.data.person.id, key).toBe(personId(key));
      expect(asTester.data.tester, key).toMatchObject({ choosing: false });
      // Workspace, roles, permissions, account rights, limits and branch: identical.
      expect(asTester.data.context, key).toEqual(own.data.context);
      expect(switched.data.home, key).toBe(own.data.context?.workspace === "BANK" ? "/bank" : "/dashboard");
    }
    // A viewer reads but cannot pay; a bank person sees no corporate data.
    await tester.post("/session/tester/act-as", { personId: personId("aViewer") });
    expect((await tester.get("/accounts")).status).toBe(200);
    expect((await tester.post("/payments", paymentBody({ minor: "1000" }))).status).toBe(403);
    await tester.post("/session/tester/act-as", { personId: personId("ops") });
    expect((await tester.get("/accounts")).status).toBe(404);
  });

  it("keeps maker and checker apart and records both names on every action", async () => {
    const tester = await world.as(TESTER.key);
    // Acting as the person who holds maker AND checker roles: still no approving their own payment.
    await tester.post("/session/tester/act-as", { personId: personId("aDual") });
    const payment = await submitPayment(world, { minor: "40000" }, TESTER.key);
    const approvalId = pendingApproval(payment);
    const own = await approve(world, approvalId, TESTER.key);
    expect(own.status).toBe(403);
    expect(own.body.code).toBe("SELF_APPROVAL_FORBIDDEN");
    // As a different demo person it can.
    await tester.post("/session/tester/act-as", { personId: personId("aChecker1") });
    expect((await approve(world, approvalId, TESTER.key)).status).toBe(200);

    const created = await world.db.auditEvent.findFirstOrThrow({ where: { action: "payment.created", targetId: payment.id } });
    expect(created).toMatchObject({ actorPersonId: personId("aDual"), testerPersonId: personId(TESTER.key) });
    const approved = await world.db.auditEvent.findFirstOrThrow({ where: { action: "approval.approved", targetId: payment.id } });
    expect(approved).toMatchObject({ actorPersonId: personId("aChecker1"), testerPersonId: personId(TESTER.key) });
    // The refused self-approval is on record too, with both names.
    const refused = await world.db.auditEvent.findFirstOrThrow({ where: { action: "approval.vote", result: "DENIED", targetId: payment.id } });
    expect(refused).toMatchObject({ actorPersonId: personId("aDual"), testerPersonId: personId(TESTER.key) });
    // The audit trail shows both names.
    const trail = await (await world.as("aAdmin")).get<Array<{ action: string; actor: { name: string | null; tester: string | null } }>>(`/audit-events?q=${payment.reference}`);
    expect(trail.status).toBe(200);
    expect(trail.data.find((event) => event.action === "payment.created")?.actor).toEqual({ kind: "PERSON", name: "Sami Maker-Checker (Demo)", tester: TESTER.name });
    // An action a person takes themselves names nobody else.
    const direct = await submitPayment(world, { minor: "41000" });
    const directCreated = await world.db.auditEvent.findFirstOrThrow({ where: { action: "payment.created", targetId: direct.id } });
    expect(directCreated.testerPersonId).toBeNull();
  });

  it("is refused to everyone else and to people who are not testable", async () => {
    const maker = await world.as("aMaker");
    expect((await maker.get("/session/tester/people")).status).toBe(404);
    expect((await maker.post("/session/tester/act-as", { personId: personId("aAdmin") })).status).toBe(404);
    expect(((await maker.get<SessionView>("/session")).data.tester)).toBeNull();

    const tester = await world.signIn(TESTER.key);
    // Not a person at all, the tester itself, a suspended demo person: all "not found".
    expect((await tester.post("/session/tester/act-as", { personId: crypto.randomUUID() })).status).toBe(404);
    expect((await tester.post("/session/tester/act-as", { personId: personId(TESTER.key) })).status).toBe(404);
    await world.db.person.update({ where: { id: personId("aAdmin2") }, data: { status: "SUSPENDED" } });
    expect((await tester.post("/session/tester/act-as", { personId: personId("aAdmin2") })).status).toBe(404);
    // A person suspended while acted as: back to choosing, with no access.
    await tester.post("/session/tester/act-as", { personId: personId("aFinance") });
    expect((await tester.get("/accounts")).status).toBe(200);
    await world.db.person.update({ where: { id: personId("aFinance") }, data: { status: "SUSPENDED" } });
    const after = await tester.get<SessionView>("/session");
    expect(after.data.tester).toMatchObject({ choosing: true });
    expect(after.data.context).toBeNull();
    expect((await tester.get("/accounts")).status).toBe(403);
  });

  it("does not exist outside sandbox mode", async () => {
    const elsewhere = { ...world.deps, appMode: "bank-pilot" };
    // Sign-in is refused exactly like a wrong password.
    const anonymous = new Actor(world, "pilot-anonymous", elsewhere);
    const signIn = await anonymous.post("/session/login", { email: TESTER.email, password: TEST_PASSWORD }, { idempotencyKey: null });
    expect(signIn.status).toBe(401);
    // A session opened in sandbox mode is not honoured, and cannot switch.
    const tester = await world.signIn(TESTER.key);
    await tester.post("/session/tester/act-as", { personId: personId("aMaker") });
    const pilot = new Actor(world, "pilot-tester", elsewhere);
    pilot.cookie = tester.cookie;
    expect((await pilot.get("/session")).status).toBe(401);
    expect((await pilot.post("/session/tester/act-as", { personId: personId("aChecker1") })).status).toBe(401);
    expect((await pilot.get("/accounts")).status).toBe(401);
    // Ordinary people are unaffected by the mode check.
    const maker = new Actor(world, "pilot-maker", elsewhere);
    maker.cookie = (await world.signIn("aMaker")).cookie;
    expect((await maker.get("/accounts")).status).toBe(200);
  });
});
