// @vitest-environment node
/**
 * Canonical package wiring planner regression suite:
 * - Iterates over ALL 531 `implements` entries in `mlcl/registry.json` and proves ZERO
 *   fabricated imports, ZERO nonexistent setters, ZERO PascalCase component/type imports,
 *   ZERO em-dashes, and 100% valid TypeScript syntax on every emitted snippet.
 * - Verifies all wiring kinds: direct, named_bond, single_setter, multi_setter,
 *   self_register, factory, framework_binding, and unresolved.
 * - Verifies installed-export re-verification downgrades stale snippets to unresolved.
 *
 * @module
 */

import * as fs from 'node:fs'
import { join } from 'node:path'

import ts from 'typescript'
import { describe, expect, it } from 'vitest'

import { generateMoleculeMd } from '../docs-generator.js'
import { generateBondSetupCode } from '../injector.js'
import { resolvePackageContract } from '../package-contract-resolver.js'
import {
  extractVerifiedExampleWiring,
  planPackageWiring,
  validateWiringPlanImports,
  verifyWiringInfoAgainstInstalledExports,
  wiringInfoFromPlan,
} from '../package-wiring-plan.js'
import { getRawRegistry } from '../registry.js'
import { scanPackage } from '../scanner.js'

describe('canonical package wiring planner (package-wiring-plan.ts)', () => {
  it('plans ALL implements entries in mlcl/registry.json with ZERO fabricated imports, nonexistent setters, PascalCase value imports, em-dashes, or syntax errors', () => {
    const registry = getRawRegistry()
    const packages = registry.packages
    const implementsEntries = Object.entries(packages).filter(
      ([name, entry]) => Boolean(entry.implements) && entry.implements !== name,
    )
    expect(implementsEntries.length).toBeGreaterThanOrEqual(500)

    const errors: string[] = []
    const syntaxErrors: string[] = []
    const pascalValueErrors: string[] = []
    const emDashErrors: string[] = []

    for (const [pkgName, entry] of implementsEntries) {
      const coreEntry = entry.implements ? packages[entry.implements] : undefined
      const plan = planPackageWiring(pkgName, entry, coreEntry)
      const importErrors = validateWiringPlanImports(
        plan,
        entry.exports ?? [],
        coreEntry?.exports ?? [],
      )
      errors.push(...importErrors)

      for (const imp of plan.imports) {
        for (const sym of imp.names) {
          if (/^[A-Z]/.test(sym)) {
            pascalValueErrors.push(`${pkgName} imported PascalCase "${sym}" from ${imp.from}`)
          }
        }
      }

      if (plan.snippet) {
        if (plan.snippet.includes('\u2014')) emDashErrors.push(`${pkgName} snippet has em-dash`)
        const sf = ts.createSourceFile(
          'wiring.ts',
          plan.snippet,
          ts.ScriptTarget.Latest,
          true,
          ts.ScriptKind.TS,
        )
        const diags = (sf as unknown as { parseDiagnostics?: readonly unknown[] }).parseDiagnostics
        if (diags && diags.length > 0) {
          syntaxErrors.push(`${pkgName}: ${plan.snippet}`)
        }
      }
      if (plan.note?.includes('\u2014')) emDashErrors.push(`${pkgName} note has em-dash`)
    }

    expect(errors).toEqual([])
    expect(pascalValueErrors).toEqual([])
    expect(syntaxErrors).toEqual([])
    expect(emDashErrors).toEqual([])
  })

  it('classifies every confirmed non-standard capability accurately without fabricating setProvider(provider)', () => {
    const packages = getRawRegistry().packages
    const planOf = (name: string): ReturnType<typeof planPackageWiring> => {
      const entry = packages[name]
      return planPackageWiring(
        name,
        entry,
        entry?.implements ? packages[entry.implements] : undefined,
      )
    }

    // Framework UI bindings: NEVER fabricate `import { provider }`
    const reactUi = planOf('@molecule/app-ui-react')
    expect(reactUi.kind).toBe('framework_binding')
    expect(reactUi.imports).toEqual([])
    expect(reactUi.snippet).toBeUndefined()
    expect(reactUi.note).toContain('setClassMap')
    expect(wiringInfoFromPlan(reactUi)?.snippet).not.toContain('import { provider }')

    // Styling bond: single setter setClassMap(classMap)
    const tailwindUi = planOf('@molecule/app-ui-tailwind')
    expect(tailwindUi.kind).toBe('single_setter')
    expect(tailwindUi.snippet).toBe(
      "import { setClassMap } from '@molecule/app-ui'; import { classMap } from '@molecule/app-ui-tailwind'; setClassMap(classMap)",
    )

    // Database multi-setters: setPool(pool) + setStore(store) (+ setMigrator on sqlite)
    const pg = planOf('@molecule/api-database-postgresql')
    expect(pg.kind).toBe('multi_setter')
    expect(pg.snippet).toContain('setPool(pool)')
    expect(pg.snippet).toContain('setStore(store)')

    const sqlite = planOf('@molecule/api-database-sqlite')
    expect(sqlite.kind).toBe('multi_setter')
    expect(sqlite.snippet).toContain('setPool(pool)')
    expect(sqlite.snippet).toContain('setStore(store)')

    // Named payment bond with paymentProvider
    const stripe = planOf('@molecule/api-payments-stripe')
    expect(stripe.kind).toBe('named_bond')
    expect(stripe.snippet).toBe(
      "import { bond } from '@molecule/api-bond'; import { paymentProvider } from '@molecule/api-payments-stripe'; bond('payments', 'stripe', paymentProvider)",
    )

    // Email transport registration
    const resend = planOf('@molecule/api-emails-resend')
    expect(resend.kind).toBe('single_setter')
    expect(resend.snippet).toBe(
      "import { setTransport } from '@molecule/api-emails'; import { provider } from '@molecule/api-emails-resend'; setTransport(provider)",
    )

    // React Router: setRouter(provider) (NEVER PascalCase React component `Router`)
    const reactRouter = planOf('@molecule/app-routing-react-router')
    expect(reactRouter.kind).toBe('single_setter')
    expect(reactRouter.snippet).toBe(
      "import { setRouter } from '@molecule/app-routing'; import { provider } from '@molecule/app-routing-react-router'; setRouter(provider)",
    )

    // Factory-only providers requiring runtime configuration
    const ws = planOf('@molecule/api-realtime-ws')
    expect(ws.kind).toBe('factory')
    expect(ws.snippet).toBe(
      "import { setProvider } from '@molecule/api-realtime'; import { createProvider } from '@molecule/api-realtime-ws'; setProvider(createProvider(options))",
    )

    // H10: @molecule/api-jwt-webcrypto declares bondWiring "none" and actually registers via
    // setAsyncProvider from @molecule/api-jwt/session.js (NOT setProvider from @molecule/api-jwt).
    // From registry alone (no quickStart), planner MUST return unresolved rather than fabricate setProvider.
    const jwtWebcrypto = planOf('@molecule/api-jwt-webcrypto')
    expect(jwtWebcrypto.kind).toBe('unresolved')
    expect(jwtWebcrypto.imports).toEqual([])
    expect(jwtWebcrypto.snippet).toBeUndefined()

    // H10: @molecule/api-database-d1 uses setStore(createProvider(options)) per verified quickStart,
    // NEVER fabricating incompatible setPool(createProvider(options)).
    const d1 = planOf('@molecule/api-database-d1')
    expect(d1.kind).toBe('factory')
    expect(d1.snippet).toBe(
      "import { setStore } from '@molecule/api-database'; import { createProvider } from '@molecule/api-database-d1'; setStore(createProvider(options))",
    )
    expect(d1.snippet).not.toContain('setPool(createProvider')

    // H10: @molecule/api-deploy-rollout-fly composes directly into runInPlaceRollout({ provider }),
    // NEVER fabricating setProvider(createFlyInPlaceProvider(options)).
    const rolloutFly = planOf('@molecule/api-deploy-rollout-fly')
    expect(rolloutFly.kind).toBe('direct')
    expect(rolloutFly.imports).toEqual([])
    expect(rolloutFly.snippet).toBeUndefined()

    // OAuth named bond with nameExport + providerExports
    const googleOauth = planOf('@molecule/api-oauth-google')
    expect(googleOauth.kind).toBe('named_bond')
    expect(googleOauth.snippet).toBe(
      "import { bond } from '@molecule/api-bond'; import { serverName, verify, getAuthorizeUrl } from '@molecule/api-oauth-google'; bond('oauth', serverName, { serverName, verify, getAuthorizeUrl })",
    )

    // App-side provider with required secrets must use createProvider(options), never bare provider
    const posthog = planOf('@molecule/app-analytics-posthog')
    expect(posthog.kind).toBe('factory')
    expect(posthog.snippet).toContain('createProvider(options)')
    expect(posthog.note).toContain('VITE_POSTHOG_KEY')

    // Self-registering styling merger
    const stylingTailwind = planOf('@molecule/app-styling-tailwind')
    expect(stylingTailwind.kind).toBe('self_register')
    expect(stylingTailwind.snippet).toBe(
      "import { registerTailwindClassMerger } from '@molecule/app-styling-tailwind'; registerTailwindClassMerger()",
    )

    // Setter-derived singleton exports (iconSet, font)
    expect(planOf('@molecule/app-icons-molecule').snippet).toContain('setIconSet(iconSet)')
    expect(planOf('@molecule/app-fonts-inter').snippet).toContain('setFont(font)')

    // Named bond whose declared `provider` export is absent falls back to verified factory, never fabricates `provider`
    const archiveMysql = planOf('@molecule/api-project-archive-external-state-mysql')
    expect(archiveMysql.kind).toBe('factory')
    expect(archiveMysql.snippet).toContain('createMysqlExternalStateProvider(options)')
    expect(archiveMysql.snippet).not.toContain('{ provider }')

    // Direct package without `implements`
    const marginNotes = planOf('@molecule/app-margin-notes-html')
    expect(marginNotes.kind).toBe('direct')
    expect(marginNotes.imports).toEqual([])
    expect(marginNotes.snippet).toBeUndefined()

    // Non-keyed 1-arg factory Quick Starts with demo literals must never bake demo strings
    // (`myapp`, `api.molecule.dev/v1/telemetry/cli`) into user apps as zero-config calls.
    const sqliteWasm = planOf('@molecule/app-local-database-sqlite-wasm')
    expect(sqliteWasm.kind).toBe('factory')
    expect(sqliteWasm.requiresRuntimeOptions).toBe(true)
    expect(sqliteWasm.snippet).not.toContain('myapp')

    const analyticsHttp = planOf('@molecule/api-analytics-http')
    expect(analyticsHttp.kind).toBe('factory')
    expect(analyticsHttp.requiresRuntimeOptions).toBe(true)
    expect(analyticsHttp.snippet).not.toContain('api.molecule.dev')
  })

  it('returns explicit unresolved status when exports cannot prove a valid wiring snippet, and verifies installed exports against registry snippets', () => {
    const broken = planPackageWiring(
      '@molecule/api-demo-broken',
      {
        type: 'provider',
        stack: 'api',
        implements: '@molecule/api-demo',
        exports: ['DemoHelperType', 'DEMO_CONSTANT'],
      },
      {
        type: 'interface',
        stack: 'api',
        exports: ['setProvider', 'getProvider'],
      },
    )
    expect(broken.kind).toBe('unresolved')
    expect(broken.imports).toEqual([])
    expect(broken.snippet).toBeUndefined()
    expect(broken.unresolvedReason).toBeTruthy()
    expect(
      validateWiringPlanImports(broken, ['DemoHelperType'], ['setProvider', 'getProvider']),
    ).toEqual([])

    // Installed-version drift safeguard: stale registry snippet referencing `provider` is cleared
    // when the installed package only exports `createCustomProvider`.
    const registryInfo = wiringInfoFromPlan(
      planPackageWiring(
        '@molecule/api-demo-v1',
        {
          type: 'provider',
          stack: 'api',
          implements: '@molecule/api-demo',
          exports: ['provider'],
        },
        { type: 'interface', stack: 'api', exports: ['setProvider'] },
      ),
    )
    expect(registryInfo?.snippet).toContain('setProvider(provider)')
    const verified = verifyWiringInfoAgainstInstalledExports(
      '@molecule/api-demo-v1',
      registryInfo,
      ['createCustomProvider'],
    )
    expect(verified?.kind).toBe('unresolved')
    expect(verified?.snippet).toBeUndefined()
    expect(verified?.note).toContain('does not export provider')
  })

  it('H10: matches concept-specific factories without TS2345 fallback and verifies BOTH provider and core/subpath exports', () => {
    // Multi-factory package targeting `setPool` selects `createDatabasePool`, NEVER `createProvider`.
    const poolPlan = planPackageWiring(
      '@molecule/api-database-custom',
      {
        type: 'provider',
        stack: 'api',
        implements: '@molecule/api-database',
        bondSetter: 'setPool',
        exports: ['createProvider', 'createDatabasePool'],
      },
      {
        type: 'interface',
        stack: 'api',
        exports: ['setPool', 'setStore'],
      },
    )
    expect(poolPlan.kind).toBe('factory')
    expect(poolPlan.snippet).toBe(
      "import { setPool } from '@molecule/api-database'; import { createDatabasePool } from '@molecule/api-database-custom'; setPool(createDatabasePool(options))",
    )

    // Multi-factory package targeting `setPool` with no pool-specific factory marks unresolved rather than TS2345.
    const ambiguousPoolPlan = planPackageWiring(
      '@molecule/api-database-ambiguous',
      {
        type: 'provider',
        stack: 'api',
        implements: '@molecule/api-database',
        bondSetter: 'setPool',
        exports: ['createProvider', 'createHelper'],
      },
      {
        type: 'interface',
        stack: 'api',
        exports: ['setPool', 'setStore'],
      },
    )
    expect(ambiguousPoolPlan.kind).toBe('unresolved')
    expect(ambiguousPoolPlan.snippet).toBeUndefined()

    // Core subpath extraction & installed verification (`setAsyncProvider` from `@molecule/api-jwt/session.js`).
    const jwtExample = [
      "import { setAsyncProvider, sign, verify } from '@molecule/api-jwt/session.js'",
      "import { createProvider } from '@molecule/api-jwt-webcrypto'",
      'setAsyncProvider(createProvider({ secret: process.env.JWT_SECRET! }))',
    ].join('\n')
    const extracted = extractVerifiedExampleWiring(
      '@molecule/api-jwt-webcrypto',
      '@molecule/api-jwt',
      jwtExample,
      ['createProvider'],
      (spec) =>
        spec === '@molecule/api-jwt/session.js'
          ? ['setAsyncProvider', 'sign', 'verify']
          : undefined,
    )
    expect(extracted?.kind).toBe('factory')
    expect(extracted?.snippet).toBe(
      "import { setAsyncProvider } from '@molecule/api-jwt/session.js'; import { createProvider } from '@molecule/api-jwt-webcrypto'; setAsyncProvider(createProvider({ secret: process.env.JWT_SECRET! }))",
    )

    // Installed core export mismatch downgrades snippet to unresolved (even when provider export matches!).
    const upgraded = verifyWiringInfoAgainstInstalledExports(
      '@molecule/api-jwt-webcrypto',
      {
        implements: '@molecule/api-jwt',
        kind: 'unresolved',
      },
      ['createProvider'],
      {
        installedExampleCode: jwtExample,
        resolveModuleExports: (spec) =>
          spec === '@molecule/api-jwt/session.js' ? ['setAsyncProvider', 'sign'] : [],
      },
    )
    expect(upgraded?.kind).toBe('factory')
    expect(upgraded?.snippet).toContain("from '@molecule/api-jwt/session.js'")
    expect(upgraded?.snippet).toContain(
      'setAsyncProvider(createProvider({ secret: process.env.JWT_SECRET! }))',
    )

    const downgradedMissingCore = verifyWiringInfoAgainstInstalledExports(
      '@molecule/api-jwt-webcrypto',
      upgraded,
      ['createProvider'],
      {
        resolveModuleExports: (spec) =>
          spec === '@molecule/api-jwt/session.js' ? ['sign', 'verify'] : [],
      },
    )
    expect(downgradedMissingCore?.kind).toBe('unresolved')
    expect(downgradedMissingCore?.snippet).toBeUndefined()
    expect(downgradedMissingCore?.note).toContain(
      'installed @molecule/api-jwt/session.js does not export setAsyncProvider',
    )

    // Real workspace check: resolving installed `@molecule/api-jwt-webcrypto` upgrades registry unresolved plan
    // using installed `@example` + installed `@molecule/api-jwt/session.js` declarations.
    const workspaceRoot = join(import.meta.dirname, '..', '..', '..', '..')
    if (
      fs.existsSync(
        join(workspaceRoot, 'node_modules', '@molecule/api-jwt-webcrypto', 'package.json'),
      ) &&
      fs.existsSync(join(workspaceRoot, 'node_modules', '@molecule/api-jwt', 'package.json'))
    ) {
      const packages = getRawRegistry().packages
      const entry = packages['@molecule/api-jwt-webcrypto']
      const core = packages['@molecule/api-jwt']
      const regWiring = wiringInfoFromPlan(
        planPackageWiring('@molecule/api-jwt-webcrypto', entry, core),
      )
      const resolved = resolvePackageContract(
        { name: '@molecule/api-jwt-webcrypto', wiring: regWiring },
        { fromDir: workspaceRoot },
      )
      expect(resolved.wiring?.kind).toBe('factory')
      expect(resolved.wiring?.snippet).toBe(
        "import { setAsyncProvider } from '@molecule/api-jwt/session.js'; import { createProvider } from '@molecule/api-jwt-webcrypto'; setAsyncProvider(createProvider({ secret: process.env.JWT_SECRET!, expiresInSeconds: 60 * 60 * 24 * 7 }))",
      )
      expect(resolved.wiring?.snippet).not.toContain('(options)')
    }
  })

  it('H10 Round 2 & 3: plans multi-arg native push setters (APNs, OneSignal) with factory fidelity, compiles contracts + READMEs + injector setup with 0 TS errors, and preserves platform: apn', async () => {
    const packages = getRawRegistry().packages
    const planOf = (name: string): ReturnType<typeof planPackageWiring> => {
      const entry = packages[name]
      return planPackageWiring(
        name,
        entry,
        entry?.implements ? packages[entry.implements] : undefined,
      )
    }

    // APNs requires `setNativeProvider('apn', provider)`, NEVER web `setProvider(provider)` or undeclared `options`.
    const apns = planOf('@molecule/api-push-notifications-apns')
    expect(apns.kind).toBe('single_setter')
    expect(apns.requiresRuntimeOptions).toBe(false)
    expect(apns.snippet).toBe(
      "import { setNativeProvider } from '@molecule/api-push-notifications'; import { provider } from '@molecule/api-push-notifications-apns'; setNativeProvider('apn', provider)",
    )
    expect(apns.snippet).not.toContain('setProvider(')
    expect(apns.snippet).not.toContain('options')

    // OneSignal requires `setNativeProvider('fcm', provider)` + `setNativeProvider('apn', createProvider({ platform: 'apn' }))`,
    // preserving discriminating `{ platform: 'apn' }` with ZERO undeclared `options` and NEVER web `setProvider(provider)`.
    const onesignal = planOf('@molecule/api-push-notifications-onesignal')
    expect(onesignal.kind).toBe('factory')
    expect(onesignal.requiresRuntimeOptions).toBe(false)
    expect(onesignal.snippet).toContain('setNativeProvider')
    expect(onesignal.snippet).toContain("setNativeProvider('fcm', provider)")
    expect(onesignal.snippet).toContain(
      "setNativeProvider('apn', createProvider({ platform: 'apn' }))",
    )
    expect(onesignal.snippet).not.toContain('setProvider(')
    expect(onesignal.snippet).not.toContain('options')

    // Real workspace check: compile contract snippets, README `## Bond Wiring`, and `injector.ts`
    // `generateBondSetupCode` output for BOTH APNs and OneSignal with strict TypeScript (0 errors!).
    const workspaceRoot = join(import.meta.dirname, '..', '..', '..', '..')
    const mlclRoot = join(workspaceRoot, 'mlcl')
    const moleculeRoot = join(workspaceRoot, 'molecule')
    const compileSnippetStrict = (code: string): string[] => {
      const virtualPath = join(workspaceRoot, '__wiring_compile_check__.ts')
      const opts: ts.CompilerOptions = {
        target: ts.ScriptTarget.ESNext,
        module: ts.ModuleKind.NodeNext,
        moduleResolution: ts.ModuleResolutionKind.NodeNext,
        strict: true,
        skipLibCheck: true,
        noEmit: true,
      }
      const baseHost = ts.createCompilerHost(opts)
      const origGetSourceFile = baseHost.getSourceFile.bind(baseHost)
      const origFileExists = baseHost.fileExists.bind(baseHost)
      const origReadFile = baseHost.readFile.bind(baseHost)
      baseHost.getSourceFile = (fileName, languageVersion, onError, shouldCreate) => {
        if (fileName === virtualPath) {
          return ts.createSourceFile(fileName, code, languageVersion, true)
        }
        return origGetSourceFile(fileName, languageVersion, onError, shouldCreate)
      }
      baseHost.fileExists = (fileName) => fileName === virtualPath || origFileExists(fileName)
      baseHost.readFile = (fileName) => (fileName === virtualPath ? code : origReadFile(fileName))
      const program = ts.createProgram([virtualPath], opts, baseHost)
      const sf = program.getSourceFile(virtualPath)!
      return [...program.getSyntacticDiagnostics(sf), ...program.getSemanticDiagnostics(sf)].map(
        (d) => `TS${d.code}: ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}`,
      )
    }

    if (
      fs.existsSync(
        join(
          workspaceRoot,
          'node_modules',
          '@molecule/api-push-notifications-apns',
          'package.json',
        ),
      ) &&
      fs.existsSync(
        join(
          workspaceRoot,
          'node_modules',
          '@molecule/api-push-notifications-onesignal',
          'package.json',
        ),
      ) &&
      fs.existsSync(
        join(workspaceRoot, 'node_modules', '@molecule/api-push-notifications', 'package.json'),
      )
    ) {
      // 1. Contract resolver recovers verified wiring even when fed incompatible `setProvider(provider)`.
      const resolvedApns = resolvePackageContract(
        {
          name: '@molecule/api-push-notifications-apns',
          wiring: {
            implements: '@molecule/api-push-notifications',
            kind: 'single_setter',
            snippet:
              "import { setProvider } from '@molecule/api-push-notifications'; import { provider } from '@molecule/api-push-notifications-apns'; setProvider(provider)",
          },
        },
        { fromDir: workspaceRoot },
      )
      expect(resolvedApns.wiring?.snippet).toBe(
        "import { setNativeProvider } from '@molecule/api-push-notifications'; import { provider } from '@molecule/api-push-notifications-apns'; setNativeProvider('apn', provider)",
      )
      expect(compileSnippetStrict(resolvedApns.wiring!.snippet!)).toEqual([])

      const resolvedOneSignal = resolvePackageContract(
        {
          name: '@molecule/api-push-notifications-onesignal',
          wiring: {
            implements: '@molecule/api-push-notifications',
            kind: 'single_setter',
            snippet:
              "import { setProvider } from '@molecule/api-push-notifications'; import { provider } from '@molecule/api-push-notifications-onesignal'; setProvider(provider)",
          },
        },
        { fromDir: workspaceRoot },
      )
      expect(resolvedOneSignal.wiring?.snippet).toContain(
        "setNativeProvider('apn', createProvider({ platform: 'apn' }))",
      )
      expect(resolvedOneSignal.wiring?.snippet).not.toContain('options')
      expect(compileSnippetStrict(resolvedOneSignal.wiring!.snippet!)).toEqual([])

      // 2. `docs-generator.ts` `## Bond Wiring` compiles with 0 TS errors for BOTH APNs & OneSignal.
      for (const [pkgName, expectedCall] of [
        ['@molecule/api-push-notifications-apns', "setNativeProvider('apn', provider)"],
        [
          '@molecule/api-push-notifications-onesignal',
          "setNativeProvider('apn', createProvider({ platform: 'apn' }))",
        ],
      ] as const) {
        const entry = packages[pkgName]!
        const coreEntry = packages[entry.implements!]!
        const md = generateMoleculeMd(
          { description: 'Push provider.', examples: [], remarks: [], exports: [] },
          entry,
          { name: pkgName, version: '1.0.0' },
          { coreInterfaceName: entry.implements, coreInterfaceEntry: coreEntry },
        )
        const block = md.match(/## Bond Wiring[\s\S]*?```typescript\n([\s\S]*?)```/)?.[1]
        expect(block, `${pkgName} Bond Wiring code block`).toBeTruthy()
        expect(block).toContain(expectedCall)
        expect(block).not.toContain('setProvider(')
        expect(compileSnippetStrict(block!)).toEqual([])
      }

      // 3. `injector.ts` `generateBondSetupCode` compiles with 0 TS errors for BOTH APNs & OneSignal.
      for (const [subdir, bondName, expectedCall] of [
        ['apns', 'push-notifications-apns', "setNativeProvider('apn', provider)"],
        [
          'onesignal',
          'push-notifications-onesignal',
          "setNativeProvider('apn', createProvider({ platform: 'apn' }))",
        ],
      ] as const) {
        const bondDir = join(moleculeRoot, 'packages', 'api', 'bonds', 'push-notifications', subdir)
        if (!fs.existsSync(join(bondDir, 'src'))) continue
        const scanned = await scanPackage(bondDir)
        const generated = await generateBondSetupCode(
          scanned,
          bondName,
          '@molecule/api-push-notifications',
          mlclRoot,
        )
        expect(generated).toContain(expectedCall)
        expect(generated).not.toContain('setProvider(')
        expect(generated).not.toContain('options')
        expect(compileSnippetStrict(generated)).toEqual([])
      }

      // 4. Executable runtime probe: actually run OneSignal's emitted wiring statements against
      // the real compiled core + OneSignal packages and verify 'apn' binds an APN provider.
      const coreDist = join(
        moleculeRoot,
        'packages',
        'api',
        'core',
        'push-notifications',
        'dist',
        'index.js',
      )
      const oneSignalDist = join(
        moleculeRoot,
        'packages',
        'api',
        'bonds',
        'push-notifications',
        'onesignal',
        'dist',
        'index.js',
      )
      if (fs.existsSync(coreDist) && fs.existsSync(oneSignalDist)) {
        const coreMod = (await import(coreDist)) as {
          setNativeProvider: (platform: string, p: unknown) => void
          getNativeProvider: (platform: string) => { platform?: string } | undefined
        }
        const osMod = (await import(oneSignalDist)) as {
          provider: unknown
          createProvider: (cfg?: Record<string, unknown>) => { platform?: string }
        }
        const execStatements = resolvedOneSignal
          .wiring!.snippet!.split(/;\s*/)
          .filter((stmt) => !stmt.trim().startsWith('import '))
          .join(';\n')
        const runWiring = new Function(
          'setNativeProvider',
          'provider',
          'createProvider',
          execStatements,
        ) as (
          setNativeProvider: typeof coreMod.setNativeProvider,
          provider: typeof osMod.provider,
          createProvider: typeof osMod.createProvider,
        ) => void
        runWiring(coreMod.setNativeProvider, osMod.provider, osMod.createProvider)
        expect(coreMod.getNativeProvider('fcm')?.platform).toBe('fcm')
        expect(coreMod.getNativeProvider('apn')?.platform).toBe('apn')
      }
    }

    // Pure verifier check: a failing type-compatibility predicate with no valid example downgrades to unresolved.
    const downgraded = verifyWiringInfoAgainstInstalledExports(
      '@molecule/api-push-notifications-apns',
      {
        implements: '@molecule/api-push-notifications',
        kind: 'single_setter',
        snippet:
          "import { setProvider } from '@molecule/api-push-notifications'; import { provider } from '@molecule/api-push-notifications-apns'; setProvider(provider)",
      },
      ['provider'],
      {
        resolveModuleExports: (spec) =>
          spec === '@molecule/api-push-notifications' ? ['setProvider', 'setNativeProvider'] : [],
        verifySnippetTypeCompatibility: () => ({
          ok: false,
          reason:
            "TS2345: Argument of type 'ApnsPushNotificationProvider' is not assignable to parameter of type 'PushNotificationProvider'.",
        }),
      },
    )
    expect(downgraded?.kind).toBe('unresolved')
    expect(downgraded?.snippet).toBeUndefined()
    expect(downgraded?.note).toContain('TS2345')
  })
})
