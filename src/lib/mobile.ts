/**
 * Mobile app scaffolding, Capacitor build sync, and Apple App Store / Google Play
 * compliance preflight for Molecule projects.
 *
 * Designed around Molecule's monorepo layout (`app/` + `api/`) as well as standalone
 * frontend projects. Every preflight rule maps to a concrete store-review rejection
 * class or runtime failure in Capacitor WebViews.
 *
 * @module
 */

import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

import { CLI_COMMAND } from '#cli-command'

/** Exact pinned Capacitor 9 toolchain versions written by `mlcl mobile init`. */
export const CAPACITOR_VERSIONS = {
  '@capacitor/core': '9.1.1',
  '@capacitor/cli': '9.1.1',
  '@capacitor/ios': '9.1.1',
  '@capacitor/android': '9.1.1',
  '@capacitor/app': '9.0.2',
  '@capacitor/preferences': '9.0.2',
  '@capacitor/push-notifications': '9.0.2',
  '@capacitor/status-bar': '9.0.2',
  '@capacitor/splash-screen': '9.0.2',
  '@capacitor/keyboard': '9.0.0',
  '@capacitor/haptics': '9.0.0',
  '@capacitor/share': '9.0.2',
  '@capacitor/network': '9.0.2',
  '@capacitor/assets': '4.0.0',
} as const

/** Minimum Android `targetSdkVersion` enforced by Google Play (Aug 2026+ = Android 16 / API 36). */
export const MIN_ANDROID_TARGET_SDK = 36

/** Signing secret file patterns that must never be tracked in git. */
export const SIGNING_SECRET_PATTERNS = [
  '*.keystore',
  '*.jks',
  '*.p8',
  '*.p12',
  '*.mobileprovision',
  'play-service-account.json',
  'firebase-service-account.json',
  'AuthKey_*.p8',
  'key.properties',
] as const

const PLACEHOLDER_APP_ID_PATTERNS = [
  /^com\.example(\.|$)/,
  /^com\.company(\.|$)/,
  /^com\.yourapp(\.|$)/,
  /^com\.yourcompany(\.|$)/,
  /^com\.mycompany(\.|$)/,
  /^com\.app\.example$/,
  /^dev\.molecule\.example$/,
  /^io\.ionic\.starter$/,
  /^com\.capacitorjs\.app$/,
]

const THIRD_PARTY_OAUTH_PACKAGES = [
  '@molecule/api-oauth-google',
  '@molecule/api-oauth-github',
  '@molecule/api-oauth-facebook',
  '@molecule/api-oauth-discord',
  '@molecule/api-oauth-twitter',
  '@molecule/api-oauth-x',
  '@molecule/api-oauth-linkedin',
  '@molecule/api-oauth-slack',
  '@molecule/api-oauth-microsoft',
]

/** Resolved directory layout of a Molecule project for mobile commands. */
export interface MobileProjectLayout {
  /** Workspace / repo root directory. */
  projectRoot: string
  /** Directory containing the frontend Vite/web app (`<root>/app` or `<root>`). */
  appDir: string
  /** Relative path from `projectRoot` to `appDir` (e.g. `'app'` or `'.'`). */
  appRelDir: string
  /** Directory containing the Molecule API (`<root>/api`), if present. */
  apiDir?: string
  /** Path to `capacitor.config.ts` or `capacitor.config.json`, if present. */
  capacitorConfigPath?: string
  /** Detected Vite `build.outDir` relative to `appDir` (defaults to `'dist'`). */
  viteOutDir: string
}

/** Parsed fields from `capacitor.config.ts` or `capacitor.config.json`. */
export interface ParsedCapacitorConfig {
  appId?: string
  appName?: string
  webDir?: string
  androidScheme?: string
  iosScheme?: string
}

/** Options for `scaffoldMobileProject()`. */
export interface MobileInitOptions {
  /** Path to the project root (monorepo root or standalone frontend dir). */
  projectRoot: string
  /** Reverse-DNS app bundle / package identifier (e.g. `com.acme.app`). */
  appId: string
  /** Human-readable display name (e.g. `Acme App`). */
  appName: string
  /** Production HTTPS API origin (e.g. `https://api.acme.example`). */
  apiUrl?: string
  /** Include Fastlane `Appfile` and `Fastfile` (default `true`). */
  fastlane?: boolean
  /** Include `.github/workflows/mobile-release.yml` (default `true`). */
  githubActions?: boolean
  /** Overwrite existing generated files if present (default `false`). */
  force?: boolean
}

/** Result returned by `scaffoldMobileProject()`. */
export interface MobileInitResult {
  layout: MobileProjectLayout
  createdFiles: string[]
  updatedFiles: string[]
  skippedFiles: string[]
  nextSteps: string[]
}

/** Severity level for a `mlcl mobile check` finding. */
export type MobileCheckLevel = 'error' | 'warning' | 'info'

/** Single finding emitted by `checkMobileReleaseReadiness()`. */
export interface MobileCheckIssue {
  code: string
  level: MobileCheckLevel
  title: string
  message: string
  fix: string
  file?: string
}

/** Full report returned by `checkMobileReleaseReadiness()`. */
export interface MobileCheckReport {
  passed: boolean
  layout: MobileProjectLayout
  config: ParsedCapacitorConfig | null
  issues: MobileCheckIssue[]
  errors: MobileCheckIssue[]
  warnings: MobileCheckIssue[]
  infos: MobileCheckIssue[]
}

/** Options for `checkMobileReleaseReadiness()`. */
export interface MobileCheckOptions {
  /** Explicit `VITE_API_URL` value to validate (overrides env files). */
  apiUrl?: string
}

/** Options for `syncMobileProject()`. */
export interface MobileSyncOptions {
  /** Path to the project root. */
  projectRoot: string
  /** Production API URL injected as `VITE_API_URL` during web build. */
  apiUrl?: string
  /** Optional target platform (`'ios'` or `'android'`); syncs all added platforms when omitted. */
  platform?: 'ios' | 'android'
  /** Allow `http://` API URLs for local LAN device testing (never for store releases). */
  allowHttp?: boolean
  /** Skip running the frontend build before `cap sync`. */
  skipBuild?: boolean
  /** Run `@capacitor/assets generate` if an `assets/icon.png` source exists (default `true`). */
  generateAssets?: boolean
}

/**
 * Validates an iOS Bundle ID / Android Application ID against Apple & Google rules
 * and rejects placeholder identifiers.
 *
 * @param appId - Candidate reverse-DNS identifier (e.g. `com.acme.app`).
 * @returns Validation result with an actionable reason when invalid.
 */
export function validateMobileAppId(appId: string): { valid: boolean; reason?: string } {
  const trimmed = appId.trim()
  if (!trimmed) {
    return { valid: false, reason: 'App ID is empty.' }
  }
  if (!/^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*)+$/.test(trimmed)) {
    return {
      valid: false,
      reason:
        `Invalid reverse-DNS appId "${trimmed}". Use at least two dot-separated lowercase segments ` +
        `starting with a letter (letters and digits only; hyphens fail Android Gradle and underscores fail Apple App Store Connect), ` +
        `such as "com.company.appname".`,
    }
  }
  if (PLACEHOLDER_APP_ID_PATTERNS.some((pattern) => pattern.test(trimmed))) {
    return {
      valid: false,
      reason:
        `App ID "${trimmed}" looks like a placeholder. Replace it with your own reverse-DNS ` +
        `domain before building for Apple App Store or Google Play.`,
    }
  }
  return { valid: true }
}

/**
 * Detects Molecule monorepo (`app/` + `api/`) vs standalone frontend layout.
 *
 * @param projectRootInput - Directory path to inspect.
 * @returns Resolved `MobileProjectLayout`.
 */
export function resolveMobileProjectLayout(projectRootInput: string): MobileProjectLayout {
  const projectRoot = resolve(projectRootInput)
  const monorepoAppDir = join(projectRoot, 'app')
  const monorepoApiDir = join(projectRoot, 'api')

  const isMonorepo = existsSync(join(monorepoAppDir, 'package.json'))
  const appDir = isMonorepo ? monorepoAppDir : projectRoot
  const appRelDir = isMonorepo ? 'app' : '.'
  const apiDir = existsSync(join(monorepoApiDir, 'package.json')) ? monorepoApiDir : undefined

  const capCandidates = [
    join(appDir, 'capacitor.config.ts'),
    join(appDir, 'capacitor.config.json'),
    join(projectRoot, 'capacitor.config.ts'),
    join(projectRoot, 'capacitor.config.json'),
  ]
  const capacitorConfigPath = capCandidates.find((p) => existsSync(p))

  const viteOutDir = detectViteOutDir(appDir)

  return {
    projectRoot,
    appDir,
    appRelDir,
    apiDir,
    capacitorConfigPath,
    viteOutDir,
  }
}

/**
 * Parses `build.outDir` from `vite.config.{ts,mts,js,mjs}`, defaulting to `'dist'`.
 *
 * @param appDir - Frontend directory containing Vite config.
 * @returns Normalized relative output directory (no leading `./`).
 */
function stripJsComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\])\/\/.*$/gm, '$1')
}

export function detectViteOutDir(appDir: string): string {
  for (const name of ['vite.config.ts', 'vite.config.mts', 'vite.config.js', 'vite.config.mjs']) {
    const file = join(appDir, name)
    if (!existsSync(file)) continue
    const content = stripJsComments(readFileSync(file, 'utf-8'))
    const match = content.match(/\boutDir\s*:\s*['"`]([^'"`]+)['"`]/)
    if (match?.[1]) {
      return match[1].replace(/^\.\//, '').replace(/\/+$/, '')
    }
  }
  return 'dist'
}

/**
 * Parses key fields (`appId`, `appName`, `webDir`, `androidScheme`, `iosScheme`) from
 * a `capacitor.config.ts` or `capacitor.config.json` file.
 *
 * @param filePath - Path to the Capacitor config file.
 * @returns Extracted config fields.
 */
export function parseCapacitorConfig(filePath: string): ParsedCapacitorConfig {
  const raw = readFileSync(filePath, 'utf-8')
  if (filePath.endsWith('.json')) {
    const parsed = JSON.parse(raw) as {
      appId?: string
      appName?: string
      webDir?: string
      server?: { androidScheme?: string; iosScheme?: string }
    }
    return {
      appId: parsed.appId,
      appName: parsed.appName,
      webDir: parsed.webDir?.replace(/^\.\//, '').replace(/\/+$/, ''),
      androidScheme: parsed.server?.androidScheme,
      iosScheme: parsed.server?.iosScheme,
    }
  }

  const stripped = stripJsComments(raw)
  const pick = (key: string): string | undefined => {
    const match = stripped.match(new RegExp(`\\b${key}\\s*:\\s*['"\`]([^'"\`]+)['"\`]`))
    return match?.[1]
  }
  return {
    appId: pick('appId'),
    appName: pick('appName'),
    webDir: pick('webDir')?.replace(/^\.\//, '').replace(/\/+$/, ''),
    androidScheme: pick('androidScheme'),
    iosScheme: pick('iosScheme'),
  }
}

/**
 * Generates the contents of `capacitor.config.ts` with safe production mobile defaults.
 *
 * @param options - App identifier, display name, and web bundle directory.
 * @param options.appId - Reverse-DNS bundle / application ID.
 * @param options.appName - Display name shown under the app icon.
 * @param options.webDir - Vite build output directory (default `'dist'`).
 * @returns TypeScript source for `capacitor.config.ts`.
 */
export function generateCapacitorConfigTs(options: {
  appId: string
  appName: string
  webDir: string
}): string {
  const safeName = options.appName.replace(/'/g, "\\'")
  return `import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: '${options.appId}',
  appName: '${safeName}',
  webDir: '${options.webDir}',
  server: {
    androidScheme: 'https',
    iosScheme: 'capacitor',
  },
  plugins: {
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
    SplashScreen: {
      launchAutoHide: false,
      fadeOutDuration: 250,
    },
    Keyboard: {
      resize: 'native',
    },
  },
}

export default config
`
}

/**
 * Generates `fastlane/Appfile` for iOS and Android store uploads.
 *
 * @param appId - Reverse-DNS bundle / package identifier.
 * @returns Ruby source for `fastlane/Appfile`.
 */
export function generateFastlaneAppfile(appId: string): string {
  return `# Generated by ${CLI_COMMAND} mobile init
app_identifier("${appId}")
package_name("${appId}")
json_key_file(ENV["PLAY_SERVICE_ACCOUNT_JSON_PATH"]) if ENV["PLAY_SERVICE_ACCOUNT_JSON_PATH"]
`
}

/**
 * Generates `fastlane/Fastfile` with iOS TestFlight (`beta`) and Android Google Play
 * (`internal`, `production`) lanes using App Store Connect API keys and Play service accounts.
 *
 * @param appId - Reverse-DNS bundle / package identifier.
 * @returns Ruby source for `fastlane/Fastfile`.
 */
export function generateFastlaneFastfile(appId: string): string {
  return `# Generated by ${CLI_COMMAND} mobile init
default_platform(:ios)

platform :ios do
  desc "Build and upload a signed release build to TestFlight"
  lane :beta do
    setup_ci if is_ci

    api_key = app_store_connect_api_key(
      key_id: ENV.fetch("APP_STORE_CONNECT_API_KEY_ID"),
      issuer_id: ENV["APP_STORE_CONNECT_API_ISSUER_ID"] || ENV.fetch("APP_STORE_CONNECT_ISSUER_ID"),
      key_content: ENV["APP_STORE_CONNECT_API_KEY_CONTENT"] || ENV.fetch("APP_STORE_CONNECT_API_KEY_BASE64"),
      is_key_content_base64: true
    )

    match(
      type: "appstore",
      app_identifier: "${appId}",
      readonly: is_ci,
      api_key: api_key
    )

    increment_build_number(
      xcodeproj: "ios/App/App.xcodeproj",
      build_number: ENV.fetch("GITHUB_RUN_NUMBER", Time.now.strftime("%Y%m%d%H%M"))
    )

    workspace_path = File.expand_path("../ios/App/App.xcworkspace", __dir__)
    build_opts = {
      scheme: "App",
      export_method: "app-store"
    }
    if File.exist?(workspace_path)
      build_opts[:workspace] = "ios/App/App.xcworkspace"
    else
      build_opts[:project] = "ios/App/App.xcodeproj"
    end
    build_app(build_opts)

    upload_to_testflight(
      api_key: api_key,
      skip_waiting_for_build_processing: true
    )
  end
end

platform :android do
  def android_signing_properties
    return {} unless ENV["ANDROID_KEYSTORE_PASSWORD"] && ENV["ANDROID_KEY_ALIAS"] && ENV["ANDROID_KEY_PASSWORD"]
    app_root = File.expand_path("..", __dir__)
    keystore = File.expand_path(ENV.fetch("ANDROID_KEYSTORE_PATH", "android/release.keystore"), app_root)
    {
      "android.injected.signing.store.file" => keystore,
      "android.injected.signing.store.password" => ENV.fetch("ANDROID_KEYSTORE_PASSWORD"),
      "android.injected.signing.key.alias" => ENV.fetch("ANDROID_KEY_ALIAS"),
      "android.injected.signing.key.password" => ENV.fetch("ANDROID_KEY_PASSWORD")
    }
  end

  def bump_android_version_code
    raw = ENV["ANDROID_VERSION_CODE"] || ENV["GITHUB_RUN_NUMBER"]
    return unless raw && raw.match?(/\\A\\d+\\z/) && raw.to_i > 0
    gradle_file = File.expand_path("../android/app/build.gradle", __dir__)
    return unless File.exist?(gradle_file)
    content = File.read(gradle_file)
    updated = content.sub(/(\\bversionCode\\s*=?\\s*)\\d+/) { "#{Regexp.last_match(1)}#{raw.to_i}" }
    File.write(gradle_file, updated) if updated != content
  end

  desc "Build a signed Android App Bundle (.aab) and upload to a Google Play track"
  lane :deploy do |options|
    track = options[:track] || "internal"
    bump_android_version_code

    gradle(
      project_dir: "android",
      task: "bundle",
      build_type: "Release",
      print_command: false,
      properties: android_signing_properties
    )

    upload_opts = {
      package_name: "${appId}",
      track: track,
      aab: "android/app/build/outputs/bundle/release/app-release.aab"
    }
    if track != "production"
      upload_opts[:skip_upload_metadata] = true
      upload_opts[:skip_upload_images] = true
      upload_opts[:skip_upload_screenshots] = true
    end
    upload_to_play_store(upload_opts)
  end

  desc "Build a signed Android App Bundle (.aab) and upload to Google Play Internal testing"
  lane :internal do
    deploy(track: "internal")
  end

  desc "Promote or upload a signed Android App Bundle (.aab) to Google Play Production"
  lane :production do
    deploy(track: "production")
  end
end
`
}

/**
 * Generates `.github/workflows/mobile-release.yml` for automated Android `.aab` (Ubuntu)
 * and iOS `.ipa` (macOS) builds and store uploads via Fastlane.
 *
 * @param options - App layout and API URL placeholder metadata.
 * @param options.appName - Display name of the mobile app.
 * @param options.appRelDir - Relative path to the frontend app directory (`'app'` or `'.'`).
 * @param options.apiUrl - Optional default production API origin documented in comments.
 * @returns GitHub Actions YAML workflow source.
 */
export function generateMobileReleaseWorkflow(options: {
  appName: string
  appRelDir: string
  apiUrl?: string
}): string {
  const workDir = options.appRelDir === '.' ? '' : options.appRelDir
  const workDirLine = workDir
    ? `\n    defaults:\n      run:\n        working-directory: ${workDir}`
    : ''
  const installStep = workDir
    ? `      - name: Install dependencies
        working-directory: .
        run: |
          if [ -f package-lock.json ]; then
            npm ci
          elif [ -f ${workDir}/package-lock.json ]; then
            cd ${workDir} && npm ci
          else
            npm install --no-audit --no-fund
          fi`
    : `      - name: Install dependencies
        run: |
          if [ -f package-lock.json ]; then
            npm ci
          else
            npm install --no-audit --no-fund
          fi`
  const apiUrlHint = options.apiUrl ? ` (e.g. ${options.apiUrl})` : ''
  const iosSteps = `      - name: Checkout
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '22'
          cache: npm
          cache-dependency-path: '**/package-lock.json'

      - name: Setup Ruby (Fastlane)
        uses: ruby/setup-ruby@v1
        with:
          ruby-version: '3.3'

${installStep}

      - name: Build web bundle & sync iOS
        env:
          VITE_API_URL: \${{ secrets.VITE_API_URL }}
        run: |
          test -n "$VITE_API_URL" || (echo "Missing VITE_API_URL secret" && exit 1)
          npm run build
          npx cap sync ios
          if [ -f ios/App/Podfile ]; then (cd ios/App && pod install --repo-update); fi

      - name: Build signed IPA and upload to TestFlight
        env:
          APP_STORE_CONNECT_API_KEY_ID: \${{ secrets.APP_STORE_CONNECT_API_KEY_ID }}
          APP_STORE_CONNECT_API_ISSUER_ID: \${{ secrets.APP_STORE_CONNECT_API_ISSUER_ID }}
          APP_STORE_CONNECT_API_KEY_CONTENT: \${{ secrets.APP_STORE_CONNECT_API_KEY_CONTENT }}
          MATCH_GIT_URL: \${{ secrets.MATCH_GIT_URL }}
          MATCH_PASSWORD: \${{ secrets.MATCH_PASSWORD }}
        run: |
          gem install fastlane --no-document
          fastlane ios beta`

  return `# Generated by ${CLI_COMMAND} mobile init — builds and uploads ${options.appName} to Google Play & TestFlight.
# Required repository secrets:
#   VITE_API_URL${apiUrlHint}
#   Android: ANDROID_KEYSTORE_BASE64, ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS,
#            ANDROID_KEY_PASSWORD, PLAY_SERVICE_ACCOUNT_JSON
#   iOS:     APP_STORE_CONNECT_API_KEY_ID, APP_STORE_CONNECT_API_ISSUER_ID,
#            APP_STORE_CONNECT_API_KEY_CONTENT, MATCH_GIT_URL, MATCH_PASSWORD
name: Mobile Release

on:
  push:
    tags:
      - 'v*'
  workflow_dispatch:
    inputs:
      android_track:
        description: Google Play track
        required: false
        default: internal
        type: choice
        options:
          - internal
          - production

jobs:
  android:
    name: Build & Upload Android (.aab)
    runs-on: ubuntu-latest${workDirLine}
    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '22'
          cache: npm
          cache-dependency-path: '**/package-lock.json'

      - name: Setup Java 21
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '21'

      - name: Setup Ruby (Fastlane)
        uses: ruby/setup-ruby@v1
        with:
          ruby-version: '3.3'

${installStep}

      - name: Build web bundle & sync Android
        env:
          VITE_API_URL: \${{ secrets.VITE_API_URL }}
        run: |
          test -n "$VITE_API_URL" || (echo "Missing VITE_API_URL secret" && exit 1)
          npm run build
          npx cap sync android

      - name: Decode Android upload keystore & Play service account
        env:
          ANDROID_KEYSTORE_BASE64: \${{ secrets.ANDROID_KEYSTORE_BASE64 }}
          PLAY_SERVICE_ACCOUNT_JSON: \${{ secrets.PLAY_SERVICE_ACCOUNT_JSON }}
        run: |
          printf '%s' "$ANDROID_KEYSTORE_BASE64" | base64 -d > android/release.keystore
          printf '%s' "$PLAY_SERVICE_ACCOUNT_JSON" > play-service-account.json
          chmod 600 android/release.keystore play-service-account.json

      - name: Build signed AAB and upload to Google Play
        env:
          ANDROID_KEYSTORE_PATH: android/release.keystore
          ANDROID_KEYSTORE_PASSWORD: \${{ secrets.ANDROID_KEYSTORE_PASSWORD }}
          ANDROID_KEY_ALIAS: \${{ secrets.ANDROID_KEY_ALIAS }}
          ANDROID_KEY_PASSWORD: \${{ secrets.ANDROID_KEY_PASSWORD }}
          PLAY_SERVICE_ACCOUNT_JSON_PATH: play-service-account.json
        run: |
          trap 'rm -f android/release.keystore play-service-account.json' EXIT
          gem install fastlane --no-document
          fastlane android \${{ inputs.android_track || 'internal' }}

  ios:
    name: Build & Upload iOS (TestFlight)
    runs-on: macos-15${workDirLine}
    outputs:
      runner_acquired: \${{ steps.acquire.outputs.acquired }}
    steps:
      - id: acquire
        name: Mark Apple Silicon runner acquired
        run: echo "acquired=true" >> "$GITHUB_OUTPUT"

${iosSteps}

  ios-intel:
    name: Build & Upload iOS (TestFlight, Mac Intel fallback)
    needs: ios
    if: \${{ !cancelled() && (needs.ios.result == 'failure' || needs.ios.result == 'cancelled') && needs.ios.outputs.runner_acquired != 'true' }}
    runs-on: macos-15-intel${workDirLine}
    steps:
${iosSteps}
`
}

/**
 * Scaffolds Capacitor, Fastlane, GitHub Actions mobile release CI, and `.gitignore`
 * signing-secret protections into a Molecule project.
 *
 * @param options - Target directory, appId, appName, and scaffold flags.
 * @returns Summary of created, updated, and skipped files plus next steps.
 */
export function scaffoldMobileProject(options: MobileInitOptions): MobileInitResult {
  const idCheck = validateMobileAppId(options.appId)
  if (!idCheck.valid && !options.force) {
    throw new Error(idCheck.reason)
  }

  const layout = resolveMobileProjectLayout(options.projectRoot)
  const appPkgPath = join(layout.appDir, 'package.json')
  if (!existsSync(appPkgPath)) {
    throw new Error(
      `No package.json found at ${appPkgPath}. Run this command from a Molecule project root.`,
    )
  }

  const createdFiles: string[] = []
  const updatedFiles: string[] = []
  const skippedFiles: string[] = []

  const writeManagedFile = (absPath: string, content: string): void => {
    const relPath = relative(layout.projectRoot, absPath) || absPath
    const existed = existsSync(absPath)
    if (existed && !options.force) {
      skippedFiles.push(relPath)
      return
    }
    mkdirSync(resolve(absPath, '..'), { recursive: true })
    writeFileSync(absPath, content, 'utf-8')
    if (existed) {
      updatedFiles.push(relPath)
    } else {
      createdFiles.push(relPath)
    }
  }

  // 1. capacitor.config.ts
  writeManagedFile(
    join(layout.appDir, 'capacitor.config.ts'),
    generateCapacitorConfigTs({
      appId: options.appId,
      appName: options.appName,
      webDir: layout.viteOutDir,
    }),
  )

  // 2. Update app/package.json with exact Capacitor 9 pins + mobile scripts
  const pkg = JSON.parse(readFileSync(appPkgPath, 'utf-8')) as {
    scripts?: Record<string, string>
    dependencies?: Record<string, string>
    devDependencies?: Record<string, string>
  }
  pkg.dependencies = pkg.dependencies ?? {}
  pkg.devDependencies = pkg.devDependencies ?? {}
  pkg.scripts = pkg.scripts ?? {}

  const runtimeDeps: Array<keyof typeof CAPACITOR_VERSIONS> = [
    '@capacitor/core',
    '@capacitor/ios',
    '@capacitor/android',
    '@capacitor/app',
    '@capacitor/preferences',
    '@capacitor/push-notifications',
    '@capacitor/status-bar',
    '@capacitor/splash-screen',
    '@capacitor/keyboard',
    '@capacitor/haptics',
    '@capacitor/share',
    '@capacitor/network',
  ]
  let pkgChanged = false
  for (const dep of runtimeDeps) {
    if (!(dep in pkg.dependencies) && !(dep in pkg.devDependencies)) {
      pkg.dependencies[dep] = CAPACITOR_VERSIONS[dep]
      pkgChanged = true
    }
  }
  const devDeps: Array<keyof typeof CAPACITOR_VERSIONS> = ['@capacitor/cli', '@capacitor/assets']
  for (const dep of devDeps) {
    if (!(dep in pkg.devDependencies) && !(dep in pkg.dependencies)) {
      pkg.devDependencies[dep] = CAPACITOR_VERSIONS[dep]
      pkgChanged = true
    }
  }

  const defaultScripts: Record<string, string> = {
    'mobile:sync': `${CLI_COMMAND} mobile sync`,
    'mobile:check': `${CLI_COMMAND} mobile check`,
    'mobile:ios': 'cap open ios',
    'mobile:android': 'cap open android',
    'mobile:assets': 'capacitor-assets generate',
  }
  for (const [name, script] of Object.entries(defaultScripts)) {
    if (!pkg.scripts[name]) {
      pkg.scripts[name] = script
      pkgChanged = true
    }
  }

  if (pkgChanged) {
    writeFileSync(appPkgPath, `${JSON.stringify(pkg, null, 2)}\n`, 'utf-8')
    updatedFiles.push(relative(layout.projectRoot, appPkgPath) || 'package.json')
  }

  // 3. Fastlane scaffolding
  if (options.fastlane !== false) {
    writeManagedFile(
      join(layout.appDir, 'fastlane', 'Appfile'),
      generateFastlaneAppfile(options.appId),
    )
    writeManagedFile(
      join(layout.appDir, 'fastlane', 'Fastfile'),
      generateFastlaneFastfile(options.appId),
    )
  }

  // 4. GitHub Actions workflow
  if (options.githubActions !== false) {
    writeManagedFile(
      join(layout.projectRoot, '.github', 'workflows', 'mobile-release.yml'),
      generateMobileReleaseWorkflow({
        appName: options.appName,
        appRelDir: layout.appRelDir,
        apiUrl: options.apiUrl,
      }),
    )
  }

  // 5. .gitignore protections for mobile signing secrets
  const gitignorePath = join(layout.projectRoot, '.gitignore')
  const existingGitignore = existsSync(gitignorePath) ? readFileSync(gitignorePath, 'utf-8') : ''
  const existingLines = new Set(existingGitignore.split(/\r?\n/).map((line) => line.trim()))
  const missingPatterns = SIGNING_SECRET_PATTERNS.filter((p) => !existingLines.has(p))
  if (missingPatterns.length > 0) {
    const prefix =
      existingGitignore.length > 0 && !existingGitignore.endsWith('\n')
        ? '\n\n'
        : existingGitignore.length > 0
          ? '\n'
          : ''
    const block = `# Mobile signing secrets (added by ${CLI_COMMAND} mobile init)\n${missingPatterns.join('\n')}\n`
    writeFileSync(gitignorePath, `${existingGitignore}${prefix}${block}`, 'utf-8')
    if (existsSync(gitignorePath) && existingGitignore.length > 0) {
      updatedFiles.push('.gitignore')
    } else {
      createdFiles.push('.gitignore')
    }
  }

  const appPrefix = layout.appRelDir === '.' ? '' : `cd ${layout.appRelDir} && `
  const rootPkgPath = join(layout.projectRoot, 'package.json')
  let usesWorkspaces = false
  if (layout.appRelDir !== '.' && existsSync(rootPkgPath)) {
    try {
      const rootPkg = JSON.parse(readFileSync(rootPkgPath, 'utf-8')) as { workspaces?: unknown }
      usesWorkspaces = Boolean(rootPkg.workspaces)
    } catch (_error) {
      // Malformed root package.json — fall back to app-local install instruction.
    }
  }
  const installCmd = usesWorkspaces ? 'npm install' : `${appPrefix}npm install`
  const nextSteps = [
    `Install dependencies: ${installCmd}`,
    `Add native projects: ${appPrefix}npx cap add ios && npx cap add android`,
    `Set CAPACITOR_ANDROID=true on your production API so Android Capacitor requests pass CORS`,
    `Sync web build with production API URL: ${CLI_COMMAND} mobile sync --api-url ${options.apiUrl ?? 'https://api.yourdomain.com'}`,
    `Run Apple & Google Play preflight check: ${CLI_COMMAND} mobile check`,
  ]

  return {
    layout,
    createdFiles,
    updatedFiles,
    skippedFiles,
    nextSteps,
  }
}

/**
 * Reads a key from `.env` files in order of precedence without mutating `process.env`.
 *
 * @param dirs - Directories to search for env files.
 * @param key - Environment variable name.
 * @returns First non-empty value found, along with its source file.
 */
function readEnvKeyFromFiles(
  dirs: string[],
  key: string,
): { value: string; file: string } | undefined {
  const fileNames = [
    '.env.mobile.local',
    '.env.mobile',
    '.env.production.local',
    '.env.production',
    '.env.local',
    '.env',
  ]
  const pattern = new RegExp(`^\\s*(?:export\\s+)?${key}\\s*=\\s*(.*?)\\s*$`, 'm')
  for (const dir of dirs) {
    for (const fileName of fileNames) {
      const filePath = join(dir, fileName)
      if (!existsSync(filePath)) continue
      const content = readFileSync(filePath, 'utf-8')
      const match = content.match(pattern)
      if (match?.[1]) {
        const cleaned = match[1].replace(/^['"]|['"]$/g, '').trim()
        if (cleaned) return { value: cleaned, file: filePath }
      }
    }
  }
  return undefined
}

/**
 * Collects source text across a directory (skipping `node_modules`, `dist`, `ios`, `android`, `.git`)
 * up to a safe file limit for compliance heuristic scans.
 *
 * @param rootDir - Directory to scan.
 * @param extensions - Allowed file extensions.
 * @returns Array of `{ file, content }` records.
 */
function scanSourceFiles(
  rootDir: string,
  extensions = new Set(['.ts', '.tsx', '.js', '.jsx', '.vue', '.svelte', '.html', '.json']),
): Array<{ file: string; content: string }> {
  const results: Array<{ file: string; content: string }> = []
  if (!existsSync(rootDir)) return results

  const skipDirs = new Set([
    'node_modules',
    'dist',
    'build',
    '.git',
    'ios',
    'android',
    'coverage',
    '__tests__',
  ])

  const walk = (dir: string, depth: number): void => {
    if (depth > 6 || results.length > 500) return
    let entries
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch (_error) {
      // Unreadable directory — skip safely during preflight scan.
      return
    }
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (!skipDirs.has(entry.name) && !entry.name.startsWith('.')) {
          walk(join(dir, entry.name), depth + 1)
        }
        continue
      }
      const dot = entry.name.lastIndexOf('.')
      if (dot < 0) continue
      const ext = entry.name.slice(dot)
      if (!extensions.has(ext)) continue
      const fullPath = join(dir, entry.name)
      try {
        results.push({ file: fullPath, content: readFileSync(fullPath, 'utf-8') })
      } catch (_error) {
        // Skip unreadable file safely.
      }
    }
  }

  walk(rootDir, 0)
  return results
}

/**
 * Reads all declared dependencies (dependencies + devDependencies) from a `package.json`.
 *
 * @param pkgPath - Path to `package.json`.
 * @returns Map of dependency name to version string.
 */
function readPackageDeps(pkgPath: string): Record<string, string> {
  if (!existsSync(pkgPath)) return {}
  try {
    const parsed = JSON.parse(readFileSync(pkgPath, 'utf-8')) as {
      dependencies?: Record<string, string>
      devDependencies?: Record<string, string>
    }
    return { ...(parsed.devDependencies ?? {}), ...(parsed.dependencies ?? {}) }
  } catch (_error) {
    // Malformed package.json is handled elsewhere; return empty map.
    return {}
  }
}

/**
 * Checks whether any sensitive mobile signing file exists unprotected in the workspace or git index.
 *
 * @param projectRoot - Repository root directory.
 * @returns List of relative file paths of exposed signing secrets.
 */
function findExposedSigningSecrets(projectRoot: string): string[] {
  const secretFileRegex =
    /(?:^|\/)(?:[^/]+\.(?:keystore|jks|p8|p12|mobileprovision)|play-service-account\.json|firebase-service-account\.json|key\.properties)$/i

  // Prefer `git ls-files` when inside a git repo — accurately catches tracked secrets.
  if (existsSync(join(projectRoot, '.git'))) {
    try {
      const tracked = execFileSync('git', ['ls-files'], {
        cwd: projectRoot,
        encoding: 'utf-8',
        stdio: ['ignore', 'pipe', 'ignore'],
      })
        .split(/\r?\n/)
        .filter(Boolean)
      const exposed = tracked.filter((file) => secretFileRegex.test(file))
      if (exposed.length > 0) return exposed
    } catch (_error) {
      // Git unavailable — fall back to filesystem scan below.
    }
  }

  const gitignorePath = join(projectRoot, '.gitignore')
  const gitignoreContent = existsSync(gitignorePath) ? readFileSync(gitignorePath, 'utf-8') : ''
  const ignoredRules = new Set(gitignoreContent.split(/\r?\n/).map((line) => line.trim()))

  const found: string[] = []
  const skip = new Set(['node_modules', 'dist', '.git'])
  const walk = (dir: string, depth: number): void => {
    if (depth > 5) return
    let entries
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch (_error) {
      // Skip unreadable directory.
      return
    }
    for (const entry of entries) {
      const fullPath = join(dir, entry.name)
      const rel = relative(projectRoot, fullPath).replace(/\\/g, '/')
      if (entry.isDirectory()) {
        if (!skip.has(entry.name)) walk(fullPath, depth + 1)
        continue
      }
      if (!secretFileRegex.test(rel)) continue
      const extMatch = entry.name.match(/(\.[^.]+)$/)
      const extGlob = extMatch ? `*${extMatch[1]}` : ''
      if (ignoredRules.has(entry.name) || (extGlob && ignoredRules.has(extGlob))) {
        continue
      }
      found.push(rel)
    }
  }

  walk(projectRoot, 0)
  return found
}

/**
 * Checks Android `targetSdkVersion` in `android/variables.gradle` or `android/app/build.gradle`.
 *
 * @param appDir - Frontend directory that holds `android/`.
 * @returns Parsed `targetSdk` number and file path if an Android project is present.
 */
function detectAndroidTargetSdk(appDir: string): { targetSdk: number; file: string } | undefined {
  const candidates = [
    join(appDir, 'android', 'variables.gradle'),
    join(appDir, 'android', 'app', 'build.gradle'),
    join(appDir, 'android', 'app', 'build.gradle.kts'),
  ]
  for (const file of candidates) {
    if (!existsSync(file)) continue
    const content = readFileSync(file, 'utf-8')
    const match = content.match(/\btargetSdk(?:Version)?\s*=?\s*(\d+)/)
    if (match?.[1]) {
      return { targetSdk: Number.parseInt(match[1], 10), file }
    }
  }
  return undefined
}

/**
 * Runs Apple App Store + Google Play + Capacitor runtime preflight checks against a project.
 *
 * Every check catches a concrete failure mode (store rejection or broken WebView runtime)
 * and reports the exact file and fix.
 *
 * @param projectRoot - Path to the project root (monorepo or standalone frontend).
 * @param options - Optional explicit `apiUrl` override.
 * @returns Structured `MobileCheckReport` with `passed`, `errors`, `warnings`, and `infos`.
 */
export function checkMobileReleaseReadiness(
  projectRoot: string,
  options: MobileCheckOptions = {},
): MobileCheckReport {
  const layout = resolveMobileProjectLayout(projectRoot)
  const issues: MobileCheckIssue[] = []
  let config: ParsedCapacitorConfig | null = null

  // 1. Capacitor config presence, appId validity, and webDir sync
  if (!layout.capacitorConfigPath) {
    issues.push({
      code: 'MOBILE_CONFIG_MISSING',
      level: 'error',
      title: 'Missing capacitor.config.ts',
      message: `No capacitor.config.ts or capacitor.config.json found in ${layout.appRelDir}.`,
      fix: `Run \`${CLI_COMMAND} mobile init --app-id com.yourcompany.yourapp --app-name "Your App"\` to scaffold Capacitor.`,
    })
  } else {
    config = parseCapacitorConfig(layout.capacitorConfigPath)
    const relConfig = relative(layout.projectRoot, layout.capacitorConfigPath)

    const idValidation = validateMobileAppId(config.appId ?? '')
    if (!idValidation.valid) {
      issues.push({
        code: 'MOBILE_APP_ID_INVALID',
        level: 'error',
        title: 'Invalid or placeholder mobile appId',
        message: idValidation.reason ?? 'Missing appId in Capacitor config.',
        fix: `Set a real reverse-DNS appId (e.g. "com.yourcompany.app") in ${relConfig}.`,
        file: relConfig,
      })
    }

    if (!config.webDir) {
      issues.push({
        code: 'MOBILE_WEB_DIR_MISMATCH',
        level: 'error',
        title: 'Missing Capacitor webDir',
        message: `${relConfig} does not declare webDir.`,
        fix: `Set webDir: '${layout.viteOutDir}' in ${relConfig}.`,
        file: relConfig,
      })
    } else if (config.webDir !== layout.viteOutDir) {
      issues.push({
        code: 'MOBILE_WEB_DIR_MISMATCH',
        level: 'error',
        title: 'Capacitor webDir does not match Vite build.outDir',
        message: `${relConfig} uses webDir "${config.webDir}", but Vite builds to "${layout.viteOutDir}".`,
        fix: `Update webDir to '${layout.viteOutDir}' in ${relConfig} so cap sync bundles the built app.`,
        file: relConfig,
      })
    }
  }

  // 2. Absolute HTTPS VITE_API_URL check (relative /api fails inside capacitor://localhost)
  const envApiUrl =
    options.apiUrl ??
    process.env.VITE_API_URL ??
    readEnvKeyFromFiles([layout.appDir, layout.projectRoot], 'VITE_API_URL')?.value
  if (envApiUrl !== undefined && envApiUrl.trim().length > 0) {
    if (!/^https:\/\/[^/\s]+/i.test(envApiUrl.trim())) {
      issues.push({
        code: 'MOBILE_API_URL_RELATIVE',
        level: 'error',
        title: 'VITE_API_URL is not an absolute HTTPS origin',
        message: `VITE_API_URL is "${envApiUrl}". Native Capacitor WebViews run on capacitor://localhost / https://localhost, so relative or plain HTTP API URLs fail in store builds (ATS / Cleartext).`,
        fix: `Set VITE_API_URL=https://api.yourdomain.com in your mobile build env or pass --api-url https://api.yourdomain.com to \`${CLI_COMMAND} mobile sync\`.`,
      })
    }
  } else {
    issues.push({
      code: 'MOBILE_API_URL_MISSING',
      level: 'warning',
      title: 'No production VITE_API_URL found in env files',
      message:
        'Could not find VITE_API_URL in .env.mobile / .env.production / .env. Make sure mobile release builds inject an absolute https:// API URL.',
      fix: `Set VITE_API_URL=https://api.yourdomain.com in app/.env.production or pass --api-url to \`${CLI_COMMAND} mobile sync\`.`,
    })
  }

  const appDeps = readPackageDeps(join(layout.appDir, 'package.json'))
  const apiDeps = layout.apiDir ? readPackageDeps(join(layout.apiDir, 'package.json')) : {}
  const allDeps = { ...appDeps, ...apiDeps }

  const appFiles = scanSourceFiles(join(layout.appDir, 'src'))
  const apiFiles = layout.apiDir ? scanSourceFiles(join(layout.apiDir, 'src')) : []
  const allAppText = appFiles.map((f) => f.content).join('\n')
  const allApiText = apiFiles.map((f) => f.content).join('\n')

  // 3. API CORS Capacitor Android opt-in check
  const usesMoleculeCors = Object.keys(apiDeps).some(
    (dep) =>
      dep === '@molecule/api-middleware-cors' || dep.startsWith('@molecule/api-middleware-cors-'),
  )
  if (layout.apiDir && usesMoleculeCors) {
    const apiEnvFiles = [
      join(layout.apiDir, '.env.example'),
      join(layout.apiDir, '.env.production'),
      join(layout.apiDir, '.env'),
      join(layout.projectRoot, '.env.example'),
      join(layout.projectRoot, '.env'),
    ]
    const apiEnvText = apiEnvFiles
      .filter((p) => existsSync(p))
      .map((p) => readFileSync(p, 'utf-8'))
      .join('\n')
    const hasAndroidCors =
      /CAPACITOR_ANDROID\s*=\s*(?:1|true)/i.test(apiEnvText) ||
      /CAPACITOR_ANDROID/.test(allApiText) ||
      /https:\/\/localhost/.test(allApiText)
    if (!hasAndroidCors) {
      issues.push({
        code: 'MOBILE_ANDROID_CORS_OPT_IN',
        level: 'warning',
        title: 'API CORS does not enable Capacitor Android origin (https://localhost)',
        message:
          'Capacitor Android serves the WebView from https://localhost, which @molecule/api-middleware-cors only allows when CAPACITOR_ANDROID=true is set.',
        fix: 'Add CAPACITOR_ANDROID=true to your production API environment (and document it in api/.env.example).',
      })
    }
  }

  // 4. Auth apps: Apple Guideline 5.1.1(v) (in-app deletion) + Google Play Data safety (/delete-account)
  const hasAuth =
    '@molecule/app-auth' in appDeps ||
    '@molecule/api-resource-user' in apiDeps ||
    /\/(?:login|signup|register)\b/i.test(allAppText)
  if (hasAuth) {
    const hasAccountDeletion =
      /delete[-_ ]?account|deleteAccount|DELETE\s+.*\/users\/me|\/delete-account|deleteUser/i.test(
        `${allAppText}\n${allApiText}`,
      )
    if (!hasAccountDeletion) {
      issues.push({
        code: 'MOBILE_ACCOUNT_DELETION_MISSING',
        level: 'error',
        title: 'Missing account deletion flow (Apple 5.1.1(v) & Google Play Data safety)',
        message:
          'Apps supporting account creation MUST offer in-app account deletion (Apple Guideline 5.1.1(v)) and a public /delete-account web URL (Google Play Data safety).',
        fix: 'Add an in-app "Delete Account" action in Settings plus a public /delete-account page, and enter its URL in Google Play Data safety.',
      })
    }
  }

  // 5. Privacy Policy presence (mandatory on both Apple App Store & Google Play)
  const hasPrivacyPolicy =
    /\/privacy(?:-policy)?\b|privacyPolicy|Privacy Policy/i.test(allAppText) ||
    existsSync(join(layout.appDir, 'public', 'privacy.html'))
  if (!hasPrivacyPolicy) {
    issues.push({
      code: 'MOBILE_PRIVACY_POLICY_MISSING',
      level: 'error',
      title: 'Missing Privacy Policy route or link',
      message:
        'Both Apple App Store and Google Play require a live, publicly accessible Privacy Policy URL linked from your app and store listing.',
      fix: 'Add a public /privacy route (or link to your live privacy policy URL) in your app.',
    })
  }

  // 6. Apple Guideline 4.8: Sign in with Apple required whenever third-party social OAuth is used
  const thirdPartyOAuthFound = THIRD_PARTY_OAUTH_PACKAGES.filter((pkg) => pkg in allDeps)
  const hasAppleOAuth =
    '@molecule/api-oauth-apple' in allDeps ||
    /sign[\s_-]*in[\s_-]*with[\s_-]*apple|oauth\/apple|appleid\.apple\.com/i.test(
      `${allAppText}\n${allApiText}`,
    )
  if (thirdPartyOAuthFound.length > 0 && !hasAppleOAuth) {
    issues.push({
      code: 'MOBILE_SIGN_IN_WITH_APPLE_MISSING',
      level: 'error',
      title: 'Missing Sign in with Apple alongside third-party OAuth (Apple Guideline 4.8)',
      message: `Detected third-party social login (${thirdPartyOAuthFound.join(', ')}) without Sign in with Apple. Apple App Review rejects iOS apps offering third-party social login without Sign in with Apple.`,
      fix: `Run \`${CLI_COMMAND} add @molecule/api-oauth-apple\` and expose Sign in with Apple in your login UI.`,
    })
  }

  // 7. Apple Guideline 3.1.1 & Google Play Billing warning for Stripe-only digital checkout
  const usesStripe = '@stripe/stripe-js' in allDeps || '@molecule/api-payments-stripe' in allDeps
  const usesMobileIap =
    '@molecule/app-iap' in allDeps ||
    '@molecule/app-iap-revenuecat' in allDeps ||
    '@revenuecat/purchases-capacitor' in allDeps ||
    '@molecule/api-payments-apple' in allDeps ||
    '@molecule/api-payments-google' in allDeps ||
    '@molecule/api-payments-revenuecat' in allDeps
  if (usesStripe && !usesMobileIap) {
    issues.push({
      code: 'MOBILE_EXTERNAL_STRIPE_IN_NATIVE',
      level: 'warning',
      title: 'Stripe detected without mobile In-App Purchases (Apple 3.1.1 / Play Billing)',
      message:
        'Digital goods or subscriptions purchased inside iOS/Android apps generally must use Apple StoreKit / Google Play Billing (or an approved external-link entitlement).',
      fix: 'Add `@molecule/app-iap-revenuecat` + `@molecule/api-payments-revenuecat` (or hide web Stripe checkout inside native WebViews if selling web-only subscriptions).',
    })
  }

  // 8. Android targetSdk >= 36 check when android/ native project exists
  const androidSdk = detectAndroidTargetSdk(layout.appDir)
  if (androidSdk && androidSdk.targetSdk < MIN_ANDROID_TARGET_SDK) {
    const relGradle = relative(layout.projectRoot, androidSdk.file)
    issues.push({
      code: 'MOBILE_ANDROID_TARGET_SDK',
      level: 'error',
      title: `Android targetSdkVersion (${androidSdk.targetSdk}) is below Google Play minimum (${MIN_ANDROID_TARGET_SDK})`,
      message: `${relGradle} targets Android API ${androidSdk.targetSdk}. Google Play requires API ${MIN_ANDROID_TARGET_SDK}+ for new apps and updates.`,
      fix: `Update targetSdkVersion / compileSdkVersion to ${MIN_ANDROID_TARGET_SDK} in ${relGradle}.`,
      file: relGradle,
    })
  }

  // 9. Exposed signing secrets check
  const exposedSecrets = findExposedSigningSecrets(layout.projectRoot)
  if (exposedSecrets.length > 0) {
    issues.push({
      code: 'MOBILE_SIGNING_SECRETS_TRACKED',
      level: 'error',
      title: 'Unprotected mobile signing secrets found in repository',
      message: `Sensitive signing files must never be committed or left unignored: ${exposedSecrets.join(', ')}.`,
      fix: 'Remove them from git (`git rm --cached ...`), add their patterns to .gitignore, and inject them via CI secrets.',
      file: exposedSecrets[0],
    })
  }

  // 10. Info suggestion when push/storage are used without Capacitor bonds
  if ('@molecule/app-push' in appDeps && !('@molecule/app-push-capacitor' in appDeps)) {
    issues.push({
      code: 'MOBILE_CAPACITOR_BONDS_RECOMMENDED',
      level: 'info',
      title: 'Add @molecule/app-push-capacitor for native FCM/APNs push',
      message:
        'Your app uses @molecule/app-push without @molecule/app-push-capacitor. Bond the Capacitor push provider on native runtimes so iOS/Android push works alongside Web Push.',
      fix: 'Add @molecule/app-push-capacitor (client) and @molecule/api-push-notifications-fcm (server).',
    })
  }
  if ('@molecule/app-storage' in appDeps && !('@molecule/app-storage-capacitor' in appDeps)) {
    issues.push({
      code: 'MOBILE_CAPACITOR_BONDS_RECOMMENDED',
      level: 'info',
      title: 'Add @molecule/app-storage-capacitor for persistent native storage',
      message:
        'WebView localStorage can be evicted by iOS under storage pressure. Bond @molecule/app-storage-capacitor to persist sessions in native Preferences.',
      fix: 'Add @molecule/app-storage-capacitor and bond it when running inside Capacitor.',
    })
  }

  const errors = issues.filter((i) => i.level === 'error')
  const warnings = issues.filter((i) => i.level === 'warning')
  const infos = issues.filter((i) => i.level === 'info')

  return {
    passed: errors.length === 0,
    layout,
    config,
    issues,
    errors,
    warnings,
    infos,
  }
}

/**
 * Resolves a local CLI binary from the app directory first, then falls back to the
 * hoisted workspace root `node_modules/.bin` (standard in npm-workspace Molecule monorepos).
 *
 * @param layout - Resolved mobile project layout.
 * @param name - Binary executable name (e.g. `'cap'`, `'capacitor-assets'`).
 * @returns Absolute path to the executable, or `undefined` if not installed.
 */
export function resolveLocalBin(layout: MobileProjectLayout, name: string): string | undefined {
  const candidates = [
    join(layout.appDir, 'node_modules', '.bin', name),
    ...(layout.projectRoot !== layout.appDir
      ? [join(layout.projectRoot, 'node_modules', '.bin', name)]
      : []),
  ]
  return candidates.find((candidate) => existsSync(candidate))
}

/**
 * Validates `VITE_API_URL`, builds the web bundle, optionally generates native icons/splash
 * screens via `@capacitor/assets`, and runs `cap sync`.
 *
 * @param options - Sync options (`projectRoot`, `apiUrl`, `platform`, etc.).
 * @returns Resolved API URL and executed steps.
 */
export function syncMobileProject(options: MobileSyncOptions): {
  apiUrl: string
  steps: string[]
} {
  const layout = resolveMobileProjectLayout(options.projectRoot)
  if (!layout.capacitorConfigPath) {
    throw new Error(
      `No capacitor.config.ts found in ${layout.appRelDir}. Run \`${CLI_COMMAND} mobile init\` first.`,
    )
  }

  const apiUrl = (
    options.apiUrl ??
    process.env.VITE_API_URL ??
    readEnvKeyFromFiles([layout.appDir, layout.projectRoot], 'VITE_API_URL')?.value ??
    ''
  ).trim()

  if (!apiUrl) {
    throw new Error(
      'Missing production API URL. Pass `--api-url https://api.yourdomain.com` or set `VITE_API_URL` (relative `/api` URLs fail inside native Capacitor WebViews).',
    )
  }

  const urlRegex = options.allowHttp ? /^https?:\/\/[^/\s]+/i : /^https:\/\/[^/\s]+/i
  if (!urlRegex.test(apiUrl)) {
    throw new Error(
      `Invalid mobile API URL "${apiUrl}". Must be an absolute ${options.allowHttp ? 'http(s)://' : 'https://'} origin (pass --allow-http only for local LAN dev testing).`,
    )
  }

  const steps: string[] = []
  const env = { ...process.env, VITE_API_URL: apiUrl }

  if (!options.skipBuild) {
    execFileSync('npm', ['run', 'build'], {
      cwd: layout.appDir,
      env,
      stdio: 'inherit',
    })
    steps.push(`Built web bundle in ${layout.appRelDir} with VITE_API_URL=${apiUrl}`)
  }

  const iconCandidates = [
    join(layout.appDir, 'assets', 'icon.png'),
    join(layout.appDir, 'assets', 'icon-only.png'),
    join(layout.appDir, 'resources', 'icon.png'),
  ]
  const assetsBin = resolveLocalBin(layout, 'capacitor-assets')
  if (options.generateAssets !== false && iconCandidates.some((p) => existsSync(p)) && assetsBin) {
    execFileSync(assetsBin, ['generate'], {
      cwd: layout.appDir,
      env,
      stdio: 'inherit',
    })
    steps.push('Generated native app icons and splash screens via @capacitor/assets')
  }

  const capBin = resolveLocalBin(layout, 'cap')
  if (!capBin) {
    throw new Error(
      `Capacitor CLI not found in ${layout.appRelDir}/node_modules/.bin/cap or root node_modules/.bin/cap. Run \`npm install\` first.`,
    )
  }

  const capArgs = options.platform ? ['sync', options.platform] : ['sync']
  execFileSync(capBin, capArgs, {
    cwd: layout.appDir,
    env,
    stdio: 'inherit',
  })
  steps.push(`Synced Capacitor (${options.platform ?? 'all platforms'})`)

  return { apiUrl, steps }
}
