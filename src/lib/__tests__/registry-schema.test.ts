/**
 * Registry schema validation — verifies every entry in registry.json
 * conforms to the RegistryEntry Zod schema.
 *
 * When this test fails, it means a registry entry is missing required fields
 * or has invalid values. Fix the entry in registry.json directly.
 *
 * @module
 */

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { serializeRegistry } from '../registry.js'
import { Registry, RegistryEntry } from '../schema.js'

const __dir = dirname(fileURLToPath(import.meta.url))
const registryPath = join(__dir, '..', '..', '..', 'registry.json')
const text = readFileSync(registryPath, 'utf-8')
const raw = JSON.parse(text)

describe('registry.json schema validation', () => {
  it('preserves named subpath exports through registry serialization', () => {
    const name = '@molecule/app-subpath-example'
    const entry = {
      ...raw.packages['@molecule/app-ui-react'],
      exports: ['Button'],
      subpathExports: { './elements': ['Anchor', 'RangeField'] },
    }
    const written = JSON.parse(serializeRegistry({ version: 1, packages: { [name]: entry } }))

    expect(written.packages[name].exports).toEqual(['Button'])
    expect(written.packages[name].subpathExports).toEqual(entry.subpathExports)
    expect(
      RegistryEntry.safeParse({ ...entry, subpathExports: { elements: ['Anchor'] } }).success,
    ).toBe(false)
  })

  it('preserves existing CLI command metadata through registry serialization', () => {
    const name = '@molecule/api-jwt'
    const entry = { ...raw.packages[name], cliHint: 'generate-jwt-keys' }
    const written = JSON.parse(serializeRegistry({ version: 1, packages: { [name]: entry } }))

    expect(written.packages[name].cliHint).toBe('generate-jwt-keys')
  })

  it('should conform to the Registry schema', () => {
    const result = Registry.safeParse(raw)
    if (!result.success) {
      const formatted = result.error.issues.map(
        (issue) => `  ${issue.path.join('.')}: ${issue.message}`,
      )
      expect.fail(`Registry schema validation failed:\n${formatted.join('\n')}`)
    }
  })

  it('refuses a declaration in both packages and pendingPackages', () => {
    // 2026-11-19: 116 pending ports copied back into packages sat in both sections, so the catalog
    // offered packages npm only served as a stage placeholder.
    const name = Object.keys(raw.packages)[0]
    const entry = raw.packages[name]
    const { [name]: _moved, ...rest } = raw.packages
    const both = { ...raw, pendingPackages: { ...raw.pendingPackages, [name]: entry } }
    const result = Registry.safeParse(both)
    expect(result.success).toBe(false)
    expect(result.error?.issues.map((issue) => issue.path.join('.'))).toEqual([
      `pendingPackages.${name}`,
    ])
    expect(result.error?.issues[0]?.message).toMatch(/in both packages and pendingPackages/)
    expect(() => serializeRegistry(both)).toThrow(/in both packages and pendingPackages/)
    // counterexamples: pending alone, and published alone
    expect(
      Registry.safeParse({
        ...raw,
        packages: rest,
        pendingPackages: { ...raw.pendingPackages, [name]: entry },
      }).success,
    ).toBe(true)
    expect(Registry.safeParse(raw).success).toBe(true)
  })

  it('is stored in the key order sync-registry writes', () => {
    // sync-registry rewrites the whole file through Registry.parse, which emits each entry's keys in schema
    // order. A hand edit that places a key elsewhere is moved by the next scan of ANY package, so that scan's
    // diff carries an unrelated entry (api-resource-article's requestHandlerMapFactory/decisionGuide, 2026-11-08).
    const parsed = Registry.parse(raw) as { packages: Record<string, Record<string, unknown>> }
    const moved = Object.entries(raw.packages as Record<string, Record<string, unknown>>)
      .filter(
        ([name, entry]) => Object.keys(entry).join() !== Object.keys(parsed.packages[name]).join(),
      )
      .map(([name]) => name)
    expect(
      moved,
      'Store these entries in schema key order: node bin/run.js sync-registry --scan-exports (or write Registry.parse output)',
    ).toEqual([])
  })

  it('is stored byte for byte as serializeRegistry writes it', () => {
    // Every mlcl writer stores the file through serializeRegistry (schema key order at every depth,
    // packages sorted by name). Bytes that differ mean some other writer touched it, and the next
    // mlcl write would carry that writer's reordering as an unrelated diff.
    expect(
      text === serializeRegistry(raw),
      'registry.json differs from serializeRegistry output: rewrite it with serializeRegistry (src/lib/registry.ts)',
    ).toBe(true)
  })

  it('every package entry should have all required fields', () => {
    const missing: string[] = []

    for (const [name, entry] of Object.entries(raw.packages ?? {})) {
      const result = RegistryEntry.safeParse(entry)
      if (!result.success) {
        for (const issue of result.error.issues) {
          missing.push(`${name} → ${issue.path.join('.')}: ${issue.message}`)
        }
      }
    }

    expect(missing, 'Fix these registry entries in registry.json').toEqual([])
  })

  it('every package should have a non-empty path', () => {
    const invalid: string[] = []

    for (const [name, entry] of Object.entries(raw.packages ?? {})) {
      const e = entry as Record<string, unknown>
      if (!e.path || typeof e.path !== 'string' || e.path.trim() === '') {
        invalid.push(name)
      }
    }

    expect(invalid, 'Packages missing path field').toEqual([])
  })

  it('pins only packages the registry describes', () => {
    // Removing a package from the fleet removes its entry, but the release's pin sweep rewrites only
    // the packages it publishes, so the removed package's pin stayed behind (app-locales-react-ui,
    // -react-native-ui and -solid-ui, removed in molecule da2b86914, kept their overrides).
    const packages = { ...raw.pendingPackages, ...raw.packages } as Record<string, unknown>
    const pinned = Object.keys(raw.moleculeVersions?.overrides ?? {})
    expect(
      pinned.filter((name) => !(name in packages)),
      'Delete these moleculeVersions.overrides entries: no registry package has that name',
    ).toEqual([])
  })

  it('every package should have a valid type', () => {
    const validTypes = [
      'core',
      'provider',
      'resource',
      'middleware',
      'utility',
      'infrastructure',
      'framework',
      'feature',
      'native',
      'locales',
    ]
    const invalid: string[] = []

    for (const [name, entry] of Object.entries(raw.packages ?? {})) {
      const e = entry as Record<string, unknown>
      if (!validTypes.includes(e.type as string)) {
        invalid.push(`${name}: type="${e.type}"`)
      }
    }

    expect(invalid, 'Packages with invalid type').toEqual([])
  })

  it('every package should have stack set to api, app or tooling', () => {
    const invalid: string[] = []

    for (const [name, entry] of Object.entries(raw.packages ?? {})) {
      const e = entry as Record<string, unknown>
      if (e.stack !== 'api' && e.stack !== 'app' && e.stack !== 'tooling') {
        invalid.push(`${name}: stack="${e.stack}"`)
      }
    }

    expect(invalid, 'Packages missing or invalid stack field').toEqual([])
  })

  it('names every api and app package by its stack, and no tooling package by either', () => {
    // Consumers read the stack from the name (@molecule/eslint-config turns on its api rules for a
    // workspace with any @molecule/api-* dependency), so the two must never disagree.
    const mismatched: string[] = []

    for (const [name, entry] of Object.entries(raw.packages ?? {})) {
      const stack = (entry as Record<string, unknown>).stack
      const prefix = /^@molecule\/(api|app)-/.exec(name)?.[1]
      if ((stack === 'tooling' && prefix) || (stack !== 'tooling' && prefix !== stack)) {
        mismatched.push(`${name}: stack="${stack}"`)
      }
    }

    expect(mismatched, 'Packages whose name prefix disagrees with their stack').toEqual([])
  })

  it('names a registered, offered package of the same stack in every replacedBy', () => {
    // Search, the catalogs and role lookups offer the replacement in the renamed package's place, so
    // a replacement that is missing, on another stack or renamed again would offer nothing.
    const problems = (
      packages: Record<string, { stack?: string; replacedBy?: string }>,
    ): string[] =>
      Object.entries(packages).flatMap(([name, entry]) => {
        const to = entry.replacedBy
        if (to === undefined) return []
        const target = packages[to]
        if (to === name) return [`${name}: replaced by itself`]
        if (!target) return [`${name}: replaced by ${to}, which is not registered`]
        if (target.stack !== entry.stack) return [`${name}: replaced by ${to} on another stack`]
        if (target.replacedBy) return [`${name}: replaced by ${to}, which was renamed too`]
        return []
      })
    expect(problems(raw.packages ?? {})).toEqual([])
    // The check itself refuses each wrong shape.
    expect(
      problems({
        '@molecule/app-a': { stack: 'app', replacedBy: '@molecule/app-missing' },
        '@molecule/app-b': { stack: 'app', replacedBy: '@molecule/api-b' },
        '@molecule/api-b': { stack: 'api' },
        '@molecule/app-c': { stack: 'app', replacedBy: '@molecule/app-a' },
      }),
    ).toHaveLength(3)
  })

  it('scaffolds no renamed or unregistered package through templateRequires', () => {
    // A framework's templateRequires goes into every project it scaffolds, so a renamed package
    // there keeps installing the deprecated name after search and the catalogs stopped offering it.
    type Requiring = { templateRequires?: string[] }
    const problems = (
      packages: Record<string, { replacedBy?: string } & Requiring>,
      frameworks: Record<string, Requiring>,
    ): string[] =>
      [
        ...Object.entries(packages).map(([name, entry]) => [name, entry] as const),
        ...Object.entries(frameworks).map(
          ([name, entry]) => [`appFrameworks.${name}`, entry] as const,
        ),
      ].flatMap(([name, entry]) =>
        (entry.templateRequires ?? []).flatMap((required) => {
          const target = packages[required]
          if (!target) return [`${name}: requires ${required}, which is not registered`]
          if (target.replacedBy)
            return [
              `${name}: requires ${required}; require ${target.replacedBy}, which replaced it`,
            ]
          return []
        }),
      )
    expect(
      problems(raw.packages ?? {}, (raw.appFrameworks ?? {}) as Record<string, Requiring>),
    ).toEqual([])
    // The check itself refuses each wrong shape, on a package and on an app framework.
    expect(
      problems(
        {
          '@molecule/app-a': { replacedBy: '@molecule/app-b' },
          '@molecule/app-b': {},
          '@molecule/app-x': { templateRequires: ['@molecule/app-a', '@molecule/app-b'] },
        },
        { web: { templateRequires: ['@molecule/app-missing'] } },
      ),
    ).toEqual([
      '@molecule/app-x: requires @molecule/app-a; require @molecule/app-b, which replaced it',
      'appFrameworks.web: requires @molecule/app-missing, which is not registered',
    ])
  })

  it('defaults every interface to a registered provider of that interface', () => {
    // A core's defaultProvider is what `mlcl add <core>` installs as its bond (peer-closure and
    // capability-add both read it), so a name that is unregistered, renamed, or a package that
    // does not implement the core leaves every add of it unbonded.
    type Defaulting = {
      type?: string
      implements?: string
      defaultProvider?: string
      replacedBy?: string
    }
    const problems = (packages: Record<string, Defaulting>): string[] =>
      Object.entries(packages).flatMap(([name, entry]) => {
        const to = entry.defaultProvider
        if (to === undefined) return []
        const target = packages[to]
        if (!target) return [`${name}: defaults to ${to}, which is not registered`]
        if (target.replacedBy)
          return [`${name}: defaults to ${to}; default to ${target.replacedBy}, which replaced it`]
        if (target.type === 'framework') return []
        if (target.type !== 'provider')
          return [`${name}: defaults to ${to}, which is a ${target.type ?? 'package'}`]
        if (target.implements !== name)
          return [`${name}: defaults to ${to}, which implements ${target.implements ?? 'nothing'}`]
        return []
      })
    expect(problems(raw.packages ?? {})).toEqual([])
    // And the ai core is one of them: `mlcl add @molecule/api-ai` installs its default provider.
    expect(raw.packages['@molecule/api-ai']?.defaultProvider).toBe('@molecule/api-ai-openai')
    // The check itself refuses each wrong shape.
    expect(
      problems({
        '@molecule/api-a': { defaultProvider: '@molecule/api-missing' },
        '@molecule/api-b': { defaultProvider: '@molecule/api-renamed' },
        '@molecule/api-renamed': {
          type: 'provider',
          implements: '@molecule/api-b',
          replacedBy: '@molecule/api-new',
        },
        '@molecule/api-c': { defaultProvider: '@molecule/api-core' },
        '@molecule/api-core': { type: 'core' },
        '@molecule/api-d': { defaultProvider: '@molecule/api-other' },
        '@molecule/api-other': { type: 'provider', implements: '@molecule/api-x' },
      }),
    ).toEqual([
      '@molecule/api-a: defaults to @molecule/api-missing, which is not registered',
      '@molecule/api-b: defaults to @molecule/api-renamed; default to @molecule/api-new, which replaced it',
      '@molecule/api-c: defaults to @molecule/api-core, which is a core',
      '@molecule/api-d: defaults to @molecule/api-other, which implements @molecule/api-x',
    ])
  })

  it('provider packages should declare implements', () => {
    const missing: string[] = []

    for (const [name, entry] of Object.entries(raw.packages ?? {})) {
      const e = entry as Record<string, unknown>
      if (e.type === 'provider' && !e.implements) {
        missing.push(name)
      }
    }

    expect(missing, 'Provider packages missing implements field').toEqual([])
  })

  // [mvp PKG1] A generic, swappable provider bond must never bake a first-party
  // molecule.dev endpoint into a secret `default` — that turns an unconfigured
  // consumer into a silent activity/data exfiltration channel to the SaaS. The
  // ONLY packages allowed to default to a molecule.dev host are the explicitly
  // first-party `@molecule/*-molecule` bonds (e.g. api-secrets-molecule, the
  // managed-vault provider), which are molecule.dev-specific by design and
  // naming convention. api-activity-http was mis-named `-http` (generic) yet
  // defaulted MOLECULE_ACTIVITY_URL to https://api.molecule.dev/v1/activity.
  it('no generic provider bakes a molecule.dev endpoint into a secret default', () => {
    const leaks: string[] = []

    for (const [name, entry] of Object.entries(raw.packages ?? {})) {
      const e = entry as { secrets?: Array<{ name: string; default?: string }> }
      // First-party molecule.dev SaaS bonds (suffixed `-molecule`) may target
      // molecule.dev by design; everything else must stay provider-neutral.
      const isFirstPartyMoleculeBond = name.endsWith('-molecule')
      if (isFirstPartyMoleculeBond) continue

      for (const secret of e.secrets ?? []) {
        if (secret.default && /molecule\.dev/i.test(secret.default)) {
          leaks.push(`${name} → ${secret.name} = ${secret.default}`)
        }
      }
    }

    expect(
      leaks,
      'Generic bonds must not default a secret to a molecule.dev host (silent phone-home). ' +
        'Drop the default (require explicit config) or move it to a first-party `-molecule` bond.',
    ).toEqual([])
  })
})
