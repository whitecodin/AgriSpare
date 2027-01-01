#!/bin/bash
set -eu
node scripts/db.mjs >/tmp/run-db.log 2>&1 &
db=$!
node node_modules/next/dist/bin/next start -H 127.0.0.1 >/tmp/run-app.log 2>&1 &
app=$!
trap 'kill -TERM $app || true; kill -INT $db || true; sleep 1' EXIT
sleep 2
tail -4 /tmp/run-app.log; tail -3 /tmp/run-db.log
export CHROMIUM_PATH="${CHROMIUM_PATH:-}"
"$@"
