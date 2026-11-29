-- Sandbox tester (DEC-044). One seeded demo identity may sign in and act as any demo person,
-- with exactly that person's permissions, in sandbox mode only. Every audited action taken this
-- way also names the tester.

-- The identity that may act as demo people. FALSE for everyone else.
ALTER TABLE "Person" ADD COLUMN "sandboxTester" BOOLEAN NOT NULL DEFAULT false;

-- The demo person a tester session currently acts as (NULL: nobody chosen yet, or not a tester).
ALTER TABLE "AuthSession" ADD COLUMN "actingPersonId" UUID;

-- The tester behind an audited action taken as a demo person (NULL for every other action).
ALTER TABLE "AuditEvent" ADD COLUMN "testerPersonId" UUID;
