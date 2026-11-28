import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { checkScaffoldScripts } from '../../../scripts/scaffold-workspace-checks.mjs'
import { unitRunWithoutTests } from '../check.js'

const fixtures: string[] = []

afterEach(() => {
  for (const dir of fixtures.splice(0)) rmSync(dir, { recursive: true, force: true })
})

/** An installed workspace with short, runnable npm scripts. */
function workspace(overrides: Record<string, string | undefined> = {}): string {
  const dir = mkdtempSync(join(tmpdir(), 'mlcl-scaffold-scripts-'))
  fixtures.push(dir)
  const scripts = {
    typecheck: 'true',
    lint: 'eslint src/',
    'format:check': 'true',
    test: 'true',
    build: 'true',
    ...overrides,
  }
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ scripts }))
  writeFileSync(join(dir, 'eslint.config.mjs'), 'export default [{ files: ["**/*.ts"] }]\n')
  mkdirSync(join(dir, 'src'))
  writeFileSync(join(dir, 'src', 'read.ts'), 'export {}\n')
  const eslint = dirname(createRequire(import.meta.url).resolve('eslint/package.json'))
  mkdirSync(join(dir, 'node_modules', '.bin'), { recursive: true })
  symlinkSync(join(eslint, 'bin', 'eslint.js'), join(dir, 'node_modules', '.bin', 'eslint'))
  return dir
}

describe('the framework scaffold gate runs each required script', () => {
  it.each(['lint', 'test', 'typecheck', 'format:check', 'build'])(
    'fails if the scaffold omits %s',
    (step) => {
      const results = checkScaffoldScripts(
        workspace({ [step]: undefined }),
        false,
        unitRunWithoutTests,
      )
      expect(results).toContainEqual(expect.objectContaining({ step, ok: false }))
    },
  )

  it.each([
    ["echo 'No test files found, exiting with code 0'", 'test (0 unit tests)', true],
    ["echo 'No test files found, exiting with code 1' >&2; exit 1", 'test', false],
    ["echo 'No test files found, exiting with code 0'; exit 2", 'test', false],
    ["echo ' Tests  1 skipped (1)'", 'test', false],
    ["echo ' Tests  1 passed (1)'", 'test', true],
  ])('checks test script %s', (test, step, ok) => {
    const results = checkScaffoldScripts(workspace({ test }), false, unitRunWithoutTests)
    expect(results).toContainEqual(expect.objectContaining({ step, ok }))
  })

  it('omits the test script when explicitly requested', () => {
    const results = checkScaffoldScripts(workspace({ test: 'false' }), true, unitRunWithoutTests)
    expect(results.every(({ ok }) => ok)).toBe(true)
    expect(results.map(({ step }) => step)).not.toContain('test')
  })

  it('fails when a passing workspace lint script leaves a source file unread', () => {
    const dir = workspace()
    writeFileSync(join(dir, 'src', 'unread.ts'), 'export {}\n')
    writeFileSync(
      join(dir, 'eslint.config.mjs'),
      'export default [{ ignores: ["src/unread.ts"] }, { files: ["**/*.ts"] }]\n',
    )
    const results = checkScaffoldScripts(dir, false, unitRunWithoutTests)
    expect(results).toContainEqual(expect.objectContaining({ step: 'lint', ok: true }))
    expect(results).toContainEqual(
      expect.objectContaining({
        step: 'lint-coverage',
        ok: false,
        output: expect.stringContaining('src/unread.ts'),
      }),
    )
  })
})
