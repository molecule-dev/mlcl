/**
 * `search_packages` gives its first hits' Quick Start, so "which package, and how do I call it" is
 * one tool call. In the harness eval `find` (2026-11-23) both harnesses searched and then read
 * one or two READMEs only to copy their Quick Start; Codex took four tool calls where the agent
 * without Molecule took one.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import ts from 'typescript'
import { describe, expect, it } from 'vitest'

import { withQuickStarts } from '../../../mcp/src/search-quick-start.js'
import {
  BATCH_SEARCH_INSTALL_GUIDANCE,
  EXPORTS_HITS,
  formatBatchSearchResults,
  formatHitQuickStart,
  QUICK_START_HITS,
  quickStartOf,
  searchPackages,
  searchResultsJson,
  trimQuickStart,
} from '../package-search.js'

const readme = (name: string, code: string): string =>
  `# @molecule/${name}\n\nWhat it does.\n\n## Quick Start\n\n\`\`\`ts\n${code}\n\`\`\`\n\n## Type\n\n\`core\`\n`

const hits = (...names: string[]): string =>
  JSON.stringify(
    names.map((name) => ({ name: `@molecule/${name}`, install: `npx mlcl add @molecule/${name}` })),
  )

describe('quickStartOf', () => {
  it('reads the first code block under the Quick Start heading', () => {
    expect(
      quickStartOf(readme('api-emails', "import { sendMail } from '@molecule/api-emails'")),
    ).toBe("import { sendMail } from '@molecule/api-emails'")
  })

  it('is undefined for a README without one, and never reads a later section', () => {
    expect(quickStartOf('# @molecule/x\n\n## Type\n\n```ts\nnot it\n```\n')).toBeUndefined()
    expect(
      quickStartOf('# @molecule/x\n\n## Quick Start\n\nNo code.\n\n## API\n\n```ts\nnot it\n```\n'),
    ).toBeUndefined()
  })
})

describe('withQuickStarts', () => {
  it('adds the Quick Start to the first hits only, read without the scope (OLD MUSTFAIL)', async () => {
    const asked: string[] = []
    const out = JSON.parse(
      await withQuickStarts(
        hits('api-email-templates', 'api-emails', 'api-emails-resend', 'api-emails-sendgrid'),
        async (short) => {
          asked.push(short)
          return readme(short, `call(${short})`)
        },
      ),
    ) as { name: string; quickStart?: string }[]
    expect(QUICK_START_HITS).toBe(3)
    expect(asked).toEqual(['api-email-templates', 'api-emails', 'api-emails-resend'])
    expect(out.map((hit) => hit.quickStart)).toEqual([
      'call(api-email-templates)',
      'call(api-emails)',
      'call(api-emails-resend)',
      undefined,
    ])
    expect(out[3]).toEqual({
      name: '@molecule/api-emails-sendgrid',
      install: 'npx mlcl add @molecule/api-emails-sendgrid',
    })
  })

  it('reads no README for a hit the registry already gave its Quick Start', async () => {
    const asked: string[] = []
    const json = JSON.stringify([
      { name: '@molecule/api-emails', quickStart: 'from the registry' },
      { name: '@molecule/api-email-templates' },
    ])
    const out = JSON.parse(
      await withQuickStarts(json, async (short) => {
        asked.push(short)
        return readme(short, `call(${short})`)
      }),
    ) as { quickStart?: string }[]
    expect(asked).toEqual(['api-email-templates'])
    expect(out.map((hit) => hit.quickStart)).toEqual([
      'from the registry',
      'call(api-email-templates)',
    ])
    const all = JSON.stringify([{ name: '@molecule/api-emails', quickStart: 'x' }])
    expect(await withQuickStarts(all, () => Promise.reject(new Error('not called')))).toBe(all)
  })

  it('answers without a snippet when a README fails or is slower than the bound', async () => {
    const started = Date.now()
    const out = JSON.parse(
      await withQuickStarts(
        hits('slow', 'broken'),
        (short) =>
          short === 'slow'
            ? new Promise((resolve) => setTimeout(() => resolve(readme(short, 'late')), 5_000))
            : Promise.reject(new Error('npm is down')),
        50,
      ),
    ) as { name: string; quickStart?: string }[]
    expect(Date.now() - started).toBeLessThan(2_000)
    expect(out.map((hit) => [hit.name, hit.quickStart])).toEqual([
      ['@molecule/slow', undefined],
      ['@molecule/broken', undefined],
    ])
  })

  it('passes a CLI message that is not a result through unchanged', async () => {
    const message = 'Unknown framework "x". Known: react'
    expect(await withQuickStarts(message, async () => readme('x', 'y'))).toBe(message)
    expect(await withQuickStarts('[]', async () => readme('x', 'y'))).toBe('[]')
  })

  it('includes compact exports on top hits and 1 primary Quick Start per capability family while keeping lower unrelated hits compact', () => {
    expect(EXPORTS_HITS).toBe(3)
    const entries = Array.from({ length: 8 }, (_, idx) => ({
      name: `@molecule/api-widget-${idx + 1}`,
      stack: 'api' as const,
      category: idx < 3 ? 'widgets' : `other-${idx}`,
      label: `Widget ${idx + 1}`,
      description: 'widget helper',
      quickStart: `runWidget${idx + 1}()`,
      exports: [`runWidget${idx + 1}`, 'setProvider'],
    }))
    const found = searchPackages(entries, 'widget', { limit: 8 })
    expect(found).toHaveLength(8)
    // Top 1 per capability family gets quickStart (no duplicate sibling Quick Starts), while top 3 siblings keep exports.
    expect(found.map((h) => Boolean(h.quickStart))).toEqual([
      true,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
    ])
    expect(found.map((h) => Boolean(h.exports))).toEqual([
      true,
      true,
      true,
      false,
      false,
      false,
      false,
      false,
    ])
  })

  it('keeps typical Quick Starts intact and trims long snippets on full line boundaries', () => {
    const medium = Array.from({ length: 12 }, (_, i) => `const step${i} = runStep(${i})`).join('\n')
    expect(medium.length).toBeGreaterThan(250)
    expect(medium.length).toBeLessThan(750)
    expect(trimQuickStart(medium)).toBe(medium)

    const long = Array.from(
      { length: 40 },
      (_, i) => `export const value_${i} = computeSomething(${i})`,
    ).join('\n')
    const trimmed = trimQuickStart(long, 200)
    expect(trimmed).toContain('// ... (full example: read_package_doc)')
    // Every kept line before the ellipsis marker must be a complete original line (never sliced mid-token).
    const keptLines = trimmed.split('\n').slice(0, -1)
    expect(keptLines.length).toBeGreaterThan(0)
    for (const line of keptLines) {
      expect(long.split('\n')).toContain(line)
    }

    const serialized = JSON.parse(
      searchResultsJson([
        {
          name: '@molecule/api-demo',
          stack: 'api',
          category: 'demo',
          label: 'Demo',
          description: 'Demo',
          quickStart: long,
        },
      ]),
    ) as Array<{ quickStart?: string }>
    expect(serialized[0]?.quickStart).toBe(trimQuickStart(long))

    // Never slice inside an open `{ ... }` block (regression: margin-notes-html `'}' expected`),
    // and omit import-only truncation rather than emitting a snippet with zero executable code.
    const multiBlock = [
      "import { render } from '@molecule/demo'",
      '',
      'const ok = render()',
      'const result = render({',
      '  a: 1,',
      '  b: 2,',
      '  c: 3,',
      '  d: 4,',
      '  e: 5,',
      '})',
    ].join('\n')
    const bounded = trimQuickStart(multiBlock, 90)
    expect(bounded).toBe(
      "import { render } from '@molecule/demo'\n\nconst ok = render()\n// ... (full example: read_package_doc)",
    )
    expect(bounded).not.toContain('const result = render({')
    // When only the import fits inside the budget, omit the snippet cleanly.
    expect(trimQuickStart(multiBlock, 50)).toBe('')

    // Query-matching exports (e.g. Switch past index 16) rank into the surfaced 16 exports.
    const manyExports = Array.from({ length: 30 }, (_, i) => `Helper${i}`)
    manyExports.push('Switch')
    const rankedHits = searchPackages(
      [
        {
          name: '@molecule/app-ui-react',
          stack: 'app',
          type: 'provider',
          category: 'ui',
          implements: '@molecule/app-ui',
          label: 'React UI',
          description: 'React UI kit components',
          exports: manyExports,
          quickStart: "import { Switch } from '@molecule/app-ui-react'\nconsole.log(Switch)",
        },
      ],
      'Switch react ui',
    )
    expect(rankedHits[0]?.exports).toContain('Switch')

    // Compact per-hit Quick Start allowance (~600 chars): short complete snippets stay verbatim,
    // while long snippets compact cleanly at a top-level statement boundary (or emit quickStartDoc
    // when even the first executable statement exceeds 600 chars).
    const compactRunnable = [
      "import { setProvider } from '@molecule/api-example'",
      "import { provider } from '@molecule/api-example-default'",
      '',
      'setProvider(provider)',
      'const res = provider.run({ id: 1, label: "runnable-example" })',
    ].join('\n')
    expect(compactRunnable.length).toBeLessThanOrEqual(600)
    expect(trimQuickStart(compactRunnable)).toBe(compactRunnable)
    expect(trimQuickStart(compactRunnable)).not.toContain('read_package_doc')

    const longRunnable = [
      "import { setProvider } from '@molecule/api-example'",
      "import { provider } from '@molecule/api-example-default'",
      '',
      'setProvider(provider)',
      ...Array.from(
        { length: 28 },
        (_, i) =>
          `const step${i} = provider.run({ id: ${i}, label: "runnable-example-step-${i}" })`,
      ),
    ].join('\n')
    expect(longRunnable.length).toBeGreaterThan(1_100)
    const trimmedLong = trimQuickStart(longRunnable)
    expect(trimmedLong).toContain('setProvider(provider)')
    expect(trimmedLong).toContain('// ... (full example: read_package_doc)')
    expect(trimmedLong.length).toBeLessThanOrEqual(650)

    const oversizedSingleStmt = [
      "import { configure } from '@molecule/api-oversized'",
      `configure({ payload: "${'x'.repeat(700)}" })`,
    ].join('\n')
    const serializedOversized = JSON.parse(
      searchResultsJson([
        {
          name: '@molecule/api-oversized',
          stack: 'api',
          category: 'oversized',
          label: 'Oversized',
          description: 'Oversized example',
          quickStart: oversizedSingleStmt,
        },
      ]),
    ) as Array<{ quickStart?: string; quickStartDoc?: string }>
    expect(serializedOversized[0]?.quickStart).toBeUndefined()
    expect(serializedOversized[0]?.quickStartDoc).toBe(
      'read_package_doc({ name: "@molecule/api-oversized", section: "Quick Start" })',
    )

    // Never slice mid-template-literal, mid-chain (.then), or leave dangling header comments before a cut statement.
    const chainedAndCommented = [
      "import { run } from '@molecule/demo'",
      'const base = run()',
      '// Next section gets trimmed because it exceeds the budget.',
      'const chain = run()',
      `  .then((x) => \`${'q'.repeat(2_500)}\${x}\`)`,
    ].join('\n')
    const trimmedChain = trimQuickStart(chainedAndCommented)
    expect(trimmedChain).toContain('const base = run()')
    expect(trimmedChain).not.toContain('Next section gets trimmed')
    expect(trimmedChain).not.toContain('const chain = run()')
    expect(trimmedChain).toContain('// ... (full example: read_package_doc)')

    // Never emit a dangling decorator without its decorated class (e.g. @molecule/app-angular).
    const angularLike = [
      "import { Component } from '@angular/core'",
      "import { init } from '@molecule/app-angular'",
      'init()',
      '@Component({',
      "  selector: 'app-root',",
      "  template: '<div>hello</div>',",
      '})',
      `export class AppComponent { value = "${'z'.repeat(2_500)}" }`,
    ].join('\n')
    const trimmedAngular = trimQuickStart(angularLike)
    expect(trimmedAngular).toContain('init()')
    expect(trimmedAngular).not.toContain('@Component')

    // Every trimmed Quick Start in registry.json that originally parsed as valid TSX must stay valid TSX
    // across tight and medium budgets (regression: `@molecule/api-magic-link` `if (!result.valid)`).
    const registryPath = join(process.cwd(), 'registry.json')
    const registry = JSON.parse(readFileSync(registryPath, 'utf8')) as {
      packages?: Record<string, { quickStart?: string }>
    }
    const parseErrors = (code: string): number => {
      const sf = ts.createSourceFile('q.tsx', code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
      return (
        (sf as ts.SourceFile & { parseDiagnostics?: readonly ts.Diagnostic[] }).parseDiagnostics
          ?.length ?? 0
      )
    }
    const isValidTsx = (code: string): boolean => parseErrors(code) === 0

    // Direct regression for braceless control-flow head (`if (!result.valid)\n  return res...`)
    const bracelessControlFlowQs = [
      "import { findOne } from '@molecule/api-database'",
      "import { issueMagicLink, setProvider, verifyAndConsumeMagicLink } from '@molecule/api-magic-link'",
      "import { provider } from '@molecule/api-magic-link-default'",
      '',
      'setProvider(provider)',
      'const issued = await issueMagicLink({ email: req.body.email, redirectTo: req.body.redirectTo })',
      'const result = await verifyAndConsumeMagicLink(issued.token)',
      'if (!result.valid)',
      "  return res.status(400).json({ error: 'Invalid or expired magic link token.' })",
      "const user = await findOne<{ id: string }>('users', [{ field: 'email', operator: '=', value: result.email }])",
      'return res.json({ user })',
    ].join('\n')
    const magicLinkQs = registry.packages?.['@molecule/api-magic-link']?.quickStart ?? ''
    expect(magicLinkQs.length).toBeGreaterThan(0)
    for (const sample of [bracelessControlFlowQs, magicLinkQs]) {
      for (const cap of [420, 500, 600, 700, 760, 820]) {
        const pureTrimmed = trimQuickStart(sample, cap)
        if (pureTrimmed) {
          expect(parseErrors(pureTrimmed), `pure cap=${cap}`).toBe(0)
          expect(pureTrimmed).not.toMatch(/if\s*\(!result\.valid\)\s*\n\/\/ \.\.\./)
        }
        const validatedTrimmed = trimQuickStart(sample, cap, isValidTsx)
        if (validatedTrimmed) {
          expect(parseErrors(validatedTrimmed), `validated cap=${cap}`).toBe(0)
        }
      }
    }

    const broken: string[] = []
    let preservedCompact = 0
    for (const [name, entry] of Object.entries(registry.packages ?? {})) {
      const raw = entry.quickStart?.trim()
      if (!raw) continue
      if (raw.length <= 600) {
        expect(trimQuickStart(raw), name).toBe(raw)
        preservedCompact++
      }
      if (parseErrors(raw) > 0) continue
      for (const cap of [360, 600, 1_100, 2_400]) {
        if (raw.length <= cap) continue
        const trimmed = trimQuickStart(raw, cap)
        if (trimmed && parseErrors(trimmed) > 0) {
          broken.push(`${name}@${cap}`)
        }
      }
    }
    expect(preservedCompact).toBeGreaterThan(50)
    expect(broken).toEqual([])
  })

  it('sheds low-rank secondary hit fields before compacting or dropping longer Quick Starts in formatBatchSearchResults', () => {
    const longQs = [
      "import { runPrimary } from '@molecule/api-primary'",
      'const first = runPrimary({ mode: "fast" })',
      ...Array.from({ length: 18 }, (_, i) => `const step_${i} = runPrimary({ idx: ${i} })`),
    ].join('\n')
    const shortQs = "import { runOther } from '@molecule/api-other'\nrunOther()"
    const makeSecondary = (prefix: string, count: number): Array<Record<string, unknown>> =>
      Array.from({ length: count }, (_, idx) => ({
        name: `@molecule/api-${prefix}-sec-${idx}`,
        label: `Secondary ${prefix} Helper Number ${idx}`,
        description: `Verbose low-rank secondary description for ${prefix} item ${idx} `.repeat(3),
        includes: `@molecule/api-${prefix}, its interface: one add installs both`,
        envVars: [`${prefix.toUpperCase()}_KEY_${idx}`],
      }))

    const raw = new Map<string, Array<Record<string, unknown>>>([
      [
        'primary',
        [
          {
            name: '@molecule/api-primary',
            label: 'Primary',
            description: 'Primary package',
            exports: ['runPrimary', 'PrimaryOptions'],
            quickStart: longQs,
          },
          {
            name: '@molecule/api-primary-alt',
            label: 'Primary Alt',
            description: 'Secondary alternative description '.repeat(4),
            exports: ['runAlt', 'AltOptions', 'AltResult', 'AltExtra'],
            quickStart: "import { runAlt } from '@molecule/api-primary-alt'\nrunAlt()",
          },
          ...makeSecondary('primary', 5),
        ],
      ],
      [
        'other',
        [
          {
            name: '@molecule/api-other',
            label: 'Other',
            description: 'Other package',
            exports: ['runOther'],
            quickStart: shortQs,
          },
          ...makeSecondary('other', 5),
        ],
      ],
    ])

    // Tight budget where keeping low-rank secondary labels/descriptions would previously have
    // deleted `longQs` whole; now low-rank secondary metadata is shed first and a valid runnable
    // Quick Start survives for BOTH queries.
    const formatted = formatBatchSearchResults(raw, { maxChars: 1_900 })
    expect(formatted.length).toBeLessThanOrEqual(1_900)
    const parsed = JSON.parse(formatted) as Record<
      string,
      Array<{ name: string; quickStart?: string; description?: string; label?: string }>
    >
    expect(parsed.primary![0]!.quickStart).toContain('const first = runPrimary({ mode: "fast" })')
    expect(parsed.other![0]!.quickStart).toBe(shortQs)
    // Valid TypeScript syntax even if compacted.
    const sf = ts.createSourceFile(
      'qs.ts',
      parsed.primary![0]!.quickStart!,
      ts.ScriptTarget.Latest,
      true,
    )
    expect(
      (sf as ts.SourceFile & { parseDiagnostics?: readonly ts.Diagnostic[] }).parseDiagnostics
        ?.length ?? 0,
    ).toBe(0)

    // With maxQuickStartsPerQuery: 2, both top hits in a query retain their distinct Quick Starts.
    const multiQs = JSON.parse(
      formatBatchSearchResults(raw, { maxChars: 6_000, maxQuickStartsPerQuery: 2 }),
    ) as Record<string, Array<{ quickStart?: string }>>
    expect(multiQs.primary![0]!.quickStart).toBe(longQs)
    expect(multiQs.primary![1]!.quickStart).toContain('runAlt()')
  })

  it('never truncates multiline `if (...) { ... }` blocks into syntax errors and keeps real 6-query registry batches strictly <= 6,000 chars', async () => {
    const parseErrors = (code: string): number => {
      const sf = ts.createSourceFile(
        'qs.tsx',
        code,
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TSX,
      )
      return (
        (sf as ts.SourceFile & { parseDiagnostics?: readonly ts.Diagnostic[] }).parseDiagnostics
          ?.length ?? 0
      )
    }

    const multilineIfSamples = [
      [
        "import { verify } from '@molecule/api-example'",
        'const a = 1',
        'if (',
        '  a > 0 &&',
        '  a < 10',
        ')',
        '{',
        '  verify(a)',
        '}',
        `const tail = '${'x'.repeat(300)}'`,
      ].join('\n'),
      [
        "import { verify } from '@molecule/api-example'",
        'const a = 1',
        'if (',
        '  a > 0 &&',
        '  a < 10',
        ') {',
        '  verify(a)',
        '}',
        `const tail = '${'x'.repeat(300)}'`,
      ].join('\n'),
    ]

    for (const sample of multilineIfSamples) {
      for (let cap = 40; cap <= 180; cap += 5) {
        const trimmedPure = trimQuickStart(sample, cap)
        if (trimmedPure) expect(parseErrors(trimmedPure)).toBe(0)
        const trimmedValidated = trimQuickStart(sample, cap, (code) => parseErrors(code) === 0)
        if (trimmedValidated) expect(parseErrors(trimmedValidated)).toBe(0)
      }
    }

    // Two real 6-query registry batches (including high-hit limit: 30 batches) MUST stay <= 6,000 chars.
    const { searchPackages, searchResultsJson } = await import('../package-search.js')
    const reg = JSON.parse(
      readFileSync(join(import.meta.dirname, '..', '..', '..', 'registry.json'), 'utf8'),
    ) as { packages: Record<string, Record<string, unknown>> }
    const entries = Object.entries(reg.packages).map(([name, entry]) => ({
      ...(entry as Record<string, unknown>),
      name,
    })) as Parameters<typeof searchPackages>[0]

    const batches: ReadonlyArray<{ queries: string[]; limit: number }> = [
      { queries: ['api', 'app', 'react', 'database', 'resource', 'ai'], limit: 30 },
      { queries: ['auth', 'database', 'emails', 'uploads', 'search', 'payments'], limit: 30 },
    ]
    for (const batch of batches) {
      const rawMap = new Map<string, Array<Record<string, unknown>>>()
      for (const q of batch.queries) {
        const hits = searchPackages(entries, q, { limit: batch.limit })
        const json = searchResultsJson(hits, {
          validateQuickStart: (code) => parseErrors(code) === 0,
        })
        rawMap.set(q, JSON.parse(json) as Array<Record<string, unknown>>)
      }
      const formatted = formatBatchSearchResults(rawMap, {
        validateQuickStart: (code) => parseErrors(code) === 0,
      })
      expect(formatted.length).toBeLessThanOrEqual(6_000)
      const parsed = JSON.parse(formatted) as Record<
        string,
        Array<{ name: string; quickStart?: string; seenIn?: string }>
      >
      expect(Object.keys(parsed)).toHaveLength(6)
      for (const hits of Object.values(parsed)) {
        expect(hits.length).toBeGreaterThanOrEqual(1)
        for (const h of hits) {
          if (h.quickStart) expect(parseErrors(h.quickStart)).toBe(0)
          // Round-4 M15: ZERO dangling `seenIn` references after tail trimming!
          if (h.seenIn) {
            const targetList = parsed[h.seenIn] ?? []
            expect(targetList.some((owner) => owner.name === h.name && !owner.seenIn)).toBe(true)
          }
        }
      }
    }

    // Round-4 M15: hosted MCP declares `typescript` in runtime `dependencies` (not only devDependencies),
    // AND pure fallback `trimQuickStart` handles multiline `if` containing regex literals (`/^https?:\/\//`, `/['"{}()]/`)
    // with 0 TS parse diagnostics in both TS-validated and fallback modes!
    const mcpPkg = JSON.parse(
      readFileSync(join(import.meta.dirname, '..', '..', '..', 'mcp', 'package.json'), 'utf8'),
    ) as { dependencies?: Record<string, string> }
    expect(mcpPkg.dependencies?.typescript).toBeTruthy()

    const regexInIfSample = [
      "import { fetchUrl } from '@molecule/api-web'",
      'const url = "https://example.com"',
      'if (',
      '  /^https?:\\/\\//.test(url) &&',
      '  !/[\'"{}()]/.test(url)',
      ') {',
      '  fetchUrl(url)',
      '}',
      `const tail = '${'x'.repeat(300)}'`,
    ].join('\n')
    for (let cap = 50; cap <= 200; cap += 5) {
      const pureTrimmed = trimQuickStart(regexInIfSample, cap)
      if (pureTrimmed) expect(parseErrors(pureTrimmed)).toBe(0)
      const tsTrimmed = trimQuickStart(regexInIfSample, cap, (code) => parseErrors(code) === 0)
      if (tsTrimmed) expect(parseErrors(tsTrimmed)).toBe(0)
    }

    // Round-4 M15: six identical `api` queries (deduplicated to 1 entry OR repeated) stay <= 6,000 chars!
    const apiHits30 = JSON.parse(
      searchResultsJson(searchPackages(entries, 'api', { limit: 30 }), {
        validateQuickStart: (code) => parseErrors(code) === 0,
      }),
    ) as Array<Record<string, unknown>>
    const dedupedSingle = formatBatchSearchResults(new Map([['api', apiHits30]]), {
      validateQuickStart: (code) => parseErrors(code) === 0,
    })
    expect(dedupedSingle.length).toBeLessThanOrEqual(6_000)
    expect(JSON.parse(dedupedSingle).api.length).toBeGreaterThanOrEqual(1)

    // Round-10 M5: multiline union/intersection type aliases (`type Status =\n  | 'draft'\n  | 'published'`)
    // MUST NOT be treated as executable code in direct `trimQuickStart` OR `formatBatchSearchResults`
    // at the default 6,000-character budget (tested in BOTH pure mode and TS-AST validated mode!).
    const { validateQuickStartSyntax } = await import('../../../mcp/src/local-search.js')
    const tsValidator = validateQuickStartSyntax()
    expect(tsValidator).toBeDefined()
    const unionTypeOnlySamples = [
      [
        "import { createWorkflow } from '@molecule/api-workflow'",
        'type Status =',
        "  | 'draft'",
        "  | 'published'",
        "  | 'archived'",
        `const wf = createWorkflow<Status>({ initial: 'draft', note: '${'w'.repeat(400)}' })`,
      ].join('\n'),
      [
        "import { createWorkflow } from '@molecule/api-workflow'",
        "type Mode = 'fast'",
        "  | 'balanced'",
        "  | 'accurate'",
        `const wf = createWorkflow<Mode>({ initial: 'fast', note: '${'m'.repeat(400)}' })`,
      ].join('\n'),
    ]
    for (const sample of unionTypeOnlySamples) {
      const cutBeforeExec = sample.indexOf('const wf =') - 1
      expect(trimQuickStart(sample, cutBeforeExec)).toBe('')
      expect(trimQuickStart(sample, cutBeforeExec, tsValidator)).toBe('')
    }

    // In `formatBatchSearchResults` at the default 6,000-char budget: ensure primary Quick Starts
    // ALONE exceed 6,000 chars even after steps 1-4 shed secondary metadata, so step 5a MUST run
    // `trimQuickStart` + `validateQuickStart` (`validatorCalls > 0`), and verify a hit whose Quick
    // Start only fits `import` + multiline union `type` alias before the executable call never
    // retains declaration-only code!
    const largeExecQs = [
      "import { publishArticle } from '@molecule/api-publish'",
      'type PublishState =',
      "  | 'draft'",
      "  | 'scheduled'",
      "  | 'published'",
      `await publishArticle<PublishState>({ state: 'published', payload: '${'p'.repeat(1_800)}' })`,
    ].join('\n')
    const rawUnionBatch = new Map<string, Array<Record<string, unknown>>>([
      [
        'q1',
        [
          {
            name: '@molecule/api-publish',
            label: 'Publish',
            description: 'Publish helper',
            quickStart: largeExecQs,
          },
          ...Array.from({ length: 5 }, (_, j) => ({
            name: `@molecule/api-pub-alt-${j}`,
            label: `Pub Alt ${j}`,
            description: `Alternative publisher ${j} ${'a'.repeat(120)}`,
          })),
        ],
      ],
      ...Array.from({ length: 5 }, (_, i): [string, Array<Record<string, unknown>>] => [
        `q${i + 2}`,
        Array.from({ length: 6 }, (__, j) => ({
          name: `@molecule/api-pad-${i}-${j}`,
          label: `Pad ${i}-${j}`,
          description: `Filler description ${i}-${j} ${'d'.repeat(140)}`,
          exports: [`fn_${i}_${j}_a`, `fn_${i}_${j}_b`, `fn_${i}_${j}_c`],
          ...(j === 0
            ? {
                quickStart: [
                  `import { run_${i} } from '@molecule/api-pad-${i}-0'`,
                  `const first_${i} = run_${i}({ step: 'init', tag: '${'a'.repeat(140)}' })`,
                  `const second_${i} = run_${i}({ step: 'finish', detail: '${'r'.repeat(900)}' })`,
                ].join('\n'),
              }
            : {}),
        })),
      ]),
    ])
    // Confirm primary Quick Starts alone exceed 6,000 chars so step 5a MUST trim and validate!
    const primaryQsOnlyLen = Array.from(rawUnionBatch.values()).reduce(
      (sum, list) => sum + String(list[0]?.quickStart ?? '').length,
      0,
    )
    expect(primaryQsOnlyLen).toBeGreaterThan(7_000)
    let validatorCalls = 0
    const countingValidator = (code: string): boolean => {
      validatorCalls++
      return tsValidator!(code)
    }
    for (const validator of [undefined, countingValidator]) {
      const batchOut = formatBatchSearchResults(rawUnionBatch, {
        maxChars: 6_000,
        validateQuickStart: validator,
      })
      expect(batchOut.length).toBeLessThanOrEqual(6_000)
      const parsedBatch = JSON.parse(batchOut) as Record<string, Array<{ quickStart?: string }>>
      const q1Hit = parsedBatch.q1![0]!
      if (q1Hit.quickStart) {
        expect(q1Hit.quickStart).toContain('await publishArticle')
      }
      for (const hits of Object.values(parsedBatch)) {
        for (const h of hits) {
          if (h.quickStart && h.quickStart.includes('// ... (full example: read_package_doc)')) {
            expect(parseErrors(h.quickStart)).toBe(0)
            expect(tsValidator!(h.quickStart)).toBe(true)
          }
        }
      }
    }
    expect(validatorCalls).toBeGreaterThan(0)

    // Round-11 M6:
    // (a) Type-only namespaces (`namespace Schema { export type ...; export interface ... }`)
    //     MUST NOT count as executable in pure `trimQuickStart` OR TS-AST `validateQuickStartSyntax`.
    //     Runtime namespaces (`namespace Runtime { export const VERSION = 1 }`) DO count as executable.
    const typeOnlyNamespaceSample = [
      "import { createSchema } from '@molecule/api-schema'",
      'namespace Schema {',
      "  export type Status = 'draft' | 'published'",
      '  export interface Item { id: string }',
      '}',
      `const s = createSchema<Schema.Item>({ tag: '${'s'.repeat(400)}' })`,
    ].join('\n')
    const cutBeforeNsExec = typeOnlyNamespaceSample.indexOf('const s =') - 1
    expect(trimQuickStart(typeOnlyNamespaceSample, cutBeforeNsExec)).toBe('')
    expect(trimQuickStart(typeOnlyNamespaceSample, cutBeforeNsExec, tsValidator)).toBe('')
    const nextLineBraceNs = [
      "import { createSchema } from '@molecule/api-schema'",
      'namespace Schema',
      '{',
      "  export type Status = 'draft'",
      '}',
      `const s = createSchema<Schema.Status>({ tag: '${'n'.repeat(400)}' })`,
    ].join('\n')
    expect(trimQuickStart(nextLineBraceNs, nextLineBraceNs.indexOf('const s =') - 1)).toBe('')

    // Round-12 MEDIUM 5: multiline generic type arguments (`Pick<User,\n  "id">`) inside a
    // type-only namespace MUST NOT count as executable in pure `trimQuickStart` OR AST validation,
    // while executable code following a multiline generic `interface` MUST still count as executable.
    const multilinePickSamples = [
      [
        "import { createSchema } from '@molecule/api-schema'",
        'namespace Schema {',
        '  export type UserId = Pick<',
        '    User,',
        '    "id"',
        '  >',
        '}',
        `const s = createSchema<Schema.UserId>({ tag: '${'u'.repeat(400)}' })`,
      ].join('\n'),
      [
        "import { createSchema } from '@molecule/api-schema'",
        'namespace Schema {',
        '  export type UserId = Pick<User,',
        '    "id">',
        '}',
        `const s = createSchema<Schema.UserId>({ tag: '${'v'.repeat(400)}' })`,
      ].join('\n'),
    ]
    for (const sample of multilinePickSamples) {
      const cutBeforePickExec = sample.indexOf('const s =') - 1
      expect(trimQuickStart(sample, cutBeforePickExec)).toBe('')
      expect(trimQuickStart(sample, cutBeforePickExec, tsValidator)).toBe('')
    }
    const genericInterfaceThenExec = [
      "import { runBox } from '@molecule/api-box'",
      'interface Box<',
      '  T',
      '> {',
      '  value: T',
      '}',
      'const first = runBox<Box<string>>({ value: "ok" })',
      `const second = runBox<Box<string>>({ value: '${'b'.repeat(400)}' })`,
    ].join('\n')
    const cutAfterFirstBox = genericInterfaceThenExec.indexOf('const second =') - 1
    const trimmedBox = trimQuickStart(genericInterfaceThenExec, cutAfterFirstBox)
    expect(trimmedBox).toContain('const first = runBox')
    expect(trimmedBox).not.toContain('const second =')

    // Round-13 LOW 3 + Round-14 LOW 2 + Round-15 LOW 5: pure-JS trimming MUST reject type-only
    // interfaces (including single-line and multiline `export default\ninterface`) with inline
    // generic constraints followed by multiline `Pick`.
    const constrainedInterfaceSamples = [
      [
        "import { createView } from '@molecule/api-view'",
        'interface View<T extends { id: string }> {',
        '  x: Pick<User,',
        '    "id">',
        '}',
        `const v = createView<View<{ id: string }>>({ label: '${'c'.repeat(400)}' })`,
      ].join('\n'),
      [
        "import { createView } from '@molecule/api-view'",
        'export default interface View<T extends { id: string }> {',
        '  x: Pick<User,',
        '    "id">',
        '}',
        `const v = createView<View<{ id: string }>>({ label: '${'e'.repeat(400)}' })`,
      ].join('\n'),
      [
        "import { createView } from '@molecule/api-view'",
        'export default',
        'interface View<T extends { id: string }> {',
        '  x: Pick<User,',
        '    "id">',
        '}',
        `const v = createView<View<{ id: string }>>({ label: '${'f'.repeat(400)}' })`,
      ].join('\n'),
      [
        "import { createView } from '@molecule/api-view'",
        'export',
        'default',
        'interface View<T extends { id: string }> {',
        '  x: Pick<User,',
        '    "id">',
        '}',
        `const v = createView<View<{ id: string }>>({ label: '${'g'.repeat(400)}' })`,
      ].join('\n'),
      [
        "import { createView } from '@molecule/api-view'",
        'export default /* doc */',
        'interface View<T extends { id: string }> {',
        '  x: Pick<User,',
        '    "id">',
        '}',
        `const v = createView<View<{ id: string }>>({ label: '${'h'.repeat(400)}' })`,
      ].join('\n'),
      [
        "import { createView } from '@molecule/api-view'",
        'export default /* multi',
        '  line comment */',
        'interface View<T extends { id: string }> {',
        '  x: Pick<User,',
        '    "id">',
        '}',
        `const v = createView<View<{ id: string }>>({ label: '${'i'.repeat(400)}' })`,
      ].join('\n'),
      [
        "import { createView } from '@molecule/api-view'",
        'interface View<',
        '  T extends {',
        '    id: string',
        '  }',
        '> {',
        '  x: Pick<',
        '    User,',
        '    "id"',
        '  >',
        '}',
        `const v = createView<View<{ id: string }>>({ label: '${'d'.repeat(400)}' })`,
      ].join('\n'),
    ]
    for (const sample of constrainedInterfaceSamples) {
      const cutBeforeViewExec = sample.indexOf('const v =') - 1
      expect(trimQuickStart(sample, cutBeforeViewExec)).toBe('')
      expect(trimQuickStart(sample, cutBeforeViewExec, tsValidator)).toBe('')
    }

    // Round-17 LOW: trailing type-only declarations after earlier executable code (including
    // `export default /* doc */\ninterface Item {}`) MUST be stripped before the truncation cut
    // in both CLI (`src/lib/package-search.ts`) and synced MCP (`mcp/src/package-search.ts`).
    const { trimQuickStart: mcpTrimQuickStart } = await import('../../../mcp/src/package-search.js')
    const trailingExportDefaultInterface =
      'run()\nexport default /* doc */\ninterface Item {}\nnext()'
    for (const fn of [trimQuickStart, mcpTrimQuickStart]) {
      const pureTrimmed = fn(trailingExportDefaultInterface, 48)
      expect(pureTrimmed).toBe('run()\n// ... (full example: read_package_doc)')
      expect(pureTrimmed).not.toContain('interface Item')
      const astTrimmed = fn(trailingExportDefaultInterface, 48, tsValidator)
      expect(astTrimmed).toBe('run()\n// ... (full example: read_package_doc)')
      expect(astTrimmed).not.toContain('interface Item')
    }

    expect(
      tsValidator!("import { x } from '@molecule/a'\nnamespace A.B { export type T = string }\n"),
    ).toBe(false)
    expect(
      tsValidator!(
        "import { x } from '@molecule/a'\nnamespace Runtime { export const VERSION = 1 }\n",
      ),
    ).toBe(true)

    // (b) Verify the real `@molecule/api-bond` Quick Start in `registry.json` now parses with 0
    //     TS diagnostics, AND verify `trimQuickStart` + `formatBatchSearchResults` still recover a
    //     0-diagnostic executable prefix (never TS1109) when given a snippet with `{ ... }`!
    const regFull = JSON.parse(readFileSync(join(process.cwd(), 'registry.json'), 'utf8')) as {
      packages: Record<string, { quickStart?: string }>
    }
    const realApiBondQs = regFull.packages['@molecule/api-bond']?.quickStart ?? ''
    expect(realApiBondQs).toContain("bond('email', sendgrid)")
    expect(parseErrors(realApiBondQs)).toBe(0)

    const apiBondQs = [
      "import { bond, get, getLogger, isBonded, require as bondRequire } from '@molecule/api-bond'",
      "import { provider as sendgrid } from '@molecule/api-emails-sendgrid'",
      "import { paymentProvider } from '@molecule/api-payments-stripe'",
      '',
      'interface EmailTransport {',
      '  sendMail(msg: { to: string; subject: string; text: string }): Promise<void>',
      '}',
      'interface PaymentProvider {',
      '  charge(cents: number): Promise<void>',
      '}',
      '',
      '// Wire providers at app startup (singleton or named)',
      "bond('email', sendgrid)",
      "bond('payments', 'stripe', paymentProvider)",
      '',
      '// Resolve anywhere after startup wiring',
      "const email = bondRequire<EmailTransport>('email')",
      'await email.sendMail({ ... })',
      '',
      "if (isBonded('payments')) {",
      "  const stripe = get<PaymentProvider>('payments', 'stripe')",
      '  await stripe.charge(2500)',
      "  getLogger().info('Stripe bonded and charged test invoice cleanly', { ready: Boolean(stripe) })",
      '}',
      '',
      "const auditDetail = 'extra trailing context so all caps up to 900 truncate this fixture cleanly " +
        'x'.repeat(240) +
        "'",
      'getLogger().debug(auditDetail)',
    ].join('\n')
    expect(apiBondQs.length).toBeGreaterThan(950)
    expect(apiBondQs).toContain('await email.sendMail({ ... })')
    for (const cap of [380, 500, 620, 750, 900]) {
      const trimmedBond = trimQuickStart(apiBondQs, cap, tsValidator)
      if (trimmedBond) {
        expect(parseErrors(trimmedBond), `api-bond cap=${cap}`).toBe(0)
        expect(trimmedBond).not.toContain('{ ... }')
        expect(trimmedBond).toContain("bond('email', sendgrid)")
      }
    }

    // Exercise `@molecule/api-bond` inside a real 6,000-char `formatBatchSearchResults` batch
    // sized so step 5a MUST trim `api-bond` directly (targetCap ~650 chars): confirm the
    // truncated `api-bond` output is 0-diagnostic valid TypeScript (never TS1109 `{ ... }`)!
    const bondBatchRaw = new Map<string, Array<Record<string, unknown>>>([
      [
        'bond',
        [
          {
            name: '@molecule/api-bond',
            label: 'Bond',
            description: 'Bond wiring',
            quickStart: apiBondQs,
          },
        ],
      ],
      ...Array.from({ length: 5 }, (_, i): [string, Array<Record<string, unknown>>] => [
        `other-${i}`,
        [
          {
            name: `@molecule/api-other-${i}`,
            label: `Other ${i}`,
            description: `Other ${i}`,
            quickStart: [
              `import { setup_${i} } from '@molecule/api-other-${i}'`,
              `const client_${i} = setup_${i}({ key: '${'k'.repeat(900)}' })`,
            ].join('\n'),
          },
        ],
      ]),
    ])
    let bondValidatorCalls = 0
    const bondBatchOut = formatBatchSearchResults(bondBatchRaw, {
      maxChars: 6_000,
      validateQuickStart: (code) => {
        bondValidatorCalls++
        return tsValidator!(code)
      },
    })
    expect(bondBatchOut.length).toBeLessThanOrEqual(6_000)
    expect(bondValidatorCalls).toBeGreaterThan(0)
    const bondBatchParsed = JSON.parse(bondBatchOut) as {
      bond: Array<{ quickStart?: string }>
    }
    const bondQsOut = bondBatchParsed.bond[0]!.quickStart!
    expect(bondQsOut).toContain('// ... (full example: read_package_doc)')
    expect(bondQsOut).toContain("bond('email', sendgrid)")
    expect(bondQsOut).not.toContain('{ ... }')
    expect(parseErrors(bondQsOut)).toBe(0)
  })

  it('requires a runnable capability invocation in truncated Quick Starts (falling back to quickStartDoc) and shares the 600-char formatter between JSON/MCP and plain CLI search', async () => {
    const regFull = JSON.parse(readFileSync(join(process.cwd(), 'registry.json'), 'utf8')) as {
      packages: Record<string, { quickStart?: string }>
    }
    const staticSiteQs = regFull.packages['@molecule/api-static-site']?.quickStart ?? ''
    expect(staticSiteQs).toContain('buildSite(')

    // 1. When 600-char truncation would drop the primary `buildSite()` call leaving only
    //    `defineSiteHooks` + `resolveSiteConfig` setup helpers, reject the setup-only fragment
    //    and emit a clean quickStartDoc pointer instead.
    const jsonRows = JSON.parse(
      searchResultsJson([
        {
          name: '@molecule/api-static-site',
          stack: 'api',
          category: 'static-site',
          label: 'Static Site',
          description: 'Static site build engine',
          quickStart: staticSiteQs,
        },
      ]),
    ) as Array<{ name: string; quickStart?: string; quickStartDoc?: string }>
    expect(jsonRows[0]?.quickStart).toBeUndefined()
    expect(jsonRows[0]?.quickStartDoc).toBe(
      'read_package_doc({ name: "@molecule/api-static-site", section: "Quick Start" })',
    )

    // When budget accommodates the actual `buildSite()` call (while still truncating trailing
    // statements), keep the runnable Quick Start rather than falling back to quickStartDoc.
    const trailingLogIdx = staticSiteQs.lastIndexOf('\nconsole.log(')
    expect(trailingLogIdx).toBeGreaterThan(600)
    expect(trailingLogIdx).toBeLessThan(staticSiteQs.length)
    const expanded = formatHitQuickStart(
      { name: '@molecule/api-static-site', quickStart: staticSiteQs },
      { maxChars: trailingLogIdx, toolStyle: 'mcp' },
    )
    expect(expanded.quickStart).toContain('buildSite(')
    expect(expanded.quickStart).toContain('// ... (full example: read_package_doc)')
    expect(expanded.quickStartDoc).toBeUndefined()

    // Setup-only truncation of a provider Quick Start (only `setProvider(provider)` left after
    // primary capability calls are cut) also falls back cleanly to `quickStartDoc`.
    const setupOnlyAfterCut = [
      "import { createInvoice, setProvider } from '@molecule/api-accounting'",
      "import { provider } from '@molecule/api-accounting-xero'",
      '',
      'setProvider(provider)',
      `await createInvoice({ memo: "${'m'.repeat(700)}" })`,
    ].join('\n')
    expect(trimQuickStart(setupOnlyAfterCut, 600)).toBe('')

    // Directive-only truncation (`'use client'` before a large component/import block) and
    // wiring-only truncation (`setProvider(...)` whose usage call lives in a later import block
    // or later statement) MUST both be rejected and fall back cleanly to `quickStartDoc`.
    const directiveOnlyAfterCut = [
      "'use client'",
      '',
      "import { RichTextEditor } from '@molecule/app-rich-text-react'",
      '',
      'export function EditorPage() {',
      `  return <RichTextEditor placeholder="${'p'.repeat(700)}" />`,
      '}',
    ].join('\n')
    expect(trimQuickStart(directiveOnlyAfterCut, 600)).toBe('')
    const directiveFormatted = formatHitQuickStart(
      { name: '@molecule/app-rich-text-react', quickStart: directiveOnlyAfterCut },
      { toolStyle: 'mcp' },
    )
    expect(directiveFormatted.quickStart).toBeUndefined()
    expect(directiveFormatted.quickStartDoc).toBe(
      'read_package_doc({ name: "@molecule/app-rich-text-react", section: "Quick Start" })',
    )

    const wiringOnlySplitImport = [
      "import { setProvider } from '@molecule/api-emails'",
      "import { provider } from '@molecule/api-emails-resend'",
      '',
      'setProvider(provider)',
      '',
      "import { sendMail } from '@molecule/api-emails'",
      `await sendMail({ to: 'user@example.com', subject: "${'s'.repeat(700)}" })`,
    ].join('\n')
    expect(trimQuickStart(wiringOnlySplitImport, 600)).toBe('')
    const wiringFormatted = formatHitQuickStart(
      { name: '@molecule/api-emails-resend', quickStart: wiringOnlySplitImport },
      { toolStyle: 'mcp' },
    )
    expect(wiringFormatted.quickStart).toBeUndefined()
    expect(wiringFormatted.quickStartDoc).toBe(
      'read_package_doc({ name: "@molecule/api-emails-resend", section: "Quick Start" })',
    )

    // Regression: directive-only short snippets, aliased setters (`setProvider as setAi`),
    // non-`setProvider` wiring setters (`setClient`, `setNativeProvider`, `setSink`), and
    // `bond(...)` startup wiring before a cut capability call must ALL fall back cleanly.
    expect(trimQuickStart("'use client'")).toBe('')
    expect(trimQuickStart("/* header */\n'use server'; // comment")).toBe('')
    const aliasedSetterOnly = [
      "import { setProvider as setAi } from '@molecule/api-ai'",
      "import { provider as deepseek } from '@molecule/api-ai-deepseek'",
      "import { requireProvider } from '@molecule/api-ai-translation'",
      '',
      'setAi(deepseek)',
      `await requireProvider().translate({ text: "${'t'.repeat(700)}" })`,
    ].join('\n')
    expect(trimQuickStart(aliasedSetterOnly, 600)).toBe('')

    const bondWiringBeforeCapability = [
      "import { bond } from '@molecule/api-bond'",
      "import { requireProvider } from '@molecule/api-ai-agents'",
      "import { provider as agents } from '@molecule/api-ai-agents-llm'",
      '',
      "bond('ai-agents', agents)",
      `await requireProvider().run({ prompt: "${'p'.repeat(700)}" })`,
    ].join('\n')
    expect(trimQuickStart(bondWiringBeforeCapability, 600)).toBe('')

    const setClientWiringOnly = [
      "import { setClient } from '@molecule/api-http'",
      "import { installRelayFetch, provider } from '@molecule/api-http-relay'",
      '',
      'setClient(provider)',
      `installRelayFetch({ url: "https://relay.example.com/${'r'.repeat(700)}" })`,
    ].join('\n')
    expect(trimQuickStart(setClientWiringOnly, 600)).toBe('')

    const setNativeProviderWiringOnly = [
      "import { sendToDevices, setNativeProvider } from '@molecule/api-push-notifications'",
      "import { provider as apns } from '@molecule/api-push-notifications-apns'",
      '',
      "setNativeProvider('apn', apns) // sendToDevices() later",
      `await sendToDevices({ body: "${'b'.repeat(700)}" })`,
    ].join('\n')
    expect(trimQuickStart(setNativeProviderWiringOnly, 600)).toBe('')

    const stringLiteralFakeCall = [
      "import { sendToDevices, setNativeProvider } from '@molecule/api-push-notifications'",
      "import { provider as apns } from '@molecule/api-push-notifications-apns'",
      '',
      "setNativeProvider('apn', apns)",
      'const url = "https://example.com"',
      'const note = "sendToDevices() later"',
      `await sendToDevices({ body: "${'b'.repeat(700)}" })`,
    ].join('\n')
    expect(trimQuickStart(stringLiteralFakeCall, 600)).toBe('')

    // 2. Plain CLI `formatHitQuickStart` (toolStyle: 'cli') and `mlcl search` route through the
    //    same 600-char formatter and emit a CLI docs pointer instead of unbounded raw Quick Starts.
    const cliFormatted = formatHitQuickStart(
      { name: '@molecule/api-static-site', quickStart: staticSiteQs },
      { toolStyle: 'cli' },
    )
    expect(cliFormatted.quickStart).toBeUndefined()
    expect(cliFormatted.quickStartDoc).toContain(
      'docs @molecule/api-static-site --section "Quick Start"',
    )

    const { Config } = await import('@oclif/core')
    const { default: Search } = await import('../../commands/search.js')
    const config = await Config.load(process.cwd())
    const cmd = new Search(['api-static-site', '--limit', '1'], config)
    const lines: string[] = []
    cmd.log = ((msg?: string) => {
      lines.push(msg ?? '')
    }) as typeof cmd.log
    await cmd.run()
    const plainOutput = lines.join('\n')
    expect(plainOutput).toContain('@molecule/api-static-site')
    expect(plainOutput).toContain('docs @molecule/api-static-site --section "Quick Start"')
    expect(plainOutput).not.toContain('defineSiteHooks({')
    expect(plainOutput).not.toContain('\u2014')
  })

  it('Wave 27 P0.4: promoted framework-free static app UI hit keeps exports and Quick Start while hidden packages stay hidden and feed-only stays clean', () => {
    const appFrameworks = {
      react: { dependencies: { react: '19.0.0', 'react-dom': '19.0.0' } },
    }
    const entries = [
      {
        name: '@molecule/api-static-site',
        stack: 'api' as const,
        type: 'core',
        category: 'static-site',
        label: 'Static Site',
        description: 'Static site generator.',
        intentHints: ['static site generator'],
      },
      {
        name: '@molecule/api-static-verify',
        stack: 'api' as const,
        type: 'feature',
        category: 'static-verify',
        label: 'Static Verify',
        description: 'Verify static site HTML.',
        intentHints: ['static site verify'],
      },
      {
        name: '@molecule/api-deploy-target-s3',
        stack: 'api' as const,
        type: 'provider',
        category: 'deploy-target',
        label: 'S3 Deploy',
        description: 'Deploy static site to S3.',
        intentHints: ['static site deploy'],
      },
      {
        name: '@molecule/api-feed-rss',
        stack: 'api' as const,
        type: 'feature',
        category: 'feed-rss',
        label: 'RSS Feed',
        description: 'RSS and Atom feeds for static sites.',
        intentHints: ['rss atom feed'],
      },
      {
        name: '@molecule/static-site-thin',
        stack: 'api' as const,
        selection: 'scaffold-only',
        category: 'static-site',
        label: 'Hidden Static Bundle',
        description: 'Internal scaffold-only static bundle.',
        intentHints: ['static site interactive tabs'],
      },
      {
        name: '@molecule/app-tabs-html',
        stack: 'app' as const,
        type: 'feature',
        category: 'tabs',
        label: 'Accessible HTML Tabs',
        description: 'Framework-free interactive tabs widget for static HTML guides.',
        intentHints: ['interactive guide tabs', 'static html tabs'],
        exports: ['renderTabsHtml', 'tabsScript'],
        quickStart:
          "import { renderTabsHtml } from '@molecule/app-tabs-html'\nconst out = renderTabsHtml([{ id: 'a', label: 'Intro', body: '<p>Hi</p>' }])",
      },
    ]

    const found = searchPackages(entries, 'static site build interactive guide tabs', {
      appFrameworks,
      limit: 4,
    })
    const tabs = found.find((h) => h.name === '@molecule/app-tabs-html')
    expect(tabs).toBeDefined()
    expect(tabs?.exports).toContain('renderTabsHtml')
    expect(tabs?.quickStart).toContain('renderTabsHtml')
    expect(found.some((h) => h.name === '@molecule/static-site-thin')).toBe(false)

    const feedOnly = searchPackages(entries, 'static site rss atom feed', {
      appFrameworks,
      limit: 4,
    })
    expect(feedOnly.some((h) => h.name === '@molecule/app-tabs-html')).toBe(false)
  })

  it('Wave 34 P0.6: preserves one concise batch-install peer-closure instruction in formatBatchSearchResults (including tight budgets) without altering query-keyed schema', () => {
    expect(BATCH_SEARCH_INSTALL_GUIDANCE).toContain('add_package')
    expect(BATCH_SEARCH_INSTALL_GUIDANCE).toContain('legacy-peer-deps=true')
    expect(BATCH_SEARCH_INSTALL_GUIDANCE).toContain('without bond injection')
    expect(BATCH_SEARCH_INSTALL_GUIDANCE).toContain('scaffold_project.packages')
    expect(BATCH_SEARCH_INSTALL_GUIDANCE).not.toContain('\u2014')

    const rawMap = new Map<string, Array<Record<string, unknown>>>([
      [
        'markdown',
        [
          {
            name: '@molecule/app-markdown-marked',
            label: 'Marked Markdown',
            description: 'Markdown renderer for static sites.',
            exports: ['renderMarkdown', 'createProvider'],
            quickStart:
              "import { renderMarkdown } from '@molecule/app-markdown-marked'\nrenderMarkdown('# Hi')",
          },
          {
            name: '@molecule/api-content-markdown',
            label: 'Content Markdown',
            description: 'Parse markdown content files.',
          },
        ],
      ],
      [
        'rss feed',
        [
          {
            name: '@molecule/api-feed-rss',
            label: 'RSS Feed',
            description: 'Generate RSS and Atom feeds.',
            exports: ['generateRssFeed', 'generateAtomFeed'],
            quickStart:
              "import { generateRssFeed } from '@molecule/api-feed-rss'\ngenerateRssFeed({ title: 'Site', items: [] })",
          },
        ],
      ],
    ])

    // 1. Standard batch preserves top-level query keys and attaches install guidance exactly once.
    const normalOut = formatBatchSearchResults(rawMap)
    expect(normalOut).not.toContain('\u2014')
    const normalParsed = JSON.parse(normalOut) as Record<string, Array<Record<string, unknown>>>
    expect(Object.keys(normalParsed)).toEqual(['markdown', 'rss feed'])
    const installHits = Object.values(normalParsed)
      .flat()
      .filter((h) => typeof h.install === 'string')
    expect(installHits).toHaveLength(1)
    expect(installHits[0]!.install).toContain('add_package')
    expect(installHits[0]!.install).toContain('legacy-peer-deps=true')
    expect(installHits[0]!.install).toContain('scaffold_project.packages')

    // 2. Tight budget (700 chars) compacts install guidance instead of dropping peer-closure rules.
    const tightOut = formatBatchSearchResults(rawMap, { maxChars: 700 })
    expect(tightOut.length).toBeLessThanOrEqual(700)
    expect(tightOut).toContain('add_package')
    expect(tightOut).toContain('legacy-peer-deps=true')
    expect(tightOut).toContain('scaffold_project.packages')
    expect(tightOut).not.toContain('\u2014')
  })
})
