import { describe, expect, it } from 'vitest'

import type { LocalEnvReport } from '../env-detect.js'
import {
  deriveS3RegionFromEndpoint,
  encodeEnvSingleLine,
  filterPushableEnvEntries,
  parseCustomMaps,
  parseEnvSource,
  planEnvImport,
  redactImportPlan,
} from '../env-import.js'

function makeReport(
  vars: Array<{ key: string; group: 'attention' | 'optional' | 'set' | 'platform' }>,
): LocalEnvReport {
  return {
    vars: vars.map((v) => ({
      key: v.key,
      files: [],
      set: v.group === 'set',
      source: v.group === 'platform' ? 'platform' : 'registry',
      group: v.group,
    })),
    missingCount: vars.filter((v) => v.group === 'attention').length,
    hiddenCount: 0,
    scannedRoot: '/tmp/proj',
    envFiles: ['api/.env'],
    packages: [],
  }
}

describe('parseEnvSource & encodeEnvSingleLine', () => {
  it('parses flat JSON objects (like heroku config --json) including multiline PEMs', () => {
    const pemHeader = ['-----BEGIN', 'TEST KEY-----'].join(' ')
    const pemFooter = ['-----END', 'TEST KEY-----'].join(' ')
    const raw = JSON.stringify({
      STRIPE_SECRET_KEY: 'sk_live_123',
      JWT_PRIVATE_KEY: `${pemHeader}\nLINE1\nLINE2\n${pemFooter}\n`,
      SALT_ROUNDS: 10,
      EMPTY: null,
    })
    const parsed = parseEnvSource(raw)
    expect(parsed.STRIPE_SECRET_KEY).toBe('sk_live_123')
    expect(parsed.SALT_ROUNDS).toBe('10')
    expect(parsed.EMPTY).toBeUndefined()
    expect(encodeEnvSingleLine(parsed.JWT_PRIVATE_KEY)).toBe(
      `${pemHeader}\\nLINE1\\nLINE2\\n${pemFooter}`,
    )
  })

  it('parses dotenv files with comments, export prefixes, quotes, and multiline values', () => {
    const raw = [
      '# comment',
      'export MAILGUN_API_KEY="key-abc 123"',
      "SINGLE='keep # literal'",
      'UNQUOTED=plain-val # inline comment',
      'PEM="line1',
      'line2"',
    ].join('\n')
    const parsed = parseEnvSource(raw, 'dotenv')
    expect(parsed).toEqual({
      MAILGUN_API_KEY: 'key-abc 123',
      SINGLE: 'keep # literal',
      UNQUOTED: 'plain-val',
      PEM: 'line1\nline2',
    })
  })

  it('derives S3 regions from DigitalOcean Spaces and AWS endpoints', () => {
    expect(deriveS3RegionFromEndpoint('nyc3.digitaloceanspaces.com')).toBe('nyc3')
    expect(deriveS3RegionFromEndpoint('https://sfo3.digitaloceanspaces.com')).toBe('sfo3')
    expect(deriveS3RegionFromEndpoint('https://s3.us-west-2.amazonaws.com')).toBe('us-west-2')
    expect(deriveS3RegionFromEndpoint('https://minio.local:9000')).toBeUndefined()
  })
})

describe('planEnvImport', () => {
  it('maps legacy S3/Spaces, VAPID, Stripe, Mailgun, and Twilio keys to Molecule names and reports remaining missing keys', () => {
    const report = makeReport([
      { key: 'DATABASE_URL', group: 'platform' },
      { key: 'AWS_ACCESS_KEY_ID', group: 'attention' },
      { key: 'AWS_SECRET_ACCESS_KEY', group: 'attention' },
      { key: 'AWS_S3_BUCKET', group: 'attention' },
      { key: 'AWS_S3_ENDPOINT', group: 'optional' },
      { key: 'AWS_S3_REGION', group: 'optional' },
      { key: 'VAPID_PUBLIC_KEY', group: 'attention' },
      { key: 'VAPID_PRIVATE_KEY', group: 'attention' },
      { key: 'MAILGUN_API_KEY', group: 'attention' },
      { key: 'MAILGUN_WEBHOOK_SIGNING_KEY', group: 'attention' },
      { key: 'STRIPE_SECRET_KEY', group: 'attention' },
      { key: 'VITE_STRIPE_PUBLISHABLE_KEY', group: 'attention' },
      { key: 'TWILIO_ACCOUNT_SID', group: 'attention' },
      { key: 'TWILIO_FROM_NUMBER', group: 'attention' },
    ])

    const sourceEntries = {
      DATABASE_URL: 'postgres://heroku-old/db',
      S3_BUCKET_ACCESS_KEY_ID: 'do-key-secret',
      S3_BUCKET_SECRET_ACCESS_KEY: 'do-secret-val',
      S3_BUCKET_NAME: 'my-attachments',
      S3_BUCKET_ENDPOINT: 'nyc3.digitaloceanspaces.com',
      PUBLIC_VAPID_KEY: 'vapid-pub',
      PRIVATE_VAPID_KEY: 'vapid-priv',
      MAILGUN_API_KEY: 'mg-secret',
      STRIPE_SECRET_KEY: 'sk_live_sentinel_999',
      STRIPE_PUBLISHABLE_KEY: 'pk_live_123',
      TWILIO_ACCOUNT_SID: 'AC123',
      UNUSED_LEGACY_VAR: 'ignore-me',
      NODE_OPTIONS: '--inspect',
    }

    const plan = planEnvImport({
      sourceEntries,
      report,
      existingLocalKeys: new Set(),
      targetMode: 'local',
    })

    const byKey = new Map(plan.apply.map((e) => [e.key, e]))
    expect(byKey.get('AWS_ACCESS_KEY_ID')).toMatchObject({
      fromKey: 'S3_BUCKET_ACCESS_KEY_ID',
      kind: 'alias',
      value: 'do-key-secret',
    })
    expect(byKey.get('AWS_S3_ENDPOINT')).toMatchObject({
      fromKey: 'S3_BUCKET_ENDPOINT',
      kind: 'alias',
      value: 'https://nyc3.digitaloceanspaces.com',
    })
    expect(byKey.get('AWS_S3_REGION')).toMatchObject({
      fromKey: 'S3_BUCKET_ENDPOINT',
      kind: 'derived',
      value: 'nyc3',
    })
    expect(byKey.get('VITE_STRIPE_PUBLISHABLE_KEY')).toMatchObject({
      fromKey: 'STRIPE_PUBLISHABLE_KEY',
      stack: 'app',
    })
    expect(byKey.has('DATABASE_URL')).toBe(false)
    expect(byKey.has('UNUSED_LEGACY_VAR')).toBe(false)

    expect(plan.stillMissing.map((m) => m.key)).toEqual([
      'MAILGUN_WEBHOOK_SIGNING_KEY',
      'TWILIO_FROM_NUMBER',
    ])

    // Redaction invariant: no secret values may survive in redacted output.
    const redactedJson = JSON.stringify(redactImportPlan(plan))
    expect(redactedJson).not.toContain('sk_live_sentinel_999')
    expect(redactedJson).not.toContain('do-secret-val')
    expect(redactedJson).not.toContain('mg-secret')
  })

  it('skips platform-managed keys when targeting molecule.dev and honors custom --map overrides', () => {
    const report = makeReport([
      { key: 'JWT_PRIVATE_KEY', group: 'set' },
      { key: 'VAPID_PUBLIC_KEY', group: 'set' },
      { key: 'STRIPE_SECRET_KEY', group: 'attention' },
      { key: 'CUSTOM_TOKEN', group: 'attention' },
    ])

    const plan = planEnvImport({
      sourceEntries: {
        JWT_PRIVATE_KEY: 'pem-body',
        PUBLIC_VAPID_KEY: 'vapid-pub',
        STRIPE_SECRET_KEY: 'sk_live_1',
        LEGACY_API_TOKEN: 'tok_999',
      },
      report,
      existingLocalKeys: new Set(['JWT_PRIVATE_KEY', 'VAPID_PUBLIC_KEY']),
      targetMode: 'platform',
      customMaps: parseCustomMaps(['LEGACY_API_TOKEN=CUSTOM_TOKEN']),
    })

    expect(plan.apply.map((e) => e.key)).toEqual(['CUSTOM_TOKEN', 'STRIPE_SECRET_KEY'])
    expect(plan.skipped).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: 'JWT_PRIVATE_KEY', reason: 'platform-managed' }),
        expect.objectContaining({ key: 'VAPID_PUBLIC_KEY', reason: 'platform-managed' }),
      ]),
    )
  })
})

describe('filterPushableEnvEntries', () => {
  it('filters empty, blocked, platform-managed, and local runtime keys while keeping app secrets', () => {
    const result = filterPushableEnvEntries(
      [
        { key: 'PORT', value: '4000', commented: false, line: 1 },
        { key: 'NODE_ENV', value: 'development', commented: false, line: 2 },
        { key: 'DATABASE_URL', value: 'postgres://127.0.0.1:5433/db', commented: false, line: 3 },
        { key: 'ENCRYPTION_KEY', value: 'a'.repeat(64), commented: false, line: 4 },
        { key: 'JWT_PRIVATE_KEY', value: 'pem', commented: false, line: 5 },
        { key: 'NODE_OPTIONS', value: '--max-old-space-size=4096', commented: false, line: 6 },
        { key: 'EMPTY_KEY', value: '', commented: false, line: 7 },
        { key: 'COMMENTED_OUT', value: 'nope', commented: true, line: 8 },
        { key: 'STRIPE_SECRET_KEY', value: 'sk_live_ok', commented: false, line: 9 },
        { key: 'MAILGUN_API_KEY', value: 'mg_ok', commented: false, line: 10 },
      ],
      { provisionedKeys: new Set(['DATABASE_URL']) },
    )

    expect(result.values).toEqual({
      STRIPE_SECRET_KEY: 'sk_live_ok',
      MAILGUN_API_KEY: 'mg_ok',
    })
    expect(result.skipped.map((s) => `${s.key}:${s.reason}`)).toEqual([
      'PORT:local-runtime',
      'NODE_ENV:local-runtime',
      'DATABASE_URL:local-runtime',
      'ENCRYPTION_KEY:platform-managed',
      'JWT_PRIVATE_KEY:platform-managed',
      'NODE_OPTIONS:blocked',
      'EMPTY_KEY:empty',
    ])
  })
})
