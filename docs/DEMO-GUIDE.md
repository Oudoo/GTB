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
that name for 15 minutes — use another demo person meanwhile.

There is no "switch role" button: to act as someone else, sign out and sign in as that person.
The point of the product is that **different people** must act, so use two browser profiles or one
normal and one private window to keep two people signed in side by side.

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

The full list is in the [runbook](RUNBOOK.md#4-demo-people).

## Ten-minute tour: one payment, five people

1. **`bank.maker`** → Corporates → *Qarib Trading Demo* → Agreement → *Propose first agreement* →
   submit. A company cannot do anything until its signed agreement is in force.
2. Still `bank.maker`: open Approvals — you cannot approve your own proposal.
3. **`bank.checker`** → Approvals → open it → approve. The agreement is now in force.
4. **`a.maker`** → Payments → *New payment*: source *Operating*, beneficiary *Tripoli Office
   Supplies Demo*, method *instant* (the default; ACH only runs Sunday to Thursday 08:00–14:00
   Tripoli time), amount `125.000`, any purpose. The review shows LYD 125.000 + fee LYD 0.500 =
   total LYD 125.500, one approval needed. Submit. Note: the maker has no approve button.
5. **`a.checker1`** → Approvals → open it: recipient, amount and fee exactly as submitted. Approve.
6. Within seconds the payment shows *Settled*. As `a.maker`: Accounts → *Operating* — the balance
   is LYD 125.500 lower with a payment line and a fee line; Limits — used today rose by LYD 125.000.
7. **`a.admin`** → Audit → search the payment reference: who did what, in order.

If step 1 says the agreement is already in force, someone ran the tour before you — continue from
step 4, or use *Propose revision* to see the same two-person control.

## More to try

- **Two approvers:** as `a.treasurer` pay LYD 2,500. One approval is not enough from LYD 2,000.
- **Lost answer from the bank:** pay *Response Lost Logistics Demo*. The payment shows "Result
  being checked" and is not retried; `ops` → Operations → *Inquire* settles it with one debit.
- **Bulk file:** `a.maker` → Batches → download the template, upload a few rows with one bad
  amount. Invalid rows must be excluded explicitly; a checker approves the total; failed rows can
  be retried as a new batch.
- **Payroll privacy:** `a.payroll` uploads a salary file and sees every line. `a.checker1` approves
  the total and never sees a name or a salary — not on the page, not in the statement, not in a file.
- **Branch deposit:** `teller1` → Teller: company *Qarib Trading Demo*, customer code `CUST-001`,
  cash above LYD 2,000 → `manager1` must approve → receipt. A cheque credits only after `ops`
  clears it in the Simulator.
- **Arabic and phone:** change `/en` to `/ar`, or open the link on a phone.
- **Clock and outages:** `ops` → Simulator can move the sandbox clock forward (ACH cut-off is
  14:00 Tripoli time, Sunday to Thursday) and switch the simulated core offline. The clock and the
  switches are shared by everyone using the demo, and the clock cannot be moved back except by a
  reset — tell the others before you use them, and switch the core back on afterwards.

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
