import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { discoverPackages, planCheckSteps } from '../check.js'
import {
  changeSwiftBonds,
  swiftAppDirectory,
  swiftPackages,
  writeSwiftBonds,
} from '../swift-bonds.js'

describe('Swift app wiring', () => {
  let root: string, app: string, source: string
  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'mlcl-swift-'))
    app = join(root, 'app')
    source = join(app, 'Sources/AppModel/Bonds.swift')
    await writeSwiftBonds(app, [])
    await writeFile(join(app, 'Package.swift'), '')
  })
  afterEach(async () => {
    await rm(root, { force: true, recursive: true })
  })
  it('selects one provider per category and injects an auth factory without losing swaps', async () => {
    expect(swiftAppDirectory(root)).toBe(app)
    expect(swiftAppDirectory(app)).toBe(app)
    const replacements = [
      '@molecule/app-state-redux',
      '@molecule/app-theme-css-variables-liquid-glass',
      '@molecule/app-storage-async-storage',
    ]
    for (const [i, name] of replacements.entries()) {
      await changeSwiftBonds(app, [name], { replace: swiftPackages([])[i] })
    }
    await changeSwiftBonds(app, ['@molecule/app-auth'], { inject: true })
    const result = await readFile(source, 'utf8')
    expect(result).toContain('HistoryStore<String>')
    expect(result).toContain('MoleculeTheme.glass')
    expect(result).toContain('FileStorage(directory:')
    expect(result).toContain(
      'AuthViewModel(baseURL: baseURL, storage: credentials(baseURL: baseURL)',
    )
    for (const name of swiftPackages([])) expect(result).not.toContain('"' + name + '"')
    await changeSwiftBonds(app, ['@molecule/app-auth'], { inject: true })
    expect(await readFile(source, 'utf8')).toBe(result)
  })
  it('rejects invalid batches, wrong replacements and locally edited sources without partial writes', async () => {
    const before = await readFile(source, 'utf8')
    await expect(
      changeSwiftBonds(app, ['@molecule/app-state-redux', 'unknown'], { inject: true }),
    ).rejects.toThrow('No native Swift')
    await expect(
      changeSwiftBonds(app, ['@molecule/app-state-redux'], {
        replace: '@molecule/app-storage-localstorage',
      }),
    ).rejects.toThrow('--replace @molecule/app-state-zustand')
    expect(await readFile(source, 'utf8')).toBe(before)
    const edited = before + '// Local customization\n'
    await writeFile(source, edited)
    await expect(changeSwiftBonds(app, ['@molecule/app-auth'], { inject: true })).rejects.toThrow(
      'local edits',
    )
    expect(await readFile(source, 'utf8')).toBe(edited)
  })
  it('uses SwiftPM from standalone project roots with a launcher manifest', async () => {
    await writeFile(
      join(root, 'package.json'),
      JSON.stringify({ scripts: { build: 'swift build --package-path app' } }),
    )
    const { steps } = planCheckSteps(discoverPackages(root), {
      budgetMs: 120000,
      steps: ['typecheck', 'lint', 'build'],
      swiftDefaults: true,
    })
    expect(steps.map((s) => s.command)).toEqual(['swift build', 'swift test'])
    expect(steps.every((s) => s.dir === app)).toBe(true)
  })
  it('checks both app and API while respecting an explicit build-only selection', async () => {
    await writeFile(join(root, 'package.json'), JSON.stringify({ workspaces: ['api'] }))
    await mkdir(join(root, 'api'))
    await writeFile(
      join(root, 'api', 'package.json'),
      JSON.stringify({ scripts: { build: 'tsc' } }),
    )
    const packages = discoverPackages(root)
    const plan = planCheckSteps(packages, {
      budgetMs: 120000,
      steps: ['typecheck', 'lint', 'build'],
      swiftDefaults: true,
    })
    expect(plan.steps.map((s) => s.command)).toEqual(
      expect.arrayContaining(['swift build', 'swift test', 'npm run --silent build']),
    )
    expect(
      planCheckSteps(discoverPackages(app), { budgetMs: 10000, steps: ['build'] }).steps.map(
        (s) => s.command,
      ),
    ).toEqual(['swift build'])
  })
})
