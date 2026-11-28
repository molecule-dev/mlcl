import { spawnSync } from 'node:child_process'
import {
  closeSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { expect, it } from 'vitest'

import { getRawRegistry, serializeRegistry } from '../registry.js'
import { RegistryEntry } from '../schema.js'

const root = join(import.meta.dirname, '..', '..', '..')
const provider = '@molecule/app-probe-provider'
const path = 'packages/app/bonds/probe/provider'

it('requires a browser reason or a runtime guard for unavailable device globals', () => {
  const scratch = mkdtempSync(join(tmpdir(), 'mlcl-provider-globals-'))
  try {
    const runtime = join(scratch, 'react-native')
    const src = join(scratch, path, 'src')
    const registry = join(scratch, 'registry.json')
    const appFrameworks = getRawRegistry().appFrameworks
    const version = appFrameworks?.['react-native']?.dependencies['react-native']
    expect(version).toBeDefined()
    mkdirSync(join(runtime, 'src/types'), { recursive: true })
    mkdirSync(src, { recursive: true })
    writeFileSync(join(runtime, 'package.json'), JSON.stringify({ version }))
    writeFileSync(join(runtime, 'src/types/globals.d.ts'), 'declare var __DEV__: boolean\n')
    // The compiler must always have a native-compatible file to check, even when the other entry
    // is marked browser-only.
    const alternate = 'packages/app/bonds/probe/native'
    mkdirSync(join(scratch, alternate, 'src'), { recursive: true })
    writeFileSync(
      join(scratch, alternate, 'src/index.ts'),
      'export const native = () => __DEV__ ? performance.now() : new TextEncoder().encode("hi").length\n',
    )

    const execute = (webOnlyReason?: string): { status: number | null; output: string } => {
      const entry = {
        type: 'provider',
        category: 'probe',
        stack: 'app',
        label: 'Probe',
        description: 'Provider compiler fixture',
      }
      writeFileSync(
        registry,
        serializeRegistry({
          version: 1,
          appFrameworks,
          packages: {
            [provider]: RegistryEntry.parse({ ...entry, path, webOnlyReason }),
            '@molecule/app-probe-native': RegistryEntry.parse({ ...entry, path: alternate }),
          },
          moleculeVersions: { default: '1.0.0', overrides: {} },
        }),
      )
      const log = join(scratch, 'check.log')
      const fd = openSync(log, 'w')
      try {
        const child = spawnSync(
          process.execPath,
          [
            '--import',
            'tsx',
            'scripts/check-react-native-provider-globals.mjs',
            `--molecule=${scratch}`,
            `--registry=${registry}`,
            `--react-native=${runtime}`,
          ],
          { cwd: root, stdio: ['ignore', fd, fd], timeout: 25_000 },
        )
        if (child.error) throw child.error
        return { status: child.status, output: readFileSync(log, 'utf8') }
      } finally {
        closeSync(fd)
      }
    }

    writeFileSync(
      join(src, 'index.ts'),
      [
        '/// <reference lib="dom" />',
        "export const A = localStorage.getItem('probe')",
        "export const B = typeof window === 'undefined' ? undefined : window.localStorage.getItem('probe')",
        "export const C = globalThis['localStorage'].getItem('probe')",
        "export const D = localStorage?.getItem('probe')",
        "export const E = globalThis?.localStorage.getItem('probe')",
      ].join('\n'),
    )
    const bad = execute()
    expect(bad.status, bad.output).toBe(1)
    for (const line of [2, 3, 4, 5, 6])
      expect(bad.output).toContain(`${path}/src/index.ts:${line}:`)
    expect(bad.output).toContain(`${provider} uses localStorage outside the React Native runtime`)
    expect(bad.output).toContain('guard the access or set webOnlyReason')

    const marked = execute('Stores settings in the browser localStorage API')
    expect(marked.status, marked.output).toBe(0)
    expect(marked.output).toContain('Checked 1 source files in 1 of 2 registered app providers')

    writeFileSync(
      join(src, 'index.ts'),
      [
        'export type Preview = HTMLCanvasElement',
        'export type StorageType = typeof localStorage',
        'export function read() {',
        "  if (typeof localStorage === 'undefined') return null",
        "  return localStorage.getItem('probe')",
        '}',
        "export const readLocal = () => globalThis?.localStorage?.getItem('probe')",
        'export function readWindow() {',
        "  if (typeof window.localStorage === 'undefined') return null",
        "  return window.localStorage.getItem('probe')",
        '}',
      ].join('\n'),
    )
    const guarded = execute()
    expect(guarded.status, guarded.output).toBe(0)
    expect(guarded.output).toContain('Checked 2 source files in 2 of 2 registered app providers')
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
})
