/**
 * Web-only packages: which projects render with React Native, which requests reach a web-only
 * package through their required peers, and that the registry keeps the reason.
 *
 * @module
 */

import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { defaultProviderEntries, defaultProviderFor } from '../default-provider.js'
import { resolveDefaultProviders } from '../features.js'
import { missingMoleculePeers } from '../peer-closure.js'
import { getRawRegistry, loadRegistry, serializeRegistry } from '../registry.js'
import { createReactNativeAppProject } from '../scaffold.js'
import type { InferredPackage } from '../schema.js'
import {
  describeWebOnlyChains,
  rendersOnReactNative,
  unrefusedOnReactNative,
  webOnlyChains,
} from '../web-only.js'

/**
 * A registry package with only the fields the walk reads.
 *
 * @param name - The package name.
 * @param moleculePeers - Its required `@molecule` peers.
 * @param webOnlyReason - Why it renders only in a browser, if it does.
 * @returns The package.
 */
function pkg(name: string, moleculePeers: string[], webOnlyReason?: string): InferredPackage {
  return {
    name,
    version: '0.0.0',
    dependencies: {},
    peerDependencies: {},
    type: 'feature',
    routes: [],
    tables: [],
    exports: [],
    path: name,
    molecule: {
      type: 'feature',
      category: 'feature',
      label: name,
      description: name,
      secrets: [],
      runtimeDependencies: [],
      moleculePeers,
      ...(webOnlyReason ? { webOnlyReason } : {}),
    },
  }
}

const registry = new Map(
  [
    pkg('@molecule/app-mind-map', ['@molecule/app-canvas', '@molecule/app-ui']),
    pkg('@molecule/app-canvas', ['@molecule/app-ui'], 'a pan-and-zoom editing surface'),
    pkg('@molecule/app-ui', []),
    pkg('@molecule/app-sparkline', ['@molecule/app-ui']),
    pkg('@molecule/app-a', ['@molecule/app-b']),
    pkg('@molecule/app-b', ['@molecule/app-a', '@molecule/app-canvas']),
  ].map((p) => [p.name, p]),
)

describe('rendersOnReactNative', () => {
  it("follows the framework mlcl create records, whatever the project's dependencies", () => {
    expect(rendersOnReactNative({ molecule: { framework: 'react-native' } })).toBe(true)
    expect(
      rendersOnReactNative({
        molecule: { framework: 'react-native-web' },
        dependencies: { 'react-native': '0.79.6' },
      }),
    ).toBe(false)
    expect(rendersOnReactNative({ molecule: { framework: 'react' } })).toBe(false)
  })

  it('reads a react-native dependency in a project mlcl did not create', () => {
    expect(rendersOnReactNative({ dependencies: { 'react-native': '0.79.6' } })).toBe(true)
    expect(rendersOnReactNative({ devDependencies: { 'react-native': '0.79.6' } })).toBe(true)
    expect(rendersOnReactNative({ dependencies: { react: '19.2.4', 'react-dom': '19.2.4' } })).toBe(
      false,
    )
  })
})

describe('webOnlyChains', () => {
  it('finds a web-only package requested directly', () => {
    expect(webOnlyChains(['@molecule/app-canvas'], registry)).toEqual([
      { chain: ['@molecule/app-canvas'], reason: 'a pan-and-zoom editing surface' },
    ])
  })

  it('finds one a request requires as a peer, with the chain to it', () => {
    expect(webOnlyChains(['@molecule/app-mind-map'], registry)).toEqual([
      {
        chain: ['@molecule/app-mind-map', '@molecule/app-canvas'],
        reason: 'a pan-and-zoom editing surface',
      },
    ])
  })

  it('walks a peer cycle once and still reports the chain', () => {
    expect(webOnlyChains(['@molecule/app-a'], registry)).toEqual([
      {
        chain: ['@molecule/app-a', '@molecule/app-b', '@molecule/app-canvas'],
        reason: 'a pan-and-zoom editing surface',
      },
    ])
  })

  it('reports each web-only package once, by the first request that reaches it', () => {
    expect(
      webOnlyChains(
        ['@molecule/app-mind-map', '@molecule/app-canvas', '@molecule/app-a'],
        registry,
      ),
    ).toEqual([
      {
        chain: ['@molecule/app-mind-map', '@molecule/app-canvas'],
        reason: 'a pan-and-zoom editing surface',
      },
    ])
  })

  it('counterexample: a package whose peers all render on a device finds nothing', () => {
    expect(webOnlyChains(['@molecule/app-sparkline', '@molecule/app-unknown'], registry)).toEqual(
      [],
    )
  })

  it('prints each chain without the scope', () => {
    expect(describeWebOnlyChains(webOnlyChains(['@molecule/app-mind-map'], registry))).toBe(
      '  app-mind-map → app-canvas: a pan-and-zoom editing surface',
    )
  })
})

describe('unrefusedOnReactNative', () => {
  it('keeps only the packages nothing refuses: no reason of their own and no web-only peer', () => {
    expect(
      unrefusedOnReactNative(
        [
          '@molecule/app-sparkline',
          '@molecule/app-canvas',
          '@molecule/app-mind-map',
          '@molecule/app-a',
        ],
        registry,
      ),
    ).toEqual(['@molecule/app-sparkline'])
  })

  it('judges each package by itself, even after another package reported the same web-only peer', () => {
    // webOnlyChains reports app-canvas once, for app-mind-map; app-a still reaches it.
    expect(unrefusedOnReactNative(['@molecule/app-mind-map', '@molecule/app-a'], registry)).toEqual(
      [],
    )
  })
})

describe('the registry', () => {
  it('keeps webOnlyReason when it stores an entry', () => {
    const raw = getRawRegistry()
    const name = '@molecule/app-feature-canvas-react'
    const stored = JSON.parse(serializeRegistry(raw)).packages[name]
    expect(stored.webOnlyReason).toBe(raw.packages[name]?.webOnlyReason)
    expect(stored.webOnlyReason).toEqual(expect.any(String))
  })
})

describe('video playback', () => {
  const player = '@molecule/app-video-player-react'
  const expo = '@molecule/app-video-expo'
  usePublishedRegistry([expo], player)

  it('admits the React video player in a React Native project', () => {
    const packages = new Map(loadRegistry('app').map((entry) => [entry.name, entry]))
    expect(packages.has(player)).toBe(true)
    expect(unrefusedOnReactNative([player], packages)).toEqual([player])
  })

  it('reports the HTML video requirement when a device project selects hls.js', () => {
    const hls = '@molecule/app-video-hls'
    const packages = new Map(loadRegistry('app').map((entry) => [entry.name, entry]))
    expect(webOnlyChains([hls], packages)).toEqual([
      { chain: [hls], reason: 'mounts an HTML video element' },
    ])
  })

  it('defaults video to Expo only in a device Expo project and respects a selected provider', () => {
    const core = '@molecule/app-video'
    const entries = defaultProviderEntries(loadRegistry('app'))
    const projectDependencies = new Set(['expo', 'react-native'])
    expect(defaultProviderFor(core, entries, [], 'react-native', projectDependencies)).toBe(expo)
    expect(
      defaultProviderFor(core, entries, [], 'react-native', new Set(['react-native'])),
    ).toBeUndefined()
    expect(
      defaultProviderFor(core, entries, [], 'react-native-web', projectDependencies),
    ).toBeUndefined()
    expect(
      defaultProviderFor(
        core,
        entries,
        ['@molecule/app-video-hls'],
        'react-native',
        projectDependencies,
      ),
    ).toBeUndefined()
  })
})

/** Exercise the installable catalog after the named packages reach their first release. */
function usePublishedRegistry(names: readonly string[], nativeFeature: string): void {
  let directory: string | undefined
  beforeAll(async () => {
    const registry = structuredClone(getRawRegistry())
    const { packages, pendingPackages = {} } = registry
    for (const name of names) {
      const entry = pendingPackages[name]
      if (entry) {
        packages[name] = entry
        delete pendingPackages[name]
      }
    }
    if (names.every((name) => packages[name]) && packages[nativeFeature]) {
      delete packages[nativeFeature].webOnlyReason
    }
    directory = await mkdtemp(join(tmpdir(), 'mlcl-published-registry-'))
    const path = join(directory, 'registry.json')
    await writeFile(path, serializeRegistry(registry))
    vi.stubEnv('MLCL_REGISTRY_PATH', path)
  })
  afterAll(async () => {
    vi.unstubAllEnvs()
    if (directory) await rm(directory, { recursive: true, force: true })
  })
}

describe('audio recording', () => {
  const feature = '@molecule/app-audio-recorder-react'
  const core = '@molecule/app-audio-recording'
  const browser = '@molecule/app-audio-recording-media-recorder'
  const expo = '@molecule/app-audio-recording-expo'
  usePublishedRegistry([core, browser, expo], feature)

  it('admits the shared recorder on a device and refuses the browser bond itself', () => {
    const byName = new Map(loadRegistry('app').map((pkg) => [pkg.name, pkg]))
    expect(webOnlyChains([feature], byName)).toEqual([])
    expect(byName.get(feature)?.molecule?.moleculePeers).toContain(core)
    expect(webOnlyChains([browser], byName)).toEqual([
      { chain: [browser], reason: expect.any(String) },
    ])
  })

  it.each([
    { framework: 'react', declared: ['react-dom'], expected: [browser] },
    { framework: 'react-native-web', declared: ['react-dom', 'expo'], expected: [browser] },
    { framework: 'react-native', declared: ['react-native', 'expo'], expected: [expo] },
    { framework: 'react-native', declared: ['react-native', 'react-dom'], expected: [] },
  ])(
    'selects recording bonds for $framework with $declared',
    ({ framework, declared, expected }) => {
      const packages = loadRegistry('app')
      const byName = new Map(packages.map((pkg) => [pkg.name, pkg]))
      const recordingBonds = (names: string[]): string[] =>
        names.filter((name) => byName.get(name)?.molecule?.implements === core)
      expect(
        recordingBonds(resolveDefaultProviders([feature], packages, framework, new Set(declared))),
      ).toEqual(expected)
      expect(
        recordingBonds(missingMoleculePeers([feature, ...declared], byName, framework)),
      ).toEqual(expected)
    },
  )

  it('adds the Expo Audio permission plugin only when the recorder is selected', async () => {
    const temp = await mkdtemp(join(tmpdir(), 'mlcl-expo-recording-'))
    try {
      const app = join(temp, 'with-recorder')
      const plainApp = join(temp, 'without-recorder')
      const providers = resolveDefaultProviders(
        [feature],
        loadRegistry('app'),
        'react-native',
        new Set(['expo']),
      )
      await createReactNativeAppProject(app, 'with-recorder', {}, [feature, ...providers])
      await createReactNativeAppProject(plainApp, 'without-recorder')
      const configured = JSON.parse(await readFile(join(app, 'app.json'), 'utf8'))
      const plain = JSON.parse(await readFile(join(plainApp, 'app.json'), 'utf8'))
      expect(configured.expo.plugins).toEqual([
        ['expo-audio', { microphonePermission: 'Allow $(PRODUCT_NAME) to record audio.' }],
      ])
      expect(plain.expo.plugins).toBeUndefined()
    } finally {
      await rm(temp, { recursive: true, force: true })
    }
  })
})
