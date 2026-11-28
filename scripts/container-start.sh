#!/bin/sh
# Start-up of the web application container (Dockerfile, deploy/coolify.compose.yml):
# make sure the roles and the database exist, apply the reviewed migrations, seed the synthetic
# demo data when that is switched on, then serve. Every step is idempotent, so a restart is safe.
#
# DEMO_RESET_TOKEN (hosted sandbox demo only): when its value changes, the sandbox database and
# the stored files are rebuilt from nothing ONCE; the same value never resets twice.
set -eu
cd /app

if [ -n "${DEMO_RESET_TOKEN:-}" ]; then
  pnpm -s db:provision --reset-demo "$DEMO_RESET_TOKEN"
else
  pnpm -s db:provision
fi
pnpm -s db:migrate
if [ "${SEED_DEMO_ENABLED:-false}" = "true" ]; then
  pnpm -s db:seed
fi
# exec: the server receives the stop signal itself and shuts down cleanly.
exec node node_modules/next/dist/bin/next start -p "${PORT:-3000}"
