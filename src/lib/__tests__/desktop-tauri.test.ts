import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { discoverPackages, planCheckSteps } from '../check.js'
import {
  buildTauriCapability,
  buildTauriConfig,
  createDesktopTauri,
  createRgbaPng,
  DESKTOP_FRAMEWORKS,
  detectDesktopTauriProject,
  isTauriDesktopRustDir,
  MOLECULE_DESKTOP_RUNTIME_REV,
  tauriBundleIdentifier,
  tauriCargoManifest,
  tauriCrateName,
  tauriLibName,
} from '../desktop-tauri.js'

const tempDirs: string[] = []

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), `mlcl-desktop-${prefix}-`))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!
    rmSync(dir, { recursive: true, force: true })
  }
})

describe('desktop-tauri helpers', () => {
  it('derives valid Tauri v2 bundle identifiers, crate names, and lib names', () => {
    expect(tauriBundleIdentifier('my-desktop')).toBe('dev.molecule.my-desktop')
    expect(tauriBundleIdentifier('My App')).toBe('dev.molecule.my-app-desktop')
    expect(tauriCrateName('my-desktop')).toBe('my-desktop-tauri')
    expect(tauriCrateName('2048-game')).toBe('molecule-2048-game-tauri')
    expect(tauriLibName('my-desktop-tauri')).toBe('my_desktop_tauri_lib')
  })

  it('produces valid Tauri v2 tauri.conf.json and capabilities/default.json manifests', () => {
    const config = buildTauriConfig('my-desktop', 'dev.molecule.my-desktop') as {
      $schema: string
      productName: string
      version: string
      identifier: string
      build: {
        beforeDevCommand: string
        devUrl: string
        beforeBuildCommand: string
        frontendDist: string
      }
      app: {
        windows: Array<{ label: string; title: string; width: number; height: number }>
        security: { csp: string }
      }
      bundle: { active: boolean; icon: string[] }
    }
    expect(config.$schema).toBe('https://schema.tauri.app/config/2')
    expect(config.productName).toBe('my-desktop')
    expect(config.identifier).toBe('dev.molecule.my-desktop')
    expect(config.build.frontendDist).toBe('../app/dist')
    expect(config.build.devUrl).toBe('http://127.0.0.1:3000')
    expect(config.app.windows[0]?.label).toBe('main')
    expect(config.app.security.csp).toContain('http://127.0.0.1:*')
    expect(config.bundle.icon).toEqual(['icons/32x32.png', 'icons/128x128.png', 'icons/icon.png'])

    const capability = buildTauriCapability() as {
      identifier: string
      windows: string[]
      permissions: string[]
    }
    expect(capability.identifier).toBe('default')
    expect(capability.windows).toEqual(['main'])
    expect(capability.permissions).toContain('core:default')
  })

  it('pins molecule-api-desktop-tauri to a 40-char git commit SHA alongside tauri v2', () => {
    expect(MOLECULE_DESKTOP_RUNTIME_REV).toMatch(/^[a-f0-9]{40}$/)
    const cargo = tauriCargoManifest('demo-tauri', 'demo_tauri_lib')
    expect(cargo).toContain('tauri = { version = "2"')
    expect(cargo).toContain('tauri-build = { version = "2"')
    expect(cargo).toContain(
      `molecule-api-desktop-tauri = { git = "https://github.com/molecule-dev/molecule.git", rev = "${MOLECULE_DESKTOP_RUNTIME_REV}" }`,
    )
  })

  it('generates valid RGBA PNG icon bytes', () => {
    const png = createRgbaPng(32)
    expect(png.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    expect(png.subarray(12, 16).toString('ascii')).toBe('IHDR')
    expect(png.readUInt32BE(16)).toBe(32)
    expect(png.readUInt32BE(20)).toBe(32)
    expect(png[24]).toBe(8) // 8-bit depth
    expect(png[25]).toBe(6) // RGBA
  })
})

describe('createDesktopTauri scaffold', () => {
  it('scaffolds a complete React Tauri v2 desktop project with local storage support', async () => {
    const parent = makeTempDir('react')
    const root = join(parent, 'my-desktop')
    const result = await createDesktopTauri({
      root,
      name: 'my-desktop',
      framework: 'react',
      packages: ['@molecule/app-local-database-sqlite-wasm', '@molecule/app-local-blob-store-web'],
      install: false,
      requireInject: false,
    })

    expect(result.identifier).toBe('dev.molecule.my-desktop')
    expect(result.packages).toContain('@molecule/app-local-database-sqlite-wasm')
    expect(result.packages).toContain('@molecule/app-local-blob-store-web')
    expect(result.pendingSetup).toContain(
      'cargo generate-lockfile --manifest-path src-tauri/Cargo.toml',
    )

    const rootPkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
      name: string
      workspaces: string[]
      scripts: Record<string, string>
      molecule: Record<string, string>
    }
    expect(rootPkg.name).toBe('my-desktop')
    expect(rootPkg.workspaces).toEqual(['app'])
    expect(rootPkg.molecule).toEqual({
      projectType: 'desktop',
      desktop: 'tauri',
      backend: 'rust',
      framework: 'react',
    })
    for (const script of [
      'dev',
      'dev:api',
      'dev:app',
      'dev:desktop',
      'build',
      'build:desktop',
      'test:e2e',
    ]) {
      expect(rootPkg.scripts[script], `root script ${script}`).toBeTruthy()
    }

    const tauriDir = join(root, 'src-tauri')
    expect(isTauriDesktopRustDir(tauriDir)).toBe(true)
    expect(detectDesktopTauriProject(root)).toBe(tauriDir)
    expect(detectDesktopTauriProject(tauriDir)).toBe(tauriDir)

    for (const rel of [
      'Cargo.toml',
      'build.rs',
      'tauri.conf.json',
      'capabilities/default.json',
      'src/main.rs',
      'src/lib.rs',
      'src/bin/desktop-api.rs',
      'icons/icon.svg',
      'icons/32x32.png',
      'icons/128x128.png',
      'icons/icon.png',
    ]) {
      expect(existsSync(join(tauriDir, rel)), `src-tauri/${rel}`).toBe(true)
    }

    const cargoToml = readFileSync(join(tauriDir, 'Cargo.toml'), 'utf8')
    expect(cargoToml).toContain('name = "my-desktop-tauri"')
    expect(cargoToml).toContain(`rev = "${MOLECULE_DESKTOP_RUNTIME_REV}"`)
    expect(cargoToml).toContain('tauri = { version = "2"')

    const tauriConf = JSON.parse(readFileSync(join(tauriDir, 'tauri.conf.json'), 'utf8')) as {
      productName: string
      identifier: string
      build: { frontendDist: string }
    }
    expect(tauriConf.productName).toBe('my-desktop')
    expect(tauriConf.identifier).toBe('dev.molecule.my-desktop')
    expect(tauriConf.build.frontendDist).toBe('../app/dist')

    const libRs = readFileSync(join(tauriDir, 'src', 'lib.rs'), 'utf8')
    expect(libRs).toContain('DesktopServer::start')
    expect(libRs).toContain('desktop_bridge_info')

    const viteConfig = readFileSync(join(root, 'app', 'vite.config.ts'), 'utf8')
    expect(viteConfig).toContain('127.0.0.1:4000')
    expect(existsSync(join(root, 'app', 'e2e', 'desktop-auth.spec.ts'))).toBe(true)
  }, 30_000)

  it('supports non-React web frameworks (vue) without injecting React-only settings panel', async () => {
    const parent = makeTempDir('vue')
    const root = join(parent, 'vue-desktop')
    const result = await createDesktopTauri({
      root,
      name: 'vue-desktop',
      framework: 'vue',
      packages: [],
      install: false,
      requireInject: false,
    })

    expect(DESKTOP_FRAMEWORKS).toContain('vue')
    expect(result.packages).toContain('@molecule/app-auth')
    expect(result.packages).not.toContain('@molecule/app-settings-panel-react')
    const rootPkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
      molecule: Record<string, string>
    }
    expect(rootPkg.molecule).toEqual({
      projectType: 'desktop',
      desktop: 'tauri',
      backend: 'rust',
      framework: 'vue',
    })
    const viteConfig = readFileSync(join(root, 'app', 'vite.config.ts'), 'utf8')
    expect(viteConfig).toContain('127.0.0.1:4000')
    expect(existsSync(join(root, 'src-tauri', 'tauri.conf.json'))).toBe(true)
  }, 30_000)
})

describe('mlcl check integration for desktop projects', () => {
  it('plans frontend checks for app/ and Rust Cargo checks for src-tauri/', () => {
    const root = makeTempDir('check')
    mkdirSync(join(root, 'app'), { recursive: true })
    mkdirSync(join(root, 'src-tauri'), { recursive: true })
    writeFileSync(
      join(root, 'package.json'),
      JSON.stringify({
        name: 'desktop-demo',
        private: true,
        workspaces: ['app'],
        molecule: { projectType: 'desktop', desktop: 'tauri', backend: 'rust', framework: 'react' },
      }),
    )
    writeFileSync(
      join(root, 'app', 'package.json'),
      JSON.stringify({
        name: 'desktop-demo-app',
        scripts: {
          typecheck: 'tsc --noEmit',
          lint: 'eslint src',
          build: 'vite build',
          test: 'vitest run',
        },
      }),
    )
    writeFileSync(
      join(root, 'src-tauri', 'Cargo.toml'),
      tauriCargoManifest('demo-tauri', 'demo_tauri_lib'),
    )
    writeFileSync(
      join(root, 'src-tauri', 'tauri.conf.json'),
      JSON.stringify(buildTauriConfig('desktop-demo', 'dev.molecule.desktop-demo')),
    )

    const unlockedPackages = discoverPackages(root)
    const unlockedPlan = planCheckSteps(unlockedPackages, {
      steps: ['typecheck', 'lint', 'build', 'unit'],
      budgetMs: 600_000,
    })
    expect(unlockedPlan.steps.map((s) => `${s.name}: ${s.command}`)).toEqual(
      expect.arrayContaining([
        'typecheck (app): npm run --silent typecheck',
        'lint (app): npm run --silent lint',
        'build (app): npm run --silent build',
        'unit (app): CI=1 npm run --silent test',
        'typecheck (src-tauri): cargo check',
        'lint (src-tauri): cargo clippy --all-targets -- -D warnings',
        'build (src-tauri): cargo build',
        'unit (src-tauri): cargo test',
      ]),
    )

    // Once Cargo.lock is present, Cargo steps pass --locked.
    writeFileSync(join(root, 'src-tauri', 'Cargo.lock'), '# lockfile\n')
    const lockedPackages = discoverPackages(root)
    const lockedPlan = planCheckSteps(lockedPackages, {
      steps: ['typecheck', 'lint', 'build', 'unit'],
      budgetMs: 600_000,
    })
    expect(lockedPlan.steps.map((s) => `${s.name}: ${s.command}`)).toEqual(
      expect.arrayContaining([
        'typecheck (app): npm run --silent typecheck',
        'lint (app): npm run --silent lint',
        'build (app): npm run --silent build',
        'unit (app): CI=1 npm run --silent test',
        'typecheck (src-tauri): cargo check --locked',
        'lint (src-tauri): cargo clippy --locked --all-targets -- -D warnings',
        'build (src-tauri): cargo build --locked',
        'unit (src-tauri): cargo test --locked',
      ]),
    )
  })
})
