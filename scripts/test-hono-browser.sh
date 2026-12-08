#!/usr/bin/env bash
set -euo pipefail

runtime=$1
case "$runtime" in
  node) port=4400 ;;
  bun) port=4401 ;;
  deno) port=4402 ;;
  cloudflare-workers) port=4000 ;;
  *) printf 'Unknown runtime %s\n' "$runtime" >&2; exit 2 ;;
esac

root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
fixture=$(mktemp -d "${HONO_BROWSER_TMPDIR:-${RUNNER_TEMP:-/tmp}}/hono-${runtime}-XXXXXX")
project="$fixture/hono-browser"
cli=(node "$root/bin/run.js")
pg=(psql --no-psqlrc --set ON_ERROR_STOP=1 postgresql://postgres@127.0.0.1:5432/postgres)
if [[ -n "${HONO_POSTGRES_CONTAINER:-}" ]]; then
  pg=(docker exec "$HONO_POSTGRES_CONTAINER" psql --no-psqlrc --set ON_ERROR_STOP=1 -U postgres)
fi
database="hono_${fixture##*-}"
database_created=false
server=''
cleanup() {
  local status=$?
  if [[ -n "$server" ]]; then
    kill -- "-$server" 2>/dev/null || true
    wait "$server" 2>/dev/null || true
  fi
  if [[ "$database_created" == true ]]; then
    "${pg[@]}" --command "DROP DATABASE \"$database\" WITH (FORCE)" || status=1
  fi
  if [[ "$status" != 0 && -f "$fixture/server.log" ]]; then
    tail -100 "$fixture/server.log" >&2
  fi
  rm -rf -- "$fixture"
  exit "$status"
}
trap cleanup EXIT

cli_runtime=${runtime/cloudflare-workers/cloudflare}
export PORT="$port" VITE_PORT=$((port - 300)) VITE_HOST=127.0.0.1
export APP_ORIGIN="http://127.0.0.1:$VITE_PORT"
export APP_BASE="$APP_ORIGIN" MOL_E2E_PROVIDER=playwright WRANGLER_SEND_METRICS=false
unset DATABASE_URL NODE_ENV RESEND_API_KEY VITE_API_URL

"${cli[@]}" create "$project" --runtime "$cli_runtime" --type full-stack --framework react \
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
"${cli[@]}" add @molecule/api-resource-address --inject --runtime "$cli_runtime"
npm run db:setup

if [[ "$runtime" == cloudflare-workers ]]; then
  "${cli[@]}" swap @molecule/api-emails-resend --replace @molecule/api-emails-capture \
    --no-interactive --install --runtime "$cli_runtime"
  expected_database=@molecule/api-database-d1
  expected_email=@molecule/api-emails-resend
else
  "${pg[@]}" --command "CREATE DATABASE \"$database\""
  database_created=true
  export DATABASE_URL="postgresql://postgres@127.0.0.1:5432/$database"
  "${cli[@]}" swap @molecule/api-database-postgresql --replace @molecule/api-database-sqlite \
    --no-interactive --install --runtime "$cli_runtime"
  expected_database=@molecule/api-database-postgresql
  expected_email=@molecule/api-emails-capture
fi

node --input-type=module - "$expected_database" "$expected_email" <<'JS'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const dependencies = JSON.parse(readFileSync('api/package.json', 'utf8')).dependencies
for (const name of [...process.argv.slice(2), '@molecule/api-resource-address']) {
  assert.ok(dependencies[name], `Missing scaffold dependency ${name}`)
}
assert.equal(dependencies['@molecule/api-database-sqlite'], undefined)
JS
check_report="$fixture/check.json"
"${cli[@]}" check --runtime "$cli_runtime" --steps typecheck,lint,build,unit --json > "$check_report"
cat "$check_report"
node --input-type=module - "$check_report" <<'JS'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const result = JSON.parse(readFileSync(process.argv[2], 'utf8'))
assert.equal(result.ok, true, 'Both scaffold workspaces must pass mlcl check')
JS

setsid npm run dev > "$fixture/server.log" 2>&1 &
server=$!
for origin in "http://127.0.0.1:$PORT/health" "$APP_BASE/"; do
  curl --retry 35 --retry-delay 2 --retry-all-errors --max-time 4 --fail --silent \
    --output /dev/null "$origin"
done

report="$fixture/playwright.json"
PLAYWRIGHT_JSON_OUTPUT_FILE="$report" npm run test:e2e -- -- --reporter=list,json
node --input-type=module - "$runtime" "$report" "$root" <<'JS'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
const [runtime, log, root] = process.argv.slice(2)
const report = JSON.parse(readFileSync(log, 'utf8'))
const auth = report.suites.find((suite) => suite.file === 'auth.spec.ts')
assert.ok(auth?.specs.some((spec) => spec.tests.some((test) => test.status === 'expected' &&
  test.results.some((result) => result.status === 'passed' && result.steps.some((step) =>
    step.title === 'Save a profile change and read it again after reloading')))),
  'The real Chromium auth and profile journey must pass')
assert.equal(report.stats.unexpected + report.stats.flaky + report.stats.skipped, 0)
const receipt = {
  mlclRevision: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
  packageSource: process.env.HONO_MOLECULE_REF ? 'local-pack' : 'npm',
  ...(process.env.HONO_MOLECULE_REF ? { moleculeRevision: process.env.HONO_MOLECULE_REF } : {}),
  runtime,
  database: runtime === 'cloudflare-workers' ? 'local D1' : 'PostgreSQL',
  command: `bash scripts/test-hono-browser.sh ${runtime}`,
  browser: 'Playwright Chromium',
  passed: report.stats.expected,
  failed: report.stats.unexpected,
  authSteps: auth.specs[0].tests[0].results.at(-1).steps.map((step) => step.title),
}
const json = JSON.stringify(receipt, null, 2) + '\n'
if (process.env.HONO_BROWSER_RECEIPT) writeFileSync(process.env.HONO_BROWSER_RECEIPT, json)
process.stdout.write(json)
JS
