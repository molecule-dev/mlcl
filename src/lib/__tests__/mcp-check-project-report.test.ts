// @vitest-environment node
/**
 * `check_project` promises that the check's report reaches the client whatever
 * the CLI answered: `mlcl check --json` prints the report on STDOUT (and exits
 * 0 even when a step failed), while a CLI that cannot get that far — a usage
 * error, a crash, a project with no `check` script — exits non-zero and `runCli`
 * surfaces that text instead. Either way the text IS the answer.
 *
 * That promise broke twice over. With no `{`/`[` in the text at all,
 * `parseJsonOut` sliced the LAST character and `JSON.parse`d it, so the handler
 * threw a bare `SyntaxError` and the `parsed ? … : out` fallback the code
 * documents could never run. And with JSON that is NOT the report — a wrapper's
 * notice line (`{"notice":"index refreshed"}`, the shape the sibling env tools'
 * own suite pins as realistic), a shim's error envelope — the parse SUCCEEDED,
 * `parsed.results` was `undefined`, and the client received literally
 * `FAILED\nundefined`: no step, no error, and no trace of what the CLI said.
 *
 * These tests drive the REAL stdio server through the REAL protocol layer (a
 * linked in-memory transport) with a stand-in `mlcl` on `$MOLECULE_MCP_CLI`, so
 * what the client receives is the one thing under test.
 *
 * @module
 */
import { chmodSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'

/** The `molecule-mcp` package — its own node_modules holds the MCP SDK + execa. */
const MCP_DIR = join(import.meta.dirname, '..', '..', '..', 'mcp')
const SDK_ESM = join(MCP_DIR, 'node_modules', '@modelcontextprotocol', 'sdk', 'dist', 'esm')
const DEPS_MARKER = join(MCP_DIR, 'node_modules', 'execa', 'package.json')

interface ToolResult {
  isError?: boolean
  content?: Array<{ type: string; text?: string }>
}

/** Every text block of a tool's answer, joined — the client-visible message. */
const textOf = (result: ToolResult): string =>
  (result.content ?? [])
    .map((block) => block.text ?? '')
    .join('\n')
    .trim()

const PLAIN_FAILURE = 'mlcl check could not start: no scripts in package.json'

/** Every stand-in CLI root this file created — one per {@link connect} call. */
const dirs: string[] = []

afterAll(() => {
  delete process.env.MOLECULE_MCP_CLI
  delete process.env.DO_NOT_TRACK
  for (const created of dirs.splice(0)) rmSync(created, { recursive: true, force: true })
})

afterEach(() => {
  vi.resetModules()
})

/** Skip out loud in the one environment this suite cannot run in. */
function skipped(ctx: { skip: () => void }): boolean {
  if (existsSync(DEPS_MARKER)) return false
  console.warn(
    `[mcp-check-project] ${MCP_DIR}/node_modules is not installed — SKIPPING. ` +
      'Install mcp’s deps (cd mcp && npm install) so the suite runs.',
  )
  ctx.skip()
  return true
}

/**
 * A stand-in CLI whose stdout is `stdout`, exiting with `exitCode`.
 *
 * `MOLECULE_MCP_CLI` is read at module load, so each case gets its own server
 * instance ({@link connect} re-imports the module after setting the override).
 *
 * @param stdout - What the stand-in writes to stdout.
 * @param exitCode - The exit code it finishes with.
 * @returns The stand-in script's path.
 */
function fakeCli(stdout: string, exitCode: number): string {
  const dir = mkdtempSync(join(tmpdir(), 'mlcl-mcp-check-project-'))
  dirs.push(dir)
  const script = join(dir, 'fake-mlcl.mjs')
  writeFileSync(
    script,
    '#!/usr/bin/env node\n' +
      `process.stdout.write(${JSON.stringify(stdout)})\n` +
      `process.exit(${exitCode})\n`,
  )
  chmodSync(script, 0o755)
  return script
}

/** Start the real stdio server behind a stand-in CLI and return a `callTool`. */
async function connect(
  cli: string,
): Promise<{ callTool: (name: string, args?: Record<string, unknown>) => Promise<ToolResult> }> {
  process.env.DO_NOT_TRACK = '1'
  process.env.MOLECULE_MCP_CLI = cli
  vi.resetModules()

  const { moleculeServer } = await import('../../../mcp/src/server.js')
  const { Client } = await import(join(SDK_ESM, 'client', 'index.js'))
  const { InMemoryTransport } = await import(join(SDK_ESM, 'inMemory.js'))

  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
  await moleculeServer.connect(serverTransport)
  const client = new Client({ name: 'check-project-test', version: '0.0.0' })
  await client.connect(clientTransport)
  return {
    callTool: (name, args = {}) =>
      client.callTool({ name, arguments: args }) as Promise<ToolResult>,
  }
}

/** A `mlcl check --json` report, as the CLI prints it (stdout, exit 0). */
const report = (ok: boolean, results: unknown[]): string =>
  `${JSON.stringify({ ok, results }, null, 2)}\n`

describe('check_project — the CLI’s answer is the report, whatever shape it takes', () => {
  it('hands the CLI’s plain-text failure to the client instead of a SyntaxError', async (ctx) => {
    if (skipped(ctx)) return
    const { callTool } = await connect(fakeCli(`${PLAIN_FAILURE}\n`, 1))

    const result = await callTool('check_project', { directory: tmpdir() })

    // The failure text reaches the client…
    expect(textOf(result)).toContain(PLAIN_FAILURE)
    // …and never as a JSON parse error (the pre-fix shape: the handler threw
    // out of `parseJsonOut` and the SDK reported the SyntaxError instead).
    expect(textOf(result)).not.toMatch(/Unexpected token|not valid JSON|SyntaxError/)
    expect(result.isError).toBeFalsy()
  })

  it('a JSON answer that is NOT the report is the CLI’s text, never "FAILED undefined"', async (ctx) => {
    if (skipped(ctx)) return
    // A valid JSON document with no `ok`/`results` pair — a wrapper's notice
    // line, a shim's error envelope. `parseJsonOut` is an `as T` CAST, so it
    // came back as the report and the client read `FAILED\nundefined`: the
    // reason the run failed was dropped in favour of the word "undefined".
    const notice = '{"notice":"index refreshed before checking"}'
    const { callTool } = await connect(fakeCli(`${notice}\n`, 1))

    const result = await callTool('check_project', { directory: tmpdir() })

    expect(textOf(result), 'the CLI’s own words must survive').toContain('index refreshed')
    expect(
      textOf(result),
      'an answer that is not the report must not be rendered as one',
    ).not.toContain('undefined')
  })

  it('reports a FAILED check from the --json answer, which the CLI prints on stdout and exits 0 for', async (ctx) => {
    if (skipped(ctx)) return
    // The real shape of a failed step: the report is on stdout and the CLI
    // exits 0, so no throw ever carries it — reading it out of the output is
    // what keeps a failed check visible to the client.
    const results = [
      { kind: 'typecheck', status: 'failed', errors: ['TS2307: cannot find module'] },
    ]
    const { callTool } = await connect(fakeCli(report(false, results), 0))

    const text = textOf(await callTool('check_project', { directory: tmpdir() }))

    expect(text, 'a failed check must be reported as FAILED').toContain('FAILED')
    expect(text, 'the failing step must ride the report').toContain('typecheck')
  })

  it('reports a PASSED check (the positive twin)', async (ctx) => {
    if (skipped(ctx)) return
    const { callTool } = await connect(
      fakeCli(report(true, [{ kind: 'build', status: 'passed' }]), 0),
    )

    const text = textOf(await callTool('check_project', { directory: tmpdir() }))

    expect(text).toContain('PASSED')
    expect(text).toContain('build')
    expect(text).not.toContain('"warnings"')
  })

  it('preserves buildWarnings on passing lint/build steps so callers never grep check logs', async (ctx) => {
    if (skipped(ctx)) return
    const warning =
      'src/pages/Home.tsx:3:1 warning Run autofix to sort these imports! (simple-import-sort/imports)'
    const { callTool } = await connect(
      fakeCli(
        report(true, [
          {
            name: 'lint (app)',
            status: 'passed',
            durationMs: 420,
            summary: '1 problem (0 errors, 1 warning)',
            buildWarnings: [warning],
          },
          {
            name: 'build (app)',
            status: 'passed',
            durationMs: 810,
            buildWarnings: [],
          },
        ]),
        0,
      ),
    )

    const text = textOf(await callTool('check_project', { directory: tmpdir() }))
    expect(text).toContain('PASSED')
    const [, json] = text.split('\n')
    const items = JSON.parse(json) as Array<Record<string, unknown>>
    expect(items[0]).toMatchObject({
      name: 'lint (app)',
      status: 'passed',
      summary: '1 problem (0 errors, 1 warning)',
      warnings: [warning],
    })
    expect(items[1]).not.toHaveProperty('warnings')
  })

  it('compacts skipped steps and omits redundant logPath when every error is already inline', async (ctx) => {
    if (skipped(ctx)) return
    const { callTool } = await connect(
      fakeCli(
        report(false, [
          {
            kind: 'lint',
            name: 'lint (app)',
            status: 'failed',
            durationMs: 300,
            errors: ['src/App.tsx:1: Bad import (simple-import-sort/imports)'],
            errorTotal: 1,
            logPath: '/tmp/proj/node_modules/.cache/mlcl-check/lint-app.log',
          },
          {
            kind: 'e2e',
            name: 'e2e',
            status: 'skipped',
            durationMs: 0,
            errors: [],
            errorTotal: 0,
            reason: 'no playwright.config.* and no e2e script',
            logPath: '',
          },
        ]),
        0,
      ),
    )

    const text = textOf(await callTool('check_project', { directory: tmpdir() }))
    const [, json] = text.split('\n')
    const items = JSON.parse(json) as Array<Record<string, unknown>>
    expect(items[0]).not.toHaveProperty('logPath')
    expect(items[1]).toEqual({
      name: 'e2e',
      status: 'skipped',
      reason: 'no playwright.config.* and no e2e script',
    })
  })

  it('Wave 22: surfaces compact rerun recommendations on FAILED checks (and omits them on PASSED checks)', async (ctx) => {
    if (skipped(ctx)) return
    const { callTool } = await connect(
      fakeCli(
        report(false, [
          { kind: 'typecheck', name: 'typecheck (app)', status: 'passed', durationMs: 800 },
          {
            kind: 'lint',
            name: 'lint (app)',
            status: 'failed',
            durationMs: 300,
            errors: ['README.md missing Production section'],
            errorTotal: 1,
          },
          { kind: 'build', name: 'build (app)', status: 'passed', durationMs: 1200 },
          { kind: 'unit', name: 'unit (app)', status: 'passed', durationMs: 900 },
        ]),
        0,
      ),
    )

    const text = textOf(await callTool('check_project', { directory: tmpdir() }))
    const lines = text.split('\n')
    expect(lines[0]).toBe('FAILED')
    // Line 1 remains valid compact JSON array for structured callers.
    expect(() => JSON.parse(lines[1]!)).not.toThrow()
    // Trailing compact rerun recommendation names only the failed step with fix: true and notes invalidation.
    expect(lines[2]).toContain('check_project({ steps: "lint", fix: true })')
    expect(lines[2]).toContain('typecheck,build,unit')
    expect(lines[2]).not.toContain('\u2014')

    // Honors explicit CLI `rerunSteps` when present and omits `fix: true` when lint did not fail.
    const { callTool: callWithRerunSteps } = await connect(
      fakeCli(
        JSON.stringify({
          ok: false,
          results: [
            {
              kind: 'typecheck',
              name: 'typecheck (api)',
              status: 'failed',
              errors: ['TS2322'],
              errorTotal: 1,
            },
            { kind: 'lint', name: 'lint (api)', status: 'passed' },
            {
              kind: 'unit',
              name: 'unit (api)',
              status: 'failed',
              errors: ['AssertionError'],
              errorTotal: 1,
            },
          ],
          rerunSteps: ['typecheck', 'unit'],
        }) + '\n',
        0,
      ),
    )
    const rerunLines = textOf(
      await callWithRerunSteps('check_project', { directory: tmpdir() }),
    ).split('\n')
    expect(rerunLines[2]).toContain('check_project({ steps: "typecheck,unit" })')
    expect(rerunLines[2]).not.toContain('fix: true')
    expect(rerunLines[2]).not.toContain('\u2014')

    // PASSED checks never emit a rerun recommendation.
    const { callTool: callPassed } = await connect(
      fakeCli(report(true, [{ kind: 'lint', name: 'lint', status: 'passed' }]), 0),
    )
    const passText = textOf(await callPassed('check_project', { directory: tmpdir() }))
    expect(passText).toContain('PASSED')
    expect(passText).not.toContain('Rerun')
  })
})

describe('check_project — the serve step', () => {
  /** A stand-in CLI that answers with the arguments it was given, as text that is not a report. */
  function echoCli(): string {
    const dir = mkdtempSync(join(tmpdir(), 'mlcl-mcp-check-serve-'))
    dirs.push(dir)
    const script = join(dir, 'echo-mlcl.mjs')
    writeFileSync(
      script,
      '#!/usr/bin/env node\nprocess.stdout.write(JSON.stringify(process.argv.slice(2)) + "\\n")\n',
    )
    chmodSync(script, 0o755)
    return script
  }

  it('passes ready, run and start to mlcl check (OLD MUSTFAIL: the tool dropped them)', async (ctx) => {
    if (skipped(ctx)) return
    const { callTool } = await connect(echoCli())

    const text = textOf(
      await callTool('check_project', {
        directory: tmpdir(),
        steps: 'serve',
        ready: 'http://localhost:3000/health',
        run: 'curl -fsS http://localhost:3000/api/items',
        start: 'dev',
      }),
    )

    expect(JSON.parse(text)).toEqual([
      'check',
      '--steps',
      'serve',
      '--ready',
      'http://localhost:3000/health',
      '--run',
      'curl -fsS http://localhost:3000/api/items',
      '--start',
      'dev',
      '--json',
    ])
  })

  it('passes --fix to mlcl check when fix is true', async (ctx) => {
    if (skipped(ctx)) return
    const { callTool } = await connect(echoCli())

    const text = textOf(
      await callTool('check_project', { directory: tmpdir(), steps: 'lint', fix: true }),
    )

    expect(JSON.parse(text)).toEqual(['check', '--steps', 'lint', '--fix', '--json'])
  })

  it('counterexample: a check without serve passes none of them', async (ctx) => {
    if (skipped(ctx)) return
    const { callTool } = await connect(echoCli())

    const text = textOf(await callTool('check_project', { directory: tmpdir() }))

    expect(JSON.parse(text)).toEqual(['check', '--json'])
  })

  it('Wave 26 P1.4: supports check_project({ steps: "preflight-browser" }) with optional fix and emits rerun hint on failure', async (ctx) => {
    if (skipped(ctx)) return
    const { callTool } = await connect(echoCli())

    const forwarded = textOf(
      await callTool('check_project', {
        directory: tmpdir(),
        steps: 'preflight-browser',
        fix: true,
      }),
    )
    expect(JSON.parse(forwarded)).toEqual([
      'check',
      '--steps',
      'preflight-browser',
      '--fix',
      '--json',
    ])

    const { callTool: callFail } = await connect(
      fakeCli(
        JSON.stringify({
          ok: false,
          results: [
            {
              kind: 'preflight-browser',
              name: 'preflight-browser',
              status: 'failed',
              durationMs: 42,
              errors: [
                "Playwright chromium cannot launch due to missing Linux shared libraries (libnspr4.so). Run `bash -o pipefail -c 'npx --no-install playwright install-deps chromium 2>&1 | tail -n 20'`.",
              ],
              errorTotal: 1,
              logPath: '/tmp/preflight-browser.log',
            },
          ],
        }),
      ),
    )
    const report = textOf(
      await callFail('check_project', { directory: tmpdir(), steps: 'preflight-browser' }),
    )
    const reportCore = report.split('\n').slice(0, 3).join('\n')
    expect(reportCore).toContain('FAILED')
    expect(reportCore).toContain('libnspr4.so')
    expect(reportCore).toContain('check_project({ steps: "preflight-browser" })')
    expect(reportCore).not.toContain('\u2014')
  })

  it('Wave 27 P1.3: preserves project-pinned setup guidance and fixCommand when preflight-browser skips due to absent Playwright, and reports remote preview skips cleanly', async (ctx) => {
    if (skipped(ctx)) return
    const { callTool: callAbsent } = await connect(
      fakeCli(
        JSON.stringify({
          ok: true,
          results: [
            {
              kind: 'preflight-browser',
              name: 'preflight-browser',
              status: 'skipped',
              durationMs: 3,
              errors: [],
              errorTotal: 0,
              reason:
                'Playwright (@playwright/test) is not installed in this project (preflight cannot supply a missing npm package). Pin Playwright to this project with `npm install -D @playwright/test`, then run check_project({ steps: "preflight-browser" }).',
              fixCommand: 'npm install -D @playwright/test',
              logPath: '/tmp/preflight-browser.log',
            },
          ],
        }),
        0,
      ),
    )

    const absentText = textOf(
      await callAbsent('check_project', { directory: tmpdir(), steps: 'preflight-browser' }),
    )
    const [statusLine, jsonLine] = absentText.split('\n')
    expect(statusLine).toBe('PASSED')
    const parsed = JSON.parse(jsonLine!) as Array<{
      name?: string
      status?: string
      reason?: string
      fixCommand?: string
    }>
    expect(parsed[0]).toEqual({
      name: 'preflight-browser',
      status: 'skipped',
      reason:
        'Playwright (@playwright/test) is not installed in this project (preflight cannot supply a missing npm package). Pin Playwright to this project with `npm install -D @playwright/test`, then run check_project({ steps: "preflight-browser" }).',
      fixCommand: 'npm install -D @playwright/test',
    })
    expect(`${statusLine}\n${jsonLine}`).not.toContain('\u2014')

    const { callTool: callRemote } = await connect(
      fakeCli(
        JSON.stringify({
          ok: true,
          results: [
            {
              kind: 'preflight-browser',
              name: 'preflight-browser',
              status: 'skipped',
              durationMs: 1,
              errors: [],
              errorTotal: 0,
              reason: 'remote browser endpoint configured (local browser preflight skipped)',
              logPath: '/tmp/preflight-browser.log',
            },
          ],
        }),
        0,
      ),
    )
    const remoteText = textOf(
      await callRemote('check_project', { directory: tmpdir(), steps: 'preflight-browser' }),
    )
    const remoteCore = remoteText.split('\n').slice(0, 2).join('\n')
    expect(remoteCore).toContain('remote browser endpoint configured')
    expect(remoteCore).not.toContain('fixCommand')
    expect(remoteCore).not.toContain('\u2014')
  })

  it('Wave 28 L4: forwards --smoke and --no-cache, preserves reused step metadata, and includes deferred steps in rerun hints', async (ctx) => {
    if (skipped(ctx)) return
    const { callTool } = await connect(echoCli())

    const forwarded = textOf(
      await callTool('check_project', {
        directory: tmpdir(),
        steps: 'typecheck,lint,build,unit',
        smoke: true,
        no_cache: true,
      }),
    )
    expect(JSON.parse(forwarded)).toEqual([
      'check',
      '--steps',
      'typecheck,lint,build,unit',
      '--smoke',
      '--no-cache',
      '--json',
    ])

    const { callTool: callReused } = await connect(
      fakeCli(
        report(true, [
          {
            kind: 'typecheck',
            name: 'typecheck (app)',
            status: 'passed',
            durationMs: 0,
            reused: true,
            reuseReason: 'unchanged workspace inputs',
          },
          {
            kind: 'build',
            name: 'build (app)',
            status: 'passed',
            durationMs: 0,
            reused: true,
            reuseReason: 'unchanged workspace inputs',
          },
        ]),
        0,
      ),
    )
    const reusedText = textOf(await callReused('check_project', { directory: tmpdir() }))
    const [reusedStatus, reusedJson] = reusedText.split('\n')
    expect(reusedStatus).toBe('PASSED')
    const reusedItems = JSON.parse(reusedJson!) as Array<Record<string, unknown>>
    expect(reusedItems[0]).toMatchObject({
      name: 'typecheck (app)',
      status: 'passed',
      durationMs: 0,
      reused: true,
      reuseReason: 'unchanged workspace inputs',
    })

    const { callTool: callDeferred } = await connect(
      fakeCli(
        report(false, [
          { kind: 'typecheck', name: 'typecheck (app)', status: 'passed', durationMs: 250 },
          {
            kind: 'lint',
            name: 'lint (app)',
            status: 'failed',
            durationMs: 120,
            errors: ['README.md documents sandbox-only port 5173'],
            errorTotal: 1,
          },
          {
            kind: 'build',
            name: 'build (app)',
            status: 'skipped',
            durationMs: 0,
            reason:
              'deferred: early static quality checks failed (fix quality errors before running build/tests)',
          },
          {
            kind: 'unit',
            name: 'unit (app)',
            status: 'skipped',
            durationMs: 0,
            reason:
              'deferred: early static quality checks failed (fix quality errors before running build/tests)',
          },
        ]),
        0,
      ),
    )
    const deferredText = textOf(await callDeferred('check_project', { directory: tmpdir() }))
    const deferredLines = deferredText.split('\n')
    expect(deferredLines[0]).toBe('FAILED')
    expect(deferredLines[2]).toContain('check_project({ steps: "lint,build,unit", fix: true })')
    expect(deferredLines[2]).not.toContain('\u2014')
  })

  it('Wave 35 B1: consumes step.staticDiagnostics directly, parses legacy Molecule static quality [rule-id] lines without collapsing under [lint], deduplicates (ruleId, file, line), and keeps unknown diagnostics distinct by normalized message', async (ctx) => {
    if (skipped(ctx)) return

    // 1. Structured staticDiagnostics + overlapping legacy errors: distinct rules stay distinct,
    //    distinct remediations under one rule stay distinct, and identical (ruleId, file, line) dedupes!
    const { callTool: callStructured } = await connect(
      fakeCli(
        report(false, [
          {
            kind: 'lint',
            name: 'lint (app)',
            status: 'failed',
            durationMs: 180,
            errors: [
              'app/src/pages/Home.tsx:42: Molecule static quality [query-error-handling]: `tags` can fail independently. Show an inline error with a retry calling `tags.refetch`.',
              'app/src/App.tsx:1: Molecule static quality [domain-page-coverage]: Only 1 of 4 custom domain pages covered.',
            ],
            errorTotal: 2,
            staticDiagnostics: [
              {
                ruleId: 'query-error-handling',
                file: 'app/src/pages/Home.tsx',
                line: 42,
                message:
                  '`tags` can fail independently. Show an inline error with a retry calling `tags.refetch`.',
                remediationKey: 'query-error-handling:tags',
              },
              {
                // Duplicate (ruleId, file, line) in staticDiagnostics must deduplicate cleanly.
                ruleId: 'query-error-handling',
                file: 'app/src/pages/Home.tsx',
                line: 42,
                message:
                  '`tags` can fail independently. Show an inline error with a retry calling `tags.refetch`.',
                remediationKey: 'query-error-handling:tags',
              },
              {
                // Same ruleId, distinct remediationKey must NOT collapse onto `tags`.
                ruleId: 'query-error-handling',
                file: 'app/src/pages/Home.tsx',
                line: 67,
                message:
                  '`categories` can fail independently. Show an inline error with a retry calling `categories.refetch`.',
                remediationKey: 'query-error-handling:categories',
              },
              {
                ruleId: 'domain-page-coverage',
                file: 'app/src/App.tsx',
                line: 1,
                message: 'Only 1 of 4 custom domain pages covered.',
                remediationKey: 'domain-page-coverage',
              },
            ],
          },
        ]),
        0,
      ),
    )

    const structuredText = textOf(await callStructured('check_project', { directory: tmpdir() }))
    expect(structuredText).not.toContain('\u2014')
    const [statusLine, jsonLine] = structuredText.split('\n')
    expect(statusLine).toBe('FAILED')
    const steps = JSON.parse(jsonLine!) as Array<{
      groupedByRule?: Array<{
        rule: string
        remediationKey?: string
        count: number
        message: string
        locations: Array<{ file?: string; line?: number }>
      }>
    }>
    const groups = steps[0]?.groupedByRule ?? []
    expect(groups).toHaveLength(3)
    expect(groups.map((g) => g.rule)).toEqual([
      'query-error-handling',
      'query-error-handling',
      'domain-page-coverage',
    ])
    expect(groups[0]?.remediationKey).toBe('query-error-handling:tags')
    expect(groups[0]?.count).toBe(1)
    expect(groups[0]?.locations).toEqual([{ file: 'app/src/pages/Home.tsx', line: 42 }])
    expect(groups[1]?.remediationKey).toBe('query-error-handling:categories')
    expect(groups[1]?.count).toBe(1)
    expect(groups[2]?.rule).toBe('domain-page-coverage')
    expect(groups[2]?.count).toBe(1)
    expect(structuredText).toContain('- [query-error-handling]: `tags` can fail independently')
    expect(structuredText).toContain(
      '- [query-error-handling]: `categories` can fail independently',
    )
    expect(structuredText).toContain(
      '- [domain-page-coverage]: Only 1 of 4 custom domain pages covered.',
    )
    expect(structuredText).not.toContain('- [lint]')

    // 2. Legacy CLI without staticDiagnostics: parses `file:line: Molecule static quality [rule-id]: message`
    //    AND keeps distinct untagged unknown diagnostics separate by normalized message!
    const { callTool: callLegacy } = await connect(
      fakeCli(
        report(false, [
          {
            kind: 'lint',
            name: 'lint (app)',
            status: 'failed',
            durationMs: 140,
            errors: [
              'app/src/pages/Home.tsx:42: Molecule static quality [query-error-handling]: `tags` can fail independently.',
              'app/src/pages/Home.tsx:42: Molecule static quality [query-error-handling]: `tags` can fail independently.',
              'app/src/App.tsx:1: Molecule static quality [domain-page-coverage]: Missing routes: /settings, /tags.',
              'app/src/pages/Feed.tsx:18: Custom legacy warning alpha.',
              'app/src/pages/Detail.tsx:9: Custom legacy warning beta.',
            ],
            errorTotal: 5,
          },
        ]),
        0,
      ),
    )

    const legacyText = textOf(await callLegacy('check_project', { directory: tmpdir() }))
    expect(legacyText).not.toContain('\u2014')
    const [, legacyJson] = legacyText.split('\n')
    const legacySteps = JSON.parse(legacyJson!) as Array<{
      groupedByRule?: Array<{ rule: string; count: number; message: string }>
    }>
    const legacyGroups = legacySteps[0]?.groupedByRule ?? []
    expect(legacyGroups).toHaveLength(4)
    expect(legacyGroups[0]).toMatchObject({ rule: 'query-error-handling', count: 1 })
    expect(legacyGroups[1]).toMatchObject({ rule: 'domain-page-coverage', count: 1 })
    expect(legacyGroups[2]?.message).toContain('Custom legacy warning alpha.')
    expect(legacyGroups[3]?.message).toContain('Custom legacy warning beta.')
    expect(legacyText).toContain('- [query-error-handling]:')
    expect(legacyText).toContain('- [domain-page-coverage]:')
    expect(legacyText).toContain('Custom legacy warning alpha.')
    expect(legacyText).toContain('Custom legacy warning beta.')
  })
})
