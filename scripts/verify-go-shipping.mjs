#!/usr/bin/env node
/** Verify scoped shipping bonds in Go scaffolds using only synthetic credentials. */
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { execa } from 'execa'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const core = '@molecule/api-shipping'
const easypost = `${core}-easypost`
const shippo = `${core}-shippo`
const names = {
  [easypost]: {
    key: 'EASYPOST_API_KEY',
    endpoint: 'https://api.easypost.com/v2',
    carrier: 'amazon_mws',
  },
  [shippo]: { key: 'SHIPPO_API_KEY', endpoint: 'https://api.goshippo.com', carrier: 'purolator' },
}
const stages = ['typecheck', 'lint', 'build', 'unit']

const fixture = `
package main

import (
  "errors"
  "os"
  "path/filepath"
  "slices"
  "strings"
  "testing"

  "github.com/molecule-dev/molecule/go/core/shipping"
)

func TestGeneratedGoShipping(t *testing.T) {
  t.Setenv(databaseEnv, filepath.Join(t.TempDir(), "go-shipping.sqlite"))
  settingKey := os.Getenv("GO_TEST_SHIPPING_KEY")
  wantCarrier := os.Getenv("GO_TEST_SHIPPING_CARRIER")
  for _, test := range []struct { key, writes, wantError string }{
    {"", "", settingKey},
    {"go-invalid key", "", settingKey},
    {"go-shipping-fixture", "go-invalid-switch", "SHIPPING_ALLOW_LABEL_WRITES"},
  } {
    t.Setenv(settingKey, test.key)
    t.Setenv("SHIPPING_ALLOW_LABEL_WRITES", test.writes)
    app, err := newApplication(t.Context())
    if err == nil {
      _ = app.Close()
      t.Fatal("invalid shipping configuration opened the app")
    }
    if !strings.Contains(err.Error(), test.wantError) {
      t.Fatal("shipping startup did not identify the invalid setting")
    }
  }
  t.Setenv(settingKey, "go-shipping-fixture")
  t.Setenv("SHIPPING_ALLOW_LABEL_WRITES", "")
  app, err := newApplication(t.Context())
  if err != nil {
    t.Fatal("valid shipping configuration could not open the app")
  }
  t.Cleanup(func() { _ = app.Close() })
  registry := app.Registry()
  carriers, err := shipping.ListSupportedCarriers(t.Context(), registry)
  if err != nil || !slices.Contains(carriers, wantCarrier) {
    t.Fatal("the scoped application did not resolve the expected shipping provider")
  }
  if err := shipping.VoidLabel(t.Context(), registry, "go-refund-fixture"); err == nil ||
     !strings.Contains(err.Error(), "disabled") || errors.Is(err, shipping.ErrUnbonded) {
    t.Fatal("the default shipping configuration did not block label writes")
  }
}
`

async function verifyShipping() {
  assert.ok(!process.env.MLCL_GO_RUNTIME_DIR, 'use the signed Go module for shipping verification')
  const root = await mkdtemp(join(tmpdir(), 'go-shipping-scaffold-'))
  const env = {
    ...Object.fromEntries(
      ['PATH', 'HOME', 'TMPDIR', 'GOCACHE', 'GOMODCACHE', 'GOPATH', 'GOTOOLCHAIN']
        .filter((key) => process.env[key] !== undefined)
        .map((key) => [key, process.env[key]]),
    ),
    GOWORK: 'off',
    MOLECULE_TELEMETRY: '0',
    JWT_SECRET: randomBytes(32).toString('hex'),
    EASYPOST_API_KEY: 'go-easypost-fixture',
    SHIPPO_API_KEY: 'go-shippo-fixture',
  }
  const run = async (command, args, cwd, extra = {}) => {
    const result = await execa(command, args, {
      cwd,
      env: { ...env, ...extra },
      extendEnv: false,
      reject: false,
      timeout: 180_000,
    })
    assert.ok(
      !result.failed,
      `${command === process.execPath ? args.slice(1, 3).join(' ') : 'go test'} failed`,
    )
    return result.stdout
  }
  const mlcl = (args, cwd, extra) => run(process.execPath, [cli, ...args], cwd, extra)
  try {
    await mlcl(
      ['create', 'go-shipping-api', '--type', 'api', '--backend', 'go', '--packages', core],
      root,
    )
    const app = join(root, 'go-shipping-api')
    const main = await readFile(join(app, 'main.go'))
    const privateEnvironment = await readFile(join(app, '.env'))
    await writeFile(join(app, 'shipping_test.go'), fixture, { flag: 'wx' })
    await mlcl(['add', easypost, '--inject'], app)
    for (const selected of [easypost, shippo]) {
      if (selected === shippo) {
        await mlcl(['swap', shippo, '--replace', easypost, '--no-interactive'], app)
      }
      const { key, endpoint, carrier } = names[selected]
      const source = await readFile(join(app, 'molecule_generated.go'), 'utf8')
      assert.ok(
        source.includes(JSON.stringify(endpoint)) && source.includes('config.Shipping = provider'),
      )
      const state = JSON.parse(await readFile(join(app, 'molecule.go.json'), 'utf8'))
      assert.ok([state.requested, state.injected].every((entries) => entries.includes(selected)))
      assert.ok(
        ![state.requested, state.injected].some((entries) =>
          entries.includes(selected === shippo ? easypost : shippo),
        ),
      )
      const testEnv = {
        GO_TEST_SHIPPING_KEY: key,
        GO_TEST_SHIPPING_CARRIER: carrier,
        GOPROXY: 'off',
        HTTPS_PROXY: 'http://127.0.0.1:1',
      }
      const report = JSON.parse(
        await mlcl(['check', '--steps', stages.join(','), '--json'], app, testEnv),
      )
      for (const stage of stages) {
        const checks = report.results?.filter(({ kind }) => kind === stage)
        assert.ok(checks?.length && checks.every(({ status }) => status === 'passed'))
      }
      const test = await run(
        'go',
        ['test', '-count=1', '-v', '-run', '^TestGeneratedGoShipping$'],
        app,
        testEnv,
      )
      assert.match(test, /^--- PASS: TestGeneratedGoShipping\b/m)
      assert.doesNotMatch(await readFile(join(app, 'go.mod'), 'utf8'), /^replace\s/m)
      console.log(
        `Go shipping ${selected} passed registration, label-write defaults, and mlcl check.`,
      )
    }
    assert.deepEqual(await readFile(join(app, 'main.go')), main)
    assert.deepEqual(await readFile(join(app, '.env')), privateEnvironment)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

await verifyShipping()
