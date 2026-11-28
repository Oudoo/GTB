/**
 * `pnpm db:provision` — create the two application roles, the database and the `btree_gist`
 * extension through a superuser connection (`POSTGRES_ADMIN_URL`). It has the same effect as
 * `pnpm db:local` but needs no `psql`, so the container image can run it at start-up.
 *
 *   owner role   — from MIGRATION_DATABASE_URL: owns the schema, used only for migrations
 *   runtime role — from DATABASE_URL: least privilege, used by the app and the worker
 *
 * Idempotent: it creates what is missing, keeps role passwords in step with the environment
 * and drops nothing.
 *
 * `--reset-demo <token>` (hosted sandbox demo only) rebuilds the database from nothing ONCE per
 * token value: the token last applied is kept in a marker file under STORAGE_PATH, so the same
 * value never resets twice. It is fenced like `pnpm db:reset-demo`: sandbox mode, the demo seed
 * enabled and a database name ending in `_demo`, `_dev` or `_test`. Stored files (reports,
 * receipts, uploads) belong to the dropped data and are removed with it.
 *
 * Passwords are never printed.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import pg from "pg";

const MARKER = ".demo-reset-token";

function fail(message: string): never {
  console.error(`db:provision — ${message}`);
  process.exit(1);
}

function need(name: string): string {
  const value = process.env[name];
  if (!value) fail(`${name} is not set`);
  return value;
}

type Target = { role: string; password: string; database: string };

function targetOf(name: string): Target {
  let url: URL;
  try {
    url = new URL(need(name));
  } catch {
    return fail(`${name} is not a valid connection URL`);
  }
  const role = decodeURIComponent(url.username);
  const database = decodeURIComponent(url.pathname.slice(1));
  if (!/^[a-z_][a-z0-9_]{0,62}$/.test(role)) fail(`${name} names an unsupported role`);
  if (!/^[a-z_][a-z0-9_]{0,62}$/.test(database)) fail(`${name} names an unsupported database`);
  return { role, password: decodeURIComponent(url.password), database };
}

function withDatabase(url: string, database: string): string {
  const parsed = new URL(url);
  parsed.pathname = `/${database}`;
  return parsed.toString();
}

/** The server may still be starting: wait for it instead of failing the whole start-up. */
async function connect(url: string, attempts = 60): Promise<pg.Client> {
  let last = "no answer";
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const client = new pg.Client({ connectionString: url });
    try {
      await client.connect();
      return client;
    } catch (error) {
      last = (error as { code?: string }).code ?? (error as Error).name;
      await client.end().catch(() => undefined);
      await new Promise((done) => setTimeout(done, 1_000));
    }
  }
  return fail(`PostgreSQL did not accept the superuser connection (${last})`);
}

function resetRequest(): { token: string; storage: string } | null {
  const at = process.argv.indexOf("--reset-demo");
  if (at < 0) return null;
  const token = (process.argv[at + 1] ?? "").trim();
  if (!token) return null;
  if (!/^[A-Za-z0-9._-]{1,64}$/.test(token)) fail("the reset token may only contain letters, digits, dot, dash and underscore");
  const storage = resolve(process.env["STORAGE_PATH"] ?? "./storage");
  if (!isAbsolute(storage) || storage === "/") fail("STORAGE_PATH is not a usable directory");
  mkdirSync(storage, { recursive: true });
  const marker = join(storage, MARKER);
  if (existsSync(marker) && readFileSync(marker, "utf8").trim() === token) return null;
  return { token, storage };
}

async function main(): Promise<void> {
  const adminUrl = need("POSTGRES_ADMIN_URL");
  const owner = targetOf("MIGRATION_DATABASE_URL");
  const runtime = targetOf("DATABASE_URL");
  if (owner.database !== runtime.database) fail("DATABASE_URL and MIGRATION_DATABASE_URL name different databases");
  if (owner.role === runtime.role) fail("the owner and the runtime role must be different roles");
  const database = owner.database;

  const reset = resetRequest();
  if (reset) {
    if ((process.env["APP_MODE"] ?? "sandbox") !== "sandbox") fail("a demo reset is only possible in sandbox mode");
    if (process.env["SEED_DEMO_ENABLED"] !== "true") fail("a demo reset needs SEED_DEMO_ENABLED=true");
    if (!/_(demo|dev|test)$/.test(database)) fail("a demo reset needs a database name ending in _demo, _dev or _test");
  }

  const admin = await connect(withDatabase(adminUrl, "postgres"));
  try {
    const id = (name: string) => admin.escapeIdentifier(name);
    const literal = (value: string) => admin.escapeLiteral(value);
    const exists = async (sql: string, name: string) => ((await admin.query(sql, [name])).rowCount ?? 0) > 0;

    if (reset) {
      await admin.query("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()", [database]);
      await admin.query(`DROP DATABASE IF EXISTS ${id(database)}`);
      for (const entry of readdirSync(reset.storage)) {
        if (entry !== MARKER) rmSync(join(reset.storage, entry), { recursive: true, force: true });
      }
      console.log(`Demo reset: database "${database}" and stored files removed; they are rebuilt next.`);
    }

    if (!(await exists("SELECT 1 FROM pg_roles WHERE rolname = $1", owner.role))) await admin.query(`CREATE ROLE ${id(owner.role)} LOGIN`);
    await admin.query(`ALTER ROLE ${id(owner.role)} LOGIN CREATEDB NOSUPERUSER PASSWORD ${literal(owner.password)}`);
    if (!(await exists("SELECT 1 FROM pg_roles WHERE rolname = $1", runtime.role))) await admin.query(`CREATE ROLE ${id(runtime.role)} LOGIN`);
    await admin.query(`ALTER ROLE ${id(runtime.role)} LOGIN NOCREATEDB NOCREATEROLE NOSUPERUSER PASSWORD ${literal(runtime.password)}`);
    if (!(await exists("SELECT 1 FROM pg_database WHERE datname = $1", database))) {
      await admin.query(`CREATE DATABASE ${id(database)} OWNER ${id(owner.role)}`);
    }
  } finally {
    await admin.end();
  }

  // btree_gist backs the "no overlapping agreement versions" exclusion constraint.
  const inDatabase = await connect(withDatabase(adminUrl, database));
  try {
    await inDatabase.query("CREATE EXTENSION IF NOT EXISTS btree_gist");
  } finally {
    await inDatabase.end();
  }

  if (reset) writeFileSync(join(reset.storage, MARKER), `${reset.token}\n`, { mode: 0o600 });
  console.log(`PostgreSQL ready: database "${database}" (owner "${owner.role}", runtime "${runtime.role}").`);
}

main().catch((error: unknown) => {
  // Names and codes only: a connection error can carry the URL with its password.
  const code = (error as { code?: string } | null)?.code;
  fail(`failed (${code ?? (error instanceof Error ? error.name : "error")})`);
});
