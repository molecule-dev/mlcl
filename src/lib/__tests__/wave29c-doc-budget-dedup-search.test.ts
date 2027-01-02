// @vitest-environment node
/**
 * Wave 29c Streams 1 & 3b regression suite:
 * 1. Separates caller detail intent from `max_chars` output ceiling (bare prospective <= 3,600,
 *    bare installed <= 5,000, targeted symbols/members 3,500-6,500 expanding <= 8,000, mixed
 *    8,000-10,000, explicit `view: "full"` 7,800 / 15,600; `max_chars` never upgrades detail).
 * 2. Resolution-time inherited member deduplication (`UIClassMapPrimitives` + `UIClassMap`
 *    renders `when` and `sp` once; preserves genuine overrides, distinct generic substitutions,
 *    optionality, readonly, and overload differences on `BaseConfig`/`ChildConfig`).
 * 3. Ranked token-based fallback search for multi-word natural-language queries while keeping
 *    exact substring/phrase precedence intact.
 * 4. Optional `relatedCapabilities` / `related` hints in `searchPackages` without displacing
 *    primary hits, plus transitive `@molecule/*` runtime install closure in `planPackageWiring`.
 *
 * @module
 */

import * as fs from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { docMaxCharsSchema } from '../../../mcp/src/doc-search-schema.js'
import {
  CONTRACT_BATCH_HARD_MAX_CHARS,
  CONTRACT_BATCH_MAX_CHARS,
  CONTRACT_EXPLICIT_BATCH_DEFAULT_MAX_CHARS,
  CONTRACT_PROSPECTIVE_BATCH_MAX_CHARS,
  CONTRACT_SINGLE_HARD_MAX_CHARS,
  CONTRACT_SINGLE_MAX_CHARS,
  CONTRACT_TARGETED_BATCH_DEFAULT_MAX_CHARS,
  DOC_TRANSPORT_MAX_CHARS,
  DOC_TRANSPORT_SERIALIZED_BYTES,
  isDetailedDocBatchRequest,
  resolveDocBatchBudgets,
} from '../package-contract.js'
import { renderPackageContract, renderPackageContractsBatch } from '../package-contract-renderer.js'
import { clearPackageContractCache, resolvePackageContract } from '../package-contract-resolver.js'
import { searchPackageDoc } from '../package-doc-search.js'
import {
  formatBatchSearchResults,
  searchPackages,
  searchResultsJson,
  type SearchSourceEntry,
} from '../package-search.js'
import {
  planPackageWiring,
  resolveMoleculeInstallClosure,
  wiringInfoFromPlan,
} from '../package-wiring-plan.js'
import { getRawRegistry } from '../registry.js'

const tempRoots: string[] = []

afterEach(() => {
  clearPackageContractCache()
  for (const root of tempRoots.splice(0)) {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

function makeWorkspace(): string {
  const dir = fs.mkdtempSync(join(tmpdir(), 'mlcl-wave29c-'))
  tempRoots.push(dir)
  return dir
}

function installFixturePkg(
  workspaceDir: string,
  pkgName: string,
  files: Record<string, string>,
): string {
  const pkgRoot = join(workspaceDir, 'node_modules', ...pkgName.split('/'))
  for (const [rel, content] of Object.entries(files)) {
    const full = join(pkgRoot, rel)
    fs.mkdirSync(dirname(full), { recursive: true })
    fs.writeFileSync(full, content, 'utf8')
  }
  return pkgRoot
}

describe('Wave 29c Stream 1: caller intent vs max_chars ceiling & automatic batch budgets', () => {
  const budgetDefaults = {
    defaultSingle: CONTRACT_SINGLE_MAX_CHARS,
    defaultBatch: CONTRACT_BATCH_MAX_CHARS,
    defaultProspectiveBatch: CONTRACT_PROSPECTIVE_BATCH_MAX_CHARS,
    defaultTargetedBatch: CONTRACT_TARGETED_BATCH_DEFAULT_MAX_CHARS,
    defaultExplicitBatch: CONTRACT_EXPLICIT_BATCH_DEFAULT_MAX_CHARS,
    hardSingle: CONTRACT_SINGLE_HARD_MAX_CHARS,
    hardBatch: CONTRACT_BATCH_HARD_MAX_CHARS,
  }

  it('excludes outer and nested max_chars from detailed-batch classification and updates docMaxCharsSchema', () => {
    expect(isDetailedDocBatchRequest({})).toBe(false)
    expect(isDetailedDocBatchRequest({ maxChars: 15_600 })).toBe(false)
    expect(isDetailedDocBatchRequest({ maxChars: 7_800, prospective: true })).toBe(false)
    expect(isDetailedDocBatchRequest({ symbols: ['foo'] })).toBe(true)
    expect(isDetailedDocBatchRequest({ members: ['bar'] })).toBe(true)
    expect(isDetailedDocBatchRequest({ sections: ['Quick Start'] })).toBe(true)
    expect(isDetailedDocBatchRequest({ search: ['retry'] })).toBe(true)
    expect(isDetailedDocBatchRequest({ fullView: true })).toBe(true)

    expect(docMaxCharsSchema.description).toBe(
      'Optional outer ceiling (500-100000) shared across all packages[] entries; omit for complete contracts. Mixed example: {packages:[{name:"pkg",symbols:["fn"]},{name:"pkg",subpath:"./sub",section:"Quick Start"}]}.',
    )
    expect(docMaxCharsSchema.description).not.toContain('\u2014')
    expect(docMaxCharsSchema.safeParse(2_000).success).toBe(true)
    expect(docMaxCharsSchema.safeParse(0).success).toBe(false)
    expect(docMaxCharsSchema.safeParse(12.5).success).toBe(false)
  })

  it('uses transport safety defaults when max_chars is omitted and strictly enforces explicit max_chars across single and batch calls', () => {
    const bareSixProspective = Array.from({ length: 6 }, () => ({ prospective: true }))
    const bareSixInstalled = Array.from({ length: 6 }, () => ({}))

    // Omitted max_chars uses the 100,000-char transport safety ceiling; explicit max_chars is strictly enforced.
    const prospAuto = resolveDocBatchBudgets(bareSixProspective, undefined, budgetDefaults)
    expect(prospAuto.totalBudget).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(prospAuto.serializedCap).toBe(DOC_TRANSPORT_SERIALIZED_BYTES)
    expect(resolveDocBatchBudgets(bareSixProspective, 1_800, budgetDefaults).totalBudget).toBe(
      1_800,
    )
    expect(resolveDocBatchBudgets(bareSixProspective, 15_600, budgetDefaults).totalBudget).toBe(
      15_600,
    )
    expect(resolveDocBatchBudgets(bareSixProspective, 15_600, budgetDefaults).serializedCap).toBe(
      15_600,
    )

    // Installed batch behaves symmetrically: full transport ceiling when omitted, explicit cap when supplied.
    const instAuto = resolveDocBatchBudgets(bareSixInstalled, undefined, budgetDefaults)
    expect(instAuto.totalBudget).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(instAuto.serializedCap).toBe(DOC_TRANSPORT_SERIALIZED_BYTES)
    expect(resolveDocBatchBudgets(bareSixInstalled, 2_200, budgetDefaults).totalBudget).toBe(2_200)

    // Single package: transport ceiling when omitted, explicit max_chars strictly enforced up to 100,000.
    expect(resolveDocBatchBudgets([{}], undefined, budgetDefaults).totalBudget).toBe(
      DOC_TRANSPORT_MAX_CHARS,
    )
    expect(
      resolveDocBatchBudgets([{ prospective: true }], undefined, budgetDefaults).totalBudget,
    ).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(resolveDocBatchBudgets([{}], 5_500, budgetDefaults).totalBudget).toBe(5_500)
    expect(resolveDocBatchBudgets([{}], 15_600, budgetDefaults).totalBudget).toBe(15_600)
    expect(resolveDocBatchBudgets([{}], 150_000, budgetDefaults).totalBudget).toBe(
      DOC_TRANSPORT_MAX_CHARS,
    )

    // Targeted and mixed batches get complete contracts within transport limits by default,
    // and strictly honor explicit max_chars ceilings when requested.
    const twoTargeted = resolveDocBatchBudgets(
      [{ symbols: ['a'] }, { symbols: ['b'] }],
      undefined,
      budgetDefaults,
    )
    expect(twoTargeted.totalBudget).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(twoTargeted.serializedCap).toBe(DOC_TRANSPORT_SERIALIZED_BYTES)

    const threeTargeted = resolveDocBatchBudgets(
      [{ symbols: ['a'] }, { members: ['b'] }, { symbols: ['c'] }],
      undefined,
      budgetDefaults,
    )
    expect(threeTargeted.totalBudget).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(threeTargeted.serializedCap).toBe(DOC_TRANSPORT_SERIALIZED_BYTES)

    const heavyTargetedDefault = resolveDocBatchBudgets(
      Array.from({ length: 6 }, (_, i) => ({
        symbols: [`sym${i}`, `helper${i}`],
        requiredFloor: 3_500,
      })),
      undefined,
      budgetDefaults,
    )
    expect(heavyTargetedDefault.totalBudget).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(heavyTargetedDefault.serializedCap).toBe(DOC_TRANSPORT_SERIALIZED_BYTES)

    const heavyTargeted = resolveDocBatchBudgets(
      Array.from({ length: 6 }, (_, i) => ({
        symbols: [`sym${i}`, `helper${i}`],
        requiredFloor: 3_500,
      })),
      undefined,
      { ...budgetDefaults, explicitContinuation: true },
    )
    expect(heavyTargeted.totalBudget).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(heavyTargeted.serializedCap).toBe(DOC_TRANSPORT_SERIALIZED_BYTES)
    expect(
      resolveDocBatchBudgets(
        Array.from({ length: 6 }, (_, i) => ({
          symbols: [`sym${i}`, `helper${i}`],
          requiredFloor: 3_500,
        })),
        15_600,
        budgetDefaults,
      ).totalBudget,
    ).toBe(15_600)
    expect(
      resolveDocBatchBudgets(
        Array.from({ length: 6 }, (_, i) => ({
          symbols: [`sym${i}`, `helper${i}`],
          requiredFloor: 3_500,
        })),
        15_600,
        { ...budgetDefaults, explicitContinuation: true },
      ).totalBudget,
    ).toBe(15_600)

    const mixed2 = resolveDocBatchBudgets(
      [{ symbols: ['a'] }, { sections: ['Quick Start'] }],
      undefined,
      budgetDefaults,
    )
    expect(mixed2.totalBudget).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(mixed2.serializedCap).toBe(DOC_TRANSPORT_SERIALIZED_BYTES)

    const mixed4Default = resolveDocBatchBudgets(
      [{ symbols: ['a'] }, { sections: ['Usage'] }, { search: ['retry'] }, { symbols: ['b'] }],
      15_600,
      budgetDefaults,
    )
    expect(mixed4Default.totalBudget).toBe(15_600)
    const mixed4 = resolveDocBatchBudgets(
      [{ symbols: ['a'] }, { sections: ['Usage'] }, { search: ['retry'] }, { symbols: ['b'] }],
      15_600,
      { ...budgetDefaults, explicitContinuation: true },
    )
    expect(mixed4.totalBudget).toBe(15_600)

    const fullBatchDefault = resolveDocBatchBudgets(
      [{ fullView: true }, { fullView: true }],
      undefined,
      budgetDefaults,
    )
    expect(fullBatchDefault.totalBudget).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(fullBatchDefault.serializedCap).toBe(DOC_TRANSPORT_SERIALIZED_BYTES)
    const fullBatch = resolveDocBatchBudgets([{ fullView: true }, { fullView: true }], undefined, {
      ...budgetDefaults,
      explicitContinuation: true,
    })
    expect(fullBatch.totalBudget).toBe(DOC_TRANSPORT_MAX_CHARS)
    expect(
      resolveDocBatchBudgets([{ fullView: true }, { fullView: true }], 11_000, {
        ...budgetDefaults,
        explicitContinuation: true,
      }).totalBudget,
    ).toBe(11_000)
  })

  it('renders bare 6-package installed and prospective batches strictly within 5,000 / 3,600 and reports every omitted requested symbol explicitly', () => {
    const ws = makeWorkspace()
    const contracts = Array.from({ length: 6 }, (_, i) => {
      const name = `@acme/pkg-${i}`
      installFixturePkg(ws, name, {
        'package.json': JSON.stringify({
          name,
          version: '1.0.0',
          exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
        }),
        'dist/index.d.ts': [
          `export interface Options${i} { endpoint: string; timeoutMs?: number; retries?: number; headers?: Record<string, string>; }`,
          `export declare function executeTask${i}(opts: Options${i}): Promise<{ ok: boolean; id: string }>;`,
          `export declare function inspectTask${i}(id: string): Promise<Options${i} | null>;`,
        ].join('\n'),
        'README.md': [
          `# ${name}`,
          '',
          '## Quick Start',
          '',
          '```ts',
          `import { executeTask${i} } from '${name}'`,
          `const res = await executeTask${i}({ endpoint: 'https://example.test/${i}' })`,
          'console.log(res.ok)',
          '```',
        ].join('\n'),
      })
      return resolvePackageContract({ name }, { fromDir: ws })
    })

    // Installed bare 6-package batch with outer max_chars: 15600 stays <= 5,000.
    const installedBudget = resolveDocBatchBudgets(
      contracts.map(() => ({})),
      15_600,
      budgetDefaults,
    )
    const renderedInstalled = renderPackageContractsBatch(contracts, {
      maxChars: installedBudget.totalBudget,
    })
    expect(renderedInstalled.length).toBeLessThanOrEqual(5_000)
    expect(renderedInstalled).not.toContain('\u2014')
    expect((renderedInstalled.match(/^\s*```/gm)?.length ?? 0) % 2).toBe(0)

    // Prospective bare 6-package batch with outer max_chars: 15600 stays <= 3,600.
    const prospectiveContracts = contracts.map((c) => ({ ...c, source: 'catalog' as const }))
    const prospectiveBudget = resolveDocBatchBudgets(
      prospectiveContracts.map(() => ({ prospective: true })),
      15_600,
      budgetDefaults,
    )
    const renderedProspective = renderPackageContractsBatch(prospectiveContracts, {
      maxChars: prospectiveBudget.totalBudget,
    })
    expect(renderedProspective.length).toBeLessThanOrEqual(3_600)
    expect(renderedProspective).not.toContain('\u2014')
    expect((renderedProspective.match(/^\s*```/gm)?.length ?? 0) % 2).toBe(0)

    // Every omitted requested symbol is explicitly named (even when 6 requested symbols overflow).
    installFixturePkg(ws, '@acme/many-funcs', {
      'package.json': JSON.stringify({
        name: '@acme/many-funcs',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': Array.from(
        { length: 7 },
        (_, idx) =>
          `export declare function requestedOp${idx}(alpha: string, beta: number, gamma: boolean, delta: Record<string, string>): Promise<{ result${idx}: string; extra${idx}: number }>;`,
      ).join('\n'),
    })
    const requestedNames = Array.from({ length: 7 }, (_, idx) => `requestedOp${idx}`)
    const manyContract = resolvePackageContract(
      { name: '@acme/many-funcs', symbols: requestedNames },
      { fromDir: ws },
    )
    const tightMany = renderPackageContract(manyContract, { maxChars: 600 })
    expect(tightMany.length).toBeLessThanOrEqual(600)
    for (const symName of requestedNames) {
      // Every requested symbol must either be rendered OR explicitly listed in Omitted symbols.
      expect(tightMany, `${symName} is rendered or explicitly reported as omitted`).toContain(
        symName,
      )
    }
  })
})

describe('Wave 29c Stream 1: resolution-time inherited member deduplication', () => {
  it('deduplicates identical inherited members when requesting UIClassMapPrimitives and UIClassMap together (in either order)', () => {
    const workspaceRoot = dirname(process.cwd())
    const appUiRoot = join(workspaceRoot, 'node_modules', '@molecule', 'app-ui')
    if (!fs.existsSync(appUiRoot)) return

    for (const pair of [
      ['UIClassMapPrimitives', 'UIClassMap'],
      ['UIClassMap', 'UIClassMapPrimitives'],
    ] as const) {
      const contract = resolvePackageContract(
        {
          name: '@molecule/app-ui',
          symbols: [...pair],
          members: ['when', 'sp'],
        },
        { fromDir: workspaceRoot },
      )

      // Resolution-time dedup happens BEFORE budget allocation:
      // first symbol owns the shared members, second symbol carries zero duplicate selectedMembers.
      const firstSym = contract.symbols.find((s) => s.name === pair[0])
      const secondSym = contract.symbols.find((s) => s.name === pair[1])
      expect(firstSym?.selectedMembers?.map((m) => m.name)).toEqual(['when', 'sp'])
      expect(firstSym?.selectedMembers?.[0]?.sharedBy).toEqual([...pair])
      expect(firstSym?.selectedMembers?.[1]?.sharedBy).toEqual([...pair])
      expect(secondSym?.selectedMembers).toBeUndefined()
      expect(secondSym?.sharedSelectedMembers).toEqual(['when', 'sp'])

      const rendered = renderPackageContract(contract, { maxChars: 2_500 })
      expect(rendered.length).toBeLessThanOrEqual(2_500)
      expect(rendered).toContain(`// Selected members shared by ${pair[0]}, ${pair[1]}:`)
      expect(rendered.match(/^\s*\/\/\s+when:/gm)).toHaveLength(1)
      expect(rendered.match(/^\s*\/\/\s+sp:/gm)).toHaveLength(1)
      expect(rendered).toContain('sp: (property: SpacingProperty')
      expect(rendered).toContain('when: (condition: StyleCondition) => UIClassMapPrimitives')
      expect(rendered).not.toContain(`Omitted symbols (budget): ${pair[1]}`)
      expect(rendered).not.toContain('\u2014')
    }
  })

  it('preserves genuine overrides, distinct generic substitutions, optionality, overload differences, and non-inherited same-named members', () => {
    const ws = makeWorkspace()
    installFixturePkg(ws, '@acme/config-hierarchy', {
      'package.json': JSON.stringify({
        name: '@acme/config-hierarchy',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface BaseConfig<TContext = string> {',
        '  host: string;',
        '  retryMode?: "linear" | "exponential";',
        '  describe(): string;',
        '  connect(ctx: TContext): Promise<boolean>;',
        '  connect(ctx: TContext, retries: number): Promise<boolean>;',
        '  format(value: string): string;',
        '}',
        'export interface ChildConfig extends BaseConfig<{ tenantId: string }> {',
        '  // Narrowed optionality (required on ChildConfig, optional on BaseConfig).',
        '  retryMode: "linear" | "exponential";',
        '  // Genuine return-type override.',
        '  describe(): `svc:${string}`;',
        '  // Added overload on child.',
        '  format(value: string): string;',
        '  format(value: number, precision: number): string;',
        '}',
        'export interface UnrelatedConfig {',
        '  // Same name and type, but distinct declaration identity (not inherited from BaseConfig).',
        '  host: string;',
        '}',
      ].join('\n'),
    })

    const contract = resolvePackageContract(
      {
        name: '@acme/config-hierarchy',
        symbols: ['BaseConfig', 'ChildConfig', 'UnrelatedConfig'],
        members: ['host', 'retryMode', 'describe', 'connect', 'format'],
      },
      { fromDir: ws },
    )

    const baseSym = contract.symbols.find((s) => s.name === 'BaseConfig')!
    const childSym = contract.symbols.find((s) => s.name === 'ChildConfig')!
    const unrelatedSym = contract.symbols.find((s) => s.name === 'UnrelatedConfig')!

    // 1. Identical inherited `host` IS deduplicated across BaseConfig and ChildConfig,
    //    but NOT across UnrelatedConfig (different declaration identity).
    const baseHost = baseSym.selectedMembers?.find((m) => m.name === 'host')
    expect(baseHost?.sharedBy).toEqual(['BaseConfig', 'ChildConfig'])
    expect(childSym.selectedMembers?.some((m) => m.name === 'host')).toBe(false)
    expect(childSym.sharedSelectedMembers).toEqual(['host'])
    const unrelatedHost = unrelatedSym.selectedMembers?.find((m) => m.name === 'host')
    expect(unrelatedHost).toBeDefined()
    expect(unrelatedHost?.sharedBy).toBeUndefined()

    // 2. Optionality change (`retryMode?` vs `retryMode`) is preserved on BOTH.
    expect(baseSym.selectedMembers?.find((m) => m.name === 'retryMode')?.optional).toBe(true)
    expect(childSym.selectedMembers?.find((m) => m.name === 'retryMode')?.optional).toBe(false)

    // 3. Genuine override (`describe`) is preserved on BOTH.
    expect(baseSym.selectedMembers?.find((m) => m.name === 'describe')?.type).toContain('string')
    expect(childSym.selectedMembers?.find((m) => m.name === 'describe')?.type).toContain('svc:')

    // 4. Distinct generic substitution (`connect` with `TContext` vs `{ tenantId: string }`) is preserved on BOTH.
    const baseConnect = baseSym.selectedMembers?.find((m) => m.name === 'connect')
    const childConnect = childSym.selectedMembers?.find((m) => m.name === 'connect')
    expect(baseConnect?.sharedBy).toBeUndefined()
    expect(childConnect).toBeDefined()
    expect(baseConnect?.type).toContain('TContext')
    expect(childConnect?.type).toContain('tenantId: string')

    // 5. Distinct overload set (`format`) is preserved on BOTH.
    const baseFormat = baseSym.selectedMembers?.find((m) => m.name === 'format')
    const childFormat = childSym.selectedMembers?.find((m) => m.name === 'format')
    expect(baseFormat?.sharedBy).toBeUndefined()
    expect(childFormat?.type).toContain('precision: number')

    const rendered = renderPackageContract(contract, { maxChars: 4_000 })
    expect(rendered).toContain('// Selected members shared by BaseConfig, ChildConfig:')
    expect(rendered).toContain('describe: () => `svc:${string}`')
    expect(rendered).toContain('tenantId: string')
    expect(rendered).not.toContain('\u2014')
  })
})

describe('Wave 29c Stream 1: ranked token-based search fallback', () => {
  it('finds provisionUser on real installed @molecule/api-resource-user for a multi-word natural-language query while preserving exact phrase precedence', () => {
    const workspaceRoot = dirname(process.cwd())
    const userPkgDir = join(workspaceRoot, 'node_modules', '@molecule', 'api-resource-user')
    if (!fs.existsSync(userPkgDir)) return

    const readme = fs.readFileSync(join(userPkgDir, 'README.md'), 'utf8')
    const dtsDir = join(userPkgDir, 'dist')
    const decls: Array<{ path: string; text: string }> = []
    for (const entry of fs.readdirSync(dtsDir)) {
      if (entry.endsWith('.d.ts')) {
        decls.push({
          path: `dist/${entry}`,
          text: fs.readFileSync(join(dtsDir, entry), 'utf8'),
        })
      }
    }

    const nlQuery = 'upsert provision create local password seed find by email'
    const fallbackRes = searchPackageDoc(readme, [nlQuery], decls)
    expect(fallbackRes.doc).toContain('token-matched')
    expect(fallbackRes.doc).toContain('export declare const provisionUser:')
    expect(fallbackRes.doc).not.toContain('No matches in README.md or dist/**/*.d.ts.')
    expect(fallbackRes.doc).not.toContain('\u2014')

    // Exact phrase/symbol precedence: an exact hit runs normal exact matching, NOT token fallback.
    const exactRes = searchPackageDoc(readme, ['provisionUser'], decls)
    expect(exactRes.doc).toContain('provisionUser')
    expect(exactRes.doc).not.toContain('token-matched')
  })

  it('ranks multi-token matches cleanly on synthetic docs, preserves exact phrases, and still reports No matches for absent terms', () => {
    const readme = [
      '# @acme/accounts',
      '',
      '## Installation',
      'Install with npm to provision password email seed packages.',
      '',
      '## Account Lifecycle',
      'Use `provisionUser` to upsert or seed a local account with an email and password.',
      '',
      '## Formatting Helpers',
      'Format display labels and currency values.',
    ].join('\n')
    const decls = [
      {
        path: 'dist/provisioning.d.ts',
        text: [
          '/** Idempotently upsert or seed a local user with email and password. */',
          'export declare function provisionUser(input: { email: string; password: string }): Promise<{ id: string }>;',
          '/** Find a user label. */',
          'export declare function formatDisplayLabel(name: string): string;',
        ].join('\n'),
      },
    ]

    // Exact multi-word phrase match takes precedence without triggering token fallback.
    const exactPhrase = searchPackageDoc(readme, ['local account with an email'], decls)
    expect(exactPhrase.doc).toContain('README.md:7')
    expect(exactPhrase.doc).not.toContain('token-matched')

    // Multi-word natural-language query with 0 exact matches triggers ranked token fallback.
    const nlFallback = searchPackageDoc(
      readme,
      ['upsert provision create local password seed find by email'],
      decls,
    )
    expect(nlFallback.doc).toContain(
      'No exact substring match; showing ranked token-matched results',
    )
    expect(nlFallback.doc).toContain('export declare function provisionUser')
    expect(nlFallback.doc).toContain('section "Account Lifecycle"')
    // Boilerplate Installation section must be skipped.
    expect(nlFallback.doc).not.toContain('section "Installation"')
    expect(nlFallback.doc).not.toContain('\u2014')

    // Completely unrelated multi-word query still returns No matches.
    const absent = searchPackageDoc(readme, ['quantum telemetry spacecraft orbit'], decls)
    expect(absent.doc).toContain('No matches in README.md or dist/**/*.d.ts.')
    expect(absent.doc).not.toContain('token-matched')
  })
})

describe('Wave 29c Stream 3b: relatedCapabilities discovery hints & transitive install closure', () => {
  it('attaches compact related capability hints without displacing primary AI provider hits', () => {
    const entries: SearchSourceEntry[] = [
      {
        name: '@molecule/api-ai',
        stack: 'api',
        type: 'core',
        category: 'ai',
        label: 'AI',
        description: 'Core AI chat and completion interface.',
        exports: ['setProvider', 'requireProvider'],
        intentHints: ['ai', 'llm', 'chat completion'],
        relatedCapabilities: [
          {
            package: '@molecule/api-ai-summarization',
            when: 'for structured text or document summarization over any AI provider',
          },
          {
            package: '@molecule/api-ai-summarization-llm',
            when: 'default LLM summarization provider bonded over @molecule/api-ai',
          },
        ],
      },
      {
        name: '@molecule/api-ai-deepseek',
        stack: 'api',
        type: 'provider',
        implements: '@molecule/api-ai',
        category: 'ai',
        label: 'DeepSeek',
        description: 'DeepSeek AI chat provider bond.',
        exports: ['provider', 'createProvider'],
        intentHints: ['deepseek', 'deepseek llm'],
      },
      {
        name: '@molecule/api-ai-openai',
        stack: 'api',
        type: 'provider',
        implements: '@molecule/api-ai',
        category: 'ai',
        label: 'OpenAI',
        description: 'OpenAI chat completion provider bond.',
        exports: ['provider', 'createProvider'],
        intentHints: ['openai', 'gpt'],
        related: ['@molecule/api-ai-summarization'],
      },
      {
        name: '@molecule/api-ai-summarization',
        stack: 'api',
        type: 'core',
        category: 'ai-summarization',
        label: 'AI Summarization',
        description: 'Core text summarization interface.',
        exports: ['summarize'],
      },
      {
        name: '@molecule/api-ai-summarization-llm',
        stack: 'api',
        type: 'provider',
        implements: '@molecule/api-ai-summarization',
        category: 'ai-summarization',
        label: 'LLM Summarization',
        description: 'LLM-backed summarization provider.',
        exports: ['provider'],
      },
      {
        name: '@molecule/tooling-hidden',
        stack: 'tooling',
        category: 'tooling',
        label: 'Hidden Tooling',
        description: 'Internal tooling.',
      },
    ]

    // Searching "deepseek" keeps @molecule/api-ai-deepseek at #1 and inherits related hints from @molecule/api-ai.
    const deepseekHits = searchPackages(entries, 'deepseek', { stack: 'api' })
    expect(deepseekHits[0]?.name).toBe('@molecule/api-ai-deepseek')
    expect(deepseekHits[0]?.related).toEqual([
      {
        package: '@molecule/api-ai-summarization',
        when: 'for structured text or document summarization over any AI provider',
      },
      {
        package: '@molecule/api-ai-summarization-llm',
        when: 'default LLM summarization provider bonded over @molecule/api-ai',
      },
    ])

    // Searching "openai" keeps @molecule/api-ai-openai at #1, deduplicates its explicit `related`
    // entry with its core's `relatedCapabilities`, and serializes cleanly in JSON and batch output.
    const openaiHits = searchPackages(entries, 'openai', { stack: 'api' })
    expect(openaiHits[0]?.name).toBe('@molecule/api-ai-openai')
    expect(openaiHits[0]?.related?.map((r) => r.package)).toEqual([
      '@molecule/api-ai-summarization',
      '@molecule/api-ai-summarization-llm',
    ])

    const jsonHits = JSON.parse(searchResultsJson(deepseekHits)) as Array<{
      name: string
      related?: Array<{ package: string; when?: string }>
    }>
    expect(jsonHits[0]?.name).toBe('@molecule/api-ai-deepseek')
    expect(jsonHits[0]?.related?.[0]?.package).toBe('@molecule/api-ai-summarization')

    const batchJson = JSON.parse(
      formatBatchSearchResults(
        new Map([
          ['deepseek', JSON.parse(searchResultsJson(deepseekHits))],
          ['openai', JSON.parse(searchResultsJson(openaiHits))],
        ]),
      ),
    ) as Record<string, Array<{ name: string; related?: Array<{ package: string }> }>>
    expect(batchJson.deepseek?.[0]?.related?.[0]?.package).toBe('@molecule/api-ai-summarization')
    expect(batchJson.openai?.[0]?.related?.[0]?.package).toBe('@molecule/api-ai-summarization')
    expect(JSON.stringify(batchJson)).not.toContain('\u2014')

    // Non-offered targets (stack: 'tooling') are never leaked into `related`.
    const filteredHits = searchPackages(
      [
        {
          ...entries[1]!,
          relatedCapabilities: [{ package: '@molecule/tooling-hidden', when: 'never offered' }],
        },
        entries[5]!,
      ],
      'deepseek',
    )
    expect(filteredHits[0]?.related).toBeUndefined()
  })

  it('includes transitive @molecule/* runtime deps (such as @molecule/api-secrets for @molecule/api-ai-deepseek) in planPackageWiring installClosure', () => {
    const packages = getRawRegistry().packages
    const deepseekEntry = packages['@molecule/api-ai-deepseek']
    const aiCoreEntry = packages['@molecule/api-ai']
    expect(deepseekEntry).toBeDefined()
    expect(aiCoreEntry).toBeDefined()

    // Even with the standard 3-arg call, @molecule/api-secrets (plus core/bond/i18n) is included.
    const plan3 = planPackageWiring('@molecule/api-ai-deepseek', deepseekEntry, aiCoreEntry)
    expect(plan3.installClosure).toContain('@molecule/api-ai-deepseek')
    expect(plan3.installClosure).toContain('@molecule/api-ai')
    expect(plan3.installClosure).toContain('@molecule/api-secrets')
    expect(plan3.installClosure).toContain('@molecule/api-bond')
    expect(plan3.installClosure).toContain('@molecule/api-i18n')

    // With full registry map, transitive multi-hop @molecule/* runtime deps resolve too.
    const planFull = planPackageWiring(
      '@molecule/api-ai-deepseek',
      deepseekEntry,
      aiCoreEntry,
      packages,
    )
    expect(planFull.installClosure).toEqual(plan3.installClosure)
    expect(wiringInfoFromPlan(planFull)?.installClosure).toEqual(planFull.installClosure)

    // Multi-hop transitive closure with cycles and subpath imports terminates cleanly.
    const syntheticRegistry = {
      '@molecule/api-alpha': {
        type: 'provider',
        stack: 'api',
        implements: '@molecule/api-core-a',
        exports: ['provider'],
        runtimeDependencies: ['@molecule/api-core-a', '@molecule/api-mid', 'lodash'],
      },
      '@molecule/api-core-a': {
        type: 'core',
        stack: 'api',
        exports: ['setProvider'],
        runtimeDependencies: ['@molecule/api-bond'],
      },
      '@molecule/api-mid': {
        type: 'core',
        stack: 'api',
        exports: ['helper'],
        moleculePeers: ['@molecule/api-leaf', '@molecule/api-alpha'],
      },
      '@molecule/api-leaf': {
        type: 'core',
        stack: 'api',
        exports: ['leaf'],
        runtimeDependencies: ['@molecule/api-mid'],
      },
    }
    const syntheticPlan = planPackageWiring(
      '@molecule/api-alpha',
      syntheticRegistry['@molecule/api-alpha'],
      syntheticRegistry['@molecule/api-core-a'],
      syntheticRegistry,
    )
    expect(syntheticPlan.installClosure).toEqual([
      '@molecule/api-alpha',
      '@molecule/api-bond',
      '@molecule/api-core-a',
      '@molecule/api-leaf',
      '@molecule/api-mid',
    ])

    // Subpath imports in extraPackages normalize to their owning @molecule/* package name.
    const subpathClosure = resolveMoleculeInstallClosure(
      '@molecule/api-jwt-webcrypto',
      {
        implements: '@molecule/api-jwt',
        runtimeDependencies: ['@molecule/api-bond'],
      },
      {
        extraPackages: ['@molecule/api-jwt/session.js', 'node:crypto'],
      },
    )
    expect(subpathClosure).toEqual([
      '@molecule/api-jwt-webcrypto',
      '@molecule/api-bond',
      '@molecule/api-jwt',
    ])
  })
})
