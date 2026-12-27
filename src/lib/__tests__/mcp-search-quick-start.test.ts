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
  EXPORTS_HITS,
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

  it('includes compact exports and Quick Start on top hits and sibling-category providers while keeping lower unrelated hits compact', () => {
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
    // Top 2 + 3rd sibling sharing rank-0 category get quickStart & exports; unrelated ranks 4..8 stay compact.
    expect(found.map((h) => Boolean(h.quickStart))).toEqual([
      true,
      true,
      true,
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

    // Preserve complete runnable Quick Starts over 1,100 chars and up to 2,400 chars unbroken.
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
    expect(longRunnable.length).toBeLessThanOrEqual(2_400)
    expect(trimQuickStart(longRunnable)).toBe(longRunnable)
    expect(trimQuickStart(longRunnable)).not.toContain('read_package_doc')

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

    // Every trimmed Quick Start in registry.json that originally parsed as valid TSX must stay valid TSX,
    // and every registry Quick Start between 1,100 and 2,400 chars stays 100% intact.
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
    const broken: string[] = []
    let preservedOver1100 = 0
    for (const [name, entry] of Object.entries(registry.packages ?? {})) {
      const raw = entry.quickStart?.trim()
      if (!raw || raw.length <= 1_100) continue
      if (raw.length <= 2_400) {
        expect(trimQuickStart(raw), name).toBe(raw)
        preservedOver1100++
        continue
      }
      if (parseErrors(raw) > 0) continue
      const trimmed = trimQuickStart(raw)
      if (!trimmed) continue
      if (parseErrors(trimmed) > 0) broken.push(name)
    }
    expect(preservedOver1100).toBeGreaterThan(50)
    expect(broken).toEqual([])
  })
})
