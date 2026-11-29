/**
 * T-01 Sandbox tester (DEC-044). `testing@demo.alqarib.test` signs in through the normal form,
 * chooses a demo person on "Test as…", works as that person, switches person from the header
 * (on a phone too), and the audit trail names both. A normal person cannot reach "Test as…".
 *
 * Chromium emulation, English desktop and Arabic 390 px.
 */
import type { Page } from "@playwright/test";
import { apiFrom, expect, test } from "./support/fixtures.ts";
import { E2E_PASSWORD } from "./support/constants.ts";

const TESTER_EMAIL = "testing@demo.alqarib.test";

async function chooseOnTestAs(page: Page, handle: string): Promise<void> {
  await page.waitForURL(/\/test-as(\/|$)/);
  await page.getByTestId(`test-as-${handle}`).first().click();
}

test("T-01 the tester acts as demo people, switches from the header, and the audit trail names both", async ({ browser, contextOptions, baseURL, path, appLocale }) => {
  test.setTimeout(120_000);
  const context = await browser.newContext({ ...contextOptions, baseURL });
  const page = await context.newPage();

  // Sign in through the same form as everyone else; nobody is chosen yet.
  await page.goto(path("/login"));
  await expect(page.locator('[data-testid="sign-in"]:not([disabled])')).toBeVisible();
  await page.locator("#email").fill(TESTER_EMAIL);
  await page.locator("#password").fill(E2E_PASSWORD);
  await page.getByTestId("sign-in").click();
  await page.waitForURL(/\/test-as(\/|$)/);
  // Any workspace address leads back to the choice until a person is chosen.
  await page.goto(path("/dashboard"));
  await page.waitForURL(/\/test-as(\/|$)/);
  expect((await apiFrom(page, "GET", "/accounts")).status).toBe(403);

  // The list can be narrowed.
  await expect(page.getByTestId("test-as-a.maker").first()).toBeVisible();
  await page.getByTestId("tester-search").fill("checker1");
  await expect(page.getByTestId("test-as-a.maker")).toHaveCount(0);
  await expect(page.getByTestId("test-as-a.checker1").first()).toBeVisible();
  await page.getByTestId("tester-search").fill("");

  // As the maker: the maker's workspace, with the tester bar and its switch.
  await chooseOnTestAs(page, "a.maker");
  await page.waitForURL(/\/dashboard(\/|$)/);
  await expect(page.getByTestId("tester-bar")).toBeVisible();
  await expect(page.getByTestId("switch-person")).toBeVisible();
  const session = await apiFrom<{ person: { email: string }; tester: { choosing: boolean } }>(page, "GET", "/session");
  expect(session.body.data).toMatchObject({ person: { email: "a.maker@demo.alqarib.test" }, tester: { choosing: false } });

  // The maker prepares a payment (through the API, to keep this short).
  type Account = { id: string; kind: string };
  type Beneficiary = { id: string; displayName: string };
  const accounts = (await apiFrom<Account[]>(page, "GET", "/accounts")).body.data ?? [];
  const beneficiaries = (await apiFrom<Beneficiary[]>(page, "GET", "/beneficiaries")).body.data ?? [];
  const created = await apiFrom<{ id: string; reference: string }>(page, "POST", "/payments", {
    idempotencyKey: crypto.randomUUID(),
    body: {
      moduleId: "1.1",
      transactionType: "INSTANT_ACCOUNT_CREDIT",
      sourceAccountId: (accounts.find((entry) => entry.kind === "OPERATING") as Account).id,
      beneficiaryId: (beneficiaries.find((entry) => entry.displayName === "Tripoli Office Supplies Demo") as Beneficiary).id,
      amount: { currency: "LYD", minor: "12000" },
      purpose: "Tester mode check",
      clientReference: `T01-${appLocale}-${Date.now()}`,
      execution: { mode: "IMMEDIATE" },
    },
  });
  expect(created.status).toBe(201);
  const reference = created.body.data?.reference as string;

  // Switch person from the header: the company administrator reads the audit trail.
  await page.getByTestId("switch-person").click();
  await chooseOnTestAs(page, "a.admin");
  await page.waitForURL(/\/dashboard(\/|$)/);
  await page.goto(path(`/audit?q=${reference}`));
  // Lists render as a table on desktop and as cards on a phone: check the copy on screen.
  await expect(page.locator('[data-action="payment.created"]').filter({ visible: true }).first()).toBeVisible();
  // The audit trail shows people by their recorded name, in either language.
  await expect(page.getByTestId("audit-tester").filter({ visible: true }).first()).toContainText("Sandbox Tester");

  // And into the bank workspace, still with the switch in the header.
  await page.getByTestId("switch-person").click();
  await chooseOnTestAs(page, "bank.checker");
  await page.waitForURL(/\/bank(\/|$)/);
  await expect(page.getByTestId("tester-bar")).toBeVisible();
  expect((await apiFrom(page, "GET", "/accounts")).status).toBe(404);
  await context.close();
});

test("T-02 a normal person never reaches Test as…", async ({ actor, path }) => {
  const maker = await actor("aMaker");
  await maker.goto(path("/test-as"));
  await maker.waitForURL(/\/dashboard(\/|$)/);
  await expect(maker.getByTestId("tester-bar")).toHaveCount(0);
  expect((await apiFrom(maker, "GET", "/session/tester/people")).status).toBe(404);
});
