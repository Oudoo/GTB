# Demo guide — Al Qarib GTB sandbox

For anyone handed the demo link: what you are looking at, how to sign in, a ten-minute tour and
things worth trying to break.

## What this is

A corporate-banking **sandbox**. Every person, company, account and amount is synthetic. The core
banking system, LYPay and ACH are simulations inside the demo; nothing is connected to a bank or
moves real money. The "Sandbox" label stays visible on every screen.

It runs as one web application in English (`/en`) and Arabic (`/ar`, right-to-left), usable on a
phone and installable from the browser. It has not been through its independent audit yet.

## Signing in

You were given the demo address and one shared demo password separately. Every demo person uses
that password. Sign-in names end in `@demo.alqarib.test`. Five wrong passwords for one name lock
that name for 15 minutes — use another demo person meanwhile. The tester name below is shared by
everyone testing, so a lock on it stops all of you: type that password with care.

**Quickest way to test: the sandbox tester.** On the sign-in page tap **Testing? Use the sandbox
tester** (it fills in `testing@demo.alqarib.test`), then type the same password. You land on
**Test as…**: under **Follow a workflow** each step — *Create and submit the payment*, *Review and
approve it*, … — offers the people who can take it; **Everyone, by organisation** and the search
reach anyone else. You then see and do exactly what that person can — nothing more. **Switch
person** in the purple bar at the top (on a phone too) brings you back; if the next person works
in the same company you return to the page you were on, so a maker-to-checker hand-over keeps your
place. Every action is recorded under the person's name *and* yours, so the audit trail shows who
really did it. The tester exists only in this sandbox.

You can also sign in as each person directly. The point of the product is that **different
people** must act, so with direct sign-ins use two browser profiles or one normal and one private
window to keep two people signed in side by side.

| Sign in as | Who they are |
|---|---|
| `bank.maker` | Bank administrator who proposes |
| `bank.checker` | Bank administrator who approves |
| `ops` | Bank payments operations (queue, inquiry, reconciliation, simulator) |
| `teller1`, `manager1` | Branch teller and branch manager |
| `a.maker` | Company maker — creates payments (up to LYD 3,000 each, 10,000 a day) |
| `a.checker1`, `a.checker2` | Company checkers — approve |
| `a.treasurer` | Company treasurer — larger payments (up to LYD 8,000 each) |
| `a.payroll` | Payroll officer — the only role that sees salaries |
| `a.finance` | Finance — customers, deposits, reports, audit |
| `a.admin` | Company administrator — users, API tokens, audit |
| `a.viewer` | Read-only |
| `a.dual` | Holds maker **and** checker — still cannot approve their own payment |
| `b.maker`, `b.checker` | A second company — sees nothing of the first |
| `testing` | Sandbox tester — no access of its own; acts as any person above (see above) |

The full list is in the [runbook](RUNBOOK.md#4-demo-people).

## Ten-minute tour: one payment, five people

Names in **bold** are the buttons and links exactly as they appear on screen.

1. **`bank.maker`** → **Corporates** → in the *Qarib Trading Demo* row, **Open agreement** →
   **Propose first agreement**. The form is pre-filled from the company's segment template. Under
   *Signed evidence (simulated)* type any **Evidence reference** (for example `SIM-SIGN-001`),
   write a **Reason for this revision**, then **Propose for approval**. A company cannot do anything
   until its signed agreement is in force.
2. Still `bank.maker`: **Review revision** opens the proposal — but there is no **Approve** button.
   Nobody approves their own proposal.
3. **`bank.checker`** → **Governance approvals** → **Review** → **Approve**. The agreement is now
   in force.
4. **`a.maker`** → **Payments** → **New payment**, five steps with **Continue** between them:
   *Source* — the Operating account; *Recipient* — *Tripoli Office Supplies Demo* (the name check
   shows it matched; *Instant transfer* is the default — ACH only runs Sunday to Thursday,
   08:00–14:00 Tripoli time); *Details* — amount `125.000` and any purpose; *Review* — LYD 125.000
   plus fee LYD 0.500, total LYD 125.500, one checker must approve; *Submit* — **Submit for
   approval**. The maker gets no **Approve** button.
5. **`a.checker1`** → **Approvals** → **Review**: the recipient, amount and fee exactly as
   submitted → **Approve**.
6. Within seconds the payment shows *Settled*. As `a.maker`: **Accounts** → the Operating account
   is LYD 125.500 lower, with a payment line and a fee line under the same reference; **Limits and
   usage** — used today rose by LYD 125.000 (fees do not count toward limits).
7. **`a.admin`** → **Audit trail** → search the payment reference (`PAY-QTD-…`): who did what, in
   order.

If step 1 offers **Propose revision** instead, someone ran the tour before you: the agreement is
already in force. Continue from step 4, or propose a revision to see the same two-person control.

## More to try

- **Two approvers:** as `a.treasurer`, pay LYD 2,500. From LYD 2,000 one approval is not enough —
  `a.checker1` and `a.checker2` must both approve.
- **Lost answer from the bank:** pay *Response Lost Logistics Demo*. The payment shows "Result being
  checked" and is never retried blindly; `ops` → **Payment operations** → open it → **Inquire with
  the core** settles it with exactly one debit.
- **Bulk file:** `a.maker` → **Bulk transfers** → **Upload a bulk file** → **Download CSV
  template**; upload a few rows with one bad amount → **Upload and validate**. Invalid rows are left
  out only after you confirm it; a checker approves the total; failed rows can be retried as a new
  batch.
- **Payroll privacy:** `a.payroll` → **Payroll** → **Upload a payroll file** sees every line.
  `a.checker1` approves the total and never sees a name or a salary — not on the page, not in the
  statement, not in a file.
- **Branch deposit:** `teller1` → **Teller deposits**: company *Qarib Trading Demo*, customer code
  `CUST-001`, cash above LYD 2,000 → **Capture deposit** → `manager1` → **Branch approvals** must
  approve → receipt. A cheque is credited only after `ops` clears it in **Sandbox simulator**.
- **Arabic and phone:** switch the language to العربية, or change `/en` to `/ar` in the address;
  open the same link on a phone. Names of the synthetic companies, people and recipients, and
  references and reasons typed into the demo, are data: they appear as entered, in either
  language.
- **Clock and outages:** `ops` → **Sandbox simulator** can move the sandbox clock forward (ACH
  cut-off is 14:00 Tripoli time, Sunday to Thursday) and switch the simulated core offline. The
  clock and the switches are shared by everyone using the demo, and the clock cannot be moved back
  except by a reset — tell the others before you use them, and switch the core back on afterwards.

## Worth trying to break

- Approve your own payment or proposal, including as `a.dual` (who holds both roles).
- Double-click approve, or approve in two tabs at once: still one vote, one debit.
- Open another company's payment, batch or report by changing the id in the address bar.
- As a checker, look for any employee name, account or single salary anywhere.
- Pay more than the maker's limit, or exhaust the company's daily limit from two accounts.
- Go offline with a page open: amounts are hidden and actions disabled; nothing is queued.

## Known gaps

This is a first release with named gaps — for example no employee file import screen, no customer
file import or export, no editing of alert rules, and no check on physical devices yet. The full
list is in the [status file](audit/IMPLEMENTATION-STATUS.md#named-gaps). If something outside that
list looks wrong, note the sign-in name, the time and the reference shown on the screen (or the
"support reference" on an error) — every request can be traced from it.

## Resetting the demo

Limits fill up and data accumulates as people test. Whoever operates the demo can rebuild it from
scratch: [runbook, hosted demo](RUNBOOK.md#13-hosted-demo).
