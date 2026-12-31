/**
 * mlcl schema definitions using Zod
 *
 * Uses inference from conventions rather than explicit manifests.
 * Edge cases documented in README.md files.
 *
 * @module
 */

import { CLI_COMMAND } from '#cli-command'
import semver from 'semver'
import { z } from 'zod'

import { SQL_FEATURES } from './sql-requirements.js'

/**
 * The shape of one registry intent hint: a lowercase concept phrase of letters, digits, spaces,
 * hyphens and slashes that starts and ends with a letter or digit ("social login", "a/b testing").
 */
export const INTENT_HINT_PATTERN = /^[\da-z][\d a-z/-]*[\da-z]$/

/** One intent hint; parsing refuses any other shape, so no mlcl write can store one. */
const IntentHint = z
  .string()
  .regex(INTENT_HINT_PATTERN, 'an intent hint is lowercase letters, digits, spaces, - and / only')

// ============================================================================
// Inferred Package Info (from scanning molecule packages)
// ============================================================================

/**
 * Package type inferred from directory location
 */
export const PackageType = z.enum([
  'core', // packages/{api,app}/core/* - abstract interfaces
  'bond', // packages/{api,app}/bonds/*/* - provider implementations
  'infrastructure', // packages/api/infrastructure/* - foundational
  'resource', // packages/api/resources/* - business logic
  'middleware', // packages/api/middleware/* - Express middleware
  'utility', // packages/api/utilities/* - helpers
  'framework', // packages/app/frameworks/* - framework bindings (React, Vue, etc.)
  'feature', // packages/app/features/* - optional feature modules
  'native', // packages/app/native/* - native device capabilities
  'locales', // packages/{api,app}/locales/* - i18n translation bundles
])

export type PackageType = z.infer<typeof PackageType>

/**
 * Route definition inferred from source
 */
export const InferredRoute = z.object({
  method: z.enum(['get', 'post', 'put', 'patch', 'delete', 'all']),
  path: z.string(),
  handler: z.string().describe('Export name of the handler'),
  middlewares: z.array(z.string()).default([]),
  optional: z
    .string()
    .optional()
    .describe('Feature flag required for this route (e.g. oauth, stripe, apple, google)'),
})

export type InferredRoute = z.infer<typeof InferredRoute>

/**
 * Database table inferred from SQL setup files
 */
export const InferredTable = z.object({
  name: z.string(),
  sqlFile: z.string().describe('Path to SQL file'),
})

export type InferredTable = z.infer<typeof InferredTable>

/**
 * The exact bytes of a package's setup SQL, keyed by the package-relative path
 * its `tables[].sqlFile` declares.
 *
 * The registry already distributes a package's table METADATA; this carries the
 * SQL itself so a scaffold can copy (and the compatibility preflight can judge)
 * the real DDL before any install exists — `mlcl create --skip-install` on a
 * host with no molecule checkout. It is generated from source by
 * `sync-registry --scan-tables`, never hand-written, and the drift gate fails
 * when it differs from the package's files. An installed or source copy on disk
 * still wins at read time; this is the fallback for when neither exists.
 */
export const SetupSqlBundle = z
  .record(z.string(), z.string())
  .describe(
    'Exact setup SQL bytes, keyed by package-relative path (e.g. "src/__setup__/users.sql")',
  )

// ============================================================================
// Molecule Metadata (from centralized registry)
// ============================================================================

/**
 * Secret/env var required by a package
 */
export const MoleculeSecret = z.object({
  name: z.string(),
  required: z.boolean().default(true),
  default: z.string().optional().describe('Default value for .env generation'),
  label: z.string().optional().describe('Human-readable credential name for setup UIs'),
  setupUrl: z
    .string()
    .optional()
    .describe('URL where the user obtains this credential (provider console/dashboard)'),
  instructions: z
    .string()
    .optional()
    .describe('One-line guidance: which console page, which value to copy, gotchas'),
  example: z
    .string()
    .optional()
    .describe('Format hint shown as an input placeholder, e.g. sk_test_...'),
  generate: z
    .enum([
      'rsa-keypair-private',
      'rsa-keypair-public',
      'vapid-private',
      'vapid-public',
      'random-hex-32',
    ])
    .optional()
    .describe(
      'Auto-generatable at scaffold time — never ask the user for these. Keypair kinds sharing a prefix are generated together.',
    ),
  provisioned: z
    .boolean()
    .optional()
    .describe(
      'Provisioned automatically by the molecule.dev platform in sandboxes — setup UIs show it as managed instead of asking the user',
    ),
})

export type MoleculeSecret = z.infer<typeof MoleculeSecret>

/**
 * How a database provider handles each semantically significant PostgreSQL
 * construct — the shared provider/resource compatibility contract, typed at
 * `@molecule/api-database/sql-compatibility.js` (the vocabulary) and mirrored
 * into the provider's registry entry so the CLI needs no provider install.
 * Defined once and used by BOTH schemas: `RegistrySchema.parse` drops unknown
 * keys, so a field present on only one of them silently disappears when the
 * registry is loaded.
 */
export const SqlSupportSchema = z.enum(['native', 'translated', 'unsupported'])

export const SqlCapabilitiesSchema = z.partialRecord(
  z.enum(SQL_FEATURES),
  z.object({
    support: SqlSupportSchema,
    note: z.string().optional(),
  }),
)

/** How a provider handles one SQL feature. */
export type SqlSupport = z.infer<typeof SqlSupportSchema>

/** One provider's declared SQL capability map (the registry copy of the bond's export). */
export type SqlCapabilitiesValue = z.infer<typeof SqlCapabilitiesSchema>

/** The record a resource's API returns, scanned from the package's declared interface. */
export const ResponseRecord = z.object({
  name: z
    .string()
    .regex(/^[A-Z][A-Za-z0-9]*$/)
    .describe('The exported interface, e.g. Article'),
  fields: z
    .array(
      z.object({
        name: z.string().regex(/^[A-Za-z_$][\w$]*$/),
        type: z.string().min(1).describe('A TypeScript type that names nothing outside itself'),
        optional: z.boolean(),
      }),
    )
    .min(1),
})

/** Package-authored decision guidance rendered by capability-map.ts. */
export const DecisionGuide = z.object({
  sourceFiles: z
    .array(z.string().regex(/^(?:[A-Za-z0-9_-]+\/)*\+?[A-Za-z0-9_-]+\.[cm]?[jt]sx?$/))
    .optional()
    .describe(
      'Workspace-relative JavaScript/TypeScript files that receive the declared capability recipes ' +
        'at scaffold time. Only existing files are stamped; application code is preserved. List ' +
        "every framework's file for a framework-neutral package (a SvelteKit route module keeps " +
        'its `+` prefix: `src/routes/+layout.ts`).',
    ),
  bindingGuidance: z
    .record(z.string(), z.array(z.string()))
    .optional()
    .describe(
      'Framework package name to session guidance, rendered only when that binding is declared',
    ),
  bindingDeclare: z
    .record(z.string(), z.array(z.string().regex(/^[A-Za-z_$][\w$]*$/)))
    .optional()
    .describe(
      'Framework package name to exports of THAT package whose declarations the generated bond ' +
        'file shows when the binding is declared (e.g. its `useAuth` and result type)',
    ),
  configuration: z
    .array(z.string())
    .min(1)
    .describe(
      'Concrete configuration for the common API shapes this package supports. ' +
        'Project capability maps, search hits and bond headers all render this one source.',
    ),
  resourceModules: z
    .object({
      directory: z
        .string()
        .regex(/^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+$/)
        .describe('Workspace-relative directory the modules are written to, e.g. src/resources'),
      factory: z
        .string()
        .regex(/^[A-Za-z_$][\w$]*$/)
        .describe('The export of this package that describes one resource'),
      since: z
        .string()
        .regex(/^\d+\.\d+\.\d+$/)
        .describe(
          'The minimum package version supporting this generated resource API. A project ' +
            'declaring an older version gets no modules that call unsupported methods.',
        ),
      http: z.object({
        package: z.string().describe('The HTTP core the module reads its client from'),
        client: z.string().describe('Its accessor for the bonded client'),
        readList: z.string().describe('Its reader for a list response'),
        readOne: z.string().describe('Its reader for a single-record response'),
      }),
      queryHook: z
        .discriminatedUnion('input', [
          z.object({
            name: z.string().regex(/^[A-Za-z_$][\w$]*$/),
            input: z.enum(['value', 'getter']),
            wrap: z
              .object({ name: z.string().regex(/^[A-Za-z_$][\w$]*$/), package: z.string() })
              .optional()
              .describe(
                'A computed factory when the observer requires a signal instead of a getter',
              ),
          }),
          z.object({
            name: z.string().regex(/^[A-Za-z_$][\w$]*$/),
            input: z.literal('store'),
            package: z.string().describe('The package exporting Readable, readable and derived'),
          }),
        ])
        .optional()
        .describe(
          'The query observer this factory package exports. Named resource hooks compose it. ' +
            'Value inputs follow re-renders, getters follow reactive reads, and stores follow subscriptions.',
        ),
      recordPage: z
        .object({
          framework: z.enum(['react', 'vue', 'svelte', 'solid', 'angular']),
          viewSince: z.string().regex(/^\d+\.\d+\.\d+$/),
          optimisticValue: z.object({
            package: z.string(),
            since: z.string().regex(/^\d+\.\d+\.\d+$/),
          }),
        })
        .optional()
        .describe(
          'Framework syntax for bound QueryContent views and the declared binding that exports ' +
            'useOptimisticValue. Each minimum version covers the API the generated code calls.',
        ),
      listRoute: z
        .object({
          package: z.string(),
          hook: z.string().regex(/^[A-Za-z_$][\w$]*$/),
          optionsType: z.string().regex(/^[A-Za-z_$][\w$]*$/),
          optionsPackage: z
            .string()
            .optional()
            .describe('The package exporting `optionsType`, when it is not `package`'),
          queryHook: z.string().regex(/^[A-Za-z_$][\w$]*$/),
          sourceType: z
            .string()
            .regex(/^[A-Za-z_$][\w$]*$/)
            .optional()
            .describe(
              "This factory package's reactive input type. When set, `queryHook` is its list " +
                'query, `(route, inputs, read)`, and every argument of a generated list hook is ' +
                'one of these (a binding whose hooks run once reads its arguments reactively).',
            ),
          since: z
            .string()
            .regex(/^\d+\.\d+\.\d+$/)
            .optional()
            .describe('First factory package version that exports `queryHook` and `sourceType`'),
        })
        .optional()
        .describe('URL list binding composed only when its package is declared in this workspace'),
    })
    .optional()
    .describe(
      'This app package can describe an API resource as one module (list, detail and writes on ' +
        `the shared cache). ${CLI_COMMAND} resources --package writes a client for a declared API collection ` +
        'when the HTTP package is declared beside this one. An ' +
        'existing module is never rewritten.',
    ),
})

/** Package-authored auth options paired with its existing route declarations. */
export const AuthContractMetadata = z.object({
  scheme: z.string().min(1).describe('Authorization scheme the API accepts and mints'),
  cookie: z
    .boolean()
    .optional()
    .describe('Use an HttpOnly cookie session with memory storage and explicit restore'),
  tokenKey: z
    .string()
    .min(1)
    .optional()
    .describe('Exact browser storage key required by an external consumer'),
  requestEnvelopes: z
    .object({
      login: z.string().min(1).optional(),
      register: z.string().min(1).optional(),
      profile: z.string().min(1).optional(),
    })
    .optional(),
  response: z
    .object({
      envelope: z.string().min(1).optional(),
      userField: z.string().min(1).optional(),
      accessTokenField: z.string().min(1).optional(),
      refreshTokenField: z.string().min(1).optional(),
    })
    .refine((value) => Boolean(value.envelope) !== Boolean(value.userField), {
      message: 'Declare exactly one of response.envelope or response.userField',
    })
    .optional(),
})

/**
 * Font metadata for font provider packages
 */
export const FontMetadata = z.object({
  role: z.string().describe('Font role: sans, serif, mono, or icon'),
  family: z.string().describe('CSS font-family name'),
  source: z.string().describe('Source type: google, bunny, local, system, custom'),
  url: z.string().optional().describe('Font CSS stylesheet URL (CDN fonts)'),
  preconnect: z.array(z.string()).optional().describe('Preconnect origins (CDN fonts)'),
  utilityCss: z
    .string()
    .optional()
    .describe('Extra CSS injected after @font-face (icon fonts: the utility class)'),
  fontsDir: z
    .string()
    .optional()
    .describe('Directory within package containing font files (local fonts)'),
  faces: z
    .array(
      z.object({
        file: z.string().describe('Font filename within fontsDir'),
        weight: z.union([z.number(), z.string()]).describe('CSS font-weight (number or range)'),
        style: z.string().optional().describe('CSS font-style (default: normal)'),
        variable: z.boolean().optional().describe('Variable font — wrap in @supports'),
        format: z.string().optional().describe("CSS source format hint such as 'woff2'"),
        unicodeRange: z.string().optional().describe('CSS unicode-range for this file'),
      }),
    )
    .optional()
    .describe('@font-face declarations (local fonts)'),
})

export type FontMetadata = z.infer<typeof FontMetadata>

/**
 * Package metadata from the centralized registry (registry.json).
 * This is the authoritative source — the CLI reads it, never hardcodes it.
 */
/**
 * A package's own third-party dependencies and required third-party peers, as its package.json
 * declares them (a version or a range).
 */
export const ThirdPartyDependencies = z.object({
  dependencies: z.record(z.string(), z.string()).default({}),
  peerDependencies: z.record(z.string(), z.string()).default({}),
})

const ExpoConfigPlugin = z.union([
  z.string().min(1),
  z.tuple([z.string().min(1), z.record(z.string(), z.json())]),
])

export const MoleculeMetadata = z.object({
  type: z.enum([
    'core',
    'provider',
    'resource',
    'middleware',
    'utility',
    'infrastructure',
    'framework',
    'feature',
    'native',
    'locales',
  ]),
  category: z
    .string()
    .describe('Feature category: database, auth, payments, email, cache, storage, etc.'),
  label: z.string().describe('Human-readable name for UI'),
  description: z.string().optional().describe('Short description for UI hint text'),
  implements: z
    .string()
    .optional()
    .describe('Core interface this provider implements (e.g. @molecule/api-payments)'),
  defaultProvider: z
    .string()
    .optional()
    .describe('Default provider package to auto-include when no explicit provider is selected'),
  autoInstallRequires: z
    .array(z.string())
    .optional()
    .describe('Direct project dependencies required before this provider is chosen automatically'),
  expoConfigPlugins: z
    .array(ExpoConfigPlugin)
    .optional()
    .describe('Config plugins used by this package in generated Expo projects'),
  multiSelect: z
    .boolean()
    .optional()
    .describe('Whether users can pick multiple providers (core interfaces only)'),
  alwaysInclude: z.boolean().optional().describe('Auto-included in every project'),
  featureBundled: z.boolean().optional().describe('Auto-included when parent category is selected'),
  secrets: z.array(MoleculeSecret).default([]),
  runtimeDependencies: z
    .array(z.string())
    .default([])
    .describe('Non-molecule npm packages needed at runtime'),
  moleculePeers: z
    .array(z.string())
    .optional()
    .describe(
      'REQUIRED @molecule peerDependencies (optional peers excluded). Scaffolding' +
        ' expands the selection through these so an imported peer (oauth-buttons ->' +
        ' oauth-logos) is always installed; kept in the registry so no molecule' +
        ' source checkout is needed at scaffold time (prod has none).',
    ),
  thirdPartyDependencies: ThirdPartyDependencies.optional().describe(
    'The non-molecule dependencies and required peers the package.json declares, with their versions' +
      ` or ranges, as sync-registry records them: what ${CLI_COMMAND} inject declares in the app, so ${CLI_COMMAND} add` +
      ' --inject declares them before its one install',
  ),
  sqlCapabilities: SqlCapabilitiesSchema.optional().describe(
    'How THIS database provider handles each semantically significant PostgreSQL' +
      ' construct — the shared provider/resource compatibility contract published by the' +
      ' bond itself. mlcl refuses to scaffold a project whose selected packages need a' +
      ' feature the provider marks `unsupported`, or that the provider does not declare' +
      ' at all — absence is never read as support.',
  ),
  stack: z
    .enum(['api', 'app', 'tooling'])
    .optional()
    .describe(
      'Which stack this package belongs to (api = backend, app = frontend, tooling = project dev tooling both workspaces install as a devDependency and no source imports, such as the shared ESLint config)',
    ),
  replacedBy: z
    .string()
    .optional()
    .describe(
      `The package that took over this one under a new name (a rename). Projects that install this name keep working, but search, the catalogs, the create menu and role lookups offer the replacement, and \`${CLI_COMMAND} add\` of this name adds the replacement.`,
    ),
  supersedes: z
    .array(z.string().min(1))
    .optional()
    .describe(
      'Optional list of standalone packages whose functionality is already built into this package, so add guidance can surface overlap removal commands.',
    ),
  selection: z
    .literal('scaffold-only')
    .optional()
    .describe(
      `Set on a package that composes the scaffolds (the bond and server bundles the flagship templates call) instead of adding a capability. Search, the catalogs and the create menu leave it out, and \`${CLI_COMMAND} create --packages\` and \`${CLI_COMMAND} add\` refuse it by name and name the packages to choose instead. Templates and the scaffold still declare it.`,
    ),
  webOnlyReason: z
    .string()
    .optional()
    .describe(
      `Why the feature or provider requires a browser. \`${CLI_COMMAND} add\`, \`${CLI_COMMAND} create\` and \`${CLI_COMMAND} swap\` refuse it in a React Native project and print the dependency chain.`,
    ),
  reactNativeRequires: z
    .array(z.string().min(1))
    .min(1)
    .optional()
    .describe('Project dependencies required to run this package on a React Native device'),
  framework: z
    .enum(['react', 'vue', 'svelte', 'solid', 'angular', 'react-native'])
    .optional()
    .describe('Framework-specific package (filters in feature menu)'),
  ui: z
    .object({
      order: z.number().optional().describe('Sort order in feature menu (lower = higher)'),
      hidden: z.boolean().optional().describe('Hide from create UI'),
      label: z
        .string()
        .optional()
        .describe('Feature menu label, when it differs from the package label'),
      checked: z
        .boolean()
        .optional()
        .describe('Selected by default in the interactive create menu'),
    })
    .optional(),

  // Pre-computed metadata (replaces source scanning when present)
  routes: z
    .array(InferredRoute)
    .optional()
    .describe('Route definitions (pre-computed from routes.ts)'),
  tables: z
    .array(
      z.object({
        name: z.string(),
        sqlFile: z
          .string()
          .describe('Relative path within package, e.g. "src/__setup__/users.sql"'),
      }),
    )
    .optional()
    .describe('SQL table setup files (pre-computed from __setup__/)'),
  setupSql: SetupSqlBundle.optional().describe(
    'Exact setup SQL bytes for every declared tables[].sqlFile (pre-computed from __setup__/)',
  ),
  setupSqlByVersion: z
    .record(z.string(), SetupSqlBundle)
    .optional()
    .describe('Setup SQL bundled from other exact package pins used by runtime profiles'),
  setupSqlVersion: z
    .string()
    .optional()
    .describe(
      'The package version whose package.json the bundled setupSql bytes were read from' +
        ' (scanned with the bytes; see scanSetupSqlBundle). The bundle is usable ONLY at' +
        ' this exact version — a scaffold resolving another version refuses rather than' +
        ' copy another version’s schema.',
    ),
  exports: z.array(z.string()).optional().describe('Named exports from index.ts (pre-computed)'),
  font: FontMetadata.optional().describe(
    'Font metadata for CLI font style generation (font provider packages only)',
  ),

  // Build tooling metadata for project scaffolding (styling providers, etc.)
  buildTooling: z
    .object({
      devDependencies: z
        .record(z.string(), z.string())
        .optional()
        .describe('NPM devDependencies to add to the generated project'),
      vitePlugin: z
        .object({
          import: z.string().describe('Import statement for the Vite plugin'),
          usage: z.string().describe('Plugin call for the plugins array'),
        })
        .optional()
        .describe('Vite plugin configuration'),
      cssTemplate: z
        .string()
        .optional()
        .describe('Template file name for CSS entry (e.g. "app/shared/index-tailwind.css.tpl")'),
    })
    .optional()
    .describe('Build tooling metadata for project scaffolding'),
  generates: z
    .array(z.string())
    .optional()
    .describe(
      'What this package generates during injection (e.g. "service-worker", "service-worker-push")',
    ),

  // Self-describing bond wiring metadata (provider bonds)
  bondWiring: z
    .object({
      type: z
        .enum(['singleton', 'named', 'none'])
        .describe(
          'Bond registration type (none: the project wires it itself, e.g. test tooling — never into src/bonds/)',
        ),
      bondCategory: z.string().describe('Bond registry category (e.g. oauth, payments)'),
      nameExport: z.string().optional().describe('Export that provides the named bond key'),
      providerExports: z.array(z.string()).optional().describe('Exports to import for the bond'),
    })
    .optional()
    .describe('How the CLI should wire this provider bond'),

  // Route-set middleware mount path (e.g. "/api/billing" for billing-routes).
  // When set, the generated server mounts the middleware at this path AFTER
  // the /api router instead of bare app.use().
  middlewareMountPath: z
    .string()
    .optional()
    .describe('Express mount path for route-set middleware (e.g. /api/billing)'),

  // Wiring for create* middleware factories that require arguments: the exact
  // call expression plus a scaffolded companion config module holding the
  // app-specific data (e.g. billing tiers) the CLI cannot know.
  middlewareSetup: z
    .object({
      configFile: z
        .string()
        .optional()
        .describe('Project-relative config module to scaffold (e.g. src/tiers.ts)'),
      configImport: z
        .string()
        .optional()
        .describe('Import line pulling the config into the middleware file'),
      expression: z.string().describe('Call expression assigned to the middleware export'),
      configTemplate: z
        .string()
        .optional()
        .describe('Full content scaffolded into configFile when absent'),
    })
    .optional()
    .describe('How to wire a create* middleware factory that takes options'),

  // App-side bond setup metadata for framework template integration
  appBondSetup: z
    .object({
      exportName: z
        .string()
        .optional()
        .describe(
          'Variable name the bond setup file exports (e.g. themeProvider, i18nProvider, authClient); required when reExport is true',
        ),
      reExport: z
        .boolean()
        .optional()
        .describe('Whether bonds/index.js should re-export this for framework templates'),
      reExportSubpath: z
        .string()
        .optional()
        .describe(
          'Optional package subpath (e.g. "/lazy") to re-export exportName from instead of the package root, keeping heavy dependencies out of the initial entry chunk.',
        ),
      componentOnly: z
        .boolean()
        .optional()
        .describe(
          'When true with reExport + exportName, generate a component-only bond module that re-exports exportName from reExportSubpath without eagerly importing the root provider.',
        ),
      generatorType: z
        .enum(['theme', 'i18n', 'http', 'generic'])
        .optional()
        .describe(
          'Which code generator to use (theme, i18n, http — the client bond carries the API base URL — or generic). Omit for the default bond setup pattern.',
        ),
    })
    .optional()
    .describe('App-side bond setup metadata for framework template integration'),

  // API-side bond setup metadata (server-wiring variants)
  bondSetup: z
    .object({
      generatorType: z
        .enum(['realtime-deferred'])
        .optional()
        .describe(
          'API bond stub variant. realtime-deferred: emit createProvider({ deferAttach: true }) — the provider binds no port of its own; the scaffolded server attaches it to the API HTTP server via attachHttpServer.',
        ),
    })
    .optional()
    .describe('API-side bond setup metadata (provider/server wiring variants)'),

  // Override export name for legacy providers that don't export "provider"
  providerExportName: z
    .string()
    .optional()
    .describe('Override export name for the provider (when not "provider")'),

  // The setter a provider bond for this package must call to register itself —
  // e.g. app-http's `setClient`, api-logger's `setLogger`, api-emails'
  // `setTransport`. Scanned from source by `sync-registry --scan-exports`
  // (`scanBondSetter`): it is the exported set*/register* function that ACCEPTS
  // the provider interface (the object-typed parameter, never the function-typed
  // one such as app-http's `setAuthGate`, nor a primitive/closed-union one such
  // as api-logger's `setLevel`). Never guess it from export order — the bond
  // wiring and the generated README both used to, and picked `setAuthGate` for
  // every scaffold shipping `@molecule/app-http-axios` (TS2345 in the scaffold's
  // own `app/src/bonds/app-http-axios.ts`).
  bondSetter: z
    .string()
    .optional()
    .describe(
      'The setter a provider bond calls to register itself (e.g. setClient) — scanned from source',
    ),

  // Self-describing service registration metadata (resource packages)
  services: z
    .array(
      z.object({
        export: z.string().describe('Export name of the service (e.g. deviceService)'),
        bondCategory: z.string().describe('Bond category to register under (e.g. device, plans)'),
        bondType: z
          .enum(['singleton', 'custom'])
          .optional()
          .describe('Bond type (default: singleton)'),
      }),
    )
    .optional()
    .describe('Services this package registers with the bond system'),

  // Self-describing middleware metadata
  middleware: z
    .object({
      exportName: z.string().describe('Exported middleware function name'),
      setupOrder: z.number().describe('Order in middleware chain (lower = earlier)'),
    })
    .optional()
    .describe('How the CLI should wire this middleware'),

  // Self-describing framework template requirements
  templateRequires: z
    .array(z.string())
    .optional()
    .describe('Packages required by the generated app template for this framework'),

  // Additional metadata fields (also present in RegistryEntry)
  reExports: z
    .array(z.string())
    .optional()
    .describe('Exports that resource wrappers should re-export (e.g. authorization, services)'),
  responseRecord: ResponseRecord.optional().describe(
    'The record this resource returns, as its package declares it (not the stored row). Written ' +
      'by sync-registry --scan-records; a published package ships no source to read it from.',
  ),
  requestHandlerMapFactory: z
    .string()
    .regex(/^[A-Za-z_$][\w$]*$/)
    .optional()
    .describe(
      'Export that takes RequestHandlerOptions and returns the resource HTTP handler map. ' +
        'Used for a package without a scaffold Express router.',
    ),
  expressRouter: z.string().optional().describe('Public service-backed Express router source'),
  shortName: z
    .string()
    .optional()
    .describe('Short name for file/variable naming (avoids parsing package name)'),
  setupLast: z
    .string()
    .optional()
    .describe(
      'An async function the API package exports that the generated setupBonds() awaits last, ' +
        'after every provider is bonded, so it can wrap them (setupActivityCapture)',
    ),
  optionalFeature: z
    .string()
    .optional()
    .describe(
      'The optional feature this package serves (emails, two-factor, payments, oauth): the scaffold ' +
        'mounts resource routes and writes app pages marked with it only when the stack has such a ' +
        'package. A capture provider records instead of delivering, so it serves none.',
    ),
  decisionGuide: DecisionGuide.optional().describe(
    'Decision-time configuration guidance for this package; consumed by the generated capability map.',
  ),
  tableWriteServices: z
    .record(z.string(), z.array(z.string()).min(1))
    .optional()
    .describe('Public mutation services for a setup table, shown by scaffold ESLint'),
  authContract: AuthContractMetadata.optional().describe(
    'Auth transport options shared with the app composition root; routes remain in routes.',
  ),
  intentHints: z
    .array(IntentHint)
    .optional()
    .describe(
      'Lowercase concept phrases ("social login", "pagination") that map user intent to this package. ' +
        'Consumed by generate-agent-catalog to produce intent-grouped SKILL.md output.',
    ),
  relatedCapabilities: z
    .array(
      z.union([
        z.string().min(1),
        z.object({
          package: z.string().min(1),
          when: z.string().min(1).optional(),
        }),
      ]),
    )
    .optional()
    .describe(
      'Bounded related higher-level capability pointers surfaced beside search hits without displacing primary matches.',
    ),
  quickStart: z
    .string()
    .optional()
    .describe(
      "The code of the package README's Quick Start, copied by sync-registry --scan-quick-starts for every " +
        'type but features and locales; search returns it on its first hits.',
    ),
  npmOverrides: z
    .record(z.string(), z.string())
    .optional()
    .describe(
      'npm `overrides` entries that must be pinned at the GENERATED project ROOT when this package ' +
        'is selected. npm honors `overrides` only from the install root — never from a nested ' +
        "dependency's package.json — so a bond that pulls a transitive dep with a known CVE declares " +
        'the patched pin here and the scaffolder merges it into the project root package.json. ' +
        'Exact versions only (no ranges), per save-exact policy. ' +
        'Example: {"ws":"8.21.0"} for socket.io-based realtime bonds (ws DoS GHSA-96hv-2xvq-fx4p).',
    ),
  egressHosts: z
    .array(z.string())
    .optional()
    .describe(
      'Outbound API hostnames this package DIALS at runtime — hand-verified from the bond source ' +
        'or its vendor SDK default endpoint, never from docs. A sandbox denies every host that is ' +
        'not on its egress allowlist, so a project that installs this package has these merged into ' +
        'its allowlist automatically; without them the vendor call just hangs with no denial signal. ' +
        'Exact hostnames, or a `*.apex` wildcard (the ONLY wildcard shape the matcher supports — ' +
        'a middle wildcard like `email.*.amazonaws.com` silently never matches). Dashboard, ' +
        'console and documentation URLs are NOT dialed and must not be listed. Omit for packages ' +
        'whose destination is entirely user-supplied (a self-hosted search node, an arbitrary ' +
        'webhook URL) — those belong in the project allowlist, not here.',
    ),
})

export type MoleculeMetadata = z.infer<typeof MoleculeMetadata>
export type BuildTooling = NonNullable<MoleculeMetadata['buildTooling']>

/**
 * Inferred package information - derived from conventions, not manifests
 */
export const InferredPackage = z.object({
  // From package.json
  name: z.string(),
  version: z.string(),
  description: z.string().optional(),
  dependencies: z.record(z.string(), z.string()).default({}),
  peerDependencies: z.record(z.string(), z.string()).default({}),
  optionalPeerDependencies: z
    .array(z.string())
    .optional()
    .describe(
      'Peers its peerDependenciesMeta marks optional: add-ons the package works without, which an ' +
        'injection must not install',
    ),

  // Inferred from directory location
  type: PackageType,

  // Inferred from source scanning
  routes: z.array(InferredRoute).default([]),
  tables: z.array(InferredTable).default([]),
  exports: z.array(z.string()).default([]).describe('Named exports from index.ts'),

  // From README.md if present
  moleculeMd: z.string().optional().describe('Contents of README.md'),

  // Package metadata from centralized registry
  molecule: MoleculeMetadata.optional().describe('Package metadata from registry.json'),
  frameworkInferred: z.boolean().optional().describe('The registry entry declares no framework'),

  // Paths
  path: z.string().describe('Absolute path to package'),
  srcPath: z.string().optional().describe('Path to src directory'),
})

export type InferredPackage = z.infer<typeof InferredPackage>

// ============================================================================
// Centralized Registry (source of truth for all molecule packages)
// ============================================================================

/**
 * A single entry in the centralized molecule registry.
 * This is the single source of truth for all package metadata.
 * Language-agnostic to support future non-Node packages.
 */
export const RegistryEntry = z.object({
  language: z
    .enum(['typescript', 'python', 'go', 'rust', 'java'])
    .default('typescript')
    .describe('Source language of the package'),
  runtime: z
    .enum(['node', 'python', 'go', 'deno', 'bun'])
    .default('node')
    .describe('Runtime environment'),
  type: z.enum([
    'core',
    'provider',
    'resource',
    'middleware',
    'utility',
    'infrastructure',
    'framework',
    'feature',
    'native',
    'locales',
  ]),
  category: z
    .string()
    .describe('Feature category: database, auth, payments, email, cache, storage, etc.'),
  label: z.string().describe('Human-readable name for UI'),
  description: z.string().describe('Short description for UI hint text'),
  stack: z
    .enum(['api', 'app', 'tooling'])
    .describe(
      'Which stack this package belongs to (api = backend, app = frontend, tooling = project dev tooling both workspaces install as a devDependency and no source imports, such as the shared ESLint config)',
    ),
  replacedBy: z
    .string()
    .optional()
    .describe(
      `The package that took over this one under a new name (a rename). Projects that install this name keep working, but search, the catalogs, the create menu and role lookups offer the replacement, and \`${CLI_COMMAND} add\` of this name adds the replacement.`,
    ),
  supersedes: z
    .array(z.string().min(1))
    .optional()
    .describe(
      'Optional list of standalone packages whose functionality is already built into this package, so add guidance can surface overlap removal commands.',
    ),
  selection: z
    .literal('scaffold-only')
    .optional()
    .describe(
      `Set on a package that composes the scaffolds (the bond and server bundles the flagship templates call) instead of adding a capability. Search, the catalogs and the create menu leave it out, and \`${CLI_COMMAND} create --packages\` and \`${CLI_COMMAND} add\` refuse it by name and name the packages to choose instead. Templates and the scaffold still declare it.`,
    ),
  webOnlyReason: z
    .string()
    .optional()
    .describe(
      `Why the feature or provider requires a browser. \`${CLI_COMMAND} add\`, \`${CLI_COMMAND} create\` and \`${CLI_COMMAND} swap\` refuse it in a React Native project and print the dependency chain.`,
    ),
  reactNativeRequires: z
    .array(z.string().min(1))
    .min(1)
    .optional()
    .describe('Project dependencies required to run this package on a React Native device'),
  implements: z
    .string()
    .optional()
    .describe('Core interface this provider implements (e.g. @molecule/api-payments)'),
  defaultProvider: z
    .string()
    .optional()
    .describe('Default provider package to auto-include when no explicit provider is selected'),
  autoInstallRequires: z
    .array(z.string())
    .optional()
    .describe('Direct project dependencies required before this provider is chosen automatically'),
  expoConfigPlugins: z
    .array(ExpoConfigPlugin)
    .optional()
    .describe('Config plugins used by this package in generated Expo projects'),
  multiSelect: z
    .boolean()
    .optional()
    .describe('Whether users can pick multiple providers (core interfaces only)'),
  alwaysInclude: z.boolean().optional().describe('Auto-included in every project'),
  featureBundled: z.boolean().optional().describe('Auto-included when parent category is selected'),
  exports: z.array(z.string()).default([]).describe('Named exports from index.ts'),
  secrets: z.array(MoleculeSecret).default([]),
  runtimeDependencies: z
    .array(z.string())
    .default([])
    .describe('Non-molecule npm packages needed at runtime'),
  moleculePeers: z
    .array(z.string())
    .optional()
    .describe(
      'REQUIRED @molecule peerDependencies (optional peers excluded). Scaffolding' +
        ' expands the selection through these so an imported peer (oauth-buttons ->' +
        ' oauth-logos) is always installed; kept in the registry so no molecule' +
        ' source checkout is needed at scaffold time (prod has none).',
    ),
  moleculePeersBefore: z
    .object({
      version: z
        .string()
        .refine((version) => semver.valid(version) === version, 'Expected an exact version'),
      peers: z.array(z.string()),
    })
    .optional()
    .describe(
      'Required @molecule peers of the published package below this version. ' +
        'Use this when the committed source has a new peer graph and scaffold pins still name the prior release.',
    ),
  thirdPartyDependencies: ThirdPartyDependencies.optional().describe(
    'The non-molecule dependencies and required peers the package.json declares, with their versions' +
      ` or ranges, as sync-registry records them: what ${CLI_COMMAND} inject declares in the app, so ${CLI_COMMAND} add` +
      ' --inject declares them before its one install',
  ),
  sqlCapabilities: SqlCapabilitiesSchema.optional().describe(
    'How this database provider handles each semantically significant PostgreSQL' +
      ' construct — the shared provider/resource compatibility contract, mirrored from' +
      ' the bond source so the CLI can preflight a selection without installing it.',
  ),
  framework: z
    .enum(['react', 'vue', 'svelte', 'solid', 'angular', 'react-native'])
    .optional()
    .describe('Framework-specific package (filters in feature menu)'),
  templateRequires: z
    .array(z.string())
    .optional()
    .describe('Packages required by the generated app template for this framework'),
  ui: z
    .object({
      order: z.number().optional().describe('Sort order in feature menu (lower = higher)'),
      hidden: z.boolean().optional().describe('Hide from create UI'),
      label: z
        .string()
        .optional()
        .describe('Feature menu label, when it differs from the package label'),
      checked: z
        .boolean()
        .optional()
        .describe('Selected by default in the interactive create menu'),
    })
    .optional(),
  routes: z.array(InferredRoute).optional().describe('Route definitions'),
  tables: z
    .array(
      z.object({
        name: z.string(),
        sqlFile: z
          .string()
          .describe('Relative path within package, e.g. "src/__setup__/users.sql"'),
      }),
    )
    .optional()
    .describe('SQL table setup files'),
  setupSql: SetupSqlBundle.optional().describe(
    'Exact setup SQL bytes for every declared tables[].sqlFile — bundled so a' +
      ' scaffold can copy and preflight the real DDL before any install exists' +
      ' (a --skip-install create on a host with no molecule checkout)',
  ),
  setupSqlByVersion: z
    .record(z.string(), SetupSqlBundle)
    .optional()
    .describe('Setup SQL bundled from other exact package pins used by runtime profiles'),
  setupSqlVersion: z
    .string()
    .optional()
    .describe(
      'The package version the bundled setupSql bytes belong to. A bundle is only' +
        ' usable for a selection that pins exactly this version; anything else must' +
        ' resolve an installed/source copy of the intended version or refuse.',
    ),
  font: FontMetadata.optional().describe(
    'Font metadata for CLI font style generation (font provider packages only)',
  ),
  buildTooling: z
    .object({
      devDependencies: z
        .record(z.string(), z.string())
        .optional()
        .describe('NPM devDependencies to add to the generated project'),
      vitePlugin: z
        .object({
          import: z.string().describe('Import statement for the Vite plugin'),
          usage: z.string().describe('Plugin call for the plugins array'),
        })
        .optional()
        .describe('Vite plugin configuration'),
      cssTemplate: z
        .string()
        .optional()
        .describe('Template file name for CSS entry (e.g. "app/shared/index-tailwind.css.tpl")'),
    })
    .optional()
    .describe('Build tooling metadata for project scaffolding'),
  bondWiring: z
    .object({
      type: z
        .enum(['singleton', 'named', 'none'])
        .describe(
          'Bond registration type (none: the project wires it itself, e.g. test tooling — never into src/bonds/)',
        ),
      bondCategory: z.string().describe('Bond registry category (e.g. oauth, payments)'),
      nameExport: z.string().optional().describe('Export that provides the named bond key'),
      providerExports: z.array(z.string()).optional().describe('Exports to import for the bond'),
    })
    .optional()
    .describe('How the CLI should wire this provider bond'),
  middlewareMountPath: z
    .string()
    .optional()
    .describe('Express mount path for route-set middleware (e.g. /api/billing)'),
  middlewareSetup: z
    .object({
      configFile: z
        .string()
        .optional()
        .describe('Project-relative config module to scaffold (e.g. src/tiers.ts)'),
      configImport: z
        .string()
        .optional()
        .describe('Import line pulling the config into the middleware file'),
      expression: z.string().describe('Call expression assigned to the middleware export'),
      configTemplate: z
        .string()
        .optional()
        .describe('Full content scaffolded into configFile when absent'),
    })
    .optional()
    .describe('How to wire a create* middleware factory that takes options'),
  appBondSetup: z
    .object({
      exportName: z
        .string()
        .optional()
        .describe(
          'Variable name the bond setup file exports (e.g. themeProvider, i18nProvider, authClient); required when reExport is true',
        ),
      reExport: z
        .boolean()
        .optional()
        .describe('Whether bonds/index.js should re-export this for framework templates'),
      reExportSubpath: z
        .string()
        .optional()
        .describe(
          'Optional package subpath (e.g. "/lazy") to re-export exportName from instead of the package root, keeping heavy dependencies out of the initial entry chunk.',
        ),
      componentOnly: z
        .boolean()
        .optional()
        .describe(
          'When true with reExport + exportName, generate a component-only bond module that re-exports exportName from reExportSubpath without eagerly importing the root provider.',
        ),
      generatorType: z
        .enum(['theme', 'i18n', 'http', 'generic'])
        .optional()
        .describe(
          'Which code generator to use (theme, i18n, http — the client bond carries the API base URL — or generic). Omit for the default bond setup pattern.',
        ),
    })
    .optional()
    .describe('App-side bond setup metadata for framework template integration'),
  bondSetup: z
    .object({
      generatorType: z
        .enum(['realtime-deferred'])
        .optional()
        .describe(
          'API bond stub variant. realtime-deferred: emit createProvider({ deferAttach: true }) — the provider binds no port of its own; the scaffolded server attaches it to the API HTTP server via attachHttpServer.',
        ),
    })
    .optional()
    .describe('API-side bond setup metadata (provider/server wiring variants)'),
  providerExportName: z
    .string()
    .optional()
    .describe('Override export name for the provider (when not "provider")'),
  bondSetter: z
    .string()
    .optional()
    .describe(
      'The setter a provider bond calls to register itself (e.g. setClient) — scanned from source by sync-registry --scan-exports',
    ),
  cliHint: z.string().optional().describe('CLI command associated with this package'),
  services: z
    .array(
      z.object({
        export: z.string().describe('Export name of the service (e.g. deviceService)'),
        bondCategory: z.string().describe('Bond category to register under (e.g. device, plans)'),
        bondType: z
          .enum(['singleton', 'custom'])
          .optional()
          .describe('Bond type (default: singleton)'),
      }),
    )
    .optional()
    .describe('Services this package registers with the bond system'),
  reExports: z
    .array(z.string())
    .optional()
    .describe('Exports that resource wrappers should re-export (e.g. authorization, services)'),
  responseRecord: ResponseRecord.optional().describe(
    'The record this resource returns, as its package declares it (not the stored row). Written ' +
      'by sync-registry --scan-records; a published package ships no source to read it from.',
  ),
  requestHandlerMapFactory: z
    .string()
    .regex(/^[A-Za-z_$][\w$]*$/)
    .optional()
    .describe(
      'Export that takes RequestHandlerOptions and returns the resource HTTP handler map. ' +
        'Used for a package without a scaffold Express router.',
    ),
  expressRouter: z.string().optional().describe('Public service-backed Express router source'),
  tableWriteServices: z
    .record(z.string(), z.array(z.string()).min(1))
    .optional()
    .describe('Public mutation services for a setup table, shown by scaffold ESLint'),
  shortName: z
    .string()
    .optional()
    .describe('Short name for file/variable naming (avoids parsing package name)'),
  setupLast: z
    .string()
    .optional()
    .describe(
      'An async function the API package exports that the generated setupBonds() awaits last, ' +
        'after every provider is bonded, so it can wrap them (setupActivityCapture)',
    ),
  optionalFeature: z
    .string()
    .optional()
    .describe(
      'The optional feature this package serves (emails, two-factor, payments, oauth): the scaffold ' +
        'mounts resource routes and writes app pages marked with it only when the stack has such a ' +
        'package. A capture provider records instead of delivering, so it serves none.',
    ),
  generates: z
    .array(z.string())
    .optional()
    .describe(
      'What this package generates during injection (e.g. "service-worker", "service-worker-push")',
    ),
  path: z.string().describe('Relative path within monorepo (e.g. "packages/api/core/database")'),
  testMock: z
    .record(z.string(), z.string())
    .optional()
    .describe(
      'Deprecated and ignored: mock exports for the generated test files scaffolds no longer write. ' +
        'Kept so an older registry still parses.',
    ),
  capabilityFactories: z
    .record(
      z.string(),
      z.object({
        capabilities: z.array(z.string()),
        setup: z
          .string()
          .describe('Returned setup method that must be called to bond the capability'),
      }),
    )
    .optional()
    .describe('Factory exports that compose these capability packages into a bond'),
  defaultBond: z
    .string()
    .optional()
    .describe('Default bond file name when no explicit provider is selected (e.g. "auth-default")'),
  defaultBondSetup: z
    .object({
      factory: z.string().describe('Factory function to call'),
      setter: z.string().describe('Setter function to call with result'),
      configImport: z.string().optional().describe('Config variable to import from ../config.js'),
      configImports: z
        .array(z.string())
        .optional()
        .describe(
          'More names to import from ../config.js WITHOUT spreading them into the factory call ' +
            '(use for a value a configExtend entry reads, e.g. "baseURL: API_BASE_URL")',
        ),
      extraImports: z
        .array(
          z.object({
            names: z.array(z.string()),
            from: z.string(),
          }),
        )
        .optional()
        .describe('Additional imports needed for the setup'),
      extraSetupLines: z
        .array(z.string())
        .optional()
        .describe('Extra lines for the setup function body'),
      configExtend: z
        .array(z.string())
        .optional()
        .describe(
          'Extra named values to spread into the config object (must be imported via extraImports). ' +
            'When set, factory call becomes factory({ ...configImport, field1, field2 })',
        ),
      header: z
        .array(z.string())
        .optional()
        .describe(
          'Doc-comment lines for the generated bond file, shown to the executor that edits it ' +
            '(the calls that replace a second implementation, the one store the file is). ' +
            'Defaults to the generic factory/setter sentence.',
        ),
      setupAfter: z
        .array(z.string())
        .optional()
        .describe(
          'Packages whose bond setup must run BEFORE this bond’s setup in the generated ' +
            'bonds/index.ts (a topological order, not registry order). Declare it when the setup ' +
            'reads another bond: app-auth mirrors the auth token into the HTTP client, so it ' +
            'names @molecule/app-http.',
        ),
      authBridge: z
        .object({
          package: z.string().describe('The package whose bond file holds the auth client'),
          bond: z.string().describe('That bond’s file name, imported as `./<bond>.js`'),
          client: z.string().describe('The auth client export read on every request'),
          schemeConfig: z
            .string()
            .describe('The `../config.js` export whose `authScheme` names the header scheme'),
        })
        .optional()
        .describe(
          'Emit the auth wiring a separate HTTP client needs: read the auth bond’s token ' +
            'on every request, send it with the configured Authorization scheme, and register ' +
            'the restore as the client’s gate. Dropped when that bond is not generated in ' +
            'the same scaffold (a provider bond replaced it), so no import names a missing file.',
        ),
      cacheBridge: z
        .object({
          package: z.string().describe('The read-cache core whose documents a write makes stale'),
          accessor: z.string().describe('Its exported accessor for the shared cache client'),
        })
        .optional()
        .describe(
          'Mark every cached read stale after a successful write through this client, so the ' +
            'next page that mounts one refetches it instead of showing the pre-write document. ' +
            'Dropped when that package is not in the same scaffold.',
        ),
    })
    .optional()
    .describe('How to generate a default bond setup when no explicit provider is selected'),
  declare: z
    .array(z.string().regex(/^[A-Za-z_$][\w$]*$/))
    .optional()
    .describe(
      'Exports of this package whose declarations the file the scaffold generates for it shows ' +
        '(its default bond file, or its API resource module): the config type, the client ' +
        'interface, the service functions. Scanned into `declarations`, never hand-written.',
    ),
  declarations: z
    .record(z.string(), z.string())
    .optional()
    .describe(
      'Comment-free, body-free declarations of the exports a `declare` or ' +
        '`decisionGuide.bindingDeclare` names in this package — scanned from source by ' +
        'sync-registry --scan-exports; a published package ships no source to read them from.',
    ),
  decisionGuide: DecisionGuide.optional().describe(
    'Decision-time configuration guidance for this package; consumed by the generated capability map.',
  ),
  authContract: AuthContractMetadata.optional().describe(
    'Auth transport options shared with the app composition root; routes remain in routes.',
  ),
  intentHints: z
    .array(IntentHint)
    .optional()
    .describe(
      'Lowercase concept phrases ("social login", "pagination") that map user intent to this package. ' +
        'Consumed by generate-agent-catalog to produce intent-grouped SKILL.md output.',
    ),
  relatedCapabilities: z
    .array(
      z.union([
        z.string().min(1),
        z.object({
          package: z.string().min(1),
          when: z.string().min(1).optional(),
        }),
      ]),
    )
    .optional()
    .describe(
      'Bounded related higher-level capability pointers surfaced beside search hits without displacing primary matches.',
    ),
  quickStart: z
    .string()
    .optional()
    .describe(
      "The code of the package README's Quick Start, copied by sync-registry --scan-quick-starts for every " +
        'type but features and locales; search returns it on its first hits.',
    ),
  npmOverrides: z
    .record(z.string(), z.string())
    .optional()
    .describe(
      'npm `overrides` entries that must be pinned at the GENERATED project ROOT when this package ' +
        'is selected. npm honors `overrides` only from the install root — never from a nested ' +
        "dependency's package.json — so a bond that pulls a transitive dep with a known CVE declares " +
        'the patched pin here and the scaffolder merges it into the project root package.json. ' +
        'Exact versions only (no ranges), per save-exact policy. ' +
        'Example: {"ws":"8.21.0"} for socket.io-based realtime bonds (ws DoS GHSA-96hv-2xvq-fx4p).',
    ),
  egressHosts: z
    .array(z.string())
    .optional()
    .describe(
      'Outbound API hostnames this package DIALS at runtime — hand-verified from the bond source ' +
        'or its vendor SDK default endpoint, never from docs. A sandbox denies every host that is ' +
        'not on its egress allowlist, so a project that installs this package has these merged into ' +
        'its allowlist automatically; without them the vendor call just hangs with no denial signal. ' +
        'Exact hostnames, or a `*.apex` wildcard (the ONLY wildcard shape the matcher supports — ' +
        'a middle wildcard like `email.*.amazonaws.com` silently never matches). Dashboard, ' +
        'console and documentation URLs are NOT dialed and must not be listed. Omit for packages ' +
        'whose destination is entirely user-supplied (a self-hosted search node, an arbitrary ' +
        'webhook URL) — those belong in the project allowlist, not here.',
    ),
  subpathExports: z
    .record(z.string().startsWith('./').min(3), z.array(z.string()).min(1))
    .optional()
    .describe('Named exports recorded at explicit package subpaths, separate from root exports'),
})

export type RegistryEntry = z.infer<typeof RegistryEntry>

/**
 * API framework configuration for code generation.
 * Each entry describes the import/instantiation patterns for a framework.
 */
export const ApiFrameworkConfig = z.object({
  name: z.string().describe('Framework name (e.g. express)'),
  routerImport: z.string().describe('Import statement for the router module'),
  routerCreate: z.string().describe('Expression to create a new router instance'),
  middlewareTypeImport: z
    .string()
    .describe('Import statement for the middleware request handler type'),
  middlewareType: z.string().describe('Type name for middleware handlers'),
  serverImport: z.string().describe('Import statement for the server module'),
  serverCreate: z.string().describe('Expression to create a new server/app instance'),
  jsonBodyParser: z.string().describe('Expression for built-in JSON body parser middleware'),
  errorHandlerSignature: z.string().describe('Error handler function signature'),
  errorHandlerCast: z.string().describe('Cast expression for the error handler'),
  dependencies: z.record(z.string(), z.string()).default({}).describe('Runtime npm dependencies'),
  devDependencies: z.record(z.string(), z.string()).default({}).describe('Dev npm dependencies'),
})

export type ApiFrameworkConfig = z.infer<typeof ApiFrameworkConfig>

/** Registry settings for a native API host and its scaffold files. */
export const ApiRuntimeConfig = z.object({
  framework: z.string(),
  serverTemplate: z.string(),
  settingsFile: z.string(),
  settingsKey: z.string(),
  packages: z.array(z.string()),
  excludedDefaults: z.array(z.string()),
  unsupportedPackages: z.array(z.string()),
  databases: z.array(z.string()),
  scripts: z.record(z.string(), z.string()),
  dependencies: z.record(z.string(), z.string()).optional(),
  devDependencies: z.record(z.string(), z.string()).default({}),
  configFile: z.string().optional(),
  configTemplate: z.string().optional(),
  appOverlays: z.record(z.string(), z.string()).optional(),
  versions: z.record(z.string(), z.string()).optional(),
})

export type ApiRuntimeConfig = z.infer<typeof ApiRuntimeConfig>

/**
 * App (frontend) framework configuration for project scaffolding.
 * Each entry describes deps, tsconfig, and vite plugin settings.
 */
export const AppFrameworkConfig = z.object({
  label: z.string().describe('Human-readable name for CLI menus'),
  hint: z.string().optional().describe('Hint text shown next to the label in CLI menus'),
  dependencies: z.record(z.string(), z.string()).default({}).describe('Runtime npm dependencies'),
  devDependencies: z.record(z.string(), z.string()).default({}).describe('Dev npm dependencies'),
  tsconfig: z
    .record(z.string(), z.unknown())
    .default({})
    .describe('Framework-specific tsconfig compilerOptions overrides'),
  apiBaseUrlExpr: z
    .string()
    .optional()
    .describe(
      "Expression the generated config.ts assigns to API_BASE_URL. Defaults to the Vite convention `import.meta.env?.VITE_API_URL || '/api'`; a Metro/Expo app reads `process.env.EXPO_PUBLIC_API_URL` instead.",
    ),
  apiUrlEnvKey: z
    .string()
    .optional()
    .describe(
      `The app's public API-base-URL variable that \`${CLI_COMMAND} create\` writes into the app's .env, and the name \`apiBaseUrlExpr\` reads. Defaults to Vite's \`VITE_API_URL\`; Expo inlines \`EXPO_PUBLIC_*\` variables instead.`,
    ),
  fontBasePathExpr: z
    .string()
    .nullable()
    .optional()
    .describe(
      'Expression passed to `setFont(font, { basePath })` in a generated font bond. Defaults to the Vite document base `import.meta.env.BASE_URL`; null when the platform has no document base (React Native) so the bond calls `setFont(font)` alone.',
    ),
  bundler: z
    .enum(['vite', 'metro', 'next', 'astro', 'sveltekit', 'nuxt'])
    .optional()
    .describe(
      'The bundler that builds the app: `vite` (the default), `metro` (Expo), `next` (Next.js App Router), `astro` (Astro Islands + SSR/Hybrid), `sveltekit` (SvelteKit SSR with @sveltejs/adapter-node), or `nuxt` (Nuxt Vue SSR). Generated code that loads files by name follows it: Vite, Astro, SvelteKit, and Nuxt split a template-literal `import()` and have `import.meta.glob`; Metro and Next.js emit literal `import()` maps.',
    ),
  tsconfigOverride: z
    .record(z.string(), z.unknown())
    .optional()
    .describe('Complete tsconfig.json override (replaces default generation when set)'),
  vitePlugin: z
    .object({
      import: z.string().describe('Import statement for the Vite plugin'),
      usage: z.string().describe('Plugin call for the plugins array'),
    })
    .optional()
    .describe('Vite plugin configuration'),
  buildScript: z
    .string()
    .optional()
    .describe('Build script command (defaults to "tsc --noEmit && vite build")'),
  typecheckScript: z
    .string()
    .optional()
    .describe(
      'Typecheck script command (defaults to "tsc --noEmit"). Set it for a framework whose components plain tsc cannot read: "vue-tsc --noEmit" for .vue files, "svelte-kit sync && svelte-check" for .svelte files.',
    ),
  typeDeclarations: z
    .string()
    .optional()
    .describe('Extra type declarations appended to vite-env.d.ts'),
  sharedCodeDir: z
    .string()
    .optional()
    .describe(
      'Subdirectory under src/ for shared code (e.g. "lib" for SvelteKit). Omit for src/ root.',
    ),
  packageImports: z
    .record(z.string(), z.string())
    .optional()
    .describe(
      "Subpath imports written to the app's package.json `imports` (SvelteKit 3 reaches src/lib as `#lib`).",
    ),
  fileExtension: z
    .string()
    .optional()
    .describe('Source file extension for this framework (defaults to "tsx")'),
  entryModule: z
    .string()
    .optional()
    .describe(
      'The module index.html loads, under src/ and without its extension (defaults to "main"). React uses "bootstrap": it imports initializeApp from main and mounts the router with its route access.',
    ),
  htmlTemplate: z.string().optional().describe('HTML template filename (defaults to "index.html")'),
  publicDir: z
    .string()
    .optional()
    .describe('Static assets directory name (defaults to "public"). SvelteKit uses "static".'),
  gitignoreTemplate: z
    .string()
    .optional()
    .describe(
      'Gitignore template path relative to templates dir (defaults to "app/shared/gitignore.tpl")',
    ),
  prettierPlugins: z
    .array(z.string())
    .optional()
    .describe(
      'Prettier plugins the app needs to format its component files (e.g. ["prettier-plugin-svelte"]). Written to the app\'s .prettierrc; each must also be a devDependency.',
    ),
  skipCustomServiceWorker: z
    .boolean()
    .optional()
    .describe('Legacy registry setting. The app build owns service-worker generation.'),
  uiFramework: z
    .string()
    .optional()
    .describe(
      'Override framework name for the UI package suffix in CSS @source directives. E.g. "react-native" for react-native-web → @molecule/app-ui-react-native.',
    ),
  templateRequires: z
    .array(z.string())
    .optional()
    .describe(
      'Packages required by app templates for this framework. Used when no framework package exists in the registry (e.g. react-native-web has no @molecule/app-react-native-web).',
    ),
  excludePeerDependencies: z
    .array(z.string())
    .optional()
    .describe(
      'Peer dependency names to exclude from injection when a build-time alias supplies the runtime (e.g. React Native Web supplies react-native in a web bundle).',
    ),
  e2e: z
    .boolean()
    .optional()
    .describe(
      'Whether a scaffold of this framework gets the shared Playwright e2e suite (defaults to true). A native app has no browser to drive, so Playwright files would be tooling it can never run — while `tsc` still type-checks them.',
    ),
  viteExtraConfig: z
    .string()
    .optional()
    .describe('Extra Vite config lines injected into defineConfig (e.g. resolve block)'),
  tailwindCssImports: z
    .string()
    .optional()
    .describe(
      'Override the Tailwind stylesheet imports when a framework needs a different CSS cascade',
    ),
  htmlRootElement: z
    .string()
    .optional()
    .describe(
      'Root element in index.html body (defaults to \'<div id="root"></div>\'). Angular uses "<app-root></app-root>".',
    ),
})

export type AppFrameworkConfig = z.infer<typeof AppFrameworkConfig>

const GoModuleVersion = z.string().regex(/^v\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/)
const GoProviderPath = z.string().regex(/^[a-z][a-z0-9/]+$/)
const GoEnvironmentName = z.string().regex(/^[A-Z_][A-Z_0-9]*$/)
const GoRemoteSearchConfig = z.object({
  path: GoProviderPath,
  apiKeyEnv: GoEnvironmentName,
  prefixEnv: GoEnvironmentName,
})

/** Runtime coordinates and typed scaffold wiring for packages implemented in Go. */
export const GoApiRegistry = z.object({
  module: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9./_-]+$/),
  version: GoModuleVersion,
  goVersion: z.string().regex(/^\d+\.\d+(?:\.\d+)?$/),
  defaultDatabase: z.string(),
  defaultPackages: z.array(z.string()),
  packages: z.record(
    z.string(),
    z.object({
      requires: z.array(z.string()).optional(),
      minimumRuntime: GoModuleVersion.optional(),
      passwordHash: z.enum(['bcrypt', 'scrypt']).optional(),
      localeCatalog: z
        .string()
        .regex(/^[a-z][a-z0-9-]*$/)
        .optional(),
      library: z
        .object({
          path: GoProviderPath,
          entryPoint: z.string().regex(/^[A-Z][A-Za-z0-9]*(\.[A-Z][A-Za-z0-9]*)?$/),
        })
        .optional(),
      realtime: z
        .object({
          path: GoProviderPath,
          route: z.enum(['/sse', '/ws', '/socket.io']),
        })
        .optional(),
      externalAuth: z.object({ kind: z.literal('supabase'), path: GoProviderPath }).optional(),
      esign: z.object({ kind: z.literal('hellosign'), path: GoProviderPath }).optional(),
      kyc: z.object({ kind: z.literal('stripe-identity'), path: GoProviderPath }).optional(),
      shipping: z
        .discriminatedUnion('kind', [
          z.object({
            kind: z.literal('easypost'),
            path: z.literal('bonds/shipping/easypost'),
            apiKeyEnv: z.literal('EASYPOST_API_KEY'),
            endpoint: z.literal('https://api.easypost.com/v2'),
          }),
          z.object({
            kind: z.literal('shippo'),
            path: z.literal('bonds/shipping/shippo'),
            apiKeyEnv: z.literal('SHIPPO_API_KEY'),
            endpoint: z.literal('https://api.goshippo.com'),
          }),
        ])
        .optional(),
      moderationClassifier: z
        .object({ kind: z.enum(['molecule', 'openai']), path: GoProviderPath })
        .optional(),
      chat: z
        .discriminatedUnion('kind', [
          z.object({
            kind: z.literal('compatible'),
            profile: z.enum([
              'openai',
              'deepseek',
              'moonshot',
              'alibaba',
              'xai',
              'zhipu',
              'minimax',
              'local',
            ]),
            settings: z.array(GoEnvironmentName),
          }),
          z.object({
            kind: z.literal('anthropic'),
            apiKeyEnv: GoEnvironmentName,
            baseUrlEnv: GoEnvironmentName,
            modelEnv: GoEnvironmentName,
          }),
          z.object({
            kind: z.literal('google'),
            apiKeyEnv: GoEnvironmentName,
            baseUrlEnv: GoEnvironmentName,
            modelEnv: GoEnvironmentName,
          }),
        ])
        .optional(),
      stagingDriver: z
        .object({
          path: GoProviderPath,
          offlineEmbeddingsMinimumRuntime: GoModuleVersion.optional(),
        })
        .optional(),
      database: z
        .object({
          path: z.string().regex(/^[a-z][a-z0-9/]+$/),
          env: z.string().regex(/^[A-Z_][A-Z_0-9]*$/),
          testEnv: z
            .string()
            .regex(/^[A-Z_][A-Z_0-9]*$/)
            .optional(),
          fallback: z.string().optional(),
          int8AsStringEnv: GoEnvironmentName.optional(),
        })
        .optional(),
      resource: z
        .string()
        .regex(/^Resource[A-Z][A-Za-z0-9]+$/)
        .optional(),
      featureFlags: z.object({ path: z.string().regex(/^[a-z][a-z0-9/]+$/) }).optional(),
      notificationCenter: z.object({ path: z.string().regex(/^[a-z][a-z0-9/]+$/) }).optional(),
      accessConfig: z.literal(true).optional(),
      permissionsProvider: z
        .object({
          path: z.string().regex(/^[a-z][a-z0-9/]+$/),
          kind: z.enum(['custom', 'casbin']),
        })
        .optional(),
      rateLimiter: z
        .object({
          path: z.string().regex(/^[a-z][a-z0-9/]+$/),
          kind: z.enum(['memory', 'redis']),
        })
        .optional(),
      cache: z
        .discriminatedUnion('kind', [
          z.object({ kind: z.literal('memory'), path: GoProviderPath }),
          z.object({
            kind: z.literal('redis'),
            path: GoProviderPath,
            namespaceEnv: GoEnvironmentName,
            urlEnv: GoEnvironmentName,
          }),
          z.object({
            kind: z.literal('memcached'),
            path: GoProviderPath,
            namespaceEnv: GoEnvironmentName,
            serversEnv: GoEnvironmentName,
          }),
        ])
        .optional(),
      defaultHTTPProvider: z.string().optional(),
      http: z
        .object({
          kind: z.enum(['fetch', 'axios']),
          path: GoProviderPath,
          baseUrlEnv: GoEnvironmentName,
        })
        .optional(),
      defaultLoggerProvider: z.string().optional(),
      logger: z
        .discriminatedUnion('kind', [
          z.object({
            kind: z.enum(['console', 'pino', 'winston']),
            path: GoProviderPath,
            levelEnv: GoEnvironmentName,
          }),
          z.object({
            kind: z.literal('axiom'),
            path: GoProviderPath,
            levelEnv: GoEnvironmentName,
            httpPath: GoProviderPath,
            tokenEnv: GoEnvironmentName,
            datasetEnv: GoEnvironmentName,
            organizationEnv: GoEnvironmentName,
            edgeUrlEnv: GoEnvironmentName,
            defaultOrigin: z.string().regex(/^https:\/\/[a-z0-9]+(?:[.-][a-z0-9]+)+$/),
            edgeHostSuffix: z.string().regex(/^\.[a-z0-9]+(?:\.[a-z0-9]+)+$/),
          }),
        ])
        .optional(),
      defaultProcessLifecycleProvider: z.string().optional(),
      processLifecycle: z.object({ kind: z.literal('nethttp'), path: GoProviderPath }).optional(),
      defaultQueueProvider: z.string().optional(),
      defaultCronProvider: z.string().optional(),
      defaultTemplatingProvider: z.string().optional(),
      templating: z
        .discriminatedUnion('kind', [
          z.object({ kind: z.literal('handlebars'), path: GoProviderPath }),
          z.object({
            kind: z.literal('mjml'),
            path: GoProviderPath,
            nodeDirEnv: GoEnvironmentName,
          }),
        ])
        .optional(),
      cron: z
        .discriminatedUnion('kind', [
          z.object({
            kind: z.literal('inprocess'),
            path: GoProviderPath,
            timezoneEnv: GoEnvironmentName,
          }),
          z.object({
            kind: z.literal('bullmq'),
            path: GoProviderPath,
            timezoneEnv: GoEnvironmentName,
            redisEnv: GoEnvironmentName,
            queueEnv: GoEnvironmentName,
            nodeDirEnv: GoEnvironmentName,
          }),
        ])
        .optional(),
      queue: z
        .discriminatedUnion('kind', [
          z.object({ kind: z.literal('memory'), path: GoProviderPath }),
          z.object({
            kind: z.enum(['redis', 'rabbitmq']),
            path: GoProviderPath,
            urlEnv: GoEnvironmentName,
            scopeEnv: GoEnvironmentName,
          }),
          z.object({
            kind: z.literal('sqs'),
            path: GoProviderPath,
            regionEnv: GoEnvironmentName,
            accountEnv: GoEnvironmentName,
            scopeEnv: GoEnvironmentName,
          }),
        ])
        .optional(),
      defaultUptimeProvider: z.string().optional(),
      vectorStore: z
        .discriminatedUnion('kind', [
          z.object({ kind: z.literal('memory'), path: GoProviderPath }),
          z.object({
            kind: z.literal('pgvector'),
            path: GoProviderPath,
            secretProviderPath: GoProviderPath,
            urlEnv: GoEnvironmentName,
            namespaceEnv: GoEnvironmentName,
          }),
          z.object({
            kind: z.literal('chroma'),
            path: GoProviderPath,
            httpPath: GoProviderPath,
            secretProviderPath: GoProviderPath,
            urlEnv: GoEnvironmentName,
            namespaceEnv: GoEnvironmentName,
            apiKeyEnv: GoEnvironmentName,
            tenantEnv: GoEnvironmentName,
            databaseEnv: GoEnvironmentName,
          }),
          z.object({
            kind: z.literal('pinecone'),
            path: GoProviderPath,
            secretProviderPath: GoProviderPath,
            apiKeyEnv: GoEnvironmentName,
            prefixEnv: GoEnvironmentName,
            cloudEnv: GoEnvironmentName,
            regionEnv: GoEnvironmentName,
          }),
        ])
        .optional(),
      embeddings: z
        .union([
          z.object({
            kind: z.enum(['gemini', 'molecule', 'openai']),
            path: GoProviderPath,
            apiKeyEnv: GoEnvironmentName,
            fallbackKeyEnv: GoEnvironmentName.optional(),
            baseUrlEnv: GoEnvironmentName,
          }),
          z.object({
            kind: z.enum(['local', 'embeddinggemma']),
            path: GoProviderPath,
            modelPathEnv: GoEnvironmentName,
          }),
        ])
        .optional(),
      imageGeneration: z
        .discriminatedUnion('kind', [
          z.object({
            kind: z.literal('molecule'),
            path: z.literal('bonds/aiimage/molecule'),
            apiKeyEnv: z.literal('MOLECULE_API_KEY'),
            servicesURL: z.literal('https://api.molecule.dev/api/v1/services'),
          }),
          z.object({
            kind: z.literal('minimax'),
            path: z.literal('bonds/aiimage/minimax'),
            apiKeyEnv: z.literal('MINIMAX_API_KEY'),
            baseURL: z.literal('https://api.minimax.io'),
          }),
          z.object({
            kind: z.literal('openai'),
            path: z.literal('bonds/aiimage/openai'),
            apiKeyEnv: z.literal('OPENAI_API_KEY'),
            baseURL: z.literal('https://api.openai.com'),
          }),
          z.object({
            kind: z.literal('stability'),
            path: z.literal('bonds/aiimage/stability'),
            apiKeyEnv: z.literal('STABILITY_API_KEY'),
            baseURL: z.literal('https://api.stability.ai'),
          }),
        ])
        .optional(),
      translation: z
        .discriminatedUnion('kind', [
          z.object({
            kind: z.literal('amazon'),
            path: GoProviderPath,
            regionEnv: GoEnvironmentName,
          }),
          z.object({
            kind: z.literal('bergamot'),
            path: GoProviderPath,
            cacheDirEnv: GoEnvironmentName,
            wasmPathEnv: GoEnvironmentName,
            gluePathEnv: GoEnvironmentName,
          }),
          z.object({
            kind: z.literal('molecule'),
            path: GoProviderPath,
            apiKeyEnv: GoEnvironmentName,
          }),
          z.object({
            kind: z.literal('cloud'),
            path: GoProviderPath,
            apiKeyEnv: GoEnvironmentName,
            endpoint: z.string().regex(/^https:\/\/[a-z0-9]+(?:[.-][a-z0-9]+)+$/),
            freeTier: z
              .object({
                keySuffix: z.string().regex(/^:[a-z0-9]{1,12}$/),
                endpoint: z.string().regex(/^https:\/\/[a-z0-9]+(?:[.-][a-z0-9]+)+$/),
              })
              .optional(),
          }),
        ])
        .optional(),
      paymentProvider: z
        .discriminatedUnion('kind', [
          z.object({
            kind: z.literal('capture'),
            path: GoProviderPath,
            secretProviderPath: GoProviderPath,
            enabledEnv: GoEnvironmentName,
            originEnv: GoEnvironmentName,
            webhookSecretEnv: GoEnvironmentName,
          }),
          z.object({
            kind: z.literal('stripe'),
            path: GoProviderPath,
            secretProviderPath: GoProviderPath,
            httpPath: GoProviderPath,
            apiKeyEnv: GoEnvironmentName,
            webhookSecretEnv: GoEnvironmentName,
          }),
          z.object({
            kind: z.literal('revenuecat'),
            path: GoProviderPath,
            secretProviderPath: GoProviderPath,
            apiKeyEnv: GoEnvironmentName,
            webhookAuthEnv: GoEnvironmentName,
            webhookSecretEnv: GoEnvironmentName,
            sandboxEnv: GoEnvironmentName,
          }),
        ])
        .optional(),
      analytics: z
        .discriminatedUnion('kind', [
          z.object({
            kind: z.literal('axiom'),
            path: GoProviderPath,
            httpPath: GoProviderPath,
            secretProviderPath: GoProviderPath,
            tokenEnv: GoEnvironmentName,
            datasetEnv: GoEnvironmentName,
            organizationEnv: GoEnvironmentName,
            edgeUrlEnv: GoEnvironmentName,
          }),
          z.object({
            kind: z.literal('http'),
            path: GoProviderPath,
            httpPath: GoProviderPath,
            urlEnv: GoEnvironmentName,
          }),
          z.object({
            kind: z.literal('mixpanel'),
            path: GoProviderPath,
            httpPath: GoProviderPath,
            tokenEnv: GoEnvironmentName,
            hostEnv: GoEnvironmentName,
            groupTypeEnv: GoEnvironmentName,
            defaultHost: z.url(),
            cloudOrigins: z.array(z.url()).nonempty(),
          }),
          z.object({
            kind: z.literal('posthog'),
            path: GoProviderPath,
            httpPath: GoProviderPath,
            apiKeyEnv: GoEnvironmentName,
            hostEnv: GoEnvironmentName,
            groupTypeEnv: GoEnvironmentName,
            defaultHost: z.url(),
            cloudOrigins: z.array(z.url()).nonempty(),
          }),
        ])
        .optional(),
      geolocation: z
        .discriminatedUnion('kind', [
          z.object({
            kind: z.literal('mapbox'),
            path: GoProviderPath,
            secretProviderPath: GoProviderPath,
            apiKeyEnv: GoEnvironmentName,
          }),
          z.object({
            kind: z.literal('nominatim'),
            path: GoProviderPath,
            httpPath: GoProviderPath,
            baseUrlEnv: GoEnvironmentName,
            userAgentEnv: GoEnvironmentName,
            emailEnv: GoEnvironmentName,
          }),
          z.object({
            kind: z.literal('photon'),
            path: GoProviderPath,
            httpPath: GoProviderPath,
            baseUrlEnv: GoEnvironmentName,
          }),
        ])
        .optional(),
      webContent: z
        .discriminatedUnion('kind', [
          z.object({ kind: z.literal('readability'), path: GoProviderPath }),
          z.object({
            kind: z.literal('molecule'),
            path: GoProviderPath,
            apiKeyEnv: GoEnvironmentName,
            servicesUrlEnv: GoEnvironmentName,
          }),
        ])
        .optional(),
      image: z
        .discriminatedUnion('kind', [
          z.object({ kind: z.literal('jimp'), path: GoProviderPath }),
          z.object({
            kind: z.literal('sharp'),
            path: GoProviderPath,
            imageMagickEnv: GoEnvironmentName,
            ffmpegEnv: GoEnvironmentName,
            avifEncoderEnv: GoEnvironmentName.optional(),
          }),
          z.object({
            kind: z.literal('molecule'),
            path: GoProviderPath,
            apiKeyEnv: GoEnvironmentName,
            servicesUrlEnv: GoEnvironmentName,
          }),
        ])
        .optional(),
      webSearch: z
        .object({
          kind: z.enum(['brave', 'molecule']),
          path: GoProviderPath,
          apiKeyEnv: GoEnvironmentName,
        })
        .optional(),
      webhookCapture: z.object({ path: GoProviderPath, sinkPath: GoProviderPath }).optional(),
      webhookHTTP: z.object({ path: GoProviderPath }).optional(),
      webhookQueue: z.object({ path: GoProviderPath }).optional(),
      channelCapture: z.object({ path: GoProviderPath, sinkPath: GoProviderPath }).optional(),
      uptime: z
        .discriminatedUnion('kind', [
          z.object({ kind: z.literal('fetch'), path: GoProviderPath }),
          z.object({
            kind: z.literal('molecule'),
            path: GoProviderPath,
            secretProviderPath: GoProviderPath,
            apiKeyEnv: GoEnvironmentName,
            servicesUrlEnv: GoEnvironmentName,
            keyPattern: z.string().min(1),
          }),
        ])
        .optional(),
      speech: z
        .union([
          z.object({
            kind: z.enum(['molecule', 'openai']),
            path: GoProviderPath,
            apiKeyEnv: GoEnvironmentName,
          }),
          z.object({
            kind: z.literal('whistle'),
            path: GoProviderPath,
            nodeDirEnv: GoEnvironmentName,
            enginePathEnv: GoEnvironmentName,
            wasmPathEnv: GoEnvironmentName,
            weightsPathEnv: GoEnvironmentName,
          }),
        ])
        .optional(),
      ocr: z
        .object({
          kind: z.enum(['tesseract', 'textract', 'molecule', 'llm', 'teleocr']),
          path: GoProviderPath,
        })
        .optional(),
      summarization: z
        .object({
          path: GoProviderPath,
          apiKeyEnv: GoEnvironmentName,
        })
        .optional(),
      videoGeneration: z
        .object({
          path: GoProviderPath,
          apiKeyEnv: GoEnvironmentName,
        })
        .optional(),
      modelHosting: z
        .object({
          kind: z.enum(['docker', 'cloud-run', 'koyeb', 'modal', 'runpod']),
          path: GoProviderPath,
        })
        .optional(),
      codeSandbox: z
        .object({
          kind: z.enum(['docker', 'e2b', 'flyio', 'sprites']),
          path: GoProviderPath,
        })
        .optional(),
      videoRooms: z
        .discriminatedUnion('kind', [
          z.object({
            kind: z.literal('daily'),
            path: GoProviderPath,
            apiKeyEnv: GoEnvironmentName,
          }),
          z.object({
            kind: z.literal('livekit'),
            path: GoProviderPath,
            urlEnv: GoEnvironmentName,
            apiKeyEnv: GoEnvironmentName,
            apiSecretEnv: GoEnvironmentName,
          }),
        ])
        .optional(),
      uploads: z
        .union([
          z.object({
            kind: z.literal('s3'),
            path: GoProviderPath,
            bucketEnv: GoEnvironmentName,
            prefixEnv: GoEnvironmentName,
            regionEnv: GoEnvironmentName,
            endpointEnv: GoEnvironmentName,
            pathStyleEnv: GoEnvironmentName,
            accessKeyEnv: GoEnvironmentName,
            secretKeyEnv: GoEnvironmentName,
            sessionTokenEnv: GoEnvironmentName,
          }),
          z.object({
            path: GoProviderPath,
            directoryEnv: GoEnvironmentName,
          }),
          z.object({
            kind: z.literal('mirror'),
            path: GoProviderPath,
            filesystem: z.string().min(1),
            s3: z.string().min(1),
          }),
        ])
        .optional(),
      search: z
        .discriminatedUnion('kind', [
          z.object({
            kind: z.enum(['sqlite', 'postgres']),
            path: GoProviderPath,
            database: z.string(),
          }),
          GoRemoteSearchConfig.extend({
            kind: z.literal('elasticsearch'),
            urlEnv: GoEnvironmentName,
            defaultURL: z.url(),
            usernameEnv: GoEnvironmentName,
            passwordEnv: GoEnvironmentName,
          }),
          GoRemoteSearchConfig.extend({
            kind: z.literal('meilisearch'),
            urlEnv: GoEnvironmentName,
            defaultURL: z.url(),
          }),
          GoRemoteSearchConfig.extend({
            kind: z.literal('typesense'),
            hostEnv: GoEnvironmentName,
            portEnv: GoEnvironmentName,
            protocolEnv: GoEnvironmentName,
            defaultHost: z.string().min(1),
            defaultPort: z.number().int().min(1).max(65535),
            defaultProtocol: z.enum(['http', 'https']),
          }),
        ])
        .optional(),
      smtp: z
        .object({
          path: GoProviderPath,
          hostEnv: GoEnvironmentName,
          portEnv: GoEnvironmentName,
          tlsEnv: GoEnvironmentName,
          userEnv: GoEnvironmentName,
          passwordEnv: GoEnvironmentName,
          accessTokenEnv: GoEnvironmentName,
          fromEnv: GoEnvironmentName,
          originEnv: GoEnvironmentName,
        })
        .optional(),
      emailTransport: z
        .discriminatedUnion('kind', [
          z.object({
            kind: z.literal('capture'),
            path: GoProviderPath,
            sinkPath: GoProviderPath,
            fromEnv: GoEnvironmentName,
            originEnv: GoEnvironmentName,
          }),
          z.object({
            kind: z.literal('sendmail'),
            path: GoProviderPath,
            executableEnv: GoEnvironmentName,
            fromEnv: GoEnvironmentName,
            originEnv: GoEnvironmentName,
          }),
          z.object({
            kind: z.literal('mailgun'),
            path: z.literal('bonds/emails/mailgun'),
            fromEnv: GoEnvironmentName,
            originEnv: GoEnvironmentName,
            apiKeyEnv: z.literal('MAILGUN_API_KEY'),
            domainEnv: z.literal('MAILGUN_DOMAIN'),
            apiHostEnv: z.literal('MAILGUN_API_HOST'),
            sandboxEnv: z.literal('MAILGUN_TEST_MODE'),
            apiOrigin: z.literal('https://api.mailgun.net'),
            euApiOrigin: z.literal('https://api.eu.mailgun.net'),
          }),
          z.object({
            kind: z.literal('resend'),
            path: z.literal('bonds/emails/resend'),
            fromEnv: GoEnvironmentName,
            originEnv: GoEnvironmentName,
            apiKeyEnv: z.literal('RESEND_API_KEY'),
            apiOrigin: z.literal('https://api.resend.com'),
          }),
          z.object({
            kind: z.literal('ses'),
            path: z.literal('bonds/emails/ses'),
            fromEnv: GoEnvironmentName,
            originEnv: GoEnvironmentName,
            regionEnv: z.literal('AWS_SES_REGION'),
            endpointEnv: z.literal('AWS_SES_ENDPOINT'),
          }),
          z.object({
            kind: z.literal('sendgrid'),
            path: z.literal('bonds/emails/sendgrid'),
            fromEnv: GoEnvironmentName,
            originEnv: GoEnvironmentName,
            apiKeyEnv: z.literal('SENDGRID_API_KEY'),
            apiOrigin: z.literal('https://api.sendgrid.com'),
          }),
        ])
        .optional(),
      webPush: z
        .object({
          path: GoProviderPath,
          subjectEnv: GoEnvironmentName,
          publicKeyEnv: GoEnvironmentName,
          privateKeyEnv: GoEnvironmentName,
        })
        .optional(),
      sms: z
        .discriminatedUnion('kind', [
          z.object({
            kind: z.literal('twilio'),
            path: z.literal('bonds/sms/twilio'),
            accountSIDEnv: z.literal('TWILIO_ACCOUNT_SID'),
            authTokenEnv: z.literal('TWILIO_AUTH_TOKEN'),
            fromEnv: z.literal('TWILIO_FROM_NUMBER'),
            messagingServiceSIDEnv: z.literal('TWILIO_MESSAGING_SERVICE_SID'),
            apiOrigin: z.literal('https://api.twilio.com'),
          }),
          z.object({
            kind: z.literal('vonage'),
            path: z.literal('bonds/sms/vonage'),
            apiKeyEnv: z.literal('VONAGE_API_KEY'),
            apiSecretEnv: z.literal('VONAGE_API_SECRET'),
            fromEnv: z.literal('VONAGE_FROM_NUMBER'),
            apiOrigin: z.literal('https://rest.nexmo.com'),
          }),
        ])
        .optional(),
      errorTracking: z
        .discriminatedUnion('kind', [
          z.object({
            kind: z.literal('console'),
            path: z.literal('bonds/errortracking/console'),
          }),
          z.object({
            kind: z.literal('sentry'),
            path: z.literal('bonds/errortracking/sentry'),
            dsnEnv: z.literal('SENTRY_DSN'),
            environmentEnv: z.literal('SENTRY_ENVIRONMENT'),
            tracesSampleRateEnv: z.literal('SENTRY_TRACES_SAMPLE_RATE'),
          }),
        ])
        .optional(),
      oauth: z
        .object({
          name: z.string().regex(/^[a-z][a-z0-9]*$/),
          path: z.string().regex(/^[a-z][a-z0-9/]+$/),
          clientIdEnv: z.string().regex(/^[A-Z_][A-Z_0-9]*$/),
          clientSecretEnv: z.string().regex(/^[A-Z_][A-Z_0-9]*$/),
          appleSigning: z
            .object({
              teamIdEnv: z.literal('OAUTH_APPLE_TEAM_ID'),
              keyIdEnv: z.literal('OAUTH_APPLE_KEY_ID'),
              privateKeyEnv: z.literal('OAUTH_APPLE_PRIVATE_KEY'),
            })
            .optional(),
        })
        .refine(({ name, appleSigning }) => (name === 'apple') === Boolean(appleSigning))
        .optional(),
    }),
  ),
})

/** Go scaffold configuration selected from the central registry. */
export type GoApiRegistry = z.infer<typeof GoApiRegistry>

/**
 * Staging driver configuration for ephemeral branch-per-feature environments.
 * Each entry describes a deployment driver (e.g. Docker Compose, Fly.io)
 * that the CLI can use to manage staging environments.
 */
export const StagingDriverRegistryEntry = z.object({
  name: z.string().describe('Driver identifier (e.g. docker-compose, fly-io)'),
  package: z.string().describe('@molecule package providing this driver'),
  label: z.string().describe('Human-readable name for CLI menus'),
  description: z.string().describe('Short description of the driver'),
  prerequisites: z
    .array(z.string())
    .default([])
    .describe('CLI tools that must be installed (e.g. docker)'),
  defaultPortRange: z
    .object({
      start: z.number().describe('First port in the range'),
      end: z.number().describe('Last port in the range'),
    })
    .optional()
    .describe('Default port range for environment allocation'),
  handlesBuilds: z
    .boolean()
    .default(false)
    .describe('Whether this driver builds inside containers (skips CLI pre-build)'),
  services: z
    .record(
      z.string(),
      z.object({
        port: z.union([z.number(), z.literal('dynamic')]).describe('Port or dynamic allocation'),
        healthPath: z.string().optional().describe('HTTP path for health checks'),
        image: z.string().optional().describe('Default container image'),
      }),
    )
    .optional()
    .describe('Services managed by this driver'),
})

export type StagingDriverRegistryEntry = z.infer<typeof StagingDriverRegistryEntry>

const PythonNodeDependencies = z.record(
  z.string().regex(/^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/),
  z.string().regex(/^\d+\.\d+\.\d+$/),
)

/** Registry metadata for resolving npm capability IDs on the Python API runtime. */
export const PythonApiRegistry = z.object({
  distribution: z.string(),
  version: z.string(),
  source: z.object({
    git: z.url(),
    rev: z.string().regex(/^[0-9a-f]{40}$/),
    subdirectory: z.string(),
  }),
  defaultDatabase: z.string(),
  defaultAppResources: z.array(z.string()).optional(),
  defaultProviders: z.record(z.string(), z.string()).optional(),
  tools: z.array(z.string()),
  packages: z.record(
    z.string(),
    z.object({
      resource: z.boolean().optional(),
      requires: z.array(z.string()).optional(),
      secrets: z.array(MoleculeSecret).optional(),
      extra: z.string().optional(),
      nodeDependencies: PythonNodeDependencies.optional(),
      provider: z
        .object({
          role: z.string().regex(/^[a-z][a-z0-9-]*$/),
          name: z
            .string()
            .regex(/^[a-z][a-z0-9-]*$/)
            .optional(),
          module: z.string().regex(/^[A-Za-z_]\w*(\.[A-Za-z_]\w*)*$/),
          factory: z.string().regex(/^[A-Za-z_]\w*(\.[A-Za-z_]\w*)*$/),
          env: z.string().optional(),
          default: z.string().optional(),
          extra: z.string().optional(),
          nodeDependencies: PythonNodeDependencies.optional(),
          nodePackagesEnv: z
            .string()
            .regex(/^[A-Z_][A-Z0-9_]*$/)
            .optional(),
          database: z.union([z.string(), z.literal(true)]).optional(),
        })
        .optional(),
      database: z
        .object({
          module: z.string(),
          factory: z.string(),
          env: z.string().optional(),
          default: z.string().optional(),
          extra: z.string().optional(),
          nodeDependencies: PythonNodeDependencies.optional(),
        })
        .optional(),
    }),
  ),
})

export type PythonApiRegistry = z.infer<typeof PythonApiRegistry>

/**
 * The centralized molecule registry — single source of truth for all packages.
 * Lives at mlcl/registry.json and is auto-updated by mlcl commands.
 */
export const Registry = z
  .object({
    version: z.literal(1),
    // A Gradle app has no npm peer graph, Vite config or JavaScript injector.
    kotlinApp: z
      .object({
        revision: z.string().regex(/^[0-9a-f]{40}$/),
        apiPackages: z.array(z.string()).min(1),
        defaultDatabase: z.string(),
        providers: z.record(z.string(), z.array(z.string()).min(1)),
      })
      .optional(),
    // A pub app has no npm peer graph, Vite config or JavaScript injector.
    flutterApp: z
      .object({
        revision: z.string().regex(/^[0-9a-f]{40}$/),
        apiPackages: z.array(z.string()).min(1),
        defaultDatabase: z.string(),
        providers: z.record(z.string(), z.array(z.string()).min(1)),
      })
      .optional(),
    goApi: GoApiRegistry.optional(),
    packages: z.record(z.string(), RegistryEntry),
    pythonApi: PythonApiRegistry.optional(),
    typeDefaults: z
      .record(
        z.string(),
        z.object({
          implicitPeers: z.array(z.string()).describe('Packages to auto-add as peer deps'),
        }),
      )
      .optional()
      .describe('Default settings per package type (resource, provider, etc.)'),
    apiFrameworks: z
      .record(z.string(), ApiFrameworkConfig)
      .optional()
      .describe('API framework configurations for code generation'),
    apiRuntimes: z.record(z.string(), ApiRuntimeConfig).optional(),
    appFrameworks: z
      .record(z.string(), AppFrameworkConfig)
      .optional()
      .describe('App framework configurations for project scaffolding'),
    stagingDrivers: z
      .record(z.string(), StagingDriverRegistryEntry)
      .optional()
      .describe('Staging driver configurations for ephemeral environments'),
    toolchain: z
      .object({
        shared: z
          .record(z.string(), z.string())
          .default({})
          .describe('Dev dependencies shared across all generated projects'),
        api: z
          .record(z.string(), z.string())
          .default({})
          .describe('Dev dependencies specific to generated API projects'),
        app: z
          .record(z.string(), z.string())
          .default({})
          .describe('Dev dependencies specific to generated App projects'),
        moleculePackage: z
          .record(z.string(), z.string())
          .default({})
          .describe('Dev dependencies for scaffolded molecule packages'),
        postgres: z
          .record(z.string(), z.string())
          .default({})
          .describe(
            'Dev dependencies of an API whose migration runner imports the pg driver (its types)',
          ),
      })
      .optional()
      .describe('Pinned toolchain versions for generated projects and packages'),
    toolchainEngines: z
      .object({ pins: z.record(z.string(), z.string().nullable()) })
      .optional()
      .describe('Node engine ranges keyed by exact scaffold package pins'),
    installScripts: z
      .record(
        z.string(),
        z.object({
          run: z
            .boolean()
            .describe('Whether the package needs its install script to work once installed'),
          reason: z.string().describe('What the script does, as read from the package source'),
        }),
      )
      .optional()
      .describe(
        'Third-party packages with an install script that a Molecule project can install, and whether that script must run. npm 12 blocks unreviewed scripts. mlcl writes its decisions to the root package.json `allowScripts` using registry package names, including transitive dependencies.',
      ),
    moleculeVersions: z
      .object({
        default: z
          .string()
          .describe(
            'Exact version every @molecule/* package pins to (the monorepo lockstep version). No ^/~ — exact only.',
          ),
        overrides: z
          .record(z.string(), z.string())
          .default({})
          .describe(
            'Per-package exact version overrides for @molecule/* packages that diverge from the default.',
          ),
      })
      .optional()
      .describe(
        'Exact published versions for @molecule/* packages — the single source of truth for the version scaffolded projects pin each @molecule dependency to.',
      ),
    themePresets: z
      .record(
        z.string(),
        z.object({
          label: z.string().describe('Human-readable name for CLI menus'),
          description: z.string().describe('Short description for UI hint text'),
          themeProvider: z
            .string()
            .describe(
              'Theme provider package to use (replaces default @molecule/app-theme provider)',
            ),
          classMapProvider: z
            .string()
            .optional()
            .describe(
              'ClassMap provider package to use instead of the default (e.g. glass effects)',
            ),
        }),
      )
      .optional()
      .describe('Named theme presets that bundle a theme provider + optional ClassMap override'),
    pendingPackages: z
      .record(z.string(), RegistryEntry)
      .optional()
      .describe(
        'Declarations awaiting a served first release. Not part of the installable catalog. The release restores them to packages after publication.',
      ),
  })
  .superRefine((registry, ctx) => {
    // A declaration is installable or pending, never both: 2026-11-19 a copy of 116 pending ports
    // back into packages put each one in both sections, and the catalog offered packages npm only
    // served as a stage placeholder.
    for (const name of Object.keys(registry.pendingPackages ?? {}))
      if (Object.hasOwn(registry.packages, name))
        ctx.addIssue({
          code: 'custom',
          path: ['pendingPackages', name],
          message: `${name} is in both packages and pendingPackages; keep it in pendingPackages until its first version is on npm (the release moves it to packages), or in packages alone once it is published`,
        })
  })

export type Registry = z.infer<typeof Registry>

// ============================================================================
// Injection Plan
// ============================================================================

/**
 * File operation during injection
 */
export const FileOperation = z.object({
  action: z.enum(['create', 'modify', 'delete']),
  targetPath: z.string().describe('Path in target project'),
  sourcePath: z.string().optional().describe('Path in molecule package'),
  description: z.string(),
  content: z.string().optional().describe('Content to write (for create/modify)'),
})

export type FileOperation = z.infer<typeof FileOperation>

/**
 * Conflict detected during injection planning
 */
export const Conflict = z.object({
  path: z.string(),
  type: z.enum(['file-exists', 'route-collision', 'missing-dependency', 'missing-bond']),
  message: z.string(),
  resolution: z.enum(['skip', 'overwrite', 'merge', 'abort']).optional(),
})

export type Conflict = z.infer<typeof Conflict>

/**
 * Complete injection plan for a molecule
 */
export const InjectionPlan = z.object({
  package: InferredPackage,
  operations: z.array(FileOperation).default([]),
  conflicts: z.array(Conflict).default([]),

  // Dependencies to install
  npmInstall: z.array(z.string()).default([]),

  // Post-injection instructions (from README.md)
  postInstructions: z.array(z.string()).default([]),
})

export type InjectionPlan = z.infer<typeof InjectionPlan>
