# Executed checks at revision `29a013a`

Concise record of what was run after the pre-handoff sweep of the hosted demo (IMP-10 to IMP-17
in the review file). Full logs, Playwright reports, traces and screenshots are generated
artifacts (ignored by Git); re-create them with the commands below. The earlier full record is
[gate-dc2fa68.md](gate-dc2fa68.md).

| Field | Value |
|---|---|
| Revision | `29a013aaaf5c8972be84205b89a70f051061c833`. Code and tests were run from the working tree that was then committed unchanged as this revision; only documentation was uncommitted |
| Date | 2026-11-29 (UTC) |
| Machine | Linux 6.18 container, 4 CPUs, 15 GiB RAM; Node 24.22.3, pnpm 10.28.0, PostgreSQL 16 local cluster, Chromium for Playwright 1.63.0 |
| Service-worker build identifier | `add7619d8683` — the build was made before the commit, so it carries the previous commit's identifier; the code is that of `29a013a` |

## In this order

| # | Command | Exit | Result |
|---|---|---|---|
| 1 | `pnpm lint` | 0 | 0 errors, 0 warnings |
| 2 | `pnpm typecheck` | 0 | |
| 3 | `pnpm test:unit` | 0 | 16 files, **242 passed**, 0 failed, 0 skipped |
| 4 | `pnpm test:integration` | 0 | 10 files, **59 passed**, 0 failed, 0 skipped |
| 5 | `pnpm test:contract` | 0 | 1 file, **5 passed** |
| 6 | `pnpm openapi:check` | 0 | "OpenAPI is up to date (116 operations)" |
| 7 | `pnpm audit` | 0 | "No known vulnerabilities found" |
| 8 | `pnpm build` | 0 | |
| 9 | `pnpm test:e2e --trace retain-on-failure`, twice in a row | 0, 0 | **44 passed** each time (22 journeys × English desktop and Arabic 390 px), 0 skipped, 0 flaky, 3.7 and 4.1 min |
| 10 | `pnpm db:reset-demo --yes`, then `pnpm db:seed` again | 0, 0 | "29 identities, 6 opening balances"; second seed created nothing |
| 11 | `pnpm start` and `pnpm worker:start` (two processes), `pnpm worker:status` | — | `/api/v1/health/ready` 200, sandbox mode, simulated core; worker alive, queue empty |
| 12 | `pnpm smoke` | 0 | 13 checks: PAY-QTD-2026-000001, LYD 125.000 plus fee 0.500, settled once, balance −125.500, limit +125.000, same instruction reference in statement, timeline and audit |
| 13 | Worker killed with `SIGKILL`; 35 s later `pnpm smoke --restart-check`; application stopped and started; worker started | 0 | 12 checks: the approved payment waited as `QUEUED` with the balance untouched, then the restarted worker settled it once |
| 14 | Application and worker logs of steps 11–13 searched for `"severity":"error"` and `unhandled` | — | 0 lines |

## Runs before the last fixes (kept, not hidden)

Full browser runs on intermediate builds of the same change, in order:

| Run | Result | Cause and disposition |
|---|---|---|
| 1 | 41 passed, 1 failed: P-10 desktop | The new audit labels made the details column overflow a 360 px screen by 27 px; fixed (label column capped), included in IMP-12 |
| 2 | 40 passed, 2 failed: P-08 desktop and phone | "Update now" did not reload; not reproduced in isolation or with the PWA file alone |
| 3 | 41 passed, 1 failed: P-04/P-11 phone | `net::ERR_ABORTED`: the offline page's own reload when the connection returns cut the test's navigation short; test fixed (IMP-16) |
| 4 | 42 passed | — |
| 5 | 43 passed, 1 failed: P-08 desktop | Trace kept: click on "Update now" recorded, banner not blocked, no reload. Cause: the browser can activate the waiting worker by itself during the navigation that precedes the click, after which "skip waiting" changes nothing. Fixed in the product (IMP-15) |
| 6, 7 | 44 passed, 44 passed | Step 9 above, after the fix |

Two consecutive clean runs after the fix are evidence, not proof, that the intermittent P-08
failure is gone; the cause found explains both failing runs.

## Other checks run for this change

| Check | Result |
|---|---|
| Browser sweep before the fixes: every page reachable by 20 demo people, English desktop and Arabic 390 px, production build on the end-to-end data | 728 page views, all HTTP 200, no horizontal overflow, no console error or failed request; findings IMP-12, IMP-13 (ad hoc script, not in the repository) |
| Every page that takes an id (14), opened with a malformed and an unknown id, in both languages, after the fix | 56 addresses, all "not found" or "no access", none an error |
| Agreement review of a seeded first revision, both languages | 228 readable rows, 0 rows falling back to a stored path; screenshots of the Arabic phone layout checked for direction and wrapping |
