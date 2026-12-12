/** Run the generated app's Playwright script and publish its approved browser evidence. */
import assert from 'node:assert/strict'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

import { execa } from 'execa'
import { z } from 'zod'

const databaseName = z.enum(['sqlite', 'postgresql'])
const journeyFailures = [
  'Sign up and reach private home',
  'Restore the session after a hard reload',
  'Save a Settings profile edit and reload',
  'Sign out through the account menu',
  'Redirect signed-out Settings access',
  'Show an error for invalid credentials',
  'Sign in and return to Settings',
  'Write browser verification receipt',
]
const browserReceipt = z.strictObject({
  schemaVersion: z.literal(1),
  database: databaseName,
  browser: z.literal('chromium'),
  browserVersion: z.string().regex(/^\d+(?:\.\d+){1,3}$/),
  checks: z.strictObject({
    signupRedirect: z.literal(true),
    hardReloadSession: z.literal(true),
    profilePersistence: z.literal(true),
    uiLogout: z.literal(true),
    privateRedirect: z.literal(true),
    invalidCredentials: z.literal(true),
    validLogin: z.literal(true),
  }),
  pageErrors: z.literal(0),
  unexpectedApi5xx: z.literal(0),
})
const moduleChecksum = z.string().regex(/^h1:[A-Za-z0-9+/]{43}=$/)
const runtimeVersion = z.string().regex(/^v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/)

export async function identifyGoBrowserRuntime(project, module, env) {
  const api = join(project, 'api')
  const result = await execa('go', ['list', '-m', '-json', module], {
    cwd: api,
    env: { ...env, GOWORK: 'off' },
    reject: false,
    timeout: 30_000,
  })
  assert.ok(!result.failed, 'Could not identify the Go runtime built for the browser journey.')
  const details = JSON.parse(result.stdout)
  assert.equal(details.Path, module, 'The browser project built the selected Molecule Go module.')
  assert.ok(runtimeVersion.safeParse(details.Version).success, 'The Go runtime has a valid pin.')
  if (details.Replace) {
    return { source: 'local-replacement', version: details.Version }
  }
  const sums = new Map()
  for (const line of (await readFile(join(api, 'go.sum'), 'utf8')).split(/\r?\n/)) {
    const [path, version, hash] = line.split(/\s+/)
    if (path === module) sums.set(version, hash)
  }
  const checksum = sums.get(details.Version)
  const goModChecksum = sums.get(`${details.Version}/go.mod`)
  assert.ok(
    moduleChecksum.safeParse(checksum).success && moduleChecksum.safeParse(goModChecksum).success,
    'The public Go runtime has both module checksums.',
  )
  return {
    source: 'go-module',
    version: details.Version,
    checksum,
    goModChecksum,
  }
}

export async function runGeneratedGoBrowser(project, origin, receiptPath, database) {
  assert.ok(databaseName.safeParse(database).success, 'Choose a Go browser database.')
  await mkdir(dirname(receiptPath), { recursive: true })
  await rm(receiptPath, { force: true })
  const result = await execa('npm', ['run', 'test:e2e'], {
    cwd: project,
    env: {
      APP_BASE: origin,
      MOL_E2E_PROVIDER: 'playwright',
      MOLECULE_GO_E2E_RECEIPT: receiptPath,
      MOLECULE_GO_E2E_DATABASE: database,
    },
    reject: false,
    timeout: 4 * 60_000,
  })
  // Playwright diagnostics may include typed values. Report only fixed journey labels.
  if (result.failed) {
    const stage = journeyFailures.find((label) =>
      `${result.stdout}\n${result.stderr}`.includes(`Error: ${label} failed.`),
    )
    throw new Error(
      `Generated ${database} browser suite failed (exit ${result.exitCode ?? 'unknown'}).${stage ? ` ${stage} failed.` : ''}`,
    )
  }
  await readGoBrowserReceipt(receiptPath, database)
}

export async function readGoBrowserReceipt(receiptPath, database) {
  let value
  try {
    value = JSON.parse(await readFile(receiptPath, 'utf8'))
  } catch (error) {
    throw new Error(
      `The generated ${database} test:e2e run did not produce its Chromium receipt.`,
      {
        cause: error,
      },
    )
  }
  const parsed = browserReceipt.safeParse(value)
  assert.ok(
    parsed.success && parsed.data.database === database,
    `The ${database} Chromium receipt did not pass validation.`,
  )
  return parsed.data
}

export async function writeGoBrowserReceipts(directory, receipts, redisLifecycle) {
  assert.deepEqual(
    receipts.map(({ journey }) => journey.database),
    ['sqlite', 'postgresql'],
    'Both Go browser database runs are required.',
  )
  assert.deepEqual(
    receipts[0].runtime,
    receipts[1].runtime,
    'The database swap must preserve the Go runtime used by the browser journeys.',
  )
  if (!directory) return
  await mkdir(directory, { recursive: true })
  await Promise.all(
    receipts.map(({ journey, runtime }) => {
      const data = {
        ...journey,
        runtime,
        command: 'npm run test:e2e',
        unchangedClient: 'passed',
        mlclCheck: 'passed',
        ...(journey.database === 'postgresql' ? { databaseSwap: 'sqlite-to-postgresql' } : {}),
        rateLimiter: 'redis',
        redisLifecycle,
      }
      return writeFile(
        join(directory, `go-browser-${journey.database}.json`),
        JSON.stringify(data, null, 2) + '\n',
      )
    }),
  )
}
