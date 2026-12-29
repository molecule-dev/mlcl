#!/usr/bin/env node
/**
 * Computes which heavy scaffold, native SDK, SSR, and visual-parity jobs in
 * `.github/workflows/ci.yml` must run for the current GitHub Actions event.
 *
 * Core CLI checks (`build`, `test`, `lint`, `security`, `registry-sync`) run
 * unconditionally on every push and pull request. The heavy multi-language,
 * native SDK, browser-E2E, and visual-parity jobs run unconditionally on the
 * daily `schedule` backstop and whenever a push/PR touches files that can
 * affect them.
 *
 * Fail-closed: any unknown/unreachable diff base, empty diff, non-push/PR
 * event, edit to `.github/workflows/ci.yml` or this script, or unrecognized
 * source file enables every scoped group.
 *
 * @module
 */
import { execFileSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

export const SCOPE_GROUPS = [
  'java',
  'elixir',
  'kotlin',
  'flutter',
  'ruby',
  'python',
  'csharp',
  'rust',
  'php',
  'go',
  'swift',
  'tauri',
  'hono',
  'fastify',
  'nestjs',
  'framework_scaffolds',
  'nextjs',
  'astro',
  'sveltekit',
  'nuxt',
  'visual_parity',
]

const JS_WEB_GROUPS = [
  'framework_scaffolds',
  'hono',
  'fastify',
  'nestjs',
  'nextjs',
  'astro',
  'sveltekit',
  'nuxt',
  'visual_parity',
]

const GLOBAL_FAIL_CLOSED = [/^\.github\/workflows\/ci\.yml$/, /^scripts\/ci-scope\.mjs$/]

/**
 * Paths provably unrelated to the heavy scaffold/native/SSR/visual-parity jobs.
 * Core CLI checks (`build`, `test`, `lint`, `security`, `registry-sync`) still
 * run on every push regardless.
 */
const NON_SCAFFOLD_PATHS = [
  /^(?:README|CHANGELOG|LICENSE|AGENTS|CLAUDE)\.md$/,
  /^LICENSE$/,
  /^docs\//,
  /^mcp\//,
  /^templates\/(?:project-skills|host-skills|apps|static|status-page|package|\.agents|recipes)\//,
  /^src\/(?:.*\/)?__tests__\//,
  /^\.github\/workflows\/release\.yml$/,
  /^scripts\/(?:prepublish-verify|check-parity-coverage|check-registry-.*|regen-molecule-docs|doc-manifest-scope|docs-check-ci|generate-mcp-.*|generate-template-catalog|inject-fleet-counts|precommit-secret-scan|enrich-registry-secrets|fix-phantom-locale-registry-keys|sync-patterns|sync-shared-skills|trust-new-packages|verify-template-.*|verify-auth-form-state|wire-auth-name-fields)\.mjs$/,
  /^scripts\/check-template-locale-placeholders\.js$/,
  /^src\/commands\/(?:upgrade|check|env|search|info|list|login|logout|whoami|status|mcp|telemetry|sync-docs|sync-registry|doctor|audit|deploy|logs|preview|projects|skills|agents)\.(?:ts|js)$/,
  /^src\/lib\/(?:package-upgrades|project-upgrades|cli-self-upgrade|env-[^/]+|check|check-css-policy|check-lock|check-process|check-quality|check-serve|check-stop-hook|docs-[^/]+|doc-inputs|telemetry|telemetry-send|platform|platform-login|platform-session|mcp-[^/]+|package-contract(?:-[^/]+)?|package-doc-[^/]+|package-search|package-wiring-plan|example-search|examples|transcript-discovery|agent-harnesses|agent-setup|agent-tool-check|stop-hooks|secret-generate|spinner|ui|cli-help|catalog-generator|scanner|api-extractor|api-extraction-session|text-match|written-code|validator|registry-quick-start)\.(?:ts|js)$/,
]

/**
 * Narrow path rules mapping language/framework-specific files to only the job
 * groups they can affect. Any file matching neither `NON_SCAFFOLD_PATHS` nor a
 * rule here fails closed and enables every group.
 */
const GROUP_RULES = [
  {
    test: /^(?:templates\/java\/|src\/lib\/java-|scripts\/verify-java-backend\.mjs$)/,
    groups: ['java'],
  },
  {
    test: /^(?:templates\/elixir\/|src\/lib\/elixir-|scripts\/(?:verify-elixir-backend|sync-elixir-catalog)\.mjs$)/,
    groups: ['elixir'],
  },
  { test: /^(?:src\/lib\/kotlin-|scripts\/verify-kotlin-frontend\.mjs$)/, groups: ['kotlin'] },
  {
    test: /^(?:templates\/app\/flutter\/|src\/lib\/flutter-|scripts\/verify-flutter-frontend\.mjs$)/,
    groups: ['flutter'],
  },
  {
    test: /^(?:templates\/ruby\/|src\/lib\/ruby-|scripts\/verify-ruby-backend\.mjs$)/,
    groups: ['ruby'],
  },
  {
    test: /^(?:src\/lib\/python-|scripts\/(?:verify-python-backend\.mjs|reap-python-check\.py)$)/,
    groups: ['python'],
  },
  {
    test: /^(?:templates\/csharp\/|src\/lib\/csharp-|scripts\/verify-csharp-backend\.mjs$)/,
    groups: ['csharp'],
  },
  {
    test: /^(?:templates\/rust\/|src\/lib\/rust-|src\/lib\/check-rust\.ts$|scripts\/verify-rust-backend\.mjs$)/,
    groups: ['rust'],
  },
  {
    test: /^(?:templates\/php\/|src\/lib\/php-|scripts\/verify-php-backend\.mjs$)/,
    groups: ['php'],
  },
  { test: /^(?:templates\/go-|src\/lib\/go-|scripts\/verify-go-)/, groups: ['go'] },
  {
    test: /^(?:templates\/swift\/|src\/lib\/swift-|scripts\/verify-swift-frontend\.mjs$)/,
    groups: ['swift'],
  },
  {
    test: /^(?:templates\/desktop\/|src\/lib\/desktop-tauri\.ts$|scripts\/verify-tauri-desktop\.mjs$)/,
    groups: ['tauri'],
  },
  { test: /^scripts\/test-hono-browser\.sh$/, groups: ['hono'] },
  {
    test: /^scripts\/(?:test-fastify-browser\.sh|pack-fastify\.mjs|serve-fastify-packs\.mjs)$/,
    groups: ['fastify'],
  },
  {
    test: /^scripts\/(?:test-nestjs-browser\.sh|pack-nestjs\.mjs|serve-nestjs-packs\.mjs)$/,
    groups: ['nestjs'],
  },
  { test: /^scripts\/serve-pack-overlay\.mjs$/, groups: ['fastify', 'nestjs'] },
  {
    test: /^(?:\.github\/workflows\/framework-scaffolds\.yml$|scripts\/(?:check-framework-scaffolds|scaffold-workspace-checks|scaffold-api-serve)\.mjs$)/,
    groups: ['framework_scaffolds'],
  },
  {
    test: /^(?:templates\/app\/nextjs\/|scripts\/verify-nextjs-framework\.mjs$)/,
    groups: ['framework_scaffolds', 'nextjs'],
  },
  {
    test: /^(?:templates\/app\/astro\/|scripts\/verify-astro-framework\.mjs$)/,
    groups: ['framework_scaffolds', 'astro'],
  },
  {
    test: /^(?:templates\/app\/sveltekit\/|scripts\/verify-sveltekit-framework\.mjs$)/,
    groups: ['framework_scaffolds', 'sveltekit'],
  },
  {
    test: /^(?:templates\/app\/nuxt\/|scripts\/verify-nuxt-framework\.mjs$)/,
    groups: ['framework_scaffolds', 'nuxt'],
  },
  {
    test: /^templates\/app\/(?:vue|svelte|solid|angular|react-native-web)\//,
    groups: ['framework_scaffolds', 'visual_parity'],
  },
  {
    test: /^(?:\.github\/workflows\/visual-parity\.yml$|templates\/showcase\/|src\/lib\/visual-test\.ts$)/,
    groups: ['visual_parity'],
  },
  {
    test: /^(?:templates\/api\/|src\/lib\/api-runtime\.ts$)/,
    groups: [
      'framework_scaffolds',
      'hono',
      'fastify',
      'nestjs',
      'nextjs',
      'astro',
      'sveltekit',
      'nuxt',
    ],
  },
]

const REGISTRY_JS_KEYS = new Set([
  'version',
  'packages',
  'typeDefaults',
  'apiFrameworks',
  'apiRuntimes',
  'appFrameworks',
  'stagingDrivers',
  'toolchain',
  'toolchainEngines',
  'installScripts',
  'moleculeVersions',
  'pendingPackages',
])

const REGISTRY_LANG_KEY_MAP = {
  goApi: 'go',
  pythonApi: 'python',
  kotlinApp: 'kotlin',
  flutterApp: 'flutter',
}

function allEnabled(reason) {
  return {
    ...Object.fromEntries(SCOPE_GROUPS.map((group) => [group, true])),
    reason,
  }
}

/**
 * Checks whether a JSON manifest diff only changed top-level `version` (and,
 * for `package-lock.json`, `packages[""].version`). Any other change returns `false`.
 *
 * @param file - `package.json` or `package-lock.json`.
 * @param beforeText - Previous JSON text.
 * @param afterText - Current JSON text.
 * @returns `true` if only the package version string changed.
 */
export function isVersionOnlyManifestChange(file, beforeText, afterText) {
  if (typeof beforeText !== 'string' || typeof afterText !== 'string') return false
  try {
    const before = JSON.parse(beforeText)
    const after = JSON.parse(afterText)
    if (!before || !after || typeof before !== 'object' || typeof after !== 'object') return false
    const strip = (obj) => {
      const copy = JSON.parse(JSON.stringify(obj))
      delete copy.version
      if (file === 'package-lock.json' && copy.packages && copy.packages['']) {
        delete copy.packages[''].version
      }
      return copy
    }
    return isDeepStrictEqual(strip(before), strip(after))
  } catch (_error) {
    return false
  }
}

/**
 * Classifies which groups a `registry.json` change affects by comparing changed
 * top-level keys. Returns `null` to fail closed if comparison fails or an
 * unknown top-level key changed.
 *
 * @param beforeText - Previous `registry.json` contents.
 * @param afterText - Current `registry.json` contents.
 * @returns Array of group names, or `null` to enable all groups.
 */
export function classifyRegistryChange(beforeText, afterText) {
  if (typeof beforeText !== 'string' || typeof afterText !== 'string') return null
  try {
    const before = JSON.parse(beforeText)
    const after = JSON.parse(afterText)
    if (!before || !after || typeof before !== 'object' || typeof after !== 'object') return null
    const keys = new Set([...Object.keys(before), ...Object.keys(after)])
    const groups = new Set()
    for (const key of keys) {
      if (isDeepStrictEqual(before[key], after[key])) continue
      if (key in REGISTRY_LANG_KEY_MAP) {
        groups.add(REGISTRY_LANG_KEY_MAP[key])
      } else if (REGISTRY_JS_KEYS.has(key)) {
        for (const group of JS_WEB_GROUPS) groups.add(group)
      } else {
        return null
      }
    }
    return [...groups]
  } catch (_error) {
    return null
  }
}

/**
 * Classifies which heavy CI job groups must run for a set of changed files.
 *
 * @param changedFiles - Repo-relative changed file paths, or `null` when unknown.
 * @param options - Optional file content reader `(ref, path) => string | null` for diff inspection.
 * @returns Boolean flags for every scope group plus a human-readable reason.
 */
export function classifyMlclScope(changedFiles, options = {}) {
  if (!Array.isArray(changedFiles) || changedFiles.length === 0) {
    return allEnabled('unknown or empty changed-file set (fail-closed)')
  }
  if (changedFiles.some((file) => GLOBAL_FAIL_CLOSED.some((re) => re.test(file)))) {
    return allEnabled('CI workflow or scope script changed')
  }

  const readAt = typeof options.readFileAt === 'function' ? options.readFileAt : null
  const enabled = new Set()

  for (const file of changedFiles) {
    if (NON_SCAFFOLD_PATHS.some((re) => re.test(file))) continue

    if (file === 'package.json' || file === 'package-lock.json') {
      if (readAt) {
        const before = readAt('base', file)
        const after = readAt('head', file)
        if (isVersionOnlyManifestChange(file, before, after)) continue
      }
      return allEnabled(`${file} dependency or script change (fail-closed)`)
    }

    if (file === 'registry.json') {
      const regGroups = readAt
        ? classifyRegistryChange(readAt('base', file), readAt('head', file))
        : null
      if (!regGroups) {
        return allEnabled('registry.json changed with unknown diff scope (fail-closed)')
      }
      for (const group of regGroups) enabled.add(group)
      continue
    }

    const matched = GROUP_RULES.filter((rule) => rule.test.test(file))
    if (matched.length > 0) {
      for (const rule of matched) {
        for (const group of rule.groups) enabled.add(group)
      }
      continue
    }

    return allEnabled(`shared or unrecognized file changed: ${file} (fail-closed)`)
  }

  return {
    ...Object.fromEntries(SCOPE_GROUPS.map((group) => [group, enabled.has(group)])),
    reason: `scoped from ${changedFiles.length} changed file(s) (${enabled.size}/${SCOPE_GROUPS.length} heavy group(s))`,
  }
}

/**
 * Resolves the diff base and changed files for the active GitHub Actions event.
 *
 * @param env - Environment map (defaults to `process.env`).
 * @param gitExec - Optional git runner override for testing.
 * @returns `{ base, files }` or `null` to fail closed.
 */
export function resolveDiff(
  env = process.env,
  gitExec = (...args) => execFileSync('git', ['-C', ROOT, ...args], { encoding: 'utf8' }).trim(),
) {
  const event = env.GITHUB_EVENT_NAME ?? ''
  let base
  if (event === 'pull_request') {
    const baseRef = env.GITHUB_BASE_REF
    if (!baseRef) return null
    try {
      base = gitExec('merge-base', `origin/${baseRef}`, 'HEAD')
    } catch (_error) {
      return null
    }
  } else if (event === 'push') {
    const before = env.GITHUB_EVENT_BEFORE
    if (!before || /^0+$/.test(before)) return null
    base = before
  } else if (event) {
    // schedule, workflow_dispatch, etc. → always run full backstop
    return null
  } else {
    try {
      base = gitExec('rev-parse', 'HEAD~1')
    } catch (_error) {
      return null
    }
  }

  try {
    const raw = gitExec('diff', '--name-only', base, 'HEAD')
    const files = raw ? raw.split('\n').filter(Boolean) : []
    return { base, files }
  } catch (_error) {
    return null
  }
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]

if (isMain) {
  const gitExec = (...args) =>
    execFileSync('git', ['-C', ROOT, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  const diff = resolveDiff(process.env, (...args) => gitExec(...args).trim())
  const result = diff
    ? classifyMlclScope(diff.files, {
        readFileAt: (which, file) => {
          try {
            return gitExec('show', `${which === 'base' ? diff.base : 'HEAD'}:${file}`)
          } catch (_error) {
            return null
          }
        },
      })
    : classifyMlclScope(null)

  console.error(`ci-scope: ${result.reason}`)
  for (const group of SCOPE_GROUPS) {
    process.stdout.write(`${group}=${result[group] ? 'true' : 'false'}\n`)
  }
}
