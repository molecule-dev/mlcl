import { existsSync, readFileSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { Config } from '@oclif/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { parse as parseYaml } from 'yaml'

import { getRawRegistry } from '../../lib/registry.js'
import Create from '../create.js'

describe('mlcl create --framework flutter', () => {
  let scratch: string
  let root: string
  const read = (file: string): string => readFileSync(join(root, file), 'utf8')
  beforeEach(async () => {
    scratch = await mkdtemp(join(tmpdir(), 'mlcl-flutter-'))
    root = join(scratch, '3d-viewer')
  })
  afterEach(async () => {
    await rm(scratch, { recursive: true, force: true })
  })

  async function create(type: string, ...args: string[]): Promise<Record<string, unknown>> {
    const config = await Config.load(join(import.meta.dirname, '../../..'))
    const cmd = new Create(
      [
        root,
        '--type',
        type,
        '--framework',
        'flutter',
        '--json',
        '--require-inject',
        '--skip-install',
        ...args,
      ],
      config,
    )
    const log = vi.spyOn(cmd, 'log').mockImplementation(() => undefined)
    await cmd.run()
    return JSON.parse(String(log.mock.calls.at(-1)?.[0]))
  }

  it.each(['app', 'full-stack'])(
    'scaffolds a pinned pub app for %s',
    async (type) => {
      const result = await create(type)
      expect(result).toMatchObject({
        framework: 'flutter',
        type,
        installSkipped: true,
        injectSkipped: [],
      })
      expect(result.pendingSetup).toContain('npm run pub:get')
      const manifest = JSON.parse(read('package.json'))
      expect(manifest.molecule).toMatchObject({ framework: 'flutter', projectType: type })
      expect(manifest.scripts['build:app']).toContain('flutter build web')
      expect(existsSync(join(root, 'app/package.json'))).toBe(false)
      expect(existsSync(join(root, 'app/.env'))).toBe(false)
      const pubspec = read('app/pubspec.yaml')
      expect(pubspec).toContain('name: mlcl_3d_viewer')
      const refs = [...pubspec.matchAll(/^ +ref: (.+)$/gm)].map((match) => match[1])
      const revision = getRawRegistry().flutterApp!.revision
      expect(revision).toMatch(/^[a-f0-9]{40}$/)
      expect(refs).toEqual(Array(7).fill(revision))
      const spec = parseYaml(pubspec)
      // Pub resolves shared packages via overrides, including the transitive HTTP client.
      for (const [section, packages] of Object.entries({
        dependencies: ['molecule_features', 'molecule_providers', 'molecule_ui'],
        dependency_overrides: [
          'molecule_auth',
          'molecule_core',
          'molecule_device',
          'molecule_http',
        ],
      })) {
        for (const name of packages) {
          expect(spec[section][name]).toEqual({
            git: {
              url: 'https://github.com/molecule-dev/molecule.git',
              ref: revision,
              path: `flutter/packages/${name}`,
            },
          })
        }
      }
      expect(read('app/test/app_test.dart')).toContain('package:mlcl_3d_viewer/')
      expect(read('app/lib/main.dart')).toContain('runApp(')
      expect(read('AGENTS.md')).toContain('app/lib/bonds.dart')
      expect(read('README.md')).toContain('app/build/web/')
      expect(read('app/web_dev_config.yaml')).toContain('/api/')
      const bonds = read('app/lib/bonds.dart')
      for (const choices of Object.values(getRawRegistry().flutterApp!.providers)) {
        for (const choice of choices) expect(bonds).toContain(choice)
      }
      const compact = bonds.replace(/\s+/g, ' ')
      for (const [category, provider] of [
        ['badge', 'NativeBadge'],
        ['brightness', 'NativeBrightness'],
        ['biometrics', 'NativeBiometrics'],
        ['motion', 'NativeMotion'],
      ]) {
        expect(compact).toContain(
          `case '@molecule/app-${category}': bond(device.${category}Bond, device.${provider}());`,
        )
      }
      for (const [category, suffix, key, provider] of [
        ['calendar', 'calendar', 'calendarBond', 'const features.FlutterCalendarProvider()'],
        ['charts', 'charts', 'chartBond', 'const features.FlutterCharts()'],
        ['maps', 'maps', 'mapsBond', 'const features.FlutterMaps()'],
        ['dataTable', 'data-table', 'dataTable', 'const features.MemoryTables()'],
        ['dragDrop', 'drag-drop', 'dragDrop', 'const features.NativeDragDrop()'],
        ['kanban', 'kanban', 'kanban', 'const features.MemoryKanban()'],
        ['treeView', 'tree-view', 'treeViewBond', 'const features.DefaultTreeView()'],
        [
          'virtualScroll',
          'virtual-scroll',
          'virtualScrollBond',
          'const features.FlutterVirtualScroll()',
        ],
        ['gallery', 'gallery', 'galleryBond', 'const features.FlutterGallery()'],
        ['markdown', 'markdown', 'markdownBond', 'const features.DartMarkdown()'],
        ['richText', 'rich-text', 'richTextBond', 'const features.QuillProvider()'],
        ['codeEditor', 'code-editor', 'codeEditorBond', 'features.FlutterCodeEditor()'],
        ['filePicker', 'file-picker', 'filePicker', 'features.NativeFileSelection()'],
      ]) {
        const name = `@molecule/app-${suffix}`
        expect(getRawRegistry().flutterApp!.providers[category]).toEqual([name])
        expect(compact).toContain(`case '${name}': bond(features.${key}, ${provider});`)
      }
      if (type === 'full-stack') {
        expect(manifest.workspaces).toEqual(['api'])
        const api = JSON.parse(read('api/package.json'))
        expect(api.dependencies['@molecule/api-resource-user']).toBeTruthy()
        expect(api.dependencies['@molecule/api-database-sqlite']).toBeTruthy()
        expect(read('api/src/server.ts')).toContain("app.use('/api', router)")
        expect(existsSync(join(root, 'api/.env'))).toBe(true)
      } else {
        expect(existsSync(join(root, 'api'))).toBe(false)
      }
    },
    90000,
  )

  it('refuses conflicting templates and backends before creating files', async () => {
    await expect(create('app', '--template', 'blog')).rejects.toThrow(/Flutter/)
    await expect(create('full-stack', '--backend', 'go')).rejects.toThrow(/Flutter/)
    expect(existsSync(root)).toBe(false)
  })
})
