import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { Config } from '@oclif/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { detectKotlinApp } from '../../lib/kotlin-bonds.js'
import Add from '../add.js'
import Swap from '../swap.js'

const cli = join(import.meta.dirname, '..', '..', '..')
const flow = '@molecule/app-state-flow'
const compose = '@molecule/app-state-compose'
const preferences = '@molecule/app-storage-preferences'
const memory = '@molecule/app-storage-memory'
const material = '@molecule/app-theme-material'
const glass = '@molecule/app-theme-glass'
const original = `package dev.molecule

// Keep my comment mentioning ${flow}.
const val STATE_PROVIDER = "${flow}"
const val STORAGE_PROVIDER = "${preferences}"
const val THEME_PROVIDER: String = "${material}" // Keep trailing comments too.
`.replaceAll('\n', '\r\n')

describe('mlcl Kotlin app commands', () => {
  let previous: string
  let root: string
  let app: string
  let bonds: string

  beforeEach(() => {
    previous = process.cwd()
    root = mkdtempSync(join(tmpdir(), 'mlcl-kotlin-'))
    app = join(root, 'app')
    bonds = join(app, 'src/commonMain/kotlin/Bonds.kt')
    mkdirSync(dirname(bonds), { recursive: true })
    writeFileSync(join(root, 'package.json'), JSON.stringify({ molecule: { framework: 'kotlin' } }))
    writeFileSync(join(app, 'build.gradle.kts'), '')
    writeFileSync(bonds, original)
    process.chdir(root)
  })

  afterEach(() => {
    process.chdir(previous)
    rmSync(root, { recursive: true, force: true })
    vi.restoreAllMocks()
  })

  async function run(command: typeof Add | typeof Swap, args: string[]): Promise<void> {
    const cmd = new command(args, await Config.load(cli))
    vi.spyOn(cmd, 'log').mockImplementation(() => undefined)
    await cmd.run()
  }

  it('changes multiple selections together, preserves comments and line endings, and swaps back', async () => {
    expect(detectKotlinApp(root)).toBe(app)
    await run(Add, [compose, memory, glass, '--inject'])
    const changed = original
      .replace(`"${flow}"`, `"${compose}"`)
      .replace(preferences, memory)
      .replace(material, glass)
    expect(readFileSync(bonds, 'utf8')).toBe(changed)
    process.chdir(app)
    expect(detectKotlinApp(app)).toBe(app)
    await run(Swap, [flow, '--replace', compose])
    await run(Swap, [material, '--replace', glass, '--no-install'])
    await run(Swap, [preferences, '--replace', memory])
    expect(readFileSync(bonds, 'utf8')).toBe(original)
    expect(existsSync(join(app, 'package.json'))).toBe(false)
  })

  it.each([
    ['timeline', 'insertion-order'],
    ['color-picker', 'rgb'],
    ['date-range-picker', 'single'],
    ['tree-view', 'expanded'],
  ])('changes and restores the %s profile', async (category, variant) => {
    const key = category.replaceAll('-', '_').toUpperCase()
    const active = `@molecule/app-${category}-default`
    const other = `@molecule/app-${category}-${variant}`
    const source = original + `const val ${key}_PROVIDER = "${active}"\r\n`
    writeFileSync(bonds, source)
    await run(Add, [other, '--inject'])
    expect(readFileSync(bonds, 'utf8')).toBe(source.replace(active, other))
    await run(Swap, [active, '--replace', other])
    expect(readFileSync(bonds, 'utf8')).toBe(source)
  })

  it('leaves bundled alternatives inactive without --inject', async () => {
    await run(Add, [compose, '--no-install'])
    expect(readFileSync(bonds, 'utf8')).toBe(original)
  })

  it('rejects stale replacements, conflicts, mixed and unsupported names before writing', async () => {
    await expect(run(Swap, [glass, '--replace', flow])).rejects.toThrow('active Kotlin theme')
    await expect(run(Add, [compose, flow, '--inject'])).rejects.toThrow('only one')
    await expect(run(Add, [glass, '@molecule/app-unknown', '--inject'])).rejects.toThrow(
      'Unknown Kotlin provider',
    )
    await expect(run(Add, [memory, '@molecule/api-http', '--inject'])).rejects.toThrow('separately')
    await expect(run(Add, [glass, '--dev', '--inject'])).rejects.toThrow('separately')
    expect(readFileSync(bonds, 'utf8')).toBe(original)
  })

  it.each([
    original + original,
    original.replace(material, '@molecule/app-theme-custom'),
    original.replace(`"${material}"`, 'customTheme()'),
    original.replace('THEME_PROVIDER', 'customProvider'),
  ])('does not partially rewrite an incompatible configuration %#', async (edited) => {
    writeFileSync(bonds, edited)
    await expect(run(Add, [compose, glass, '--inject'])).rejects.toThrow('Bonds.kt')
    expect(readFileSync(bonds, 'utf8')).toBe(edited)
  })

  it('refuses to rewrite a symlink target', async () => {
    const target = join(root, 'external.kt')
    writeFileSync(target, original)
    rmSync(bonds)
    symlinkSync(target, bonds)
    await expect(run(Add, [glass, '--inject'])).rejects.toThrow('regular file')
    expect(readFileSync(target, 'utf8')).toBe(original)
  })
})
