/** Assemble a first-class Tauri v2 desktop workspace (Rust embedded API + Molecule web app). */

import { existsSync } from 'node:fs'
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deflateSync } from 'node:zlib'

import { CLI_COMMAND } from '#cli-command'
import { execa } from 'execa'
import { z } from 'zod'

import { npmInstall } from './npm-install.js'
import {
  CONCURRENTLY_VERSION,
  ensureRootNpmrc,
  ENV_SECRETS_GITIGNORE,
  FULL_STACK_DEV_SCRIPT,
  getTemplatesDir,
} from './scaffold.js'

const CLI_PATH = fileURLToPath(new URL('../../bin/run.js', import.meta.url))
const API_LISTEN_ADDRESS = '127.0.0.1:4000'
const VITE_DEFINE_CONFIG = 'export default defineConfig('

/** Pinned molecule commit carrying `molecule-api-desktop-tauri`. */
export const MOLECULE_DESKTOP_RUNTIME_REV = 'c526d578ffdf8afeb5f11551fe37b3ce1da6e028'

/** Web frameworks supported by the Tauri v2 desktop target. */
export const DESKTOP_FRAMEWORKS = ['react', 'vue', 'svelte', 'solid', 'angular'] as const
export type DesktopFramework = (typeof DESKTOP_FRAMEWORKS)[number]

/** Optional on-device web storage packages supported seamlessly in desktop apps. */
export const DESKTOP_LOCAL_STORAGE_PACKAGES = [
  '@molecule/app-local-database',
  '@molecule/app-local-database-sqlite-wasm',
  '@molecule/app-local-blob-store',
  '@molecule/app-local-blob-store-web',
] as const

const DESKTOP_VITE_PROXY = `// Proxy /api, /health, and /socket.io to the embedded loopback Rust desktop API.
if (!process.env.VITE_API_URL) {
  const target = \`http://\${process.env.MOLECULE_LISTEN_ADDR || '${API_LISTEN_ADDRESS}'}\`
  for (const proxy of [config.server?.proxy, config.preview?.proxy]) {
    for (const path of ['/api', '/health', '/socket.io']) {
      const options = proxy?.[path]
      if (options && typeof options !== 'string') {
        options.target = target
        if (path === '/api') options.ws = true
      }
    }
  }
}
`

const frontendResult = z.object({
  packages: z.array(z.string()),
  injectSkipped: z.array(z.string()).optional(),
  pendingSetup: z.array(z.string()).optional(),
})

export interface DesktopTauriOptions {
  root: string
  name: string
  framework: DesktopFramework
  packages: string[]
  install: boolean
  requireInject: boolean
  locales?: string
  theme?: string
  idePreview?: boolean
}

export interface DesktopTauriResult {
  packages: string[]
  pendingSetup: string[]
  identifier: string
}

/** Identify a Tauri v2 desktop Rust crate directory (`Cargo.toml` + `tauri.conf.json`). */
export function isTauriDesktopRustDir(dir: string): boolean {
  return existsSync(join(dir, 'Cargo.toml')) && existsSync(join(dir, 'tauri.conf.json'))
}

/** Locate `src-tauri` from inside a desktop workspace or its shell crate. */
export function detectDesktopTauriProject(start: string): string | undefined {
  for (let dir = resolve(start); ; dir = dirname(dir)) {
    if (isTauriDesktopRustDir(dir)) return dir
    if (isTauriDesktopRustDir(join(dir, 'src-tauri'))) return join(dir, 'src-tauri')
    if (dirname(dir) === dir) return undefined
  }
}

/** Derive a valid reverse-DNS Tauri v2 bundle identifier from a lowercase project slug. */
export function tauriBundleIdentifier(slug: string): string {
  const cleaned = slug
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
  const segment = cleaned && !cleaned.endsWith('-app') ? cleaned : `${cleaned || 'desktop'}-desktop`
  return `dev.molecule.${segment}`
}

/** Derive a valid Cargo package name for the Tauri v2 desktop shell. */
export function tauriCrateName(slug: string): string {
  const base = /^\d/.test(slug) ? `molecule-${slug}` : slug
  return `${base}-tauri`
}

/** Derive a valid Rust library target identifier from a Cargo package name. */
export function tauriLibName(crateName: string): string {
  return `${crateName.replace(/-/g, '_')}_lib`
}

/** Build the Tauri v2 `tauri.conf.json` manifest matching Molecule's Vite dev/build layout. */
export function buildTauriConfig(name: string, identifier: string): Record<string, unknown> {
  return {
    $schema: 'https://schema.tauri.app/config/2',
    productName: name,
    version: '0.1.0',
    identifier,
    build: {
      beforeDevCommand: 'npm run dev:app',
      devUrl: 'http://127.0.0.1:3000',
      beforeBuildCommand: 'npm run build:app',
      frontendDist: '../app/dist',
    },
    app: {
      windows: [
        {
          label: 'main',
          title: name,
          width: 1200,
          height: 800,
          resizable: true,
        },
      ],
      security: {
        csp: "default-src 'self'; connect-src 'self' http://127.0.0.1:* http://localhost:* ws://127.0.0.1:* ws://localhost:*; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'",
      },
    },
    bundle: {
      active: true,
      targets: 'all',
      icon: ['icons/32x32.png', 'icons/128x128.png', 'icons/icon.png'],
    },
  }
}

/** Build the default Tauri v2 window capability file (`capabilities/default.json`). */
export function buildTauriCapability(): Record<string, unknown> {
  return {
    $schema: 'https://gen.schemas.tauri.app/schema/capability',
    identifier: 'default',
    description: 'Default capability for the main Molecule desktop window.',
    windows: ['main'],
    permissions: ['core:default'],
  }
}

/** Build `src-tauri/Cargo.toml` depending on Tauri v2 and the pinned Molecule desktop crate. */
export function tauriCargoManifest(
  crateName: string,
  libName: string,
  runtimeRev = MOLECULE_DESKTOP_RUNTIME_REV,
): string {
  const runtime = `git = "https://github.com/molecule-dev/molecule.git", rev = "${runtimeRev}"`
  return `[package]
name = "${crateName}"
version = "0.1.0"
description = "Molecule Tauri v2 desktop shell"
edition = "2024"
rust-version = "1.85"
publish = false

[lib]
name = "${libName}"
crate-type = ["staticlib", "cdylib", "rlib"]

[features]
default = ["tauri-shell"]
tauri-shell = ["dep:tauri"]

[build-dependencies]
tauri-build = { version = "2", features = [] }

[dependencies]
molecule-api-desktop-tauri = { ${runtime} }
serde = { version = "1", features = ["derive"] }
serde_json = "1"
tauri = { version = "2", optional = true, features = [] }
tokio = { version = "1", features = ["macros", "rt-multi-thread", "signal"] }
`
}

function tauriBuildRs(): string {
  return `fn main() {
    #[cfg(feature = "tauri-shell")]
    tauri_build::build();
}
`
}

function tauriLibRs(appName: string, identifier: string): string {
  const escapedName = appName.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
  return `use std::{env, path::PathBuf};

use molecule_api_desktop_tauri::DesktopServerConfig;

pub const APP_NAME: &str = "${escapedName}";
pub const BUNDLE_IDENTIFIER: &str = "${identifier}";

/// Build the embedded loopback Molecule desktop server configuration.
#[must_use]
pub fn desktop_server_config() -> DesktopServerConfig {
    let mut config = DesktopServerConfig::for_app(APP_NAME, BUNDLE_IDENTIFIER);
    if let Ok(raw_port) = env::var("MOLECULE_DESKTOP_PORT")
        && let Ok(port) = raw_port.trim().parse::<u16>()
    {
        config = config.with_bind_port(port);
    }
    if let Ok(data_dir) = env::var("MOLECULE_DESKTOP_DATA_DIR")
        && !data_dir.trim().is_empty()
    {
        config = config.with_data_dir(PathBuf::from(data_dir));
    }
    if let Ok(db_path) = env::var("MOLECULE_DESKTOP_DB_PATH")
        && !db_path.trim().is_empty()
    {
        config = config.with_database_path(PathBuf::from(db_path));
    }
    if let Ok(migrations_dir) = env::var("MOLECULE_DESKTOP_MIGRATIONS_DIR")
        && !migrations_dir.trim().is_empty()
    {
        config = config.with_migrations_dir(PathBuf::from(migrations_dir));
    }
    if let Ok(token) = env::var("MOLECULE_DESKTOP_TOKEN")
        && !token.trim().is_empty()
    {
        config = config.with_desktop_token(token);
    }
    config
}

#[cfg(feature = "tauri-shell")]
mod tauri_app {
    use std::sync::Arc;

    use molecule_api_desktop_tauri::{
        DesktopBridgeInfo, DesktopServer, DesktopServerHandle,
    };
    use tauri::Manager;

    pub struct EmbeddedApi(Arc<DesktopServerHandle>);

    #[tauri::command]
    fn desktop_bridge_info(api: tauri::State<'_, EmbeddedApi>) -> DesktopBridgeInfo {
        api.0.bridge_info()
    }

    #[cfg_attr(mobile, tauri::mobile_entry_point)]
    pub fn run() {
        tauri::Builder::default()
            .setup(|app| {
                let handle = tauri::async_runtime::block_on(DesktopServer::start(
                    super::desktop_server_config().with_generated_desktop_token(),
                ))?;
                app.manage(EmbeddedApi(Arc::new(handle)));
                Ok(())
            })
            .invoke_handler(tauri::generate_handler![desktop_bridge_info])
            .run(tauri::generate_context!())
            .expect("error while running tauri application");
    }
}

#[cfg(feature = "tauri-shell")]
pub use tauri_app::run;

#[cfg(test)]
mod tests {
    use std::net::Ipv4Addr;

    use molecule_api_desktop_tauri::DesktopServer;

    use super::{BUNDLE_IDENTIFIER, desktop_server_config};

    #[tokio::test]
    async fn embedded_desktop_api_boots_on_loopback() {
        let config = desktop_server_config()
            .with_bind_port(0)
            .with_database_path(":memory:");
        assert_eq!(config.identifier, BUNDLE_IDENTIFIER);
        let handle = DesktopServer::start(config)
            .await
            .expect("desktop api boots");
        assert_eq!(handle.addr().ip(), Ipv4Addr::LOCALHOST);
        assert!(handle.is_healthy().await);
        handle.shutdown().await.expect("desktop api shuts down");
    }
}
`
}

function tauriMainRs(libName: string): string {
  return `#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[cfg(feature = "tauri-shell")]
fn main() {
    ${libName}::run();
}

#[cfg(not(feature = "tauri-shell"))]
#[tokio::main]
async fn main() -> std::process::ExitCode {
    use molecule_api_desktop_tauri::{ctrl_c_or_terminate, run_until_shutdown};

    let mut config = ${libName}::desktop_server_config();
    if std::env::var("MOLECULE_DESKTOP_PORT").is_err() {
        config = config.with_bind_port(4000);
    }
    match run_until_shutdown(config, ctrl_c_or_terminate()).await {
        Ok(_) => std::process::ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("desktop api failed: {error}");
            std::process::ExitCode::FAILURE
        }
    }
}
`
}

function tauriDesktopApiBinRs(libName: string): string {
  return `use std::process::ExitCode;

use molecule_api_desktop_tauri::{ctrl_c_or_terminate, run_until_shutdown};

#[tokio::main]
async fn main() -> ExitCode {
    let mut config = ${libName}::desktop_server_config();
    if std::env::var("MOLECULE_DESKTOP_PORT").is_err() {
        config = config.with_bind_port(4000);
    }
    match run_until_shutdown(config, ctrl_c_or_terminate()).await {
        Ok(_) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("desktop-api failed: {error}");
            ExitCode::FAILURE
        }
    }
}
`
}

function desktopIconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" role="img" aria-label="Molecule Desktop">
  <rect width="128" height="128" rx="28" fill="#182748"/>
  <line x1="64" y1="64" x2="64" y2="30" stroke="#7aa2f7" stroke-width="6" stroke-linecap="round"/>
  <line x1="64" y1="64" x2="94" y2="82" stroke="#7aa2f7" stroke-width="6" stroke-linecap="round"/>
  <line x1="64" y1="64" x2="34" y2="82" stroke="#7aa2f7" stroke-width="6" stroke-linecap="round"/>
  <circle cx="64" cy="64" r="14" fill="#4070e0"/>
  <circle cx="64" cy="28" r="10" fill="#9eceff"/>
  <circle cx="96" cy="84" r="10" fill="#9eceff"/>
  <circle cx="32" cy="84" r="10" fill="#9eceff"/>
</svg>
`
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[n] = c >>> 0
  }
  return table
})()

function crc32(buffer: Buffer): number {
  let c = 0xffffffff
  for (let i = 0; i < buffer.length; i++) {
    c = CRC_TABLE[(c ^ buffer[i]!) & 0xff]! ^ (c >>> 8)
  }
  return (c ^ 0xffffffff) >>> 0
}

function pngChunk(type: string, data: Buffer): Buffer {
  const typeBytes = Buffer.from(type, 'ascii')
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length, 0)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([typeBytes, data])), 0)
  return Buffer.concat([length, typeBytes, data, crc])
}

/** Generate a valid square RGBA PNG icon for Tauri v2's compile-time icon validation. */
export function createRgbaPng(size: number): Buffer {
  const stride = size * 4 + 1
  const raw = Buffer.alloc(stride * size)
  const cx = (size - 1) / 2
  const cy = (size - 1) / 2
  const outer = size * 0.42
  const inner = size * 0.2
  for (let y = 0; y < size; y++) {
    const rowOffset = y * stride
    raw[rowOffset] = 0 // filter type: None
    for (let x = 0; x < size; x++) {
      const dx = x - cx
      const dy = y - cy
      const dist = Math.hypot(dx, dy)
      const px = rowOffset + 1 + x * 4
      if (dist <= inner) {
        // Molecule accent core (#9eceff)
        raw[px] = 0x9e
        raw[px + 1] = 0xce
        raw[px + 2] = 0xff
        raw[px + 3] = 0xff
      } else if (dist <= outer) {
        // Molecule primary blue (#4070e0)
        raw[px] = 0x40
        raw[px + 1] = 0x70
        raw[px + 2] = 0xe0
        raw[px + 3] = 0xff
      } else {
        // Deep slate badge (#182748)
        raw[px] = 0x18
        raw[px + 1] = 0x27
        raw[px + 2] = 0x48
        raw[px + 3] = 0xff
      }
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // color type: RGBA
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

/** Write the complete `src-tauri/` Tauri v2 desktop shell backed by `molecule-api-desktop-tauri`. */
async function writeTauriShell(
  tauriDir: string,
  name: string,
  identifier: string,
  runtimeRev: string,
): Promise<void> {
  const crateName = tauriCrateName(name)
  const libName = tauriLibName(crateName)
  await mkdir(join(tauriDir, 'src', 'bin'), { recursive: true })
  await mkdir(join(tauriDir, 'capabilities'), { recursive: true })
  await mkdir(join(tauriDir, 'icons'), { recursive: true })

  await Promise.all([
    writeFile(join(tauriDir, 'Cargo.toml'), tauriCargoManifest(crateName, libName, runtimeRev), {
      flag: 'wx',
    }),
    writeFile(join(tauriDir, 'build.rs'), tauriBuildRs(), { flag: 'wx' }),
    writeFile(
      join(tauriDir, 'tauri.conf.json'),
      JSON.stringify(buildTauriConfig(name, identifier), null, 2) + '\n',
      { flag: 'wx' },
    ),
    writeFile(
      join(tauriDir, 'capabilities', 'default.json'),
      JSON.stringify(buildTauriCapability(), null, 2) + '\n',
      { flag: 'wx' },
    ),
    writeFile(join(tauriDir, 'src', 'lib.rs'), tauriLibRs(name, identifier), { flag: 'wx' }),
    writeFile(join(tauriDir, 'src', 'main.rs'), tauriMainRs(libName), { flag: 'wx' }),
    writeFile(join(tauriDir, 'src', 'bin', 'desktop-api.rs'), tauriDesktopApiBinRs(libName), {
      flag: 'wx',
    }),
    writeFile(join(tauriDir, 'icons', 'icon.svg'), desktopIconSvg(), { flag: 'wx' }),
    writeFile(join(tauriDir, 'icons', '32x32.png'), createRgbaPng(32), { flag: 'wx' }),
    writeFile(join(tauriDir, 'icons', '128x128.png'), createRgbaPng(128), { flag: 'wx' }),
    writeFile(join(tauriDir, 'icons', 'icon.png'), createRgbaPng(128), { flag: 'wx' }),
    writeFile(join(tauriDir, '.gitignore'), '/target/\n', { flag: 'wx' }),
  ])
}

/** Create a Tauri v2 desktop workspace with a Molecule web frontend and embedded Rust API. */
export async function createDesktopTauri(
  options: DesktopTauriOptions,
): Promise<DesktopTauriResult> {
  const { root, name, framework, install } = options
  if (!DESKTOP_FRAMEWORKS.includes(framework)) {
    throw new Error(
      `Desktop projects support web frameworks (${DESKTOP_FRAMEWORKS.join(', ')}), not "${framework}".`,
    )
  }
  const app = join(root, 'app')
  const tauriDir = join(root, 'src-tauri')
  const identifier = tauriBundleIdentifier(name)

  const nonAppPackages = options.packages.filter((item) => !item.startsWith('@molecule/app-'))
  if (nonAppPackages.length > 0) {
    throw new Error(
      `Desktop scaffolds wire the embedded Rust API in src-tauri/; pass @molecule/app-* packages instead of ${nonAppPackages.join(', ')}.`,
    )
  }

  const frontendPackages = new Set(['@molecule/app-auth', ...options.packages])
  if (framework === 'react') {
    frontendPackages.add('@molecule/app-settings-panel-react')
  }

  await mkdir(root, { recursive: true })
  const reserved = ['app', 'src-tauri', 'package.json', 'package-lock.json', 'node_modules']
  const conflicts = (await readdir(root)).filter((entry) => reserved.includes(entry))
  if (conflicts.length > 0) {
    throw new Error(`The desktop scaffold would overwrite ${conflicts.join(', ')}.`)
  }

  const manifest = {
    name,
    private: true,
    version: '0.1.0',
    workspaces: ['app'],
    scripts: {
      dev: FULL_STACK_DEV_SCRIPT,
      'dev:api':
        'cargo run --manifest-path src-tauri/Cargo.toml --no-default-features --bin desktop-api',
      'dev:app': 'npm run dev --workspace=app',
      'dev:desktop': 'cargo tauri dev',
      build: 'npm run build --workspace=app && cargo build --manifest-path src-tauri/Cargo.toml',
      'build:app': 'npm run build --workspace=app',
      'build:desktop': 'cargo tauri build',
      'test:e2e': 'npm run test:e2e --workspace=app --',
    },
    devDependencies: { concurrently: CONCURRENTLY_VERSION },
    molecule: {
      projectType: 'desktop',
      desktop: 'tauri',
      backend: 'rust',
      framework,
    },
  }

  const manifestPath = join(root, 'package.json')
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' })
  const created = [manifestPath, join(root, 'package-lock.json'), join(root, 'node_modules')]

  try {
    const npmrc = join(root, '.npmrc')
    if (!existsSync(npmrc)) {
      await ensureRootNpmrc(root)
      created.push(npmrc)
    }

    await mkdir(tauriDir)
    created.push(tauriDir)
    await writeTauriShell(tauriDir, name, identifier, MOLECULE_DESKTOP_RUNTIME_REV)

    await mkdir(app)
    created.push(app)
    const args = [
      CLI_PATH,
      'create',
      app,
      '--project-name',
      `${name}-app`,
      '--type',
      'app',
      '--framework',
      framework,
      '--no-interactive',
      '--json',
      '--no-verify',
    ]
    if (frontendPackages.size > 0) {
      args.push('--packages', [...frontendPackages].join(','))
    }
    if (!install) args.push('--skip-install')
    if (options.requireInject) args.push('--require-inject')
    if (options.locales) args.push('--locales', options.locales)
    if (options.theme) args.push('--theme', options.theme)
    if (options.idePreview) args.push('--ide-preview')

    const result = await execa(process.execPath, args, { cwd: root, reject: false })
    if (result.failed) {
      const detail = result.stderr.trim() || result.stdout.trim() || result.shortMessage
      throw new Error(
        `The ${framework} frontend scaffold failed before it could finish.\n${detail}`,
      )
    }
    const frontend = frontendResult.parse(JSON.parse(result.stdout))
    if (install && (frontend.pendingSetup?.length || frontend.injectSkipped?.length)) {
      throw new Error(`The ${framework} frontend could not finish wiring the selected packages.`)
    }

    const viteConfig = join(app, 'vite.config.ts')
    if (existsSync(viteConfig)) {
      const viteSource = await readFile(viteConfig, 'utf8')
      if (!viteSource.includes(VITE_DEFINE_CONFIG)) {
        throw new Error(`The ${framework} Vite scaffold export changed.`)
      }
      await writeFile(
        viteConfig,
        viteSource.replace(VITE_DEFINE_CONFIG, `${DESKTOP_VITE_PROXY}\n${VITE_DEFINE_CONFIG}`),
      )
    }

    if (framework === 'react') {
      const rustTemplates = join(getTemplatesDir(), 'rust/full-stack')
      const desktopTemplates = join(getTemplatesDir(), 'desktop')
      await mkdir(join(app, 'src', '__tests__'), { recursive: true })
      await mkdir(join(app, 'src', 'test-utils'), { recursive: true })
      await mkdir(join(app, 'e2e'), { recursive: true })
      for (const rel of [
        'src/__tests__/Home.test.tsx',
        'src/test-utils/renderApp.tsx',
        'vitest.config.ts',
      ]) {
        await writeFile(join(app, rel), await readFile(join(rustTemplates, `${rel}.tpl`)), {
          flag: 'wx',
        })
      }
      for (const rel of ['src/components/Header.tsx', 'src/components/Header.test.tsx']) {
        await writeFile(join(app, rel), await readFile(join(rustTemplates, `${rel}.tpl`)))
      }
      await writeFile(
        join(app, 'e2e', 'desktop-auth.spec.ts'),
        await readFile(join(desktopTemplates, 'e2e', 'desktop-auth.spec.ts.tpl')),
        { flag: 'wx' },
      )
    }

    if (install) {
      await npmInstall(root, { preferOffline: true, wholeTree: true })
      const lockfile = await execa(
        'cargo',
        ['generate-lockfile', '--manifest-path', join(tauriDir, 'Cargo.toml')],
        { cwd: root, reject: false },
      )
      if (lockfile.failed) {
        const detail = lockfile.stderr.trim() || lockfile.shortMessage
        throw new Error(`cargo generate-lockfile failed for src-tauri.\n${detail}`)
      }
    }

    const ignore = join(root, '.gitignore')
    if (!existsSync(ignore)) {
      await writeFile(
        ignore,
        `node_modules/\nsrc-tauri/target/\n${ENV_SECRETS_GITIGNORE}\n*.sqlite3*\n*.log\n.DS_Store\n.mol-*\n`,
        { flag: 'wx' },
      )
      created.push(ignore)
    }

    return {
      packages: [...new Set(frontend.packages)].sort(),
      pendingSetup: install
        ? []
        : [
            'npm install',
            `${CLI_COMMAND} inject --force -p app`,
            'cargo generate-lockfile --manifest-path src-tauri/Cargo.toml',
          ],
      identifier,
    }
  } catch (error) {
    await Promise.all(created.map((path) => rm(path, { force: true, recursive: true })))
    throw error
  }
}
