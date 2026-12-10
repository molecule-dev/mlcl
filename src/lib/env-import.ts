/**
 * Import & transfer environment variables from an existing app (`.env`, JSON
 * export, stdin, or `heroku:<app>`) into a Molecule project (local `.env` files,
 * a standalone `--out` file, or straight to `molecule.dev` via `env push`).
 *
 * Pure planner + deterministic vendor alias table: matches source keys against
 * what this project actually reads/declares ({@link detectLocalEnvVars}),
 * normalizes multi-line PEMs and S3/Spaces endpoints, skips platform-managed
 * and sandbox-blocked keys that `PUT /projects/:id/env` refuses, and NEVER
 * exposes secret values in redacted reports.
 *
 * @module
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

import type { DetectedLocalEnvVar, LocalEnvReport } from './env-detect.js'
import type { EnvEntry } from './env-store.js'

/** POSIX env identifier — matches `env-store.ts` and `molecule-dev` `EnvVars/index.ts`. */
const VALID_ENV_KEY = /^[A-Za-z_][A-Za-z0-9_]*$/

/**
 * Keys `molecule.dev` regenerates per project on every boot
 * (`molecule-dev/api/src/sandbox/project-platform-secrets.ts`). `PUT /projects/:id/env`
 * refuses these with 400 `platformManaged`, so pushing them from a local `.env`
 * always fails unless filtered out first.
 */
export const PLATFORM_MANAGED_ENV_KEYS: ReadonlySet<string> = new Set([
  'ENCRYPTION_KEY',
  'JWT_PRIVATE_KEY',
  'JWT_PUBLIC_KEY',
  'VAPID_PUBLIC_KEY',
  'VAPID_PRIVATE_KEY',
  'NOTIFICATIONS_WEBHOOK_SECRET',
  'CHANNEL_TELEGRAM_WEBHOOK_SECRET',
])

/**
 * Keys stripped/refused by the molecule.dev sandbox (`BLOCKED_ENV_KEYS` in
 * `molecule-dev/api/src/App/Resource/Vault/service.ts`). `PUT /projects/:id/env`
 * refuses these with 400 `blockedKey`.
 */
export const SANDBOX_BLOCKED_ENV_KEYS: ReadonlySet<string> = new Set([
  'NODE_OPTIONS',
  'LD_PRELOAD',
  'LD_LIBRARY_PATH',
  'NODE_PATH',
  'PATH',
  'npm_config_prefix',
  'npm_config_cache',
  'npm_config_globalconfig',
  'BASH_ENV',
  'ENV',
  'PYTHONPATH',
  'PERL5LIB',
  'RUBYLIB',
  'MOL_HAS_API',
  '__proto__',
  'constructor',
  'prototype',
  '__defineGetter__',
  '__defineSetter__',
  '__lookupGetter__',
  '__lookupSetter__',
])

/**
 * Runtime/infrastructure keys that belong to the local Docker / process host
 * (`api/.env` holds `127.0.0.1:5432` and `development`) and are injected by
 * `molecule.dev` in sandboxes and production deploys.
 */
export const LOCAL_RUNTIME_ENV_KEYS: ReadonlySet<string> = new Set([
  'PORT',
  'NODE_ENV',
  'DATABASE_URL',
  'REDIS_URL',
])

interface AliasRule {
  /** Candidate legacy/vendor env var names, checked in priority order. */
  aliases: readonly string[]
  /** Optional deterministic value normalizer (e.g. adding `https://` to an S3 endpoint). */
  normalize?: (value: string) => string
}

/** Normalize an S3-compatible endpoint host (`nyc3.digitaloceanspaces.com` → `https://...`). */
function normalizeEndpointUrl(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return trimmed
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
}

/**
 * Common legacy / non-Molecule env var names mapped to the canonical names
 * Molecule's `@molecule/*` bonds expect. Only applied when the target key is
 * actually needed or declared by the current project.
 */
export const VENDOR_ALIASES: Readonly<Record<string, AliasRule>> = {
  // Object storage (S3 / DigitalOcean Spaces / Cloudflare R2 / MinIO)
  AWS_ACCESS_KEY_ID: {
    aliases: [
      'S3_BUCKET_ACCESS_KEY_ID',
      'S3_ACCESS_KEY_ID',
      'S3_ACCESS_KEY',
      'SPACES_ACCESS_KEY_ID',
      'SPACES_KEY',
      'DO_SPACES_KEY',
      'R2_ACCESS_KEY_ID',
      'MINIO_ACCESS_KEY',
    ],
  },
  AWS_SECRET_ACCESS_KEY: {
    aliases: [
      'S3_BUCKET_SECRET_ACCESS_KEY',
      'S3_SECRET_ACCESS_KEY',
      'S3_SECRET_KEY',
      'SPACES_SECRET_ACCESS_KEY',
      'SPACES_SECRET',
      'DO_SPACES_SECRET',
      'R2_SECRET_ACCESS_KEY',
      'MINIO_SECRET_KEY',
    ],
  },
  AWS_S3_BUCKET: {
    aliases: [
      'S3_BUCKET_NAME',
      'S3_BUCKET',
      'SPACES_BUCKET',
      'DO_SPACES_BUCKET',
      'R2_BUCKET',
      'R2_BUCKET_NAME',
    ],
  },
  AWS_S3_ENDPOINT: {
    aliases: [
      'S3_BUCKET_ENDPOINT',
      'S3_ENDPOINT',
      'SPACES_ENDPOINT',
      'DO_SPACES_ENDPOINT',
      'R2_ENDPOINT',
    ],
    normalize: normalizeEndpointUrl,
  },
  AWS_S3_REGION: {
    aliases: [
      'S3_BUCKET_REGION',
      'S3_REGION',
      'SPACES_REGION',
      'DO_SPACES_REGION',
      'AWS_REGION',
      'AWS_DEFAULT_REGION',
    ],
  },

  // Web Push (VAPID)
  VAPID_PUBLIC_KEY: {
    aliases: [
      'PUBLIC_VAPID_KEY',
      'WEB_PUSH_PUBLIC_KEY',
      'NEXT_PUBLIC_VAPID_KEY',
      'VITE_VAPID_PUBLIC_KEY',
    ],
  },
  VAPID_PRIVATE_KEY: {
    aliases: ['PRIVATE_VAPID_KEY', 'WEB_PUSH_PRIVATE_KEY'],
  },
  VAPID_EMAIL: {
    aliases: ['VAPID_SUBJECT', 'WEB_PUSH_SUBJECT', 'WEB_PUSH_EMAIL'],
  },

  // Email providers
  MAILGUN_WEBHOOK_SIGNING_KEY: {
    aliases: ['MAILGUN_SIGNING_KEY', 'MAILGUN_WEBHOOK_KEY', 'MAILGUN_HTTP_WEBHOOK_SIGNING_KEY'],
  },
  SENDGRID_API_KEY: {
    aliases: ['SENDGRID_KEY'],
  },
  POSTMARK_SERVER_TOKEN: {
    aliases: ['POSTMARK_API_TOKEN', 'POSTMARK_TOKEN'],
  },
  RESEND_API_KEY: {
    aliases: ['RESEND_KEY'],
  },
  EMAIL_FROM: {
    aliases: ['MAIL_FROM', 'FROM_EMAIL', 'DEFAULT_FROM_EMAIL'],
  },

  // Payments (Stripe)
  STRIPE_SECRET_KEY: {
    aliases: ['STRIPE_API_KEY', 'STRIPE_KEY'],
  },
  STRIPE_WEBHOOK_SECRET: {
    aliases: ['STRIPE_SIGNING_SECRET', 'STRIPE_ENDPOINT_SECRET'],
  },
  VITE_STRIPE_PUBLISHABLE_KEY: {
    aliases: [
      'STRIPE_PUBLISHABLE_KEY',
      'NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY',
      'REACT_APP_STRIPE_PUBLISHABLE_KEY',
    ],
  },

  // SMS (Twilio)
  TWILIO_ACCOUNT_SID: {
    aliases: ['TWILIO_SID'],
  },
  TWILIO_FROM_NUMBER: {
    aliases: ['TWILIO_PHONE_NUMBER', 'TWILIO_NUMBER', 'TWILIO_FROM'],
  },

  // AI / Observability / Data
  OPENAI_API_KEY: {
    aliases: ['OPENAI_KEY'],
  },
  ANTHROPIC_API_KEY: {
    aliases: ['ANTHROPIC_KEY'],
  },
  SENTRY_DSN: {
    aliases: ['SENTRY_URL'],
  },
  REDIS_URL: {
    aliases: ['REDIS_URI', 'REDISCLOUD_URL'],
  },
  DATABASE_URL: {
    aliases: ['POSTGRES_URL', 'POSTGRESQL_URL', 'PG_URL'],
  },
}

/**
 * Derive an S3 region from a well-known endpoint host when the source config
 * didn't carry a separate region var (e.g. DigitalOcean Spaces `nyc3.digitaloceanspaces.com`).
 *
 * @param endpoint - Normalized or raw S3 endpoint URL/host.
 * @returns The region slug, or `undefined` when not derivable.
 */
export function deriveS3RegionFromEndpoint(endpoint: string): string | undefined {
  const host = endpoint
    .trim()
    .replace(/^https?:\/\//i, '')
    .split('/')[0]
  const doSpaces = /^([a-z0-9-]+)\.digitaloceanspaces\.com$/i.exec(host)
  if (doSpaces) return doSpaces[1].toLowerCase()
  const aws = /^s3[.-]([a-z]{2}-[a-z]+-\d+)\.amazonaws\.com$/i.exec(host)
  if (aws) return aws[1].toLowerCase()
  return undefined
}

/**
 * Encode multi-line values (such as RSA PEM keys from JSON / Heroku config)
 * into the single-line `\n`-escaped form `.env` and `@molecule/api-jwt` expect
 * (mirrors `secret-generate.ts`'s `escapeEnvMultiline`).
 *
 * @param value - Raw value string.
 * @returns Single-line env-safe value.
 */
export function encodeEnvSingleLine(value: string): string {
  if (!/[\r\n]/.test(value)) return value
  return value.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trimEnd().replace(/\n/g, '\\n')
}

/**
 * Parse a `.env` or JSON key-value source into a flat string map.
 * Supports comments, `export KEY=VALUE`, single/double quotes, escaped newlines,
 * and multi-line double-quoted values in `.env`, plus flat JSON objects (like
 * `heroku config --json`).
 *
 * @param raw - Raw file or stdin text.
 * @param formatHint - Optional format hint (`'json' | 'dotenv'`).
 * @returns Parsed key → value map.
 */
export function parseEnvSource(
  raw: string,
  formatHint?: 'json' | 'dotenv',
): Record<string, string> {
  const trimmed = raw.trimStart()
  const isJson = formatHint === 'json' || (formatHint !== 'dotenv' && trimmed.startsWith('{'))
  if (isJson) {
    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch (error) {
      throw new Error(
        `Could not parse JSON env source: ${error instanceof Error ? error.message : String(error)}`,
        { cause: error },
      )
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('JSON env source must be a flat { "KEY": "value" } object')
    }
    const out: Record<string, string> = {}
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (!VALID_ENV_KEY.test(k) || v === null || v === undefined) continue
      if (typeof v === 'string') out[k] = v
      else if (typeof v === 'number' || typeof v === 'boolean') out[k] = String(v)
      else out[k] = JSON.stringify(v)
    }
    return out
  }

  return parseDotenvText(raw)
}

/** Minimal spec-compliant dotenv parser supporting multi-line double-quoted values. */
function parseDotenvText(raw: string): Record<string, string> {
  const out: Record<string, string> = {}
  const src = raw.replace(/\r\n/g, '\n')
  let i = 0
  while (i < src.length) {
    // Skip leading blank lines and whitespace.
    while (i < src.length && (src[i] === ' ' || src[i] === '\t' || src[i] === '\n')) i++
    if (i >= src.length) break
    if (src[i] === '#') {
      const nl = src.indexOf('\n', i)
      i = nl === -1 ? src.length : nl + 1
      continue
    }
    // Optional `export ` prefix.
    if (src.startsWith('export ', i) || src.startsWith('export\t', i)) {
      i += 6
      while (i < src.length && (src[i] === ' ' || src[i] === '\t')) i++
    }
    const eq = src.indexOf('=', i)
    const nl = src.indexOf('\n', i)
    if (eq === -1 || (nl !== -1 && nl < eq)) {
      i = nl === -1 ? src.length : nl + 1
      continue
    }
    const key = src.slice(i, eq).trim()
    i = eq + 1
    while (i < src.length && (src[i] === ' ' || src[i] === '\t')) i++

    let value: string
    if (i < src.length && src[i] === '"') {
      i++
      let buf = ''
      while (i < src.length && src[i] !== '"') {
        if (src[i] === '\\' && i + 1 < src.length) {
          const next = src[i + 1]
          if (next === 'n') buf += '\n'
          else if (next === 'r') buf += '\r'
          else if (next === 't') buf += '\t'
          else buf += next
          i += 2
        } else {
          buf += src[i]
          i++
        }
      }
      if (i < src.length && src[i] === '"') i++
      const restNl = src.indexOf('\n', i)
      i = restNl === -1 ? src.length : restNl + 1
      value = buf
    } else if (i < src.length && src[i] === "'") {
      i++
      const close = src.indexOf("'", i)
      if (close === -1) {
        value = src.slice(i)
        i = src.length
      } else {
        value = src.slice(i, close)
        i = close + 1
        const restNl = src.indexOf('\n', i)
        i = restNl === -1 ? src.length : restNl + 1
      }
    } else {
      const end = nl === -1 ? src.length : nl
      // Strip inline comment preceded by whitespace for unquoted values.
      value = src
        .slice(i, end)
        .replace(/\s+#.*$/, '')
        .trim()
      i = end + 1
    }

    if (VALID_ENV_KEY.test(key)) out[key] = value
  }
  return out
}

/**
 * Load env vars from a source specifier: `heroku:<app>`, `-` (stdin), or a file path.
 *
 * @param from - Source specifier (`heroku:<app>`, `-`, or path to `.env`/`.json`).
 * @param stdinText - Optional pre-read stdin text (for tests).
 * @returns Parsed source env map and human label.
 */
export function loadEnvSource(
  from: string,
  stdinText?: string,
): { entries: Record<string, string>; label: string } {
  if (from.startsWith('heroku:')) {
    const app = from.slice('heroku:'.length).trim()
    if (!app) throw new Error('Specify a Heroku app name: --from heroku:<app>')
    let stdout: string
    try {
      stdout = execFileSync('heroku', ['config', '-a', app, '--json'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      })
    } catch (error) {
      const err = error as { code?: string; stderr?: string; message?: string }
      if (err.code === 'ENOENT') {
        throw new Error(
          'Heroku CLI (`heroku`) is not installed. Install it or export `heroku config -a <app> --json > config.json` and pass `--from config.json`.',
          { cause: error },
        )
      }
      throw new Error(
        `Failed to read Heroku config for "${app}": ${(err.stderr || err.message || '').trim()}`,
        { cause: error },
      )
    }
    return { entries: parseEnvSource(stdout, 'json'), label: `heroku:${app}` }
  }

  if (from === '-') {
    const text = stdinText ?? readFileSync(0, 'utf8')
    return { entries: parseEnvSource(text), label: 'stdin' }
  }

  const raw = readFileSync(from, 'utf8')
  const hint = from.endsWith('.json') ? 'json' : undefined
  return { entries: parseEnvSource(raw, hint), label: from }
}

/**
 * Parse repeatable `--map OLD=NEW` arguments into a `targetKey → sourceKey` map.
 *
 * @param rawMaps - Array of `OLD=NEW` strings.
 * @returns Map of target key → source key.
 */
export function parseCustomMaps(rawMaps: readonly string[]): Map<string, string> {
  const out = new Map<string, string>()
  for (const item of rawMaps) {
    const eq = item.indexOf('=')
    if (eq <= 0 || eq === item.length - 1) {
      throw new Error(`Invalid --map "${item}". Expected OLD_KEY=NEW_KEY.`)
    }
    const fromKey = item.slice(0, eq).trim()
    const toKey = item.slice(eq + 1).trim()
    if (!VALID_ENV_KEY.test(fromKey) || !VALID_ENV_KEY.test(toKey)) {
      throw new Error(`Invalid --map "${item}". Both keys must be valid env identifiers.`)
    }
    out.set(toKey, fromKey)
  }
  return out
}

export type ImportMatchKind = 'custom-map' | 'exact' | 'alias' | 'derived' | 'passthrough'

export interface PlannedImportEntry {
  key: string
  value: string
  fromKey: string
  kind: ImportMatchKind
  /** Target `.env` slot: `'app'` for `VITE_*`, `'api'` otherwise. */
  stack: 'api' | 'app'
  note?: string
}

export type ImportSkipReason =
  | 'already-set'
  | 'blocked'
  | 'platform-managed'
  | 'local-runtime'
  | 'empty'
  | 'unreferenced'
  | 'not-in-allowlist'

export interface SkippedImportEntry {
  key: string
  fromKey?: string
  reason: ImportSkipReason
  detail: string
}

export interface MissingEnvEntry {
  key: string
  label?: string
  setupUrl?: string
  instructions?: string
  fix?: 'generate' | 'declare'
}

export interface ImportPlan {
  apply: PlannedImportEntry[]
  skipped: SkippedImportEntry[]
  stillMissing: MissingEnvEntry[]
}

export interface PlanEnvImportOptions {
  sourceEntries: Record<string, string>
  report: LocalEnvReport
  /** Currently set non-empty local keys (e.g. `api/.env` + `app/.env` keys). */
  existingLocalKeys: ReadonlySet<string>
  /** Where the imported values will go. */
  targetMode: 'local' | 'file' | 'platform'
  overwrite?: boolean
  includeAll?: boolean
  includePlatform?: boolean
  allowKeys?: ReadonlySet<string> | null
  /** targetKey → sourceKey from `--map OLD=NEW`. */
  customMaps?: ReadonlyMap<string, string>
}

/**
 * Compute a deterministic, side-effect-free env import plan.
 *
 * @param options - Source entries, project detection report, and flags.
 * @returns Planned writes, skipped keys with reasons, and still-missing keys.
 */
export function planEnvImport(options: PlanEnvImportOptions): ImportPlan {
  const {
    sourceEntries,
    report,
    existingLocalKeys,
    targetMode,
    overwrite = false,
    includeAll = false,
    includePlatform = false,
    allowKeys = null,
    customMaps = new Map(),
  } = options

  const provisionedKeys = new Set<string>()
  const projectTargetKeys = new Set<string>()
  const varByKey = new Map<string, DetectedLocalEnvVar>()
  for (const v of report.vars) {
    varByKey.set(v.key, v)
    projectTargetKeys.add(v.key)
    if (v.group === 'platform') provisionedKeys.add(v.key)
  }
  for (const k of existingLocalKeys) projectTargetKeys.add(k)
  for (const k of customMaps.keys()) projectTargetKeys.add(k)
  if (allowKeys) {
    for (const k of allowKeys) projectTargetKeys.add(k)
  }

  const apply: PlannedImportEntry[] = []
  const skipped: SkippedImportEntry[] = []
  const consumedSourceKeys = new Set<string>()
  const plannedTargetKeys = new Set<string>()
  const resolvedValues = new Map<string, string>()

  const isAllowedByFilter = (targetKey: string): boolean => !allowKeys || allowKeys.has(targetKey)

  const checkSkipReason = (
    targetKey: string,
    fromKey: string,
    rawValue: string,
  ): SkippedImportEntry | null => {
    if (!isAllowedByFilter(targetKey)) {
      return { key: targetKey, fromKey, reason: 'not-in-allowlist', detail: 'excluded by --keys' }
    }
    if (SANDBOX_BLOCKED_ENV_KEYS.has(targetKey)) {
      return {
        key: targetKey,
        fromKey,
        reason: 'blocked',
        detail: 'reserved by molecule.dev sandbox',
      }
    }
    if (!rawValue.trim()) {
      return { key: targetKey, fromKey, reason: 'empty', detail: 'empty value in source' }
    }
    if (targetMode === 'platform' && PLATFORM_MANAGED_ENV_KEYS.has(targetKey)) {
      return {
        key: targetKey,
        fromKey,
        reason: 'platform-managed',
        detail: 'generated per project by molecule.dev (PUT /env refuses overrides)',
      }
    }
    const explicitlyRequested = Boolean(allowKeys?.has(targetKey) || customMaps.has(targetKey))
    if (
      !includePlatform &&
      !explicitlyRequested &&
      (LOCAL_RUNTIME_ENV_KEYS.has(targetKey) || provisionedKeys.has(targetKey))
    ) {
      return {
        key: targetKey,
        fromKey,
        reason: 'local-runtime',
        detail:
          targetMode === 'platform'
            ? 'injected automatically by molecule.dev'
            : 'local runtime / provisioned key (use --include-platform to import)',
      }
    }
    if (targetMode === 'local' && !overwrite && existingLocalKeys.has(targetKey)) {
      return {
        key: targetKey,
        fromKey,
        reason: 'already-set',
        detail: 'already set in local .env (use --overwrite to replace)',
      }
    }
    return null
  }

  const sortedTargets = [...projectTargetKeys].sort((a, b) => a.localeCompare(b))

  for (const targetKey of sortedTargets) {
    let fromKey: string | undefined
    let rawValue: string | undefined
    let kind: ImportMatchKind | undefined
    let note: string | undefined

    // 1. Explicit --map OLD=NEW takes top precedence.
    const mappedFrom = customMaps.get(targetKey)
    if (mappedFrom !== undefined && Object.hasOwn(sourceEntries, mappedFrom)) {
      fromKey = mappedFrom
      rawValue = sourceEntries[mappedFrom]
      kind = 'custom-map'
      note = `mapped via --map ${mappedFrom}=${targetKey}`
    }

    // 2. Exact key match.
    if (fromKey === undefined && Object.hasOwn(sourceEntries, targetKey)) {
      fromKey = targetKey
      rawValue = sourceEntries[targetKey]
      kind = 'exact'
    }

    // 3. Deterministic vendor alias match.
    if (fromKey === undefined) {
      const rule = VENDOR_ALIASES[targetKey]
      if (rule) {
        for (const alias of rule.aliases) {
          if (Object.hasOwn(sourceEntries, alias) && sourceEntries[alias].trim() !== '') {
            fromKey = alias
            rawValue = rule.normalize ? rule.normalize(sourceEntries[alias]) : sourceEntries[alias]
            kind = 'alias'
            note =
              rule.normalize && rawValue !== sourceEntries[alias] ? 'normalized URL' : undefined
            break
          }
        }
      }
    }

    if (fromKey === undefined || rawValue === undefined || kind === undefined) continue

    consumedSourceKeys.add(fromKey)

    // Normalize exact-matched S3 endpoints too (e.g. if source already had AWS_S3_ENDPOINT without scheme).
    const rule = VENDOR_ALIASES[targetKey]
    if (kind === 'exact' && rule?.normalize && rawValue.trim()) {
      const normalized = rule.normalize(rawValue)
      if (normalized !== rawValue) {
        rawValue = normalized
        note = 'normalized URL'
      }
    }

    const skip = checkSkipReason(targetKey, fromKey, rawValue)
    if (skip) {
      skipped.push(skip)
      continue
    }

    const encoded = encodeEnvSingleLine(rawValue)
    apply.push({
      key: targetKey,
      value: encoded,
      fromKey,
      kind,
      stack: targetKey.startsWith('VITE_') ? 'app' : 'api',
      note,
    })
    plannedTargetKeys.add(targetKey)
    resolvedValues.set(targetKey, encoded)
  }

  // 4. Derive AWS_S3_REGION from an imported AWS_S3_ENDPOINT when the project wants AWS_S3_REGION
  //    and neither the source nor local env supplied a region directly.
  if (
    projectTargetKeys.has('AWS_S3_REGION') &&
    !plannedTargetKeys.has('AWS_S3_REGION') &&
    resolvedValues.has('AWS_S3_ENDPOINT')
  ) {
    const endpoint = resolvedValues.get('AWS_S3_ENDPOINT')!
    const derivedRegion = deriveS3RegionFromEndpoint(endpoint)
    if (derivedRegion) {
      const endpointEntry = apply.find((e) => e.key === 'AWS_S3_ENDPOINT')
      const fromKey = endpointEntry?.fromKey ?? 'AWS_S3_ENDPOINT'
      const skip = checkSkipReason('AWS_S3_REGION', fromKey, derivedRegion)
      if (!skip) {
        apply.push({
          key: 'AWS_S3_REGION',
          value: derivedRegion,
          fromKey,
          kind: 'derived',
          stack: 'api',
          note: `derived from ${fromKey}`,
        })
        plannedTargetKeys.add('AWS_S3_REGION')
      }
    }
  }

  // 5. Handle remaining source keys not matched to any project requirement.
  for (const [srcKey, srcVal] of Object.entries(sourceEntries).sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    if (consumedSourceKeys.has(srcKey)) continue
    if (!includeAll) {
      if (srcVal.trim()) {
        skipped.push({
          key: srcKey,
          fromKey: srcKey,
          reason: 'unreferenced',
          detail: 'not referenced by this project (use --all or --map to import)',
        })
      }
      continue
    }
    const skip = checkSkipReason(srcKey, srcKey, srcVal)
    if (skip) {
      skipped.push(skip)
      continue
    }
    apply.push({
      key: srcKey,
      value: encodeEnvSingleLine(srcVal),
      fromKey: srcKey,
      kind: 'passthrough',
      stack: srcKey.startsWith('VITE_') ? 'app' : 'api',
    })
    plannedTargetKeys.add(srcKey)
  }

  // 6. Compute which required keys still need attention after this import.
  const stillMissing: MissingEnvEntry[] = []
  for (const v of report.vars) {
    if (v.group !== 'attention') continue
    if (plannedTargetKeys.has(v.key)) continue
    stillMissing.push({
      key: v.key,
      label: v.label,
      setupUrl: v.setupUrl,
      instructions: v.instructions,
      fix: v.fix,
    })
  }

  return { apply, skipped, stillMissing }
}

/**
 * Strip all secret values from an {@link ImportPlan} before logging or JSON output.
 *
 * @param plan - The full import plan.
 * @returns Redacted summary safe to print to terminal or return to an agent.
 */
export function redactImportPlan(plan: ImportPlan): {
  apply: Array<Omit<PlannedImportEntry, 'value'>>
  skipped: SkippedImportEntry[]
  stillMissing: MissingEnvEntry[]
} {
  return {
    apply: plan.apply.map(({ value: _redacted, ...rest }) => rest),
    skipped: plan.skipped,
    stillMissing: plan.stillMissing,
  }
}

export interface PushFilterResult {
  values: Record<string, string>
  skipped: SkippedImportEntry[]
}

/**
 * Filter `.env` entries before `PUT /projects/:id/env` so pushing a local
 * scaffolded `.env` succeeds out of the box instead of 400ing on
 * platform-managed/blocked keys or overwriting cloud `DATABASE_URL` with
 * `127.0.0.1`.
 *
 * @param entries - Parsed `.env` entries.
 * @param options - Optional explicit allowlist and registry provisioned keys.
 * @returns Values safe to PUT and skipped entries with explanations.
 */
export function filterPushableEnvEntries(
  entries: readonly EnvEntry[],
  options: {
    allowKeys?: ReadonlySet<string> | null
    provisionedKeys?: ReadonlySet<string>
    includeLocal?: boolean
  } = {},
): PushFilterResult {
  const { allowKeys = null, provisionedKeys = new Set(), includeLocal = false } = options
  const values: Record<string, string> = {}
  const skipped: SkippedImportEntry[] = []

  for (const entry of entries) {
    if (entry.commented) continue
    if (allowKeys && !allowKeys.has(entry.key)) continue
    if (!entry.value.trim()) {
      skipped.push({ key: entry.key, reason: 'empty', detail: 'empty value' })
      continue
    }
    if (SANDBOX_BLOCKED_ENV_KEYS.has(entry.key)) {
      skipped.push({
        key: entry.key,
        reason: 'blocked',
        detail: 'reserved by molecule.dev sandbox',
      })
      continue
    }
    if (PLATFORM_MANAGED_ENV_KEYS.has(entry.key)) {
      skipped.push({
        key: entry.key,
        reason: 'platform-managed',
        detail: 'generated per project by molecule.dev',
      })
      continue
    }
    const explicitlyRequested = Boolean(allowKeys?.has(entry.key))
    if (
      !includeLocal &&
      !explicitlyRequested &&
      (LOCAL_RUNTIME_ENV_KEYS.has(entry.key) || provisionedKeys.has(entry.key))
    ) {
      skipped.push({
        key: entry.key,
        reason: 'local-runtime',
        detail: 'managed by molecule.dev runtime (pass --keys or --include-local to push)',
      })
      continue
    }
    values[entry.key] = entry.value
  }

  return { values, skipped }
}
