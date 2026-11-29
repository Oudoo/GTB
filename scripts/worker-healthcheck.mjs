#!/usr/bin/env node
// Container health check for the worker (deploy/coolify.compose.yml): healthy only when THIS
// container's worker loop reported a heartbeat in the last 45 seconds. A process that is alive
// but stuck is therefore reported as unhealthy. Prints nothing and reads no business data.
import { hostname } from "node:os";
import pg from "pg";

const client = new pg.Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 4000 });
try {
  await client.connect();
  const { rowCount } = await client.query(
    `SELECT 1 FROM "WorkerHeartbeat" WHERE "hostname" = $1 AND "lastSeenAt" > now() - interval '45 seconds' LIMIT 1`,
    [hostname()],
  );
  process.exitCode = rowCount === 1 ? 0 : 1;
} catch {
  process.exitCode = 1;
} finally {
  await client.end().catch(() => undefined);
}
