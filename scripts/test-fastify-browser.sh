#!/usr/bin/env bash
set -euo pipefail

port="${FASTIFY_API_PORT:-4405}"
root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
default_tmp="/tmp"
if [[ -d /var/tmp/molecule-scratch ]]; then
  default_tmp="/var/tmp/molecule-scratch"
fi
fixture=$(mktemp -d "${FASTIFY_BROWSER_TMPDIR:-${RUNNER_TEMP:-$default_tmp}}/fastify-browser-XXXXXX")
project="$fixture/fastify-browser"
cli=(node "$root/bin/run.js")

pg_url="${FASTIFY_POSTGRES_URL:-postgresql://postgres@127.0.0.1:5432/postgres}"
pg=(psql --no-psqlrc --set ON_ERROR_STOP=1 "$pg_url")
if [[ -n "${FASTIFY_POSTGRES_CONTAINER:-}" ]]; then
  pg=(docker exec "$FASTIFY_POSTGRES_CONTAINER" psql --no-psqlrc --set ON_ERROR_STOP=1 -U postgres)
fi
database="fastify_${fixture##*-}"
database_created=false
server=''
pack_server=''
cleanup() {
  local status=$?
  if [[ -n "$server" ]]; then
    kill -- "-$server" 2>/dev/null || true
    wait "$server" 2>/dev/null || true
  fi
  if [[ -n "$pack_server" ]]; then
    kill "$pack_server" 2>/dev/null || true
    wait "$pack_server" 2>/dev/null || true
  fi
  if [[ "$database_created" == true ]]; then
    "${pg[@]}" --command "DROP DATABASE \"$database\" WITH (FORCE)" || status=1
  fi
  if [[ "$status" != 0 && -f "$fixture/server.log" ]]; then
    tail -120 "$fixture/server.log" >&2
  fi
  rm -rf -- "$fixture"
  exit "$status"
}
trap cleanup EXIT

if [[ -n "${FASTIFY_MOLECULE_DIR:-}" ]]; then
  packs="$fixture/packs"
  node "$root/scripts/pack-fastify.mjs" --molecule="$FASTIFY_MOLECULE_DIR" --out="$packs" > "$fixture/packs.json"
  FASTIFY_MOLECULE_REF=$(node -e 'const fs = require("node:fs"); console.log(JSON.parse(fs.readFileSync(process.argv[1], "utf8")).moleculeRevision)' "$fixture/packs.json")
  export FASTIFY_MOLECULE_REF
  node "$root/scripts/serve-fastify-packs.mjs" "$packs" > "$fixture/pack-server.log" 2>&1 &
  pack_server=$!
  pack_port=''
  for _ in $(seq 1 50); do
    if grep -q '^PORT=' "$fixture/pack-server.log" 2>/dev/null; then
      pack_port=$(sed -n 's/^PORT=//p' "$fixture/pack-server.log" | head -n 1)
      break
    fi
    sleep 0.1
  done
  if [[ -z "$pack_port" ]]; then
    cat "$fixture/pack-server.log" >&2
    printf 'Failed to start local Fastify pack server.\n' >&2
    exit 1
  fi
  export npm_config_registry="http://127.0.0.1:$pack_port"
fi

export PORT="$port" VITE_PORT=$((port - 300)) VITE_HOST=127.0.0.1
export APP_ORIGIN="http://127.0.0.1:$VITE_PORT"
export APP_BASE="$APP_ORIGIN" MOL_E2E_PROVIDER=playwright
unset DATABASE_URL NODE_ENV RESEND_API_KEY VITE_API_URL

"${cli[@]}" create "$project" --runtime fastify --type full-stack --framework react \
  --packages @molecule/app-settings-panel-react --no-interactive --json > "$fixture/create.json"
node --input-type=module - "$fixture/create.json" <<'JS'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const result = JSON.parse(readFileSync(process.argv[2], 'utf8'))
assert.equal(result.installSkipped, false)
assert.equal(result.installFailure, undefined, 'Scaffold dependency installation failed')
assert.deepEqual(result.injectSkipped, [], 'Both scaffold workspaces must be injected during create')
JS

cd "$project"
"${cli[@]}" add @molecule/api-resource-address --inject --runtime fastify < /dev/null
npm run db:setup

if [[ "${FASTIFY_DATABASE:-postgresql}" == "sqlite" ]]; then
  expected_database=@molecule/api-database-sqlite
  database_label="SQLite"
else
  "${pg[@]}" --command "CREATE DATABASE \"$database\""
  database_created=true
  db_url=$(node -e 'const u = new URL(process.argv[1]); u.pathname = "/" + process.argv[2]; console.log(u.href)' "$pg_url" "$database")
  export DATABASE_URL="$db_url"
  "${cli[@]}" swap @molecule/api-database-postgresql --replace @molecule/api-database-sqlite \
    --no-interactive --install --runtime fastify
  expected_database=@molecule/api-database-postgresql
  database_label="PostgreSQL"
fi

node --input-type=module - "$expected_database" <<'JS'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const dependencies = JSON.parse(readFileSync('api/package.json', 'utf8')).dependencies
for (const name of [
  process.argv[2],
  '@molecule/api-server-default-fastify',
  '@molecule/api-bonds-default-fastify',
  '@molecule/api-resource-address',
]) {
  assert.ok(dependencies[name], `Missing scaffold dependency ${name}`)
}
assert.equal(dependencies['@molecule/api-server-default-express'], undefined)
assert.equal(dependencies['@molecule/api-server-default-hono'], undefined)
JS

check_report="$fixture/check.json"
"${cli[@]}" check --runtime fastify --steps typecheck,lint,build,unit --json > "$check_report"
cat "$check_report"
node --input-type=module - "$check_report" <<'JS'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const result = JSON.parse(readFileSync(process.argv[2], 'utf8'))
assert.equal(result.ok, true, 'Both scaffold workspaces must pass mlcl check')
JS

setsid npm run dev > "$fixture/server.log" 2>&1 &
server=$!
for origin in "http://127.0.0.1:$PORT/health" "http://127.0.0.1:$PORT/health/live" "http://127.0.0.1:$PORT/health/ready" "$APP_BASE/"; do
  curl --retry 35 --retry-delay 2 --retry-all-errors --max-time 4 --fail --silent \
    --output /dev/null "$origin"
done

report="$fixture/playwright.json"
PLAYWRIGHT_JSON_OUTPUT_FILE="$report" npm run test:e2e -- -- --reporter=list,json
node --input-type=module - "$database_label" "$report" "$root" <<'JS'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
const [database, log, root] = process.argv.slice(2)
const report = JSON.parse(readFileSync(log, 'utf8'))
const auth = report.suites.find((suite) => suite.file === 'auth.spec.ts')
const steps = auth?.specs?.[0]?.tests?.[0]?.results?.at(-1)?.steps?.map((step) => step.title) ?? []
assert.ok(
  steps.includes('Save a profile change and read it again after reloading'),
  'The real Chromium profile update journey must pass',
)
assert.ok(
  steps.includes('Change password through the settings panel'),
  'The real Chromium password change journey must pass',
)
assert.equal(report.stats.unexpected + report.stats.flaky + report.stats.skipped, 0)
let mlclRevision = 'unknown'
try {
  mlclRevision = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
} catch (_error) {
  // Non-git export still emits a valid receipt.
}
const receipt = {
  mlclRevision,
  packageSource: process.env.FASTIFY_MOLECULE_REF ? 'local-pack' : 'npm',
  ...(process.env.FASTIFY_MOLECULE_REF ? { moleculeRevision: process.env.FASTIFY_MOLECULE_REF } : {}),
  runtime: 'fastify',
  database,
  command: 'bash scripts/test-fastify-browser.sh',
  browser: 'Playwright Chromium',
  passed: report.stats.expected,
  failed: report.stats.unexpected,
  authSteps: steps,
}
const json = JSON.stringify(receipt, null, 2) + '\n'
if (process.env.FASTIFY_BROWSER_RECEIPT) writeFileSync(process.env.FASTIFY_BROWSER_RECEIPT, json)
process.stdout.write(json)
JS
