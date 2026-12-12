import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { Config } from '@oclif/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  DEFAULT_CHECK_STEPS,
  discoverPackages,
  planCheckSteps,
  runCheckLocal,
} from '../../lib/check.js'
import { detectFlutterApp } from '../../lib/flutter-bonds.js'
import Add from '../add.js'
import Swap from '../swap.js'

const cli = join(import.meta.dirname, '..', '..', '..')
const notifier = '@molecule/app-state-value-notifier'
const riverpod = '@molecule/app-state-riverpod'
const glass = '@molecule/app-theme-glass'
const secure = '@molecule/app-storage-secure'
const original = readFileSync(join(cli, 'templates/app/flutter/lib/bonds.dart'), 'utf8')

describe('mlcl Flutter app commands', () => {
  let previous: string
  let root: string
  let app: string
  let bonds: string

  beforeEach(() => {
    previous = process.cwd()
    root = mkdtempSync(join(tmpdir(), 'mlcl-flutter-'))
    app = join(root, 'app')
    bonds = join(app, 'lib', 'bonds.dart')
    mkdirSync(join(app, 'lib'), { recursive: true })
    writeFileSync(
      join(root, 'package.json'),
      JSON.stringify({ molecule: { framework: 'flutter' } }),
    )
    writeFileSync(join(app, 'pubspec.yaml'), 'name: test_app\n')
    writeFileSync(bonds, original)
    process.chdir(root)
  })

  afterEach(() => {
    process.chdir(previous)
    rmSync(root, { recursive: true, force: true })
    vi.restoreAllMocks()
  })

  async function run(command: typeof Add | typeof Swap, args: string[]): Promise<void> {
    const cmd = new command([...args, '--no-install'], await Config.load(cli))
    vi.spyOn(cmd, 'log').mockImplementation(() => undefined)
    await cmd.run()
  }

  it('injects multiple providers from the root, swaps one from app and preserves custom code', async () => {
    expect(detectFlutterApp(root)).toBe(app)
    await run(Add, [riverpod, secure, glass, '--inject'])
    const changed = original
      .replace(notifier, riverpod)
      .replace('@molecule/app-storage-preferences', secure)
      .replace('@molecule/app-theme-material', glass)
    expect(readFileSync(bonds, 'utf8')).toBe(changed)
    process.chdir(app)
    await run(Swap, [notifier, '--replace', riverpod])
    expect(readFileSync(bonds, 'utf8')).toBe(changed.replace(riverpod, notifier))
    expect(existsSync(join(app, 'package.json'))).toBe(false)
  })

  it('enables optional providers exactly once alongside a state selection', async () => {
    const optional = [
      '@molecule/app-query-memory',
      '@molecule/app-forms',
      '@molecule/app-notification-center-default',
      '@molecule/app-realtime-socketio',
      '@molecule/app-local-database',
      '@molecule/app-local-blob-store',
      '@molecule/app-logger',
      '@molecule/app-client-search',
      '@molecule/app-keyboard-shortcuts-hotkeys',
      '@molecule/app-stepper-default',
      '@molecule/app-timeline-default',
      '@molecule/app-color-picker-default',
      '@molecule/app-date-range-picker-default',
      '@molecule/app-icons-molecule',
      '@molecule/app-country-flags-country-flag-icons',
      '@molecule/app-command-palette-cmdk',
      '@molecule/app-audio',
      '@molecule/app-audio-recording',
      '@molecule/app-video',
      '@molecule/app-battery',
      '@molecule/app-network',
      '@molecule/app-share',
      '@molecule/app-haptics',
      '@molecule/app-badge',
      '@molecule/app-brightness',
      '@molecule/app-biometrics',
      '@molecule/app-motion',
      '@molecule/app-calendar',
      '@molecule/app-charts',
      '@molecule/app-maps',
      '@molecule/app-data-table',
      '@molecule/app-drag-drop',
      '@molecule/app-kanban',
      '@molecule/app-tree-view',
      '@molecule/app-virtual-scroll',
      '@molecule/app-gallery',
      '@molecule/app-markdown',
      '@molecule/app-rich-text',
      '@molecule/app-code-editor',
      '@molecule/app-file-picker',
    ]
    await run(Add, [...optional])
    expect(readFileSync(bonds, 'utf8')).toBe(original)
    await run(Add, [...optional, riverpod, '--inject'])
    const changed = original
      .replace(notifier, riverpod)
      .replace('\n};', '\n' + optional.map((name) => `  '${name}',`).join('\n') + '\n};')
    expect(readFileSync(bonds, 'utf8')).toBe(changed)
    await run(Add, [...optional, '--inject'])
    expect(readFileSync(bonds, 'utf8')).toBe(changed)
  })

  it.each([
    ['icons', '@molecule/app-icons-molecule'],
    ['countryFlags', '@molecule/app-country-flags-country-flag-icons'],
    ['commandPalette', '@molecule/app-command-palette-cmdk'],
    ['audio', '@molecule/app-audio'],
    ['audioRecording', '@molecule/app-audio-recording'],
    ['video', '@molecule/app-video'],
    ['battery', '@molecule/app-battery'],
    ['network', '@molecule/app-network'],
    ['share', '@molecule/app-share'],
    ['haptics', '@molecule/app-haptics'],
    ['badge', '@molecule/app-badge'],
    ['brightness', '@molecule/app-brightness'],
    ['biometrics', '@molecule/app-biometrics'],
    ['motion', '@molecule/app-motion'],
    ['calendar', '@molecule/app-calendar'],
    ['charts', '@molecule/app-charts'],
    ['maps', '@molecule/app-maps'],
    ['dataTable', '@molecule/app-data-table'],
    ['dragDrop', '@molecule/app-drag-drop'],
    ['kanban', '@molecule/app-kanban'],
    ['treeView', '@molecule/app-tree-view'],
    ['virtualScroll', '@molecule/app-virtual-scroll'],
    ['gallery', '@molecule/app-gallery'],
    ['markdown', '@molecule/app-markdown'],
    ['richText', '@molecule/app-rich-text'],
    ['codeEditor', '@molecule/app-code-editor'],
    ['filePicker', '@molecule/app-file-picker'],
  ])('keeps the optional %s binding intact when a swap is requested', async (category, name) => {
    await run(Add, [name, '--inject'])
    const enabled = original.replace('\n};', `\n  '${name}',\n};`)
    expect(readFileSync(bonds, 'utf8')).toBe(enabled)
    await expect(run(Swap, [name, '--replace', notifier])).rejects.toThrow(
      `No alternative Flutter ${category} provider`,
    )
    expect(readFileSync(bonds, 'utf8')).toBe(enabled)
  })

  it('rejects optional provider swaps and an incompatible template before any write', async () => {
    const query = '@molecule/app-query-memory'
    await expect(run(Swap, [query])).rejects.toThrow('No alternative Flutter')
    await expect(run(Swap, [query, '--replace', notifier])).rejects.toThrow(
      'No alternative Flutter',
    )
    expect(readFileSync(bonds, 'utf8')).toBe(original)
    const edited = original.replace("case '@molecule/app-forms':", "case 'custom':")
    writeFileSync(bonds, edited)
    await expect(run(Add, [query, '@molecule/app-forms', '--inject'])).rejects.toThrow(
      'optional binding',
    )
    expect(readFileSync(bonds, 'utf8')).toBe(edited)
  })

  it('leaves the selected provider alone without --inject', async () => {
    await run(Add, [riverpod])
    expect(readFileSync(bonds, 'utf8')).toBe(original)
  })

  it('rejects stale replacements, conflicts, mixed and unsupported names before writing', async () => {
    await expect(run(Swap, [glass, '--replace', notifier])).rejects.toThrow('active Flutter theme')
    await expect(run(Add, [riverpod, notifier, '--inject'])).rejects.toThrow('only one')
    await expect(run(Add, [glass, '@molecule/app-nonexistent', '--inject'])).rejects.toThrow(
      'Unknown Flutter provider',
    )
    await expect(run(Add, [secure, '@molecule/api-http', '--inject'])).rejects.toThrow('separately')
    expect(readFileSync(bonds, 'utf8')).toBe(original)
  })

  it('refuses ambiguous declarations without rewriting the file', async () => {
    writeFileSync(bonds, original + original)
    await expect(run(Add, [riverpod, '--inject'])).rejects.toThrow('one known stateProvider')
    expect(readFileSync(bonds, 'utf8')).toBe(original + original)
  })

  it('checks both app and API while respecting an explicit step subset', () => {
    const plan = (): ReturnType<typeof planCheckSteps> =>
      planCheckSteps(discoverPackages(root), {
        budgetMs: 900_000,
        steps: DEFAULT_CHECK_STEPS,
        flutterUnit: true,
      })
    expect(plan().steps.map((s) => s.command)).toEqual([
      'dart format --output=none --set-exit-if-changed lib test',
      'flutter analyze --fatal-infos',
      'flutter test',
      'flutter build web --no-web-resources-cdn',
    ])
    mkdirSync(join(root, 'api'))
    writeFileSync(join(root, 'api', 'package.json'), JSON.stringify({ scripts: { build: 'tsc' } }))
    expect(
      plan()
        .steps.filter((s) => s.kind === 'build')
        .map((s) => s.dir)
        .sort(),
    ).toEqual([join(root, 'api'), app])
    const selected = planCheckSteps(discoverPackages(app), { steps: ['unit'], budgetMs: 10000 })
    expect(selected.steps.map((s) => s.command)).toEqual(['flutter test'])
  })

  it('fails a check when the Flutter app is missing', async () => {
    rmSync(bonds)
    expect(await runCheckLocal(root, {})).toMatchObject({
      error: expect.stringContaining('app/lib/bonds.dart'),
    })
  })
})
