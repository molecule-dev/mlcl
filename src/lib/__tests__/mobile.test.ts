import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import {
  CAPACITOR_VERSIONS,
  checkMobileReleaseReadiness,
  MIN_ANDROID_TARGET_SDK,
  resolveLocalBin,
  resolveMobileProjectLayout,
  scaffoldMobileProject,
  syncMobileProject,
  validateMobileAppId,
} from '../mobile.js'

const tempDirs: string[] = []

function makeTempProject(): string {
  const dir = mkdtempSync(join(tmpdir(), 'mlcl-mobile-test-'))
  tempDirs.push(dir)
  return dir
}

function createHealthyMonorepo(root: string): void {
  mkdirSync(join(root, 'app', 'src'), { recursive: true })
  mkdirSync(join(root, 'api', 'src'), { recursive: true })

  writeFileSync(
    join(root, 'app', 'package.json'),
    JSON.stringify(
      {
        name: 'demo-app',
        private: true,
        dependencies: {
          '@molecule/app-auth': '1.2.0',
          '@molecule/app-push': '1.2.3',
          '@molecule/app-push-capacitor': '1.0.0',
          '@molecule/app-storage': '1.1.1',
          '@molecule/app-storage-capacitor': '1.0.0',
        },
      },
      null,
      2,
    ),
  )

  writeFileSync(
    join(root, 'api', 'package.json'),
    JSON.stringify(
      {
        name: 'demo-api',
        private: true,
        dependencies: {
          '@molecule/api-middleware-cors-express': '1.1.0',
          '@molecule/api-resource-user': '1.3.0',
          '@molecule/api-oauth-google': '1.1.0',
          '@molecule/api-oauth-apple': '1.1.0',
        },
      },
      null,
      2,
    ),
  )

  writeFileSync(join(root, 'api', '.env.example'), 'CAPACITOR_ANDROID=true\n')
  writeFileSync(join(root, 'app', '.env.production'), 'VITE_API_URL=https://api.acme.example\n')
  writeFileSync(
    join(root, 'app', 'src', 'App.tsx'),
    `
      export const routes = ['/login', '/privacy', '/delete-account']
      export function deleteAccount() { return fetch('/users/me', { method: 'DELETE' }) }
    `,
  )

  scaffoldMobileProject({
    projectRoot: root,
    appId: 'com.acme.mobile',
    appName: 'Acme App',
    apiUrl: 'https://api.acme.example',
  })
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

describe('validateMobileAppId', () => {
  it('accepts valid cross-platform reverse-DNS bundle/application identifiers', () => {
    expect(validateMobileAppId('com.acme.mobile')).toEqual({ valid: true })
    expect(validateMobileAppId('com.tricepmail')).toEqual({ valid: true })
    expect(validateMobileAppId('dev.molecule.app2')).toEqual({ valid: true })
  })

  it('rejects placeholders, hyphens, underscores, uppercase, and single-segment identifiers', () => {
    expect(validateMobileAppId('com.example.demo').valid).toBe(false)
    expect(validateMobileAppId('com.example').valid).toBe(false)
    expect(validateMobileAppId('dev.molecule.example').valid).toBe(false)
    expect(validateMobileAppId('com.my-company.app').valid).toBe(false)
    expect(validateMobileAppId('dev.molecule.mobile_v2').valid).toBe(false)
    expect(validateMobileAppId('Com.Acme.App').valid).toBe(false)
    expect(validateMobileAppId('singleword').valid).toBe(false)
    expect(validateMobileAppId('').valid).toBe(false)
  })
})

describe('scaffoldMobileProject', () => {
  it('scaffolds Capacitor 9 config, pinned deps, Fastlane, GH Actions, and .gitignore in a monorepo', () => {
    const root = makeTempProject()
    mkdirSync(join(root, 'app'), { recursive: true })
    writeFileSync(
      join(root, 'package.json'),
      JSON.stringify({ name: 'test-workspace', private: true, workspaces: ['api', 'app'] }),
    )
    writeFileSync(join(root, 'app', 'package.json'), JSON.stringify({ name: 'test-app' }))

    const result = scaffoldMobileProject({
      projectRoot: root,
      appId: 'com.acme.mobile',
      appName: 'Acme App',
      apiUrl: 'https://api.acme.example',
    })

    expect(result.layout.appRelDir).toBe('app')
    expect(result.createdFiles).toContain('app/capacitor.config.ts')
    expect(result.createdFiles).toContain('app/fastlane/Appfile')
    expect(result.createdFiles).toContain('app/fastlane/Fastfile')
    expect(result.createdFiles).toContain('.github/workflows/mobile-release.yml')
    expect(result.createdFiles).toContain('.gitignore')
    expect(result.nextSteps[0]).toBe('Install dependencies: npm install')

    const appPkg = JSON.parse(readFileSync(join(root, 'app', 'package.json'), 'utf-8')) as {
      dependencies: Record<string, string>
      devDependencies: Record<string, string>
      scripts: Record<string, string>
    }
    expect(appPkg.dependencies['@capacitor/core']).toBe(CAPACITOR_VERSIONS['@capacitor/core'])
    expect(appPkg.dependencies['@capacitor/preferences']).toBe(
      CAPACITOR_VERSIONS['@capacitor/preferences'],
    )
    expect(appPkg.devDependencies['@capacitor/cli']).toBe(CAPACITOR_VERSIONS['@capacitor/cli'])
    expect(appPkg.scripts['mobile:sync']).toBe('npx mlcl mobile sync')
    expect(appPkg.scripts['mobile:check']).toBe('npx mlcl mobile check')

    const workflow = readFileSync(join(root, '.github', 'workflows', 'mobile-release.yml'), 'utf-8')
    expect(workflow).toContain('working-directory: app')
    expect(workflow).toContain('working-directory: .')
    expect(workflow).toContain("cache-dependency-path: '**/package-lock.json'")
    expect(workflow).toContain('if [ -f package-lock.json ]; then')
    expect(workflow).toContain('ANDROID_KEYSTORE_PATH: android/release.keystore')
    expect(workflow).toContain('chmod 600 android/release.keystore play-service-account.json')
    expect(workflow).toContain(
      "trap 'rm -f android/release.keystore play-service-account.json' EXIT",
    )
    expect(workflow).toContain('runs-on: macos-15')
    expect(workflow).toContain('ios-intel:')
    expect(workflow).toContain('runs-on: macos-15-intel')
    expect(workflow).toContain('always() && (needs.ios.result ==')
    expect(workflow).not.toContain('!cancelled()')
    expect(workflow).toContain("needs.ios.outputs.runner_acquired != 'true'")
    expect(workflow).toContain(
      'if [ -f ios/App/Podfile ]; then (cd ios/App && pod install --repo-update); fi',
    )
    expect(workflow).toContain('fastlane ios beta')
    expect(workflow).toContain('fastlane android')

    const fastfile = readFileSync(join(root, 'app', 'fastlane', 'Fastfile'), 'utf-8')
    expect(fastfile).toContain('setup_ci if is_ci')
    expect(fastfile).toContain('build_opts[:workspace] = "ios/App/App.xcworkspace"')
    expect(fastfile).toContain('build_opts[:project] = "ios/App/App.xcodeproj"')
    expect(fastfile).toContain('def bump_android_version_code')
    expect(fastfile).toContain('lane :deploy do |options|')
    expect(fastfile).toContain('android.injected.signing.store.file')
    expect(fastfile).toContain('print_command: false')

    const gitignore = readFileSync(join(root, '.gitignore'), 'utf-8')
    expect(gitignore).toContain('*.keystore')
    expect(gitignore).toContain('*.p8')

    // Re-running without --force skips existing files and makes no unnecessary package.json rewrite.
    const second = scaffoldMobileProject({
      projectRoot: root,
      appId: 'com.acme.mobile',
      appName: 'Acme App',
    })
    expect(second.skippedFiles).toContain('app/capacitor.config.ts')
    expect(second.updatedFiles).toEqual([])
  })

  it('refuses placeholder app IDs unless force is set', () => {
    const root = makeTempProject()
    writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'solo' }))
    expect(() =>
      scaffoldMobileProject({
        projectRoot: root,
        appId: 'com.example.placeholder',
        appName: 'Demo',
      }),
    ).toThrow(/placeholder/i)
  })
})

describe('checkMobileReleaseReadiness (every gate fails on known-bad input)', () => {
  it('passes cleanly on a compliant Molecule mobile project', () => {
    const root = makeTempProject()
    createHealthyMonorepo(root)

    mkdirSync(join(root, 'app', 'android'), { recursive: true })
    writeFileSync(
      join(root, 'app', 'android', 'variables.gradle'),
      `ext { targetSdkVersion = ${MIN_ANDROID_TARGET_SDK} }\n`,
    )

    const report = checkMobileReleaseReadiness(root)
    expect(report.errors).toEqual([])
    expect(report.warnings).toEqual([])
    expect(report.passed).toBe(true)
  })

  it('fails with MOBILE_CONFIG_MISSING when capacitor.config is absent', () => {
    const root = makeTempProject()
    mkdirSync(join(root, 'app', 'src'), { recursive: true })
    writeFileSync(join(root, 'app', 'package.json'), '{}')
    writeFileSync(join(root, 'app', 'src', 'App.tsx'), 'export const privacy = "/privacy"')

    const report = checkMobileReleaseReadiness(root, { apiUrl: 'https://api.acme.example' })
    expect(report.passed).toBe(false)
    expect(report.errors.map((e) => e.code)).toContain('MOBILE_CONFIG_MISSING')
  })

  it('fails with MOBILE_APP_ID_INVALID on placeholder appId', () => {
    const root = makeTempProject()
    createHealthyMonorepo(root)
    writeFileSync(
      join(root, 'app', 'capacitor.config.ts'),
      `export default { appId: 'com.example.bad', appName: 'Bad', webDir: 'dist' }`,
    )

    const report = checkMobileReleaseReadiness(root)
    expect(report.passed).toBe(false)
    expect(report.errors.map((e) => e.code)).toContain('MOBILE_APP_ID_INVALID')
  })

  it('fails with MOBILE_WEB_DIR_MISMATCH when webDir diverges from Vite outDir', () => {
    const root = makeTempProject()
    createHealthyMonorepo(root)
    writeFileSync(
      join(root, 'app', 'vite.config.ts'),
      `export default { build: { outDir: 'build' } }`,
    )

    const report = checkMobileReleaseReadiness(root)
    expect(report.passed).toBe(false)
    expect(report.errors.map((e) => e.code)).toContain('MOBILE_WEB_DIR_MISMATCH')
  })

  it('fails with MOBILE_API_URL_RELATIVE when VITE_API_URL is relative or plain HTTP', () => {
    const root = makeTempProject()
    createHealthyMonorepo(root)

    const relativeReport = checkMobileReleaseReadiness(root, { apiUrl: '/api' })
    expect(relativeReport.passed).toBe(false)
    expect(relativeReport.errors.map((e) => e.code)).toContain('MOBILE_API_URL_RELATIVE')

    const httpReport = checkMobileReleaseReadiness(root, { apiUrl: 'http://api.acme.example' })
    expect(httpReport.passed).toBe(false)
    expect(httpReport.errors.map((e) => e.code)).toContain('MOBILE_API_URL_RELATIVE')
  })

  it('fails with MOBILE_ACCOUNT_DELETION_MISSING and MOBILE_PRIVACY_POLICY_MISSING when absent', () => {
    const root = makeTempProject()
    createHealthyMonorepo(root)
    writeFileSync(join(root, 'app', 'src', 'App.tsx'), `export const routes = ['/login']`)

    const report = checkMobileReleaseReadiness(root)
    expect(report.passed).toBe(false)
    const codes = report.errors.map((e) => e.code)
    expect(codes).toContain('MOBILE_ACCOUNT_DELETION_MISSING')
    expect(codes).toContain('MOBILE_PRIVACY_POLICY_MISSING')
  })

  it('fails with MOBILE_SIGN_IN_WITH_APPLE_MISSING when Google OAuth exists without Apple OAuth', () => {
    const root = makeTempProject()
    createHealthyMonorepo(root)
    writeFileSync(
      join(root, 'api', 'package.json'),
      JSON.stringify({
        dependencies: {
          '@molecule/api-oauth-google': '1.1.0',
          '@molecule/api-resource-user': '1.3.0',
        },
      }),
    )

    const report = checkMobileReleaseReadiness(root)
    expect(report.passed).toBe(false)
    expect(report.errors.map((e) => e.code)).toContain('MOBILE_SIGN_IN_WITH_APPLE_MISSING')
  })

  it('warns with MOBILE_EXTERNAL_STRIPE_IN_NATIVE and MOBILE_ANDROID_CORS_OPT_IN when omitted', () => {
    const root = makeTempProject()
    createHealthyMonorepo(root)
    rmSync(join(root, 'api', '.env.example'))
    writeFileSync(
      join(root, 'api', 'package.json'),
      JSON.stringify({
        dependencies: {
          '@molecule/api-middleware-cors-hono': '1.0.0',
          '@molecule/api-payments-stripe': '1.2.0',
        },
      }),
    )

    const report = checkMobileReleaseReadiness(root)
    const warnCodes = report.warnings.map((w) => w.code)
    expect(warnCodes).toContain('MOBILE_ANDROID_CORS_OPT_IN')
    expect(warnCodes).toContain('MOBILE_EXTERNAL_STRIPE_IN_NATIVE')
  })

  it('fails with MOBILE_ANDROID_TARGET_SDK when Android targetSdkVersion is below minimum', () => {
    const root = makeTempProject()
    createHealthyMonorepo(root)
    mkdirSync(join(root, 'app', 'android'), { recursive: true })
    writeFileSync(
      join(root, 'app', 'android', 'variables.gradle'),
      `ext { targetSdkVersion = 34 }\n`,
    )

    const report = checkMobileReleaseReadiness(root)
    expect(report.passed).toBe(false)
    expect(report.errors.map((e) => e.code)).toContain('MOBILE_ANDROID_TARGET_SDK')
  })

  it('ignores commented-out appId/webDir entries and respects .env.production.local precedence', () => {
    const root = makeTempProject()
    createHealthyMonorepo(root)
    writeFileSync(
      join(root, 'app', 'capacitor.config.ts'),
      `// appId: 'com.example.old'\n/* webDir: 'broken' */\nexport default { appId: 'com.acme.mobile', appName: 'Acme', webDir: 'dist' }\n`,
    )
    writeFileSync(join(root, 'app', '.env.production'), 'VITE_API_URL=/api\n')
    writeFileSync(
      join(root, 'app', '.env.production.local'),
      'VITE_API_URL=https://api.acme.example\n',
    )

    const report = checkMobileReleaseReadiness(root)
    expect(report.errors).toEqual([])
    expect(report.passed).toBe(true)
  })

  it('fails with MOBILE_SIGNING_SECRETS_TRACKED when a keystore is unprotected by .gitignore', () => {
    const root = makeTempProject()
    createHealthyMonorepo(root)
    writeFileSync(join(root, '.gitignore'), 'node_modules/\n')
    writeFileSync(join(root, 'app', 'release.keystore'), 'fake-keystore-bytes')

    const report = checkMobileReleaseReadiness(root)
    expect(report.passed).toBe(false)
    expect(report.errors.map((e) => e.code)).toContain('MOBILE_SIGNING_SECRETS_TRACKED')
  })
})

describe('syncMobileProject guardrails', () => {
  it('refuses relative /api and plain http:// URLs unless --allow-http is passed', () => {
    const root = makeTempProject()
    createHealthyMonorepo(root)

    expect(() => syncMobileProject({ projectRoot: root, apiUrl: '/api' })).toThrow(
      /Invalid mobile API URL/,
    )
    expect(() =>
      syncMobileProject({ projectRoot: root, apiUrl: 'http://192.168.1.10:3000' }),
    ).toThrow(/Invalid mobile API URL/)
  })

  it('resolves hoisted workspace root binaries for cap and capacitor-assets in monorepos', () => {
    const root = makeTempProject()
    createHealthyMonorepo(root)
    mkdirSync(join(root, 'node_modules', '.bin'), { recursive: true })
    const hoistedCap = join(root, 'node_modules', '.bin', 'cap')
    writeFileSync(hoistedCap, '#!/bin/sh\nexit 0\n')

    const layout = resolveMobileProjectLayout(root)
    expect(resolveLocalBin(layout, 'cap')).toBe(hoistedCap)

    // App-local binary takes precedence when both exist.
    mkdirSync(join(root, 'app', 'node_modules', '.bin'), { recursive: true })
    const localCap = join(root, 'app', 'node_modules', '.bin', 'cap')
    writeFileSync(localCap, '#!/bin/sh\nexit 0\n')
    expect(resolveLocalBin(layout, 'cap')).toBe(localCap)
  })
})
