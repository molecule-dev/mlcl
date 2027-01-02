import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { METHODS as HTTP_NODE_METHODS } from 'node:http'
import { createRequire } from 'node:module'
import { basename, dirname, join, resolve, sep } from 'node:path'

import { CLI_COMMAND } from '#cli-command'
import type * as ts from 'typescript'

import {
  type AppFrameworkInstalls,
  isOfferedPackage,
  packageFramework,
  scoreSearchEntry,
  searchPackages,
  type SearchSourceEntry,
} from './package-search.js'

/** Hard aggregate serialized character cap on MCP `scaffold_project` output. */
export const SCAFFOLD_COMPACT_MAX_CHARS = 11_000

/** Target serialized character budget for representative full-stack, app, and API scaffolds (preserving extensionPoints, runtimePlan, editBoundaries, alreadyWired, and editMap). */
export const SCAFFOLD_COMPACT_TARGET_CHARS = 9_500

/** Target serialized character budget for lean static-node scaffolds (with headroom for extensionPoints and runtimePlan). */
export const SCAFFOLD_STATIC_NODE_TARGET_CHARS = 3_000

/** Arguments accepted by the MCP scaffold_project tool. */
export interface ScaffoldProjectOptions {
  name: string
  project_name?: string
  template?: string
  type?: string
  backend?: 'node' | 'python'
  framework?: string
  locales?: string[]
  packages?: string
  api_contract?: string
  skip_install?: boolean
  e2e?: boolean
  /** Optional explicit app/feature intent used to surface matching UI options. */
  intent?: string
}

/** Build the real CLI call; auth derivation stays in mlcl's shared scaffold. */
export function scaffoldProjectCliArgs(options: ScaffoldProjectOptions): string[] {
  const args = ['create', options.name, '--no-interactive', '--json']
  if (!options.template && !options.skip_install) args.push('--no-verify')
  if (!options.template && options.e2e !== true) args.push('--no-e2e')
  if (options.project_name) args.push('--project-name', options.project_name)
  if (options.template) args.push('--template', options.template)
  if (options.type) args.push('--type', options.type)
  if (options.backend) args.push('--backend', options.backend)
  const framework =
    options.framework ??
    (options.backend !== 'python' &&
    !options.template &&
    (!options.type || options.type === 'full-stack' || options.type === 'app')
      ? 'react'
      : undefined)
  if (framework) args.push('--framework', framework)
  if (options.locales) args.push('--locales', options.locales.join(','))
  if (options.packages) args.push('--packages', options.packages)
  if (options.api_contract) args.push('--api-contract', options.api_contract)
  if (options.skip_install) args.push('--skip-install')
  return args
}

/** Lazily load the TypeScript compiler API when available locally or in the target project. */
let cachedTs: typeof ts | null | undefined
function loadTypeScript(searchFrom?: string): typeof ts | null {
  if (cachedTs !== undefined) return cachedTs
  const candidates = [import.meta.url]
  if (searchFrom) candidates.push(join(searchFrom, '_resolve.cjs'))
  for (const base of candidates) {
    try {
      const req = createRequire(base)
      const mod = req('typescript') as typeof ts
      if (mod && typeof mod.createSourceFile === 'function') {
        cachedTs = mod
        return mod
      }
    } catch (_error) {
      // Try next resolution root.
    }
  }
  cachedTs = null
  return null
}

/** List filenames matching any suffix inside a project subdirectory, or undefined when absent. */
function listFiles(dir: string, suffixes: string | readonly string[]): string[] | undefined {
  if (!existsSync(dir)) return undefined
  const list = typeof suffixes === 'string' ? [suffixes] : suffixes
  try {
    const names = readdirSync(dir)
      .filter((name) => list.some((s) => name.endsWith(s)))
      .sort()
    return names.length > 0 ? names : undefined
  } catch (_error) {
    // Non-fatal orientation helper: omit listing if unreadable.
    return undefined
  }
}

/** Extract actual exported value/function/interface names (including named value re-exports) from a TypeScript source file. */
function extractExportedSymbols(filePath: string): string[] {
  if (!existsSync(filePath)) return []
  try {
    const src = readFileSync(filePath, 'utf8')
    const names: string[] = []
    for (const m of src.matchAll(
      /^export\s+(?:async\s+)?(?:function|const|let|class|interface|type)\s+([A-Za-z_$][A-Za-z0-9_$]*)/gm,
    )) {
      if (m[1] && !names.includes(m[1])) names.push(m[1])
    }
    for (const block of src.matchAll(/^export\s+\{([^}]+)\}/gm)) {
      for (const raw of block[1].split(',')) {
        const cleaned = raw.trim()
        if (!cleaned || /^type\s+/.test(cleaned)) continue
        const alias = /\bas\s+([A-Za-z_$][A-Za-z0-9_$]*)$/.exec(cleaned)
        const name = alias ? alias[1] : /^([A-Za-z_$][A-Za-z0-9_$]*)$/.exec(cleaned)?.[1]
        if (name && !names.includes(name)) names.push(name)
      }
    }
    return names
  } catch (_error) {
    return []
  }
}

/** Extract actual exported value/function/class names (including named value re-exports, preserving PascalCase exports like `SiteName` / `Title`) from a TypeScript source file. */
function extractExportedValueSymbols(filePath: string, searchFrom?: string): string[] {
  if (!existsSync(filePath)) return []
  try {
    const src = readFileSync(filePath, 'utf8')
    const tsMod = loadTypeScript(searchFrom)
    if (tsMod) {
      const sf = tsMod.createSourceFile(
        filePath,
        src,
        tsMod.ScriptTarget.Latest,
        true,
        tsMod.ScriptKind.TS,
      )
      const names: string[] = []
      const push = (name: string | undefined): void => {
        if (name && !names.includes(name)) names.push(name)
      }
      const hasExportModifier = (node: ts.Node): boolean =>
        tsMod.canHaveModifiers(node) &&
        Boolean(tsMod.getModifiers(node)?.some((m) => m.kind === tsMod.SyntaxKind.ExportKeyword))
      for (const stmt of sf.statements) {
        if (
          tsMod.isExportDeclaration(stmt) &&
          !stmt.isTypeOnly &&
          stmt.exportClause &&
          tsMod.isNamedExports(stmt.exportClause)
        ) {
          for (const el of stmt.exportClause.elements) {
            if (!el.isTypeOnly) push(el.name.text)
          }
          continue
        }
        if (!hasExportModifier(stmt)) continue
        if (tsMod.isFunctionDeclaration(stmt) || tsMod.isClassDeclaration(stmt)) {
          push(stmt.name?.text)
        } else if (tsMod.isVariableStatement(stmt)) {
          for (const decl of stmt.declarationList.declarations) {
            if (tsMod.isIdentifier(decl.name)) push(decl.name.text)
          }
        }
      }
      return names
    }
    const stripped = stripJsComments(src)
    const names: string[] = []
    for (const m of stripped.matchAll(
      /^export\s+(?:async\s+)?(?:function|const|let|var|class)\s+([A-Za-z_$][A-Za-z0-9_$]*)/gm,
    )) {
      if (m[1] && !names.includes(m[1])) names.push(m[1])
    }
    for (const block of stripped.matchAll(/^export\s+\{([^}]+)\}/gm)) {
      for (const raw of block[1].split(',')) {
        const cleaned = raw.trim()
        if (!cleaned || /^type\s+/.test(cleaned)) continue
        const alias = /\bas\s+([A-Za-z_$][A-Za-z0-9_$]*)$/.exec(cleaned)
        const name = alias ? alias[1] : /^([A-Za-z_$][A-Za-z0-9_$]*)$/.exec(cleaned)?.[1]
        if (name && !names.includes(name)) names.push(name)
      }
    }
    return names
  } catch (_error) {
    return []
  }
}

/**
 * Extract named value imports from a `@molecule/<pkg>/testing` TypeScript import declaration,
 * ignoring `import type` declarations and inline `type` specifiers while preserving aliases.
 */
function extractTestingVerifierImports(
  smokePath: string,
  searchFrom?: string,
): { pkg: string; imports: string[] } | undefined {
  if (!existsSync(smokePath)) return undefined
  let src: string
  try {
    src = readFileSync(smokePath, 'utf8')
  } catch (_error) {
    return undefined
  }
  const tsMod = loadTypeScript(searchFrom)
  if (tsMod) {
    const sf = tsMod.createSourceFile(
      smokePath,
      src,
      tsMod.ScriptTarget.Latest,
      true,
      tsMod.ScriptKind.TS,
    )
    let matchedPkg: string | undefined
    const imports: string[] = []
    for (const stmt of sf.statements) {
      if (!tsMod.isImportDeclaration(stmt)) continue
      if (!tsMod.isStringLiteral(stmt.moduleSpecifier)) continue
      const pkg = stmt.moduleSpecifier.text
      if (!/^@molecule\/[^/]+\/testing(?:\/|$)/.test(pkg)) continue
      const clause = stmt.importClause
      if (!clause || clause.isTypeOnly) continue
      const bindings = clause.namedBindings
      if (!bindings || !tsMod.isNamedImports(bindings)) continue
      if (matchedPkg !== undefined && matchedPkg !== pkg) continue
      for (const el of bindings.elements) {
        if (el.isTypeOnly) continue
        const entry = el.propertyName ? `${el.propertyName.text} as ${el.name.text}` : el.name.text
        if (entry && !imports.includes(entry)) {
          matchedPkg ??= pkg
          imports.push(entry)
        }
      }
    }
    if (matchedPkg && imports.length > 0) {
      return { pkg: matchedPkg, imports }
    }
    return undefined
  }

  // Fallback when TypeScript compiler API is unavailable: match only a single import block (`[^}]*`).
  const stripped = stripJsComments(src)
  for (const match of stripped.matchAll(
    /import\s+(type\s+)?\{([^}]*)\}\s+from\s+['"](@molecule\/[^/'"]+\/testing(?:\/[^'"]*)?)['"]/g,
  )) {
    if (match[1]) continue
    const body = match[2] ?? ''
    const pkg = match[3]
    if (!pkg) continue
    const imports: string[] = []
    for (const raw of body.split(',')) {
      const cleaned = raw.trim()
      if (!cleaned || /^type\s+/.test(cleaned)) continue
      const alias = /^([A-Za-z_$][A-Za-z0-9_$]*)\s+as\s+([A-Za-z_$][A-Za-z0-9_$]*)$/.exec(cleaned)
      const entry = alias
        ? `${alias[1]} as ${alias[2]}`
        : /^([A-Za-z_$][A-Za-z0-9_$]*)$/.exec(cleaned)?.[1]
      if (entry && !imports.includes(entry)) imports.push(entry)
    }
    if (imports.length > 0) return { pkg, imports }
  }
  return undefined
}

/** Extract field names declared directly inside `export interface Post { ... }`. */
function extractInterfaceFields(filePath: string, interfaceName: string): string[] {
  if (!existsSync(filePath)) return []
  try {
    const src = readFileSync(filePath, 'utf8')
    const match = new RegExp(
      `export\\s+interface\\s+${interfaceName}(?:\\s+extends\\s+[^{]+)?\\s*\\{([\\s\\S]*?)\\n\\}`,
    ).exec(src)
    if (!match?.[1]) return []
    const fields: string[] = []
    for (const line of match[1].split('\n')) {
      const f = /^\s*([A-Za-z_$][A-Za-z0-9_$]*)\??\s*:/.exec(line)
      if (f?.[1] && !fields.includes(f[1])) fields.push(f[1])
    }
    return fields
  } catch (_error) {
    return []
  }
}

/** Strip JS/TS comments cleanly without mutating string literals. */
function stripJsComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ' ')
}

/** Extract declared augmentation keys from `src/app-colors.d.ts` or `src/app-styles.d.ts`. */
function extractDeclaredAugmentationKeys(
  appRoot: string | undefined,
  relFile: string,
  interfaceName: string,
): string[] {
  if (!appRoot) return []
  const absPath = join(appRoot, 'src', relFile)
  if (!existsSync(absPath)) return []
  try {
    const stripped = stripJsComments(readFileSync(absPath, 'utf8'))
    const match = new RegExp(`interface\\s+${interfaceName}\\s*\\{([\\s\\S]*?)\\}`).exec(stripped)
    if (!match?.[1]) return []
    const keys: string[] = []
    for (const line of match[1].split('\n')) {
      const m = /^\s*(?:'([^']+)'|"([^"]+)"|([A-Za-z_$][A-Za-z0-9_$-]*))\??\s*:/.exec(line)
      const key = m?.[1] ?? m?.[2] ?? m?.[3]
      if (key && !keys.includes(key)) keys.push(key)
      if (keys.length >= 4) break
    }
    return keys
  } catch (_error) {
    return []
  }
}

interface StaticNodeProjectInspection {
  hasProjectPath: boolean
  hasSiteTs: boolean
  hasContentTs: boolean
  hasRenderTs: boolean
  hasSiteHooksTs: boolean
  hasBuildTs: boolean
  hasSiteCss: boolean
  hasSiteJs: boolean
  hasPostsDir: boolean
  hasVitestConfig: boolean
  hasBuildTest: boolean
  hasSmokeSpec: boolean
  hasPlaywrightConfig: boolean
  siteExports: string[]
  contentExports: string[]
  postFields: string[]
  renderExports: string[]
  hooksExports: string[]
  buildExports: string[]
  hasSiteConfigBehavior: boolean
  hasContentLoaderBehavior: boolean
  hasRenderHeadStylesBeforeSiteCss: boolean
  hasSiteHooksContractBehavior: boolean
  hasStaticVerifyContract: boolean
  hasBuildEngineBehavior: boolean
  hasVitestDistE2eExclude: boolean
  hasCreateProjectSiteHooks: boolean
  customHookExports: string[]
  hasAnnotatedCacheRoundtrip: boolean
  buildTestUsesCreateProjectSiteHooks: boolean
  buildTestUsesComposeSiteHooks: boolean
  buildTestHasDeploymentUrlChecks: boolean
  hasRegisterMarginNotesTests: boolean
  smokeVerifier?: { pkg: string; imports: string[] }
  smokeHasH1Check: boolean
  smokeHasPrimaryPostsCheck: boolean
  smokeHas390pxCheck: boolean
  hasManagedWebServer: boolean
  hasExternalBaseOverride: boolean
}

const STOCK_STATIC_HOOK_EXPORTS = new Set([
  'defineSiteHooks',
  'composeSiteHooks',
  'mergeBuildSiteHooks',
  'siteHooks',
  'createProjectSiteHooks',
])

const STOCK_STATIC_UPPER_CONSTS = new Set([
  'SITE_DEFAULTS',
  'CONTENT_DEFAULTS',
  'DEFAULT_SITE_JS',
  'DEFAULT_SITE_ROUTES',
])

/**
 * Inspect actual generated static-node source, test, and Playwright config files on disk.
 * Never assumes absent files, uninstalled features, unexported starter functions, or unconfigured tests.
 */
function inspectStaticNodeProject(projectPath: string | undefined): StaticNodeProjectInspection {
  const hasProjectPath = Boolean(projectPath && existsSync(projectPath))
  const exists = (rel: string): boolean =>
    Boolean(hasProjectPath && existsSync(join(projectPath!, rel)))
  const readStripped = (rel: string): string => {
    if (!hasProjectPath) return ''
    const abs = join(projectPath!, rel)
    if (!existsSync(abs)) return ''
    try {
      return stripJsComments(readFileSync(abs, 'utf8'))
    } catch (_error) {
      return ''
    }
  }
  const hasSiteTs = !hasProjectPath || exists('src/site.ts')
  const hasContentTs = !hasProjectPath || exists('src/content.ts')
  const hasRenderTs = !hasProjectPath || exists('src/render.ts')
  const hasSiteHooksTs = !hasProjectPath || exists('src/site-hooks.ts')
  const hasBuildTs = !hasProjectPath || exists('src/build.ts')
  const hasSiteCss = !hasProjectPath || exists('public/site.css')
  const hasSiteJs = !hasProjectPath || exists('public/site.js')
  const hasPostsDir = !hasProjectPath || exists('posts')
  const hasVitestConfig = !hasProjectPath || exists('vitest.config.ts')
  const hasBuildTest = exists('src/__tests__/build.test.ts')
  const hasSmokeSpec = exists('e2e/smoke.spec.ts')
  const hasPlaywrightConfig = exists('playwright.config.ts')

  const filterStockNoise = (syms: string[]): string[] =>
    syms.filter((s) => !STOCK_STATIC_UPPER_CONSTS.has(s))

  const siteExports =
    hasProjectPath && hasSiteTs
      ? filterStockNoise(
          extractExportedValueSymbols(join(projectPath!, 'src', 'site.ts'), projectPath),
        )
      : []
  const contentExports =
    hasProjectPath && hasContentTs
      ? filterStockNoise(
          extractExportedValueSymbols(join(projectPath!, 'src', 'content.ts'), projectPath),
        )
      : []
  const postFields =
    hasProjectPath && hasContentTs
      ? extractInterfaceFields(join(projectPath!, 'src', 'content.ts'), 'Post')
      : []
  const renderExports =
    hasProjectPath && hasRenderTs
      ? filterStockNoise(
          extractExportedValueSymbols(join(projectPath!, 'src', 'render.ts'), projectPath),
        )
      : []
  const hooksExports =
    hasProjectPath && hasSiteHooksTs
      ? filterStockNoise(
          extractExportedValueSymbols(join(projectPath!, 'src', 'site-hooks.ts'), projectPath),
        )
      : []
  const buildExports =
    hasProjectPath && hasBuildTs
      ? filterStockNoise(
          extractExportedValueSymbols(join(projectPath!, 'src', 'build.ts'), projectPath),
        )
      : []

  const siteSrc = hasSiteTs ? readStripped('src/site.ts') : ''
  const contentSrc = hasContentTs ? readStripped('src/content.ts') : ''
  const renderSrc = hasRenderTs ? readStripped('src/render.ts') : ''
  const hooksSrc = hasSiteHooksTs ? readStripped('src/site-hooks.ts') : ''
  const buildSrc = hasBuildTs ? readStripped('src/build.ts') : ''
  const vitestSrc = hasVitestConfig ? readStripped('vitest.config.ts') : ''

  const hasSiteConfigBehavior =
    !hasProjectPath ||
    siteExports.includes('resolveSiteConfig') ||
    /\b(?:resolveSiteConfig|normalizeBasePath|mountBasePath|basePath)\b/.test(siteSrc)
  const hasContentLoaderBehavior =
    !hasProjectPath ||
    /\b(?:@molecule\/api-content-markdown|@molecule\/app-markdown-marked|loadPosts)\b/.test(
      contentSrc,
    )
  const hasRenderHeadStylesBeforeSiteCss =
    !hasProjectPath ||
    (hasSiteCss &&
      renderExports.includes('renderLayout') &&
      /\bheadStyles\b/.test(renderSrc) &&
      /\bsite\.css\b/.test(renderSrc))
  const hasSiteHooksContractBehavior =
    !hasProjectPath ||
    /\b(?:defineSiteHooks|composeSiteHooks|createProjectSiteHooks|createAnnotatedSiteHooks|enrichPosts|extraFiles|validateDist)\b/.test(
      hooksSrc,
    )
  const hasStaticVerifyContract =
    !hasProjectPath ||
    (hasSiteHooksTs &&
      (/\bvalidateDist\b/.test(hooksSrc) || /@molecule\/api-static-(?:verify|site)/.test(hooksSrc)))
  const hasBuildEngineBehavior =
    !hasProjectPath || /\b(?:@molecule\/api-static-site|buildSite)\b/.test(buildSrc)
  const hasVitestDistE2eExclude =
    !hasProjectPath || (hasVitestConfig && /\bdist\b/.test(vitestSrc) && /\be2e\b/.test(vitestSrc))

  const hasCreateProjectSiteHooks = hooksExports.includes('createProjectSiteHooks')
  const customHookExports = hooksExports.filter((sym) => !STOCK_STATIC_HOOK_EXPORTS.has(sym))

  let hasAnnotatedCacheRoundtrip = false
  let buildTestUsesCreateProjectSiteHooks = false
  let buildTestUsesComposeSiteHooks = false
  let buildTestHasDeploymentUrlChecks = false
  if (hasBuildTest) {
    const strippedBuildTest = readStripped('src/__tests__/build.test.ts')
    hasAnnotatedCacheRoundtrip = /\bassertAnnotatedSummaryCacheRoundtrip\b/.test(strippedBuildTest)
    buildTestUsesCreateProjectSiteHooks = /\bcreateProjectSiteHooks\b/.test(strippedBuildTest)
    buildTestUsesComposeSiteHooks = /\bcomposeSiteHooks\b/.test(strippedBuildTest)
    buildTestHasDeploymentUrlChecks =
      /\bregisterStaticSiteConformanceSuite\b|Local deployment URL|outside configured basePath/.test(
        strippedBuildTest,
      )
  }

  let hasRegisterMarginNotesTests = false
  let smokeVerifier: { pkg: string; imports: string[] } | undefined
  let smokeHasH1Check = false
  let smokeHasPrimaryPostsCheck = false
  let smokeHas390pxCheck = false
  if (hasSmokeSpec) {
    const smokePath = join(projectPath!, 'e2e', 'smoke.spec.ts')
    const smokeExports = extractExportedValueSymbols(smokePath, projectPath)
    hasRegisterMarginNotesTests = smokeExports.includes('registerMarginNotesTests')
    smokeVerifier = extractTestingVerifierImports(smokePath, projectPath)
    const strippedSmoke = readStripped('e2e/smoke.spec.ts')
    smokeHasH1Check = /getByRole\(\s*['"]heading['"]\s*,\s*\{\s*level\s*:\s*1\s*\}\s*\)/.test(
      strippedSmoke,
    )
    smokeHasPrimaryPostsCheck =
      /getByRole\(\s*['"]navigation['"]\s*,\s*\{\s*name\s*:\s*['"]Primary['"]\s*\}\s*\)/.test(
        strippedSmoke,
      ) &&
      /getByRole\(\s*['"]link['"]\s*,\s*\{\s*name\s*:\s*['"]Posts['"]\s*\}\s*\)/.test(strippedSmoke)
    smokeHas390pxCheck =
      /\bwidth\s*:\s*390\b/.test(strippedSmoke) &&
      /scrollWidth\s*-\s*window\.innerWidth/.test(strippedSmoke)
  }

  let hasManagedWebServer = false
  let hasExternalBaseOverride = false
  if (hasPlaywrightConfig) {
    const strippedPw = readStripped('playwright.config.ts')
    hasManagedWebServer = /\bwebServer\s*:\s*\{[\s\S]*?\bcommand\s*:/.test(strippedPw)
    hasExternalBaseOverride = /\b(?:PLAYWRIGHT_BASE_URL|BASE_URL|APP_BASE)\b/.test(strippedPw)
  }

  return {
    hasProjectPath,
    hasSiteTs,
    hasContentTs,
    hasRenderTs,
    hasSiteHooksTs,
    hasBuildTs,
    hasSiteCss,
    hasSiteJs,
    hasPostsDir,
    hasVitestConfig,
    hasBuildTest,
    hasSmokeSpec,
    hasPlaywrightConfig,
    siteExports,
    contentExports,
    postFields,
    renderExports,
    hooksExports,
    buildExports,
    hasSiteConfigBehavior,
    hasContentLoaderBehavior,
    hasRenderHeadStylesBeforeSiteCss,
    hasSiteHooksContractBehavior,
    hasStaticVerifyContract,
    hasBuildEngineBehavior,
    hasVitestDistE2eExclude,
    hasCreateProjectSiteHooks,
    customHookExports,
    hasAnnotatedCacheRoundtrip,
    buildTestUsesCreateProjectSiteHooks,
    buildTestUsesComposeSiteHooks,
    buildTestHasDeploymentUrlChecks,
    hasRegisterMarginNotesTests,
    ...(smokeVerifier ? { smokeVerifier } : {}),
    smokeHasH1Check,
    smokeHasPrimaryPostsCheck,
    smokeHas390pxCheck,
    hasManagedWebServer,
    hasExternalBaseOverride,
  }
}

/**
 * Derive truthful exported contracts directly from generated static/node TypeScript sources,
 * falling back to the canonical template exports ONLY when `projectPath` is absent.
 */
function buildStaticNodeContractsNote(info: StaticNodeProjectInspection): string {
  const siteList =
    info.siteExports.length > 0
      ? info.siteExports.join(', ')
      : !info.hasProjectPath
        ? 'loadEnvFile, normalizeBasePath, normalizeSiteUrl, resolveMountedDir, resolveSiteConfig, withBase, absoluteUrl'
        : ''
  const contentList =
    info.contentExports.length > 0
      ? info.contentExports.join(', ')
      : !info.hasProjectPath
        ? 'initContentBonds, loadPosts, collectTags, paginate'
        : ''
  const postList =
    info.postFields.length > 0
      ? info.postFields.join(', ')
      : !info.hasProjectPath
        ? 'slug, title, date, description, tags, body, html, toc, blocks, readingMinutes, sourcePath, rawMarkdown, frontMatter'
        : ''
  const renderList =
    info.renderExports.length > 0
      ? info.renderExports.join(', ')
      : !info.hasProjectPath
        ? 'renderLayout, renderHomePage, renderPostPage, renderTagsPage, renderTagPage, renderAboutPage, renderNotFoundPage'
        : ''
  const hooksList =
    info.hooksExports.length > 0
      ? info.hooksExports.join(', ')
      : !info.hasProjectPath
        ? 'defineSiteHooks, siteHooks'
        : ''
  const buildList =
    info.buildExports.length > 0
      ? info.buildExports.join(', ')
      : !info.hasProjectPath
        ? 'buildSite, mergeBuildSiteHooks, verifyStagedOutput'
        : ''

  const seamParts: string[] = []
  if (info.hasSiteTs) {
    const label = siteList ? `src/site.ts: ${siteList}` : 'src/site.ts'
    seamParts.push(
      info.hasSiteConfigBehavior
        ? `${label} (config/origin/basePath,mountBasePath->dist/<basePath>/)`
        : label,
    )
  }
  if (info.hasContentTs) {
    const label = contentList ? `src/content.ts: ${contentList}` : 'src/content.ts'
    if (info.hasContentLoaderBehavior) {
      const postSuffix = postList ? ` Post fields: ${postList};` : ''
      seamParts.push(
        `${label} (pure Markdown loader;${postSuffix} @molecule/api-content-markdown [slugFrom: 'frontMatter'|'filename' default 'frontMatter', includeDrafts: false, date-desc then slug-asc] + @molecule/app-markdown-marked)`,
      )
    } else if (postList) {
      seamParts.push(`${label} (Post fields: ${postList})`)
    } else {
      seamParts.push(label)
    }
  }
  if (info.hasRenderTs) {
    const label = renderList ? `src/render.ts: ${renderList}` : 'src/render.ts'
    seamParts.push(
      info.hasRenderHeadStylesBeforeSiteCss
        ? `${label} (renderLayout: headStyles [loaded BEFORE site.css],headExtra,bodyEndExtra)`
        : label,
    )
  }
  if (info.hasSiteHooksTs) {
    const label = hooksList ? `src/site-hooks.ts: ${hooksList}` : 'src/site-hooks.ts'
    if (info.hasSiteHooksContractBehavior) {
      const verifyTag = info.hasStaticVerifyContract
        ? '[@molecule/api-static-verify validates deployment URLs]'
        : ''
      seamParts.push(
        `${label} (routes?;enrichPosts(posts,site);renderPost({site,post,neighbors,routes,defaultRender});extraFiles({site,posts,tags,routes});watchDirs(site);validateDist(emitRoot,ctx)${verifyTag})`,
      )
    } else {
      seamParts.push(label)
    }
  }
  if (info.hasBuildTs) {
    const label = buildList ? `src/build.ts: ${buildList}` : 'src/build.ts'
    seamParts.push(
      info.hasBuildEngineBehavior
        ? `${label} (@molecule/api-static-site atomic staging,RSS/Atom/sitemap/llms.txt/posts.json)`
        : label,
    )
  }
  const assetList = [
    ...(info.hasSiteCss ? ['public/site.css'] : []),
    ...(info.hasSiteJs ? ['public/site.js'] : []),
    ...(info.hasPostsDir ? ['posts/*.md'] : []),
    ...(info.hasVitestConfig
      ? [
          info.hasVitestDistE2eExclude
            ? 'vitest.config.ts (excludes dist/ and e2e/)'
            : 'vitest.config.ts',
        ]
      : []),
  ]
  if (assetList.length > 0) seamParts.push(assetList.join(', '))

  const testItems: string[] = []
  if (info.hasBuildTest) {
    const buildDetails = [
      ...(info.hasAnnotatedCacheRoundtrip ? ['assertAnnotatedSummaryCacheRoundtrip'] : []),
      ...(info.buildTestUsesCreateProjectSiteHooks ? ['createProjectSiteHooks'] : []),
      ...(info.buildTestHasDeploymentUrlChecks
        ? ["'Local deployment URL','outside configured basePath'"]
        : []),
      ...(info.buildTestUsesComposeSiteHooks ? ['composeSiteHooks'] : []),
    ]
    testItems.push(
      buildDetails.length > 0 ? `build.test.ts(${buildDetails.join(',')})` : 'build.test.ts',
    )
  }
  if (info.hasSmokeSpec) {
    const smokeObservedChecks = [
      ...(info.smokeHasH1Check ? ['h1'] : []),
      ...(info.smokeHasPrimaryPostsCheck ? ['Primary+Posts'] : []),
      ...(info.smokeHas390pxCheck ? ['390px'] : []),
    ]
    const smokeDetails = [
      ...(info.hasRegisterMarginNotesTests ? ['registerMarginNotesTests'] : []),
      ...(info.smokeVerifier
        ? [`${info.smokeVerifier.pkg}:${info.smokeVerifier.imports.join(',')}`]
        : []),
      ...(smokeObservedChecks.length > 0 ? [smokeObservedChecks.join(',')] : []),
    ]
    testItems.push(
      smokeDetails.length > 0 ? `smoke.spec.ts(${smokeDetails.join(';')})` : 'smoke.spec.ts',
    )
  }
  const starterTestSummary = testItems.length > 0 ? ` Tests:${testItems.join(';')}.` : ''
  const pwNote = info.hasManagedWebServer
    ? ` Playwright:playwright.config.ts manages local webServer (manual preview${info.hasExternalBaseOverride ? '/BASE_URL' : ''} supported).`
    : ''

  return (
    `src/: ${seamParts.join('; ')}.${starterTestSummary}${pwNote} ` +
    `Batch search_packages({ queries }) and add_package({ names }). add_package resolves exact required peers under legacy-peer-deps=true (even without bond injection).`
  )
}

/**
 * Derive compact, minimal, and pointer-only static-node fallbacks strictly from actual observed
 * exports, assets, tests, and Playwright config. Never invents starter facts or absent files.
 */
function buildStaticNodeCompactFallback(info: StaticNodeProjectInspection): {
  compact: string
  minimal: string
  pointer: string
  pathsOnly: string
} {
  const parts: string[] = []
  if (info.hasSiteTs) {
    parts.push(
      info.hasSiteConfigBehavior
        ? 'src/site.ts (config/origin/basePath)'
        : info.siteExports.length > 0
          ? `src/site.ts (${info.siteExports.slice(0, 3).join(',')})`
          : 'src/site.ts',
    )
  }
  if (info.hasContentTs) {
    parts.push(
      info.hasContentLoaderBehavior
        ? 'src/content.ts (pure Markdown loader)'
        : info.contentExports.length > 0
          ? `src/content.ts (${info.contentExports.slice(0, 3).join(',')})`
          : 'src/content.ts',
    )
  }
  if (info.hasSiteHooksTs) {
    const notableHooks = [
      ...(info.hasCreateProjectSiteHooks ? ['createProjectSiteHooks'] : []),
      ...info.customHookExports.slice(0, 2),
    ]
    if (info.hasSiteHooksContractBehavior) {
      const hookPrefix = notableHooks.length > 0 ? `${notableHooks.join(',')}, ` : ''
      const verifySuffix = info.hasStaticVerifyContract
        ? '; @molecule/api-static-verify validates deployment URLs'
        : ''
      parts.push(
        `src/site-hooks.ts (${hookPrefix}enrichPosts, extraFiles, watchDirs, validateDist${verifySuffix})`,
      )
    } else if (info.hooksExports.length > 0) {
      parts.push(`src/site-hooks.ts (${info.hooksExports.slice(0, 3).join(',')})`)
    } else {
      parts.push('src/site-hooks.ts')
    }
  }
  if (info.hasRenderTs) {
    parts.push(
      info.hasRenderHeadStylesBeforeSiteCss
        ? 'src/render.ts (headStyles before site.css)'
        : info.renderExports.length > 0
          ? `src/render.ts (${info.renderExports.slice(0, 3).join(',')})`
          : 'src/render.ts',
    )
  }
  if (info.hasBuildTs) {
    parts.push(
      info.hasBuildEngineBehavior || info.buildExports.length === 0
        ? 'src/build.ts'
        : `src/build.ts (${info.buildExports.slice(0, 3).join(',')})`,
    )
  }
  if (info.hasSiteCss) parts.push('public/site.css')
  if (info.hasSiteJs) parts.push('public/site.js')
  if (info.hasPostsDir) parts.push('posts/*.md')

  const testNotes: string[] = []
  if (info.hasBuildTest) {
    testNotes.push(
      info.hasAnnotatedCacheRoundtrip
        ? 'src/__tests__/build.test.ts(assertAnnotatedSummaryCacheRoundtrip)'
        : 'src/__tests__/build.test.ts',
    )
  }
  if (info.hasSmokeSpec) {
    const smokeParts = [
      ...(info.hasRegisterMarginNotesTests ? ['registerMarginNotesTests'] : []),
      ...(info.smokeVerifier
        ? [`${info.smokeVerifier.pkg}:${info.smokeVerifier.imports.join(',')}`]
        : []),
    ]
    testNotes.push(
      smokeParts.length > 0 ? `e2e/smoke.spec.ts(${smokeParts.join(';')})` : 'e2e/smoke.spec.ts',
    )
  }
  const testSentence = testNotes.length > 0 ? ` Tests:${testNotes.join(';')}.` : ''
  const pwSentence = info.hasManagedWebServer
    ? ` playwright.config.ts manages local webServer (manual preview${info.hasExternalBaseOverride ? '/BASE_URL' : ''} supported).`
    : ''
  const compact = `${parts.join(', ')}.${testSentence}${pwSentence} Add pkgs via add_package({ names }) (resolves exact required peers under legacy-peer-deps=true, even without bond injection).`

  const minimalFiles = [
    ...(info.hasSiteTs
      ? [
          !info.hasSiteConfigBehavior && info.siteExports.length > 0
            ? `src/site.ts(${info.siteExports.slice(0, 2).join(',')})`
            : 'src/site.ts',
        ]
      : []),
    ...(info.hasContentTs ? ['src/content.ts'] : []),
    ...(info.hasSiteHooksTs
      ? [
          info.hasCreateProjectSiteHooks
            ? 'src/site-hooks.ts(createProjectSiteHooks)'
            : info.customHookExports.length > 0
              ? `src/site-hooks.ts(${info.customHookExports.slice(0, 2).join(',')})`
              : 'src/site-hooks.ts',
        ]
      : []),
    ...(info.hasRenderTs
      ? [
          !info.hasRenderHeadStylesBeforeSiteCss && info.renderExports.length > 0
            ? `src/render.ts(${info.renderExports.slice(0, 2).join(',')})`
            : 'src/render.ts',
        ]
      : []),
  ]
  const minimalExtras = [
    ...(info.hasBuildTest
      ? [
          info.hasAnnotatedCacheRoundtrip
            ? 'src/__tests__/build.test.ts(assertAnnotatedSummaryCacheRoundtrip)'
            : 'src/__tests__/build.test.ts',
        ]
      : []),
    ...(info.hasSmokeSpec
      ? [
          (() => {
            const smokeParts = [
              ...(info.hasRegisterMarginNotesTests ? ['registerMarginNotesTests'] : []),
              ...(info.smokeVerifier
                ? [`${info.smokeVerifier.pkg}:${info.smokeVerifier.imports.join(',')}`]
                : []),
            ]
            return smokeParts.length > 0
              ? `e2e/smoke.spec.ts(${smokeParts.join(';')})`
              : 'e2e/smoke.spec.ts'
          })(),
        ]
      : []),
    ...(info.hasManagedWebServer ? ['playwright.config.ts webServer'] : []),
  ]
  const minimal = `${minimalFiles.join(',')}${minimalExtras.length > 0 ? `;${minimalExtras.join(',')}` : ''}; add_package({ names }) (legacy-peer-deps=true).`

  const pointerEntries: string[] = []
  const pathEntries: string[] = []
  if (info.hasSiteHooksTs) {
    pathEntries.push('src/site-hooks.ts')
    pointerEntries.push(
      info.hasCreateProjectSiteHooks
        ? 'src/site-hooks.ts(createProjectSiteHooks)'
        : info.customHookExports.length > 0
          ? `src/site-hooks.ts(${info.customHookExports.slice(0, 2).join(',')})`
          : 'src/site-hooks.ts',
    )
  }
  if (info.hasBuildTest) {
    pathEntries.push('src/__tests__/build.test.ts')
    pointerEntries.push(
      info.hasAnnotatedCacheRoundtrip
        ? 'src/__tests__/build.test.ts(assertAnnotatedSummaryCacheRoundtrip)'
        : 'src/__tests__/build.test.ts',
    )
  }
  if (info.hasSmokeSpec) {
    pathEntries.push('e2e/smoke.spec.ts')
    const smokeHint = [
      ...(info.hasRegisterMarginNotesTests ? ['registerMarginNotesTests'] : []),
      ...(info.smokeVerifier ? [info.smokeVerifier.imports.join(',')] : []),
    ]
    pointerEntries.push(
      smokeHint.length > 0 ? `e2e/smoke.spec.ts(${smokeHint.join(';')})` : 'e2e/smoke.spec.ts',
    )
  }
  if (info.hasPlaywrightConfig) {
    pathEntries.push('playwright.config.ts')
    pointerEntries.push(
      info.hasManagedWebServer ? 'playwright.config.ts(webServer)' : 'playwright.config.ts',
    )
  }
  if (pointerEntries.length === 0) {
    if (info.hasSiteTs) {
      pathEntries.push('src/site.ts')
      pointerEntries.push(
        info.siteExports.length > 0
          ? `src/site.ts(${info.siteExports.slice(0, 2).join(',')})`
          : 'src/site.ts',
      )
    }
    if (info.hasRenderTs) {
      pathEntries.push('src/render.ts')
      pointerEntries.push(
        info.renderExports.length > 0
          ? `src/render.ts(${info.renderExports.slice(0, 2).join(',')})`
          : 'src/render.ts',
      )
    }
    if (info.hasContentTs) {
      pathEntries.push('src/content.ts')
      pointerEntries.push('src/content.ts')
    }
    if (info.hasBuildTs) {
      pathEntries.push('src/build.ts')
      pointerEntries.push('src/build.ts')
    }
  }
  const pointer = pointerEntries.join(',')
  const pathsOnly = pathEntries.join(',')
  return { compact, minimal, pointer, pathsOnly }
}

/** Extract exported type/interface names (including `export type { ... }`) from api/src/types/contracts.ts. */
function extractContractExports(contractsPath: string | undefined): string[] | undefined {
  if (!contractsPath || !existsSync(contractsPath)) return undefined
  try {
    const src = readFileSync(contractsPath, 'utf8')
    const direct = [...src.matchAll(/^export\s+(?:interface|type)\s+([A-Z]\w*)/gm)].map((m) => m[1])
    const reExported: string[] = []
    for (const block of src.matchAll(/^export\s+type\s*\{([^}]+)\}/gm)) {
      for (const raw of block[1].split(',')) {
        const cleaned = raw.trim().replace(/^type\s+/, '')
        if (!cleaned) continue
        const alias = /\bas\s+([A-Z]\w*)$/.exec(cleaned)
        const name = alias ? alias[1] : /^([A-Z]\w*)$/.exec(cleaned)?.[1]
        if (name) reExported.push(name)
      }
    }
    const names = [...new Set([...reExported, ...direct])]
    return names.length > 0 ? names : undefined
  } catch (_error) {
    // Non-fatal orientation helper: omit contract exports if unreadable.
    return undefined
  }
}

/** Compact a normalized type string without losing nullability, optionality, or generic params. */
function compactTypeText(
  rawType: string,
  localAliases: ReadonlyMap<string, string>,
  compactSpacing: boolean,
): string {
  let typeText = rawType.replace(/\s+/g, ' ').trim()
  const expanded = localAliases.get(typeText)
  if (expanded) typeText = expanded
  typeText = typeText.replace(
    /Parameters<ReturnType<typeof \w+>\[['"](?:create|update)['"]\]>\[\d+\]/g,
    'Record<string,unknown>',
  )
  typeText = typeText.replace(/ReturnType<typeof\s+useQuery<(.+)>>/, 'Query<$1>')
  if (compactSpacing) {
    typeText = typeText
      .replace(/\s*\|\s*/g, '|')
      .replace(/\s*&\s*/g, '&')
      .replace(/,\s+/g, ',')
      .replace(/:\s+/g, ':')
  }
  return typeText
}

/** Extract exported symbols and accurate callable signatures from a TS resource module using the TypeScript AST. */
function extractResourceItemsWithTs(
  tsMod: typeof ts,
  fileName: string,
  src: string,
  sharedSet: ReadonlySet<string>,
): string[] {
  const sf = tsMod.createSourceFile(
    fileName,
    src,
    tsMod.ScriptTarget.Latest,
    true,
    tsMod.ScriptKind.TS,
  )
  const hasExportModifier = (node: ts.Node): boolean =>
    tsMod.canHaveModifiers(node) &&
    Boolean(tsMod.getModifiers(node)?.some((m) => m.kind === tsMod.SyntaxKind.ExportKeyword))

  // Record unexported local type aliases (e.g. `type IdParam = string | null | undefined`) so
  // signatures referencing them stay self-contained without distorting requiredness or nullability.
  const localAliases = new Map<string, string>()
  for (const stmt of sf.statements) {
    if (tsMod.isTypeAliasDeclaration(stmt) && !hasExportModifier(stmt)) {
      localAliases.set(stmt.name.text, stmt.type.getText(sf).replace(/\s+/g, ' ').trim())
    }
  }

  const items: string[] = []
  for (const stmt of sf.statements) {
    if (
      tsMod.isExportDeclaration(stmt) &&
      stmt.exportClause &&
      tsMod.isNamedExports(stmt.exportClause)
    ) {
      for (const el of stmt.exportClause.elements) {
        const sym = el.name.text
        if (!sharedSet.has(sym)) items.push(sym)
      }
      continue
    }
    if (!hasExportModifier(stmt)) continue
    if (tsMod.isInterfaceDeclaration(stmt) || tsMod.isTypeAliasDeclaration(stmt)) {
      const sym = stmt.name.text
      if (sym !== 'QueryParams' && sym !== 'IdParam' && !sharedSet.has(sym)) items.push(sym)
      continue
    }
    if (tsMod.isVariableStatement(stmt)) {
      for (const decl of stmt.declarationList.declarations) {
        if (tsMod.isIdentifier(decl.name)) items.push(decl.name.text)
      }
      continue
    }
    if (tsMod.isFunctionDeclaration(stmt) && stmt.name) {
      const fnName = stmt.name.text
      const typeParams = stmt.typeParameters?.length
        ? `<${stmt.typeParameters
            .map((tp) =>
              tp
                .getText(sf)
                .replace(/\s+/g, ' ')
                .replace(/\s*=\s*/g, '=')
                .trim(),
            )
            .join(',')}>`
        : ''
      const multiParam = stmt.parameters.length > 1
      const params = stmt.parameters
        .map((param) => {
          const rest = param.dotDotDotToken ? '...' : ''
          const name = param.name.getText(sf)
          // Preserve exact TypeScript optionality: ONLY `?` or a default initializer makes a
          // parameter optional. Required nullable arguments (`id: string | null`) stay required.
          const isOptional = Boolean(param.questionToken || param.initializer)
          const opt = isOptional ? '?' : ''
          if (!param.type) return `${rest}${name}${opt}`
          const typeText = compactTypeText(param.type.getText(sf), localAliases, multiParam)
          const sep = multiParam ? ':' : ': '
          return `${rest}${name}${opt}${sep}${typeText}`
        })
        .join(multiParam ? ',' : ', ')
      const retText = stmt.type
        ? compactTypeText(stmt.type.getText(sf), localAliases, true)
        : inferResourceReturnTypeFromBody(tsMod, sf, stmt, localAliases)
      if (!typeParams && !params && !retText) {
        items.push(fnName)
      } else {
        items.push(`${fnName}${typeParams}(${params})${retText ? `: ${retText}` : ''}`)
      }
    }
  }
  return [...new Set(items)]
}

/**
 * Infer a compact return type (`Query<T>` or `Promise<T>`) when a generated UI resource hook or
 * mutation in `app/src/resources/*.ts` omits an explicit return annotation but returns a typed
 * `useQuery<T>(...)` / `useResource*<T>(...)` / HTTP `get|post|put|patch|del<T>(...)` call.
 */
function inferResourceReturnTypeFromBody(
  tsMod: typeof ts,
  sf: ts.SourceFile,
  stmt: ts.FunctionDeclaration,
  localAliases: ReadonlyMap<string, string>,
): string | undefined {
  if (!stmt.body) return undefined
  const isAsync = Boolean(
    tsMod.canHaveModifiers(stmt) &&
    tsMod.getModifiers(stmt)?.some((m) => m.kind === tsMod.SyntaxKind.AsyncKeyword),
  )
  const queryCalleeRe = /^(?:useQuery|useResourceList|useResourceDetail|useResourcePage)$/
  const httpCalleeRe = /^(?:get|post|put|patch|del|delete|request)$/
  let inferred: string | undefined
  const visit = (node: ts.Node): void => {
    if (inferred) return
    if (tsMod.isReturnStatement(node) && node.expression) {
      let expr: ts.Expression = node.expression
      while (tsMod.isAwaitExpression(expr)) expr = expr.expression
      if (tsMod.isCallExpression(expr) && expr.typeArguments?.length) {
        const callee = tsMod.isIdentifier(expr.expression)
          ? expr.expression.text
          : tsMod.isPropertyAccessExpression(expr.expression)
            ? expr.expression.name.text
            : undefined
        const typeArg = compactTypeText(expr.typeArguments[0]!.getText(sf), localAliases, true)
        if (callee && queryCalleeRe.test(callee)) {
          inferred = `Query<${typeArg}>`
          return
        }
        if (callee && httpCalleeRe.test(callee)) {
          inferred = isAsync ? `Promise<${typeArg}>` : `Promise<${typeArg}>`
          return
        }
      }
    }
    if (!tsMod.isFunctionLike(node) || node === stmt) {
      tsMod.forEachChild(node, visit)
    }
  }
  visit(stmt.body)
  return inferred
}

/**
 * Extract the query-cache invalidation key prefix from a generated `app/src/resources/*.ts` module
 * (from `createQueryResource({ name: ... })` or explicit `getQueryClient().invalidate([...])`).
 */
function extractResourceCacheInvalidationPrefix(src: string): string | undefined {
  const resourceMatch =
    /\bcreate(?:Query)?Resource(?:<[^({]+>)?\s*\(\s*\{[\s\S]{0,400}?\bname\s*:\s*(['"`])([^'"`]+)\1/.exec(
      src,
    )
  if (resourceMatch?.[2]) {
    const normalized = resourceMatch[2]
      .replace(/\$\{\s*encodeURIComponent\(\s*([A-Za-z_$][\w$]*)\s*\)\s*\}/g, '<$1>')
      .replace(/\$\{\s*([A-Za-z_$][\w$]*)\s*\}/g, '<$1>')
      .trim()
    if (normalized) return `invalidate(['${normalized}'])`
  }
  const explicitMatch = /\bgetQueryClient\(\)\.invalidate\(\s*\[\s*(['"`])([^'"`]+)\1/.exec(src)
  if (explicitMatch?.[2]) {
    const normalized = explicitMatch[2].replace(/\$\{\s*([A-Za-z_$][\w$]*)\s*\}/g, '<$1>').trim()
    if (normalized) return `invalidate(['${normalized}'])`
  }
  return undefined
}

/** Extract exported hooks, mutations (with exact TS signatures when annotated), cache invalidation prefix, and record types from generated app/src/resources/*.ts clients. */
function extractAppResources(
  resourcesDir: string | undefined,
  contractExports?: readonly string[],
): Record<string, string[]> | undefined {
  if (!resourcesDir || !existsSync(resourcesDir)) return undefined
  const files = listFiles(resourcesDir, '.ts')?.filter((f) => !f.startsWith('_'))
  if (!files || files.length === 0) return undefined
  const sharedSet = new Set(contractExports ?? [])
  const tsMod = loadTypeScript(resourcesDir)
  const out: Record<string, string[]> = {}
  for (const file of files) {
    try {
      const src = readFileSync(join(resourcesDir, file), 'utf8')
      let items: string[]
      if (tsMod) {
        items = extractResourceItemsWithTs(tsMod, file, src, sharedSet)
      } else {
        items = []
        for (const m of src.matchAll(
          /^export\s+(?:async\s+)?(?:function|const|interface|type)\s+([A-Za-z_$][A-Za-z0-9_$]*)/gm,
        )) {
          const sym = m[1]
          if (sym && sym !== 'QueryParams' && sym !== 'IdParam' && !sharedSet.has(sym)) {
            items.push(sym)
          }
        }
        items = [...new Set(items)]
      }
      const cachePrefix = extractResourceCacheInvalidationPrefix(src)
      if (cachePrefix && items.length > 0 && !items.includes(cachePrefix)) {
        items.push(cachePrefix)
      }
      if (items.length > 0) out[file] = items
    } catch (_error) {
      // Non-fatal orientation helper: skip unreadable resource file.
    }
  }
  return Object.keys(out).length > 0 ? out : undefined
}

/** Shape of a registry responseRecord entry. */
interface RegistryResponseRecord {
  name: string
  fields: Array<{ name: string; type: string; optional?: boolean }>
}

/** Shape of a registry route entry. */
interface RegistryRouteEntry {
  method: string
  path: string
  handler?: string
  optional?: string
}

/** Subset of registry package metadata read by compactScaffoldResult. */
interface RegistryPackageMeta {
  stack?: 'api' | 'app' | 'tooling'
  type?: string
  category?: string
  label?: string
  description?: string
  framework?: string
  runtimeDependencies?: readonly string[]
  alwaysInclude?: boolean
  replacedBy?: string
  selection?: string
  intentHints?: readonly string[]
  exports?: readonly string[]
  implements?: string
  supersedes?: readonly string[]
  routes?: RegistryRouteEntry[]
  responseRecord?: RegistryResponseRecord
  expressRouter?: string
  quickStart?: string
  routerDefaults?: Record<string, string | boolean | number>
  declarations?: Record<string, string>
  decisionGuide?: {
    configuration?: readonly string[]
  }
}

/** One detected overlap where an installed/selected package supersedes another selected package. */
export interface SupersededPackageOverlap {
  package: string
  supersedes: string[]
  removeCommand: string
}

/**
 * Surface registry `supersedes` overlap hints for a selected/installed package set without
 * blocking or stripping explicit requests.
 */
export function findSupersededPackageOverlaps(
  packages: Iterable<string>,
  catalog: Readonly<RegistryCatalog>,
): SupersededPackageOverlap[] {
  const present = new Set(packages)
  const overlaps: SupersededPackageOverlap[] = []
  for (const pkg of [...present].sort()) {
    const declaredSupersedes = catalog[pkg]?.supersedes
    if (!Array.isArray(declaredSupersedes) || declaredSupersedes.length === 0) continue
    const overlapped = declaredSupersedes.filter((other) => other !== pkg && present.has(other))
    if (overlapped.length === 0) continue
    const sorted = [...new Set(overlapped)].sort()
    overlaps.push({
      package: pkg,
      supersedes: sorted,
      removeCommand: `${CLI_COMMAND} remove ${sorted.join(' ')}`,
    })
  }
  return overlaps
}

/** Subset of registry `appFrameworks` metadata read by compactScaffoldResult. */
interface RegistryAppFrameworkMeta extends AppFrameworkInstalls {
  sharedCodeDir?: string
  templateRequires?: readonly string[]
  bundler?: string
}

const STATIC_UI_DISCOVERY_LOOKUP =
  'search_packages({ query: "<interaction>", stack: "app", framework: "none" })'

const STATIC_BASE_APP_PLUMBING = new Set([
  '@molecule/app-bond',
  '@molecule/app-bonds-default',
  '@molecule/app-config',
  '@molecule/app-device',
  '@molecule/app-e2e',
  '@molecule/app-e2e-fixtures-default',
  '@molecule/app-fonts',
  '@molecule/app-i18n',
  '@molecule/app-i18n-default',
  '@molecule/app-icons',
  '@molecule/app-locales-legal-default',
  '@molecule/app-logger',
  '@molecule/app-logger-console',
  '@molecule/app-markdown',
  '@molecule/app-markdown-marked',
  '@molecule/app-platform',
  '@molecule/app-pwa-default',
  '@molecule/app-service-worker-default',
  '@molecule/app-storage',
  '@molecule/app-storage-localstorage',
  '@molecule/app-styling',
  '@molecule/app-styling-tailwind',
  '@molecule/app-theme',
  '@molecule/app-theme-css-variables',
  '@molecule/app-ui',
  '@molecule/app-ui-tailwind',
  '@molecule/app-utilities',
  '@molecule/app-version',
  '@molecule/app-vite-config-default',
  '@molecule/app-window',
])

const FRAMEWORK_SUFFIX_RE = /-(?:react|vue|svelte|solid|angular|preact|react-native)$/

function cleanShortPurpose(meta: RegistryPackageMeta | undefined, maxLen = 44): string {
  const raw = (meta?.label || meta?.description || '')
    .replace(/\s*\u2014\s*/g, ': ')
    .replace(/\u2014/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
  if (!raw) return ''
  const firstClause = raw.split(/[.;(]/)[0]?.trim() || raw
  if (firstClause.length <= maxLen) return firstClause
  return `${firstClause.slice(0, maxLen - 3).trimEnd()}...`
}

function isStaticFrameworkFreeAppUiCandidate(
  pkg: string,
  meta: RegistryPackageMeta | undefined,
  appFrameworks: Readonly<RegistryAppFrameworks>,
): boolean {
  if (!pkg.startsWith('@molecule/app-')) return false
  if (STATIC_BASE_APP_PLUMBING.has(pkg)) return false
  if (
    pkg.includes('-locales-') ||
    pkg.includes('-e2e-') ||
    pkg.includes('-testing-') ||
    pkg.includes('-vite-config-') ||
    pkg.includes('-bonds-default')
  ) {
    return false
  }
  if (meta) {
    if (
      !isOfferedPackage({
        stack: meta.stack ?? 'app',
        replacedBy: meta.replacedBy,
        selection: meta.selection,
      })
    ) {
      return false
    }
    const fw = packageFramework(
      {
        stack: meta.stack ?? 'app',
        framework: meta.framework,
        runtimeDependencies: meta.runtimeDependencies,
        alwaysInclude: meta.alwaysInclude,
      },
      appFrameworks as Record<string, AppFrameworkInstalls>,
    )
    return fw === undefined
  }
  return !FRAMEWORK_SUFFIX_RE.test(pkg)
}

/**
 * Build a concrete, compact framework-free `@molecule/app-*` UI discovery hint for static sites.
 * Shows installed framework-free matches first (capped at 2). Never infers intent from
 * `project_name` and never unsolicitedly installs packages; suggests up to 2 total names/purposes
 * only when an explicit `intent` string is supplied alongside the scaffold result.
 */
function buildStaticUiDiscoveryNote(
  effectivePkgs: ReadonlySet<string>,
  catalog: RegistryCatalog,
  searchCatalog: RegistryCatalog,
  appFrameworks: Readonly<RegistryAppFrameworks>,
  explicitIntent: string | undefined,
): { full: string; compact: string } {
  const implementedCores = new Set<string>()
  for (const pkg of effectivePkgs) {
    const target = catalog[pkg]?.implements
    if (target) implementedCores.add(target)
  }

  const installed: Array<{ name: string; purpose: string }> = []
  for (const pkg of [...effectivePkgs].sort()) {
    if (installed.length >= 2) break
    if (implementedCores.has(pkg)) continue
    const meta = catalog[pkg]
    if (!isStaticFrameworkFreeAppUiCandidate(pkg, meta, appFrameworks)) continue
    installed.push({ name: pkg, purpose: cleanShortPurpose(meta) })
  }

  const suggested: Array<{ name: string; purpose: string }> = []
  const remainingSlots = Math.max(0, 2 - installed.length)
  if (remainingSlots > 0 && explicitIntent) {
    const installedNames = new Set(installed.map((i) => i.name))
    const entries: SearchSourceEntry[] = []
    for (const [name, meta] of Object.entries(searchCatalog)) {
      if (installedNames.has(name)) continue
      if (!isStaticFrameworkFreeAppUiCandidate(name, meta, appFrameworks)) continue
      entries.push({
        name,
        stack: meta.stack ?? 'app',
        type: meta.type,
        category: meta.category,
        label: meta.label,
        description: meta.description,
        framework: meta.framework,
        runtimeDependencies: meta.runtimeDependencies,
        replacedBy: meta.replacedBy,
        selection: meta.selection,
        intentHints: meta.intentHints,
        exports: meta.exports,
      })
    }
    const entryByName = new Map(entries.map((entry) => [entry.name, entry]))
    const hits = searchPackages(entries, explicitIntent, {
      stack: 'app',
      framework: 'none',
      appFrameworks: appFrameworks as Record<string, AppFrameworkInstalls>,
      limit: remainingSlots,
    })
    for (const hit of hits.slice(0, remainingSlots)) {
      const sourceEntry = entryByName.get(hit.name)
      // Only suggest an optional uninstalled UI package when explicit intent carries a strong
      // direct capability/phrase match (>= 65), never on weak incidental token overlap.
      if (!sourceEntry || scoreSearchEntry(sourceEntry, explicitIntent) < 65) continue
      suggested.push({
        name: hit.name,
        purpose: cleanShortPurpose(
          searchCatalog[hit.name] ?? { label: hit.label, description: hit.description },
        ),
      })
    }
  }

  const formatEntry = (item: { name: string; purpose: string }): string =>
    item.purpose ? `${item.name} (${item.purpose})` : item.name

  const parts: string[] = []
  if (installed.length > 0) {
    parts.push(`Installed: ${installed.map(formatEntry).join(', ')}.`)
  }
  if (suggested.length > 0) {
    parts.push(`Options (not installed): ${suggested.map(formatEntry).join(', ')}.`)
  }
  const lookupText =
    installed.length > 0
      ? `More HTML/CSS UI: ${STATIC_UI_DISCOVERY_LOOKUP}.`
      : `For interactive HTML/CSS UI, call ${STATIC_UI_DISCOVERY_LOOKUP}.`
  parts.push(lookupText)

  const compactParts: string[] = []
  if (installed.length > 0) {
    compactParts.push(`Installed: ${installed.map(formatEntry).join(', ')}.`)
  }
  compactParts.push(`HTML/CSS UI: ${STATIC_UI_DISCOVERY_LOOKUP}.`)
  return {
    full: parts.join(' '),
    compact: compactParts.join(' '),
  }
}

const TRACKED_SCAFFOLD_TEST_HELPERS = [
  'signupAuthenticatedUser',
  'signupUser',
  'createClient',
  'assertLogoutRevokes',
  'restart',
  'resetRateLimits',
  'cleanup',
] as const

const TEST_API_BUILTIN_PROPS = new Set([
  'app',
  'dbPath',
  'baseUrl',
  'url',
  'server',
  'get',
  'post',
  'put',
  'patch',
  'delete',
  'head',
  'options',
  'request',
  'fetch',
  'getCookies',
  'clearCookies',
  'setCookie',
  'setHeader',
  'clearHeaders',
])

interface ExtractedTestServerInfo {
  present: boolean
  /** True when inspected from non-empty TypeScript source; false for 0-byte test stubs. */
  verified: boolean
  hasStartTestApi: boolean
  helpers: string[]
  /** Additional custom helper method signatures declared on `TestApiHandle` or returned by `startTestApi`. */
  customHelpers: string[]
  /** True when `TestResponse` shape is referenced in `testServer.ts`. */
  usesTestResponse: boolean
}

function formatCompactParamList(
  sf: ts.SourceFile,
  params: readonly ts.ParameterDeclaration[],
): string {
  return params
    .map((param) => {
      const rest = param.dotDotDotToken ? '...' : ''
      const name = param.name.getText(sf)
      const opt = param.questionToken || param.initializer ? '?' : ''
      return `${rest}${name}${opt}`
    })
    .join(',')
}

/**
 * Inspect `api/src/test-utils/testServer.ts` (when present) to verify `startTestApi`,
 * which tracked helper methods (`signupUser`, `createClient`, `assertLogoutRevokes`, `restart`,
 * `resetRateLimits`, `cleanup`) actually exist in source, and any custom helper signatures.
 */
function extractTestServerHelpers(
  testServerPath: string | undefined,
  tsMod: typeof ts | null,
): ExtractedTestServerInfo | null {
  if (!testServerPath || !existsSync(testServerPath)) return null
  let src: string
  try {
    src = readFileSync(testServerPath, 'utf8')
  } catch (_error) {
    return null
  }
  if (!src.trim()) {
    return {
      present: true,
      verified: false,
      hasStartTestApi: true,
      helpers: [...TRACKED_SCAFFOLD_TEST_HELPERS],
      customHelpers: [],
      usesTestResponse: true,
    }
  }
  const found = new Set<string>()
  const customSignatures = new Map<string, string>()
  const usesTestResponse = /\bTestResponse\b/.test(src)
  let hasStartTestApi = false
  if (tsMod) {
    const sf = tsMod.createSourceFile(
      'testServer.ts',
      src,
      tsMod.ScriptTarget.Latest,
      true,
      tsMod.ScriptKind.TS,
    )
    const hasExport = (node: ts.Node): boolean =>
      tsMod.canHaveModifiers(node) &&
      Boolean(tsMod.getModifiers(node)?.some((m) => m.kind === tsMod.SyntaxKind.ExportKeyword))
    const propName = (name: ts.PropertyName): string | undefined =>
      tsMod.isIdentifier(name) || tsMod.isStringLiteral(name) || tsMod.isNumericLiteral(name)
        ? name.text
        : undefined
    const record = (
      name: string | undefined,
      params?: readonly ts.ParameterDeclaration[],
    ): void => {
      if (!name) return
      if ((TRACKED_SCAFFOLD_TEST_HELPERS as readonly string[]).includes(name)) {
        found.add(name)
        return
      }
      if (TEST_API_BUILTIN_PROPS.has(name) || name.startsWith('_')) return
      if (!customSignatures.has(name)) {
        const sig = params ? `${name}(${formatCompactParamList(sf, params)})` : `${name}()`
        customSignatures.set(name, sig)
      }
    }
    const scanReturnedObjects = (body: ts.Node): void => {
      const objectVars = new Map<string, ts.ObjectLiteralExpression>()
      const returned: ts.ObjectLiteralExpression[] = []
      const walk = (node: ts.Node): void => {
        if (
          tsMod.isVariableDeclaration(node) &&
          tsMod.isIdentifier(node.name) &&
          node.initializer
        ) {
          const init = unwrapTsExpr(node.initializer, tsMod)
          if (tsMod.isObjectLiteralExpression(init)) objectVars.set(node.name.text, init)
        }
        if (tsMod.isReturnStatement(node) && node.expression) {
          const ret = unwrapTsExpr(node.expression, tsMod)
          if (tsMod.isObjectLiteralExpression(ret)) returned.push(ret)
          else if (tsMod.isIdentifier(ret) && objectVars.has(ret.text)) {
            returned.push(objectVars.get(ret.text)!)
          }
        }
        if (
          node !== body &&
          (tsMod.isFunctionDeclaration(node) ||
            tsMod.isFunctionExpression(node) ||
            tsMod.isArrowFunction(node) ||
            tsMod.isMethodDeclaration(node))
        ) {
          return
        }
        tsMod.forEachChild(node, walk)
      }
      walk(body)
      for (const obj of returned) {
        for (const prop of obj.properties) {
          if (tsMod.isMethodDeclaration(prop)) {
            record(propName(prop.name), prop.parameters)
          } else if (tsMod.isPropertyAssignment(prop)) {
            const init = unwrapTsExpr(prop.initializer, tsMod)
            if (tsMod.isArrowFunction(init) || tsMod.isFunctionExpression(init)) {
              record(propName(prop.name), init.parameters)
            } else {
              const pName = propName(prop.name)
              if (pName && (TRACKED_SCAFFOLD_TEST_HELPERS as readonly string[]).includes(pName)) {
                record(pName)
              }
            }
          } else if (tsMod.isShorthandPropertyAssignment(prop)) {
            const pName = prop.name.text
            if ((TRACKED_SCAFFOLD_TEST_HELPERS as readonly string[]).includes(pName)) {
              record(pName)
            }
          }
        }
      }
    }
    for (const stmt of sf.statements) {
      if (
        tsMod.isExportDeclaration(stmt) &&
        stmt.exportClause &&
        tsMod.isNamedExports(stmt.exportClause)
      ) {
        if (stmt.exportClause.elements.some((el) => el.name.text === 'startTestApi')) {
          hasStartTestApi = true
        }
      } else if (tsMod.isFunctionDeclaration(stmt) && stmt.name?.text === 'startTestApi') {
        if (hasExport(stmt)) hasStartTestApi = true
        if (stmt.body) scanReturnedObjects(stmt.body)
      } else if (tsMod.isVariableStatement(stmt) && hasExport(stmt)) {
        for (const decl of stmt.declarationList.declarations) {
          if (tsMod.isIdentifier(decl.name) && decl.name.text === 'startTestApi') {
            hasStartTestApi = true
            if (decl.initializer) {
              const init = unwrapTsExpr(decl.initializer, tsMod)
              if (tsMod.isArrowFunction(init) || tsMod.isFunctionExpression(init)) {
                scanReturnedObjects(init.body)
              }
            }
          }
        }
      } else if (tsMod.isInterfaceDeclaration(stmt) && stmt.name.text === 'TestApiHandle') {
        for (const member of stmt.members) {
          if (!member.name) continue
          const mName = propName(member.name)
          if (tsMod.isMethodSignature(member)) {
            record(mName, member.parameters)
          } else if (tsMod.isPropertySignature(member)) {
            if (member.type && tsMod.isFunctionTypeNode(member.type)) {
              record(mName, member.type.parameters)
            } else if (
              mName &&
              (TRACKED_SCAFFOLD_TEST_HELPERS as readonly string[]).includes(mName)
            ) {
              record(mName)
            }
          }
        }
      }
    }
  } else {
    hasStartTestApi = /\bexport\s+(?:async\s+)?(?:function|const)\s+startTestApi\b/.test(src)
    for (const helper of TRACKED_SCAFFOLD_TEST_HELPERS) {
      if (new RegExp(`\\b${helper}\\s*(?:\\(|:)`).test(src)) found.add(helper)
    }
  }
  return {
    present: true,
    verified: true,
    hasStartTestApi,
    helpers: hasStartTestApi ? TRACKED_SCAFFOLD_TEST_HELPERS.filter((name) => found.has(name)) : [],
    customHelpers: hasStartTestApi ? [...customSignatures.values()].slice(0, 6) : [],
    usesTestResponse,
  }
}

const TRACKED_RENDER_APP_HELPERS = [
  'renderRoute',
  'renderApp',
  'waitForCondition',
  'createTestSession',
  'jsonResponse',
  'mockFetch',
  'cleanupMountedApps',
  'clearQueryCache',
] as const

/** Inspect `app/src/test-utils/renderApp.tsx` (when present) for tracked & custom exported test helpers and auto-init behavior. */
function extractRenderAppHelpers(
  appRoot: string | undefined,
  tsMod: typeof ts | null,
): {
  present: boolean
  helpers: string[]
  customHelpers: string[]
  autoSetupProviders: boolean
  autoClearQueryCache: boolean
  autoResetAuthOnUnmount: boolean
} | null {
  if (!appRoot) return null
  const candidates = [
    join(appRoot, 'src', 'test-utils', 'renderApp.tsx'),
    join(appRoot, 'src', 'test-utils', 'renderApp.ts'),
  ]
  const filePath = candidates.find((p) => existsSync(p))
  if (!filePath) return null
  let src: string
  try {
    src = readFileSync(filePath, 'utf8')
  } catch (_error) {
    return null
  }
  if (!src.trim()) {
    return {
      present: true,
      helpers: [...TRACKED_RENDER_APP_HELPERS],
      customHelpers: [],
      autoSetupProviders: true,
      autoClearQueryCache: true,
      autoResetAuthOnUnmount: true,
    }
  }
  const found = new Set<string>()
  const custom: string[] = []
  const autoSetupProviders = /\bensureProviders\s*\(|\bsetupProviders\s*\(/.test(src)
  const autoClearQueryCache = /\bclearQueryCache\s*\(/.test(src)
  const autoResetAuthOnUnmount = /\bresetLocalAuthSession\s*\(/.test(src)
  if (tsMod) {
    const sf = tsMod.createSourceFile(
      'renderApp.tsx',
      src,
      tsMod.ScriptTarget.Latest,
      true,
      tsMod.ScriptKind.TSX,
    )
    const hasExport = (node: ts.Node): boolean =>
      tsMod.canHaveModifiers(node) &&
      Boolean(tsMod.getModifiers(node)?.some((m) => m.kind === tsMod.SyntaxKind.ExportKeyword))
    for (const stmt of sf.statements) {
      if (!hasExport(stmt)) continue
      if (tsMod.isFunctionDeclaration(stmt) && stmt.name) {
        const name = stmt.name.text
        if ((TRACKED_RENDER_APP_HELPERS as readonly string[]).includes(name)) found.add(name)
        else if (!name.startsWith('_')) {
          custom.push(`${name}(${formatCompactParamList(sf, stmt.parameters)})`)
        }
      } else if (tsMod.isVariableStatement(stmt)) {
        for (const decl of stmt.declarationList.declarations) {
          if (!tsMod.isIdentifier(decl.name)) continue
          const name = decl.name.text
          if ((TRACKED_RENDER_APP_HELPERS as readonly string[]).includes(name)) found.add(name)
          else if (decl.initializer && !name.startsWith('_')) {
            const init = unwrapTsExpr(decl.initializer, tsMod)
            if (tsMod.isArrowFunction(init) || tsMod.isFunctionExpression(init)) {
              custom.push(`${name}(${formatCompactParamList(sf, init.parameters)})`)
            }
          }
        }
      }
    }
  } else {
    for (const helper of TRACKED_RENDER_APP_HELPERS) {
      if (new RegExp(`\\bexport\\s+(?:async\\s+)?(?:function|const)\\s+${helper}\\b`).test(src)) {
        found.add(helper)
      }
    }
  }
  return {
    present: true,
    helpers: TRACKED_RENDER_APP_HELPERS.filter((h) => found.has(h)),
    customHelpers: custom.slice(0, 6),
    autoSetupProviders,
    autoClearQueryCache,
    autoResetAuthOnUnmount,
  }
}

const AUTH_I18N_ENGLISH_LABELS: Record<string, string> = {
  'auth.login.email': 'Email',
  'auth.login.password': 'Password',
  'auth.login.logIn': 'Log in',
  'auth.login.twoFactor': 'Two-Factor Token (If enabled)',
  'auth.signup.email': 'Email (Required)',
  'auth.signup.password': 'Password (Required)',
  'auth.signup.name': 'Name (optional)',
  'auth.signup.signUp': 'Sign up',
}

/**
 * Derive exact input IDs, accessible labels, submit button label, and redirect helper
 * from `app/src/pages/Login.tsx` or `Signup.tsx` so agents and E2E tests never guess
 * labels like `"Password"` instead of `"Password (Required)"` or bulk-`cat` starter pages.
 */
function extractAuthPageContract(filePath: string, kind: 'login' | 'signup'): string {
  const defaultSummary =
    kind === 'login'
      ? 'Login: #login-email "Email", #login-password "Password", submit "Log in"; redirects via getSafeRedirectFrom'
      : 'Signup: #signup-email "Email (Required)", #signup-password "Password (Required)", #signup-name "Name (optional)", submit "Sign up"; redirects via getSafeRedirectFrom'
  if (!existsSync(filePath)) return defaultSummary
  let src: string
  try {
    src = readFileSync(filePath, 'utf8')
  } catch (_error) {
    return defaultSummary
  }
  if (!src.trim()) return defaultSummary

  const resolveLabelExpr = (expr: string): string | undefined => {
    const keyMatch = /t\(\s*['"]([^'"]+)['"]/.exec(expr)
    if (keyMatch?.[1]) {
      const mapped = AUTH_I18N_ENGLISH_LABELS[keyMatch[1]]
      if (mapped) return mapped
      const defMatch = /defaultValue\s*:\s*['"]([^'"]+)['"]/.exec(expr)
      if (defMatch?.[1]) return defMatch[1]
    }
    const litMatch = /^['"]([^'"]+)['"]$/.exec(expr.trim())
    return litMatch?.[1]
  }

  const fields: string[] = []
  const inputRe = /<(?:FloatingInput|Input|input)\b([\s\S]*?)\/>/g
  for (const m of src.matchAll(inputRe)) {
    const attrs = m[1] ?? ''
    const idMatch = /\bid\s*=\s*['"]([^'"]+)['"]/.exec(attrs)
    if (!idMatch?.[1]) continue
    const id = idMatch[1]
    const labelProp = /\b(?:label|placeholder)\s*=\s*(?:\{([^}]+)\}|(['"][^'"]+['"]))/.exec(attrs)
    const resolvedLabel = labelProp
      ? resolveLabelExpr(labelProp[1] ?? labelProp[2] ?? '')
      : undefined
    const nameMatch = /\bname\s*=\s*['"]([^'"]+)['"]/.exec(attrs)
    const label = resolvedLabel ?? nameMatch?.[1]
    fields.push(label ? `#${id} "${label}"` : `#${id}`)
  }
  if (fields.length === 0) return defaultSummary

  let submitLabel: string | undefined
  const submitMatch =
    /<(?:Button|button)\b[^>]*\btype\s*=\s*['"]submit['"][^>]*>([\s\S]*?)<\/(?:Button|button)>/.exec(
      src,
    )
  if (submitMatch?.[1]) {
    const body = submitMatch[1]
    const keyMatches = [...body.matchAll(/t\(\s*['"]([^'"]+)['"]/g)].map((k) => k[1]!)
    for (const k of keyMatches.reverse()) {
      if (AUTH_I18N_ENGLISH_LABELS[k]) {
        submitLabel = AUTH_I18N_ENGLISH_LABELS[k]
        break
      }
    }
    if (!submitLabel) {
      const plain = body
        .replace(/<[^>]+>/g, '')
        .replace(/\{[^}]*\}/g, '')
        .trim()
      if (plain) submitLabel = plain
    }
  }
  const fallbackSubmit = kind === 'login' ? 'Log in' : 'Sign up'
  const usesSafeRedirect = /\bgetSafeRedirectFrom\b/.test(src)
  const heading = kind === 'login' ? 'Login' : 'Signup'
  const redirectSuffix = usesSafeRedirect ? '; redirects via getSafeRedirectFrom' : ''
  return `${heading}: ${fields.join(', ')}, submit "${submitLabel ?? fallbackSubmit}"${redirectSuffix}`
}

/**
 * Inspect `app/src/theme.css` (stripping comments first so header examples never false-positive)
 * to surface exact CSS custom properties and whether a dark-mode selector is currently active.
 */
function extractThemeCssContract(appRoot: string | undefined, appPrefix: string): string {
  const relPath = `${appPrefix}src/theme.css`
  if (!appRoot) return "theme.css vars([data-mol-mode='dark'])"
  const absPath = join(appRoot, 'src', 'theme.css')
  if (!existsSync(absPath)) return "theme.css vars([data-mol-mode='dark'])"
  try {
    const stripped = readFileSync(absPath, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    const hasDarkSelector =
      /\[data-mol-mode\s*=\s*['"]dark['"]\]|\[data-theme\s*=\s*['"]dark['"]\]|\.dark(?![\w-])|@media[^{]*prefers-color-scheme\s*:\s*['"]?dark/.test(
        stripped,
      )
    const vars: string[] = []
    for (const m of stripped.matchAll(/(--(?:color|mol|font)-[a-z0-9-]+)\s*:/gi)) {
      const v = m[1]!
      if (!vars.includes(v)) vars.push(v)
      if (vars.length >= 4) break
    }
    const darkState = hasDarkSelector
      ? "[data-mol-mode='dark'] active"
      : "no [data-mol-mode='dark'] active"
    if (vars.length > 0) {
      return `${relPath}(vars:${vars.join(',')};${darkState})`
    }
    return `${relPath}(CSS vars;${darkState})`
  } catch (_error) {
    return `${relPath} vars([data-mol-mode='dark'])`
  }
}

/**
 * Derive exact `Header.tsx` edit contract (`AppHeader`, optional `UserMenu`, `themeToggle`)
 * directly from the generated component on disk when available.
 */
function extractHeaderContract(
  appRoot: string | undefined,
  appPrefix: string,
  hasAppAuthUi: boolean,
): string {
  const headerPath = appRoot ? join(appRoot, 'src', 'components', 'Header.tsx') : undefined
  const hasFile = Boolean(headerPath && existsSync(headerPath))
  let hasUserMenu = hasAppAuthUi
  let themeToggleDisabled = false
  if (hasFile && headerPath) {
    try {
      const src = readFileSync(headerPath, 'utf8')
      if (src.trim()) {
        hasUserMenu = hasAppAuthUi || /\bUserMenu\b/.test(src)
        themeToggleDisabled = /\bthemeToggle\s*=\s*\{\s*null\s*\}/.test(src)
      }
    } catch (_error) {
      // Fall back to capability-derived Header contract.
    }
  }
  const filePrefix = hasFile ? `${appPrefix}src/components/Header.tsx:` : ''
  const tag = hasUserMenu
    ? '<AppHeader appName={APP_NAME} userMenu={<UserMenu />} />'
    : '<AppHeader appName={APP_NAME} />'
  const authOwnershipNote = hasUserMenu ? ';UserMenu owns /login+/signup' : ''
  const toggleNote = themeToggleDisabled
    ? 'themeToggle={null} set'
    : 'themeToggle={null} w/o dark CSS'
  return `${filePrefix}${tag}('@molecule/app-header-react';aria-current,no custom <nav>${authOwnershipNote};${toggleNote}).`
}

const STARTER_PAGE_STEMS = new Set([
  'Home',
  'Login',
  'Signup',
  'AuthCallback',
  'ForgotPassword',
  'ResetPassword',
  'PlanUpdated',
  'Settings',
  'About',
  'NotFound',
])

/**
 * Derive the forward-looking domain-page test coverage requirement matching `check-quality.ts`:
 * `Math.min(domainPages >= 4 ? 3 : 2, domainPages)` custom domain pages must be covered via unit
 * `renderRoute` or Playwright E2E (1 when 1 exists, 2 when 2-3 exist, >=3 once 4+ exist).
 * Always communicates the scaling threshold up front so scaffolds with 0 starter domain pages do
 * not mislead an agent building 4+ domain pages into testing only 2. Never dropped under compaction.
 */
function deriveDomainPageCoverageHint(appRoot: string | undefined, isReact: boolean): string {
  const via = isReact ? 'via unit renderRoute or e2e' : 'via unit or e2e'
  let domainPageCount = 0
  if (appRoot) {
    const pagesDir = join(appRoot, 'src', 'pages')
    if (existsSync(pagesDir)) {
      try {
        for (const name of readdirSync(pagesDir)) {
          if (!/\.(?:tsx|jsx|vue|svelte)$/.test(name) || /\.(?:test|spec)\./.test(name)) continue
          const stem = name.slice(0, name.lastIndexOf('.'))
          if (!STARTER_PAGE_STEMS.has(stem)) domainPageCount += 1
        }
      } catch (_error) {
        // Non-fatal orientation helper.
      }
    }
  }
  if (domainPageCount >= 4) {
    const required = Math.min(3, domainPageCount)
    return `cover >= ${required} of ${domainPageCount} custom domain pages ${via} (1 if 1,2 if 2-3,>=3 if 4+)`
  }
  if (domainPageCount === 1) {
    return `cover custom domain page ${via} (2 if 2-3,>=3 if 4+)`
  }
  if (domainPageCount === 2 || domainPageCount === 3) {
    return `cover >= 2 custom domain pages ${via} (>=3 if 4+)`
  }
  return `cover >= 2 custom domain pages ${via} (>=3 if 4+,1 if 1)`
}

function findTsDeclarationRange(
  src: string,
  fileName: string,
  tsMod: typeof ts | null,
  symbolNames: readonly string[],
): { start: number; end: number; matched?: string } | null {
  if (tsMod) {
    try {
      const sf = tsMod.createSourceFile(
        fileName,
        src,
        tsMod.ScriptTarget.Latest,
        true,
        fileName.endsWith('.tsx') ? tsMod.ScriptKind.TSX : tsMod.ScriptKind.TS,
      )
      for (const wanted of symbolNames) {
        for (const stmt of sf.statements) {
          if (wanted === 'default' && tsMod.isExportAssignment(stmt)) {
            return {
              start: sf.getLineAndCharacterOfPosition(stmt.getStart(sf)).line + 1,
              end: sf.getLineAndCharacterOfPosition(stmt.getEnd()).line + 1,
              matched: 'default',
            }
          }
          if (tsMod.isFunctionDeclaration(stmt) && stmt.name?.text === wanted) {
            return {
              start: sf.getLineAndCharacterOfPosition(stmt.getStart(sf)).line + 1,
              end: sf.getLineAndCharacterOfPosition(stmt.getEnd()).line + 1,
              matched: wanted,
            }
          }
          if (tsMod.isVariableStatement(stmt)) {
            for (const decl of stmt.declarationList.declarations) {
              if (tsMod.isIdentifier(decl.name) && decl.name.text === wanted) {
                return {
                  start: sf.getLineAndCharacterOfPosition(stmt.getStart(sf)).line + 1,
                  end: sf.getLineAndCharacterOfPosition(stmt.getEnd()).line + 1,
                  matched: wanted,
                }
              }
            }
          }
        }
      }
    } catch (_error) {
      // Fall through to line-based fallback below.
    }
  }
  const lines = src.split('\n')
  for (const wanted of symbolNames) {
    const re =
      wanted === 'default'
        ? /^export\s+default\b/
        : new RegExp(`^export\\s+(?:async\\s+)?(?:const|let|function|class)\\s+${wanted}\\b`)
    const startIdx = lines.findIndex((line) => re.test(line))
    if (startIdx !== -1) {
      return { start: startIdx + 1, end: lines.length, matched: wanted }
    }
  }
  return null
}

function findCssEditableRange(src: string): { start: number; end: number; hasRules: boolean } {
  const lines = src.split('\n')
  while (lines.length > 1 && lines[lines.length - 1]!.trim() === '') lines.pop()
  let inComment = false
  let firstRule = -1
  let lastRule = -1
  for (let i = 0; i < lines.length; i += 1) {
    let line = lines[i]!
    if (inComment) {
      const endIdx = line.indexOf('*/')
      if (endIdx === -1) continue
      inComment = false
      line = line.slice(endIdx + 2)
    }
    while (true) {
      const startIdx = line.indexOf('/*')
      if (startIdx === -1) break
      const endIdx = line.indexOf('*/', startIdx + 2)
      if (endIdx === -1) {
        line = line.slice(0, startIdx)
        inComment = true
        break
      }
      line = line.slice(0, startIdx) + line.slice(endIdx + 2)
    }
    if (line.trim().length > 0) {
      if (firstRule === -1) firstRule = i + 1
      lastRule = i + 1
    }
  }
  if (firstRule !== -1) return { start: firstRule, end: lastRule, hasRules: true }
  const total = Math.max(1, lines.length)
  return { start: total, end: total, hasRules: false }
}

/**
 * Derive concise editable boundaries (real export names and 1-based line ranges) from actual
 * generated starter files on disk so agents jump straight to editable regions without full-file reads.
 */
function extractStarterEditBoundaries(options: {
  appRoot?: string
  apiRoot?: string
  staticRoot?: string
  apiPrefix: string
  tsMod: typeof ts | null
}): string[] | undefined {
  const { appRoot, apiRoot, staticRoot, apiPrefix, tsMod } = options
  const entries: string[] = []

  const readLines = (absPath: string): { src: string; totalLines: number } | null => {
    if (!existsSync(absPath)) return null
    try {
      const src = readFileSync(absPath, 'utf8')
      if (!src.trim()) return null
      const lines = src.split('\n')
      while (lines.length > 1 && lines[lines.length - 1]!.trim() === '') lines.pop()
      return { src, totalLines: Math.max(1, lines.length) }
    } catch (_error) {
      return null
    }
  }

  if (staticRoot) {
    const staticSpecs: ReadonlyArray<readonly [string, readonly string[]]> = [
      ['src/site.ts', ['resolveSiteConfig', 'withBase']],
      ['src/render.ts', ['renderLayout', 'renderPostPage']],
      ['src/site-hooks.ts', ['siteHooks', 'defineSiteHooks']],
    ]
    for (const [rel, syms] of staticSpecs) {
      const abs = join(staticRoot, rel)
      const file = readLines(abs)
      if (!file) continue
      const exports = extractExportedSymbols(abs)
      const range = findTsDeclarationRange(file.src, basename(rel), tsMod, [
        ...syms,
        ...exports.slice(0, 1),
      ])
      const rStart = range?.start ?? 1
      const rEnd = range?.end ?? file.totalLines
      const label = range?.matched ?? exports[0] ?? basename(rel, '.ts')
      entries.push(`${rel}:L${rStart}-${rEnd} ${label}`)
    }
    return entries.length > 0 ? entries : undefined
  }

  if (appRoot) {
    const routesPath = join(appRoot, 'src', 'routes.tsx')
    const routesFile = readLines(routesPath)
    if (routesFile) {
      const exports = extractExportedSymbols(routesPath)
      const range = findTsDeclarationRange(routesFile.src, 'routes.tsx', tsMod, [
        'appRoutes',
        ...exports.slice(0, 1),
      ])
      const rStart = range?.start ?? 1
      const rEnd = range?.end ?? routesFile.totalLines
      const label = exports.length > 0 ? exports.slice(0, 2).join(',') : 'appRoutes'
      entries.push(`routes.tsx:L${rStart}-${rEnd} ${label}`)
    } else {
      const appPath = join(appRoot, 'src', 'App.tsx')
      const appFile = readLines(appPath)
      if (appFile) {
        const exports = extractExportedSymbols(appPath)
        const range = findTsDeclarationRange(appFile.src, 'App.tsx', tsMod, ['routes', 'App'])
        const rStart = range?.start ?? 1
        const rEnd = range?.end ?? appFile.totalLines
        const label = range?.matched ?? exports[0] ?? 'routes'
        const extraExports = exports.filter((e) => e !== label).slice(0, 2)
        const expSuffix = extraExports.length > 0 ? `(${extraExports.join(',')})` : ''
        entries.push(`App.tsx:L${rStart}-${rEnd} ${label}${expSuffix}`)
      }
    }

    const navPath = join(appRoot, 'src', 'navigation.ts')
    const navFile = readLines(navPath)
    if (navFile) {
      const exports = extractExportedSymbols(navPath)
      const range = findTsDeclarationRange(navFile.src, 'navigation.ts', tsMod, [
        'getAppNavigation',
        ...exports.slice(0, 1),
      ])
      const rStart = range?.start ?? 1
      const rEnd = range?.end ?? navFile.totalLines
      entries.push(`navigation.ts:L${rStart}-${rEnd} getAppNavigation`)
    } else {
      const headerPath = join(appRoot, 'src', 'components', 'Header.tsx')
      const headerFile = readLines(headerPath)
      if (headerFile) {
        const exports = extractExportedSymbols(headerPath)
        const range = findTsDeclarationRange(headerFile.src, 'Header.tsx', tsMod, [
          'Header',
          ...exports.slice(0, 1),
        ])
        const rStart = range?.start ?? 1
        const rEnd = range?.end ?? headerFile.totalLines
        const label = exports.length > 0 ? exports.slice(0, 2).join(',') : 'Header'
        entries.push(`Header.tsx:L${rStart}-${rEnd} ${label}`)
      }
    }

    const homePath = join(appRoot, 'src', 'pages', 'Home.tsx')
    const homeFile = readLines(homePath)
    if (homeFile) {
      const exports = extractExportedSymbols(homePath)
      const range = findTsDeclarationRange(homeFile.src, 'Home.tsx', tsMod, [
        'Home',
        ...exports.slice(0, 1),
      ])
      const rStart = range?.start ?? 1
      const rEnd = range?.end ?? homeFile.totalLines
      const label = exports.length > 0 ? exports.slice(0, 2).join(',') : 'Home'
      entries.push(`Home.tsx:L${rStart}-${rEnd} ${label}`)
    }

    const themePath = join(appRoot, 'src', 'theme.css')
    const themeFile = readLines(themePath)
    if (themeFile) {
      const cssRange = findCssEditableRange(themeFile.src)
      entries.push(
        cssRange.hasRules
          ? `theme.css:L${cssRange.start}-${cssRange.end} vars`
          : `theme.css:L${cssRange.end}+ vars`,
      )
    }

    const indexCssPath = join(appRoot, 'src', 'index.css')
    const indexCssFile = readLines(indexCssPath)
    if (indexCssFile) {
      const cssRange = findCssEditableRange(indexCssFile.src)
      entries.push(`index.css:L${cssRange.start}-${cssRange.end} @utility`)
    }

    const appColorsPath = join(appRoot, 'src', 'app-colors.d.ts')
    const appColorsFile = readLines(appColorsPath)
    if (appColorsFile) {
      entries.push(`app-colors.d.ts:L${appColorsFile.totalLines} AppColors`)
    }

    const appFontsPath = join(appRoot, 'src', 'app-fonts.d.ts')
    const appFontsFile = readLines(appFontsPath)
    if (appFontsFile) {
      entries.push(`app-fonts.d.ts:L${appFontsFile.totalLines} AppFonts`)
    }

    const appStylesPath = join(appRoot, 'src', 'app-styles.d.ts')
    const appStylesFile = readLines(appStylesPath)
    if (appStylesFile) {
      entries.push(`app-styles.d.ts:L${appStylesFile.totalLines} AppStyles`)
    }
  }

  if (apiRoot) {
    const resourceOptionsPath = join(apiRoot, 'src', 'resource-options.ts')
    const resourceOptionsFile = readLines(resourceOptionsPath)
    if (resourceOptionsFile) {
      const range = findTsDeclarationRange(resourceOptionsFile.src, 'resource-options.ts', tsMod, [
        'resourceOptions',
        'registerResourcePolicies',
      ])
      const rStart = range?.start ?? 1
      const rEnd = range?.end ?? resourceOptionsFile.totalLines
      entries.push(
        `${apiPrefix}src/resource-options.ts:L${rStart}-${rEnd} resourceOptions,registerResourcePolicies`,
      )
    }

    const devSeedPath = join(apiRoot, 'src', 'devSeed.ts')
    const devSeedFile = readLines(devSeedPath)
    if (devSeedFile) {
      const range = findTsDeclarationRange(devSeedFile.src, 'devSeed.ts', tsMod, ['seedDevData'])
      const rStart = range?.start ?? 1
      const rEnd = range?.end ?? devSeedFile.totalLines
      entries.push(`${apiPrefix}src/devSeed.ts:L${rStart}-${rEnd} seedDevData`)
    }

    const handlersPath = join(apiRoot, 'src', 'handlers', 'index.ts')
    const handlersFile = readLines(handlersPath)
    if (handlersFile) {
      const exports = extractExportedSymbols(handlersPath)
      const hasDefault = /^export\s+default\b/m.test(handlersFile.src)
      const lines = handlersFile.src.split('\n')
      let start = 1
      let end = handlersFile.totalLines
      const routerStartIdx = lines.findIndex((l) => /\brouter\b|\bRouter\s*\(/.test(l))
      if (routerStartIdx !== -1) start = routerStartIdx + 1
      const defaultIdx = lines.findIndex((l) => /^export\s+default\b/.test(l))
      if (defaultIdx !== -1) end = defaultIdx + 1
      const label =
        exports.length > 0 ? exports.slice(0, 2).join(',') : hasDefault ? 'default' : 'router'
      entries.push(`${apiPrefix}src/handlers/index.ts:L${start}-${end} ${label}`)
    }

    const contractsPath = join(apiRoot, 'src', 'types', 'contracts.ts')
    const contractsFile = readLines(contractsPath)
    if (contractsFile) {
      const contractNames = extractContractExports(contractsPath) ?? []
      const lines = contractsFile.src.split('\n')
      const firstExportIdx = lines.findIndex((l) => /^export\b/.test(l))
      const start = firstExportIdx !== -1 ? firstExportIdx + 1 : 1
      const end = contractsFile.totalLines
      const label = contractNames.length > 0 ? contractNames.slice(0, 2).join(',') : 'types'
      entries.push(`${apiPrefix}src/types/contracts.ts:L${start}-${end} ${label}`)
    }
  }

  return entries.length > 0 ? entries : undefined
}

/**
 * Derive exact exported brand constants from `app/src/branding.ts` when present.
 */
function extractBrandingContract(
  appRoot: string | undefined,
  appPrefix: string,
): string | undefined {
  if (!appRoot) return undefined
  const absPath = join(appRoot, 'src', 'branding.ts')
  if (!existsSync(absPath)) return undefined
  const fallback = `${appPrefix}src/branding.ts:APP_NAME,LOGO_SIZE,WEBSITE_URL,APP_DESCRIPTION,BRAND_COLOR`
  try {
    const src = readFileSync(absPath, 'utf8')
    if (!src.trim()) return fallback
    const names = [...src.matchAll(/^export\s+const\s+([A-Z][A-Z0-9_]*)\b/gm)].map((m) => m[1]!)
    if (names.length === 0) return fallback
    return `${appPrefix}src/branding.ts:${names.slice(0, 6).join(',')}`
  } catch (_error) {
    return fallback
  }
}

/**
 * Derive exact auth UI behavior (auth states, logout destination, UserMenu exact controls:
 * direct logout button with no dropdown vs settings drawer, guest links, auth-page omission)
 * strictly from actual `AuthGuard.tsx` and `UserMenu.tsx` files on disk.
 */
function extractAuthUiBehaviorNote(appRoot: string | undefined): {
  summary?: string
  userMenuOmitsAuthPaths: boolean
  userMenuMode?: 'direct-logout' | 'drawer'
  userMenuControlDetail?: string
} {
  if (!appRoot) return { userMenuOmitsAuthPaths: false }
  const authGuardPath = join(appRoot, 'src', 'components', 'AuthGuard.tsx')
  const userMenuPath = join(appRoot, 'src', 'components', 'UserMenu.tsx')
  const hasSettingsPanel = existsSync(join(appRoot, 'src', 'components', 'SettingsPanel.tsx'))
  let hasRouteAccess = false
  let userMenuOmitsAuthPaths = false
  let userMenuMode: 'direct-logout' | 'drawer' | undefined
  let userMenuControlDetail: string | undefined
  if (existsSync(authGuardPath)) {
    try {
      const src = readFileSync(authGuardPath, 'utf8')
      hasRouteAccess = /\bRouteAccess\b/.test(src) || /\bAuthGuard\b/.test(src)
    } catch (_error) {
      // Ignore unreadable AuthGuard.tsx.
    }
  }
  if (existsSync(userMenuPath)) {
    try {
      const src = readFileSync(userMenuPath, 'utf8')
      userMenuOmitsAuthPaths =
        /\b(?:isAuthPath|AUTH_PATHS)\b/.test(src) && /\breturn\s+null\b/.test(src)
      const usesDrawer =
        /\bMoleculeUserMenu\b|\bSettingsPanel\b|data-mol-id\s*=\s*['"]user-menu['"]/.test(src) ||
        (src.trim().length === 0 && hasSettingsPanel)
      const hasDirectLogout =
        /data-mol-id\s*=\s*['"]log-out['"]/.test(src) ||
        (!usesDrawer && /\blogout\b/.test(src)) ||
        (src.trim().length === 0 && !hasSettingsPanel)
      if (usesDrawer) {
        userMenuMode = 'drawer'
        userMenuControlDetail = 'drawer button[data-mol-id="user-menu"]+logout,guest /login+/signup'
      } else if (hasDirectLogout) {
        userMenuMode = 'direct-logout'
        userMenuControlDetail =
          'direct button "Log out"[data-mol-id="log-out"][no dropdown],guest /login+/signup'
      }
    } catch (_error) {
      // Ignore unreadable UserMenu.tsx.
    }
  }
  const parts: string[] = []
  if (hasRouteAccess) {
    parts.push(
      'states:loading|authenticated|unauthenticated|unavailable;logout clears session+cache(private->/login,public stays guest)',
    )
  }
  if (userMenuOmitsAuthPaths) {
    parts.push(
      userMenuControlDetail
        ? `UserMenu returns null on /login,/signup(${userMenuControlDetail})`
        : 'UserMenu returns null on /login,/signup(owns guest auth links)',
    )
  } else if (userMenuControlDetail) {
    parts.push(`UserMenu(${userMenuControlDetail})`)
  } else if (existsSync(userMenuPath)) {
    parts.push('UserMenu owns guest /login+/signup')
  }
  return {
    ...(parts.length > 0 ? { summary: parts.join(';') } : {}),
    userMenuOmitsAuthPaths,
    ...(userMenuMode ? { userMenuMode } : {}),
    ...(userMenuControlDetail ? { userMenuControlDetail } : {}),
  }
}

/**
 * Derive exact installed `@molecule/app-query` `useQuery` result shape from `node_modules`
 * when installed (detecting `isLoading` truthfully so callers never assume an absent field).
 */
function extractQueryStateContract(
  effectivePkgs: ReadonlySet<string>,
  searchRoots: readonly (string | undefined)[],
): string | undefined {
  const hasQuery =
    effectivePkgs.has('@molecule/app-query') ||
    effectivePkgs.has('@molecule/app-query-react') ||
    [...effectivePkgs].some((p) => p.startsWith('@molecule/app-query-'))
  if (!hasQuery) return undefined
  let hasIsLoading = false
  for (const root of searchRoots) {
    if (!root) continue
    for (const rel of [
      join('node_modules', '@molecule', 'app-query', 'dist', 'types.d.ts'),
      join('node_modules', '@molecule', 'app-query-react', 'dist', 'useQuery.d.ts'),
    ]) {
      const candidate = join(root, rel)
      if (!existsSync(candidate)) continue
      try {
        const dts = readFileSync(candidate, 'utf8')
        if (/\bisLoading\s*\??\s*:\s*boolean\b/.test(dts)) {
          hasIsLoading = true
          break
        }
      } catch (_error) {
        // Ignore unreadable .d.ts.
      }
    }
    if (hasIsLoading) break
  }
  return hasIsLoading
    ? "useQuery({key,fetch,principal,keepPreviousData?})->{data,error,status:'idle'|'loading'|'success'|'error',isLoading,isFetching,refetch};per-query error+refetch(incl secondary);getQueryClient().invalidate(prefix)"
    : "useQuery({key,fetch,principal,keepPreviousData?})->{data,error,status:'idle'|'loading'|'success'|'error',isFetching,refetch}(no isLoading:status==='idle'|'loading';incl secondary:error+refetch);getQueryClient().invalidate(prefix)"
}

/**
 * Derive the exact local runtime URL contract (vs sandbox URLs) and `VITE_API_URL` behavior
 * from the actual project topology (`ports`, `app/src/config.ts`, `vite.config.ts`).
 */
function extractRuntimeUrlContract(
  hasApi: boolean,
  hasApp: boolean,
  ports: { api?: number; app?: number; worker?: number },
  appRoot: string | undefined,
  hasHealthReady = hasApi,
): string | undefined {
  if (!hasApp && !hasApi) return undefined
  const appPort = ports.app ?? 3000
  const apiPort = ports.api ?? 4000
  let apiBaseExpr = '/api'
  if (appRoot) {
    const cfgPath = join(appRoot, 'src', 'config.ts')
    if (existsSync(cfgPath)) {
      try {
        const src = readFileSync(cfgPath, 'utf8')
        if (/VITE_API_URL/.test(src)) apiBaseExpr = "VITE_API_URL||'/api'"
      } catch (_error) {
        // Ignore unreadable config.ts.
      }
    }
  }
  const readySuffix = hasHealthReady
    ? ';/health/ready 503 at boot:poll/check_project({steps:"smoke"})'
    : ''
  if (hasApi && hasApp) {
    return `local:app http://localhost:${appPort},api http://localhost:${apiPort},API_BASE_URL=${apiBaseExpr}(Vite /api->:${apiPort};unset VITE_API_URL locally or +/api on custom origin;README:local URLs,never sandbox :5173)${readySuffix}`
  }
  if (hasApp) {
    return `local:app http://localhost:${appPort}(README:local URLs,never sandbox :5173)`
  }
  return `local:api http://localhost:${apiPort}/api${readySuffix}`
}

/** Derive compact DTO ownership note ONLY from real `contracts.ts` (and verified `api.d.ts` re-export). */
function extractDtoOwnershipNote(
  apiRoot: string | undefined,
  appRoot: string | undefined,
  apiPrefix: string,
  appPrefix: string,
  contractExports: readonly string[] | undefined,
): string | undefined {
  if (!apiRoot || !contractExports || contractExports.length === 0) return undefined
  const contractsPath = join(apiRoot, 'src', 'types', 'contracts.ts')
  if (!existsSync(contractsPath)) return undefined
  let reexports = false
  if (appRoot) {
    const apiDtsPath = join(appRoot, 'src', 'types', 'api.d.ts')
    if (existsSync(apiDtsPath)) {
      try {
        const dts = readFileSync(apiDtsPath, 'utf8')
        reexports =
          /export\s+(?:type\s+)?(?:\*|\{[^}]+\})\s+from\s+['"][^'"]*contracts(?:\.[cm]?[jt]s)?['"]/.test(
            dts,
          )
      } catch (_error) {
        reexports = false
      }
    }
  }
  return reexports
    ? `DTO:${apiPrefix}src/types/contracts.ts->${appPrefix}src/types/api.d.ts`
    : `DTO:${apiPrefix}src/types/contracts.ts`
}

/** Derive caller-visible error shape and statuses strictly from `contracts.ts` and `server.ts`. */
function extractCallerVisibleErrorsNote(
  apiRoot: string | undefined,
  tsMod: typeof ts | null,
): string | undefined {
  if (!apiRoot) return undefined
  let errorFields: string[] = []
  const contractsPath = join(apiRoot, 'src', 'types', 'contracts.ts')
  if (existsSync(contractsPath)) {
    try {
      const src = readFileSync(contractsPath, 'utf8')
      if (src.includes('ApiErrorResponse')) {
        if (tsMod) {
          const sf = tsMod.createSourceFile(
            'contracts.ts',
            src,
            tsMod.ScriptTarget.Latest,
            true,
            tsMod.ScriptKind.TS,
          )
          for (const stmt of sf.statements) {
            if (tsMod.isInterfaceDeclaration(stmt) && stmt.name.text === 'ApiErrorResponse') {
              errorFields = stmt.members
                .filter(tsMod.isPropertySignature)
                .map((m) =>
                  m.name && (tsMod.isIdentifier(m.name) || tsMod.isStringLiteral(m.name))
                    ? `${m.name.text}${m.questionToken ? '?' : ''}`
                    : '',
                )
                .filter(Boolean)
            }
          }
        } else {
          const m = /export\s+interface\s+ApiErrorResponse\s*\{([\s\S]*?)\}/.exec(src)
          if (m?.[1]) {
            for (const line of m[1].split('\n')) {
              const f = /^\s*([A-Za-z_$][\w$]*)(\?)?\s*:/.exec(line)
              if (f?.[1]) errorFields.push(`${f[1]}${f[2] ?? ''}`)
            }
          }
        }
      }
    } catch (_error) {
      // Ignore unreadable contracts.ts.
    }
  }

  const statuses = new Set<number>()
  const serverPath = join(apiRoot, 'src', 'server.ts')
  if (existsSync(serverPath)) {
    try {
      const src = readFileSync(serverPath, 'utf8')
      if (src.trim()) {
        if (tsMod) {
          const sf = tsMod.createSourceFile(
            'server.ts',
            src,
            tsMod.ScriptTarget.Latest,
            true,
            tsMod.ScriptKind.TS,
          )
          const collectCondStatuses = (node: ts.Node, ident: string): void => {
            if (
              tsMod.isBinaryExpression(node) &&
              (node.operatorToken.kind === tsMod.SyntaxKind.EqualsEqualsEqualsToken ||
                node.operatorToken.kind === tsMod.SyntaxKind.EqualsEqualsToken)
            ) {
              const l = unwrapTsExpr(node.left, tsMod)
              const r = unwrapTsExpr(node.right, tsMod)
              if (tsMod.isIdentifier(l) && l.text === ident && tsMod.isNumericLiteral(r)) {
                const n = Number(r.text)
                if (n >= 400 && n < 600) statuses.add(n)
              } else if (tsMod.isIdentifier(r) && r.text === ident && tsMod.isNumericLiteral(l)) {
                const n = Number(l.text)
                if (n >= 400 && n < 600) statuses.add(n)
              }
            }
            tsMod.forEachChild(node, (c) => collectCondStatuses(c, ident))
          }
          const walk = (node: ts.Node, ifs: readonly ts.IfStatement[]): void => {
            const nextIfs = tsMod.isIfStatement(node) ? [...ifs, node] : ifs
            if (
              tsMod.isCallExpression(node) &&
              tsMod.isPropertyAccessExpression(node.expression) &&
              node.expression.name.text === 'json' &&
              node.arguments.length >= 1
            ) {
              const recv = unwrapTsExpr(node.expression.expression, tsMod)
              if (
                tsMod.isCallExpression(recv) &&
                tsMod.isPropertyAccessExpression(recv.expression) &&
                recv.expression.name.text === 'status' &&
                recv.arguments.length === 1
              ) {
                const payload = unwrapTsExpr(node.arguments[0]!, tsMod)
                const hasErrorProp =
                  tsMod.isObjectLiteralExpression(payload) &&
                  payload.properties.some(
                    (p) =>
                      (tsMod.isPropertyAssignment(p) || tsMod.isShorthandPropertyAssignment(p)) &&
                      (tsMod.isIdentifier(p.name) || tsMod.isStringLiteral(p.name)) &&
                      p.name.text === 'error',
                  )
                if (hasErrorProp) {
                  const statusArg = unwrapTsExpr(recv.arguments[0]!, tsMod)
                  if (tsMod.isNumericLiteral(statusArg)) {
                    const n = Number(statusArg.text)
                    if (n >= 400 && n < 600) statuses.add(n)
                  } else if (tsMod.isIdentifier(statusArg)) {
                    for (const ifStmt of ifs) collectCondStatuses(ifStmt.expression, statusArg.text)
                  }
                }
              }
            }
            tsMod.forEachChild(node, (c) => walk(c, nextIfs))
          }
          walk(sf, [])
        } else {
          for (const m of src.matchAll(/\.status\(\s*(\d{3})\s*\)\.json\(\s*\{\s*error\b/g)) {
            const n = Number(m[1])
            if (n >= 400 && n < 600) statuses.add(n)
          }
        }
      }
    } catch (_error) {
      // Ignore unreadable server.ts.
    }
  }

  const sortedStatuses = [...statuses].sort((a, b) => a - b)
  if (errorFields.length === 0 && sortedStatuses.length === 0) return undefined
  const shape = errorFields.length > 0 ? `{${errorFields.join(',')}}` : '{error}'
  return sortedStatuses.length > 0 ? `err:${shape}(${sortedStatuses.join('/')})` : `err:${shape}`
}

/** Derive wired auth callbacks and config options strictly from `app/src/bonds/*.ts` and `config.ts`. */
function extractAuthCallbacksNote(
  appRoot: string | undefined,
  fwSharedDir: string | undefined,
  tsMod: typeof ts | null,
): string | undefined {
  if (!appRoot) return undefined
  const srcRoots = fwSharedDir ? ['src', `src/${fwSharedDir}`] : ['src']
  const callbacks: string[] = []
  const pushCb = (label: string): void => {
    if (!callbacks.includes(label)) callbacks.push(label)
  }
  const configPairs: string[] = []

  const scanBond = (src: string): void => {
    if (!src.trim()) return
    if (tsMod) {
      const sf = tsMod.createSourceFile(
        'bond.ts',
        src,
        tsMod.ScriptTarget.Latest,
        true,
        tsMod.ScriptKind.TS,
      )
      const hasCall = (node: ts.Node, target: string): boolean => {
        let hit = false
        const scan = (cur: ts.Node): void => {
          if (hit) return
          if (tsMod.isCallExpression(cur)) {
            const expr = unwrapTsExpr(cur.expression, tsMod)
            if (
              (tsMod.isIdentifier(expr) && expr.text === target) ||
              (tsMod.isPropertyAccessExpression(expr) && expr.name.text === target)
            ) {
              hit = true
            }
          }
          if (!hit) tsMod.forEachChild(cur, scan)
        }
        scan(node)
        return hit
      }
      const walk = (node: ts.Node): void => {
        if (tsMod.isCallExpression(node)) {
          const callee = unwrapTsExpr(node.expression, tsMod)
          if (tsMod.isIdentifier(callee)) {
            if (callee.text === 'setAuthTokenSource') pushCb('setAuthTokenSource')
            else if (callee.text === 'setAuthGate') {
              pushCb(
                node.arguments[0] && hasCall(node.arguments[0], 'whenRestored')
                  ? 'setAuthGate(whenRestored)'
                  : 'setAuthGate',
              )
            } else if (callee.text === 'createDefaultAuthClientWithFetchClient') {
              pushCb('createDefaultAuthClientWithFetchClient')
            }
          } else if (tsMod.isPropertyAccessExpression(callee)) {
            const method = callee.name.text
            if (method === 'onAuthError') {
              pushCb(
                node.arguments[0] && hasCall(node.arguments[0], 'validateSession')
                  ? 'onAuthError(validateSession)'
                  : 'onAuthError',
              )
            } else if (method === 'addEventListener') {
              const recv = unwrapTsExpr(callee.expression, tsMod)
              if (tsMod.isIdentifier(recv) && /auth/i.test(recv.text)) {
                pushCb(
                  node.arguments[0] && hasCall(node.arguments[0], 'clear')
                    ? 'authEvents->queryCache.clear'
                    : 'authEvents',
                )
              }
            } else if (
              method === 'addResponseInterceptor' &&
              node.arguments[0] &&
              (hasCall(node.arguments[0], 'invalidate') || hasCall(node.arguments[0], 'clear'))
            ) {
              pushCb('responseInterceptor->queryCache')
            }
          }
        }
        tsMod.forEachChild(node, walk)
      }
      walk(sf)
    }
  }

  const scanConfig = (src: string): void => {
    if (!src.trim() || configPairs.length > 0 || !tsMod) return
    const sf = tsMod.createSourceFile(
      'config.ts',
      src,
      tsMod.ScriptTarget.Latest,
      true,
      tsMod.ScriptKind.TS,
    )
    const keys = new Set(['storage', 'autoRefresh', 'authScheme', 'currentUserEndpoint'])
    for (const stmt of sf.statements) {
      if (!tsMod.isVariableStatement(stmt)) continue
      for (const decl of stmt.declarationList.declarations) {
        if (
          !tsMod.isIdentifier(decl.name) ||
          decl.name.text !== 'authConfig' ||
          !decl.initializer
        ) {
          continue
        }
        const init = unwrapTsExpr(decl.initializer, tsMod)
        if (!tsMod.isObjectLiteralExpression(init)) continue
        for (const prop of init.properties) {
          if (!tsMod.isPropertyAssignment(prop)) continue
          const name =
            tsMod.isIdentifier(prop.name) || tsMod.isStringLiteral(prop.name)
              ? prop.name.text
              : undefined
          if (!name || !keys.has(name)) continue
          const valNode = unwrapTsExpr(prop.initializer, tsMod)
          let val: string | undefined
          if (tsMod.isStringLiteral(valNode) || tsMod.isNoSubstitutionTemplateLiteral(valNode)) {
            val = `'${valNode.text}'`
          } else if (valNode.kind === tsMod.SyntaxKind.TrueKeyword) val = 'true'
          else if (valNode.kind === tsMod.SyntaxKind.FalseKeyword) val = 'false'
          if (val) configPairs.push(`${name}:${val}`)
        }
      }
    }
  }

  for (const srcRoot of srcRoots) {
    const bondsDir = join(appRoot, srcRoot, 'bonds')
    for (const file of listFiles(bondsDir, ['.ts', '.tsx']) ?? []) {
      try {
        scanBond(readFileSync(join(bondsDir, file), 'utf8'))
      } catch (_error) {
        // Ignore unreadable bond file.
      }
    }
    const cfgPath = join(appRoot, srcRoot, 'config.ts')
    if (existsSync(cfgPath)) {
      try {
        scanConfig(readFileSync(cfgPath, 'utf8'))
      } catch (_error) {
        // Ignore unreadable config.ts.
      }
    }
  }

  const parts: string[] = []
  if (callbacks.length > 0) parts.push(`bonds:${callbacks.join(',')}`)
  if (configPairs.length > 0) parts.push(`config:${configPairs.join(',')}`)
  return parts.length > 0 ? parts.join(';') : undefined
}

type RegistryCatalog = Record<string, RegistryPackageMeta>
type RegistryAppFrameworks = Record<string, RegistryAppFrameworkMeta>

/** Subset of registry `apiRuntimes` metadata read by compactScaffoldResult. */
interface RegistryApiRuntimeMeta {
  framework?: string
  settingsFile?: string
  settingsKey?: string
  packages?: readonly string[]
}

type RegistryApiRuntimes = Record<string, RegistryApiRuntimeMeta>

function loadRegistryData(registryFile: string | undefined): {
  packages: RegistryCatalog
  appFrameworks: RegistryAppFrameworks
  apiRuntimes: RegistryApiRuntimes
} {
  const candidates = registryFile ? [registryFile] : []
  for (const file of candidates) {
    if (!existsSync(file)) continue
    try {
      const parsed = JSON.parse(readFileSync(file, 'utf8')) as {
        packages?: RegistryCatalog
        appFrameworks?: RegistryAppFrameworks
        apiRuntimes?: RegistryApiRuntimes
      }
      return {
        packages: parsed.packages && typeof parsed.packages === 'object' ? parsed.packages : {},
        appFrameworks:
          parsed.appFrameworks && typeof parsed.appFrameworks === 'object'
            ? parsed.appFrameworks
            : {},
        apiRuntimes:
          parsed.apiRuntimes && typeof parsed.apiRuntimes === 'object' ? parsed.apiRuntimes : {},
      }
    } catch (_error) {
      // Non-fatal orientation helper: ignore unreadable registry files.
    }
  }
  return { packages: {}, appFrameworks: {}, apiRuntimes: {} }
}

function loadFallbackRegistryData(): {
  packages: RegistryCatalog
  appFrameworks: RegistryAppFrameworks
  apiRuntimes: RegistryApiRuntimes
} {
  const bundled = join(import.meta.dirname, '..', '..', 'registry.json')
  return loadRegistryData(bundled)
}

function loadFallbackRegistryCatalog(): RegistryCatalog {
  return loadFallbackRegistryData().packages
}

/**
 * Resolve the actual `@molecule/app-ui-*` package for a framework from registry metadata,
 * never synthesizing nonexistent package names like `@molecule/app-ui-nextjs`.
 */
function resolveFrameworkUiPackage(
  framework: string,
  catalog: RegistryCatalog,
  appFrameworks: Readonly<RegistryAppFrameworks>,
): string {
  const fw = framework.toLowerCase()
  const hasCatalog = Object.keys(catalog).length > 0
  const fwMeta = appFrameworks[fw]
  const reqUi = fwMeta?.templateRequires?.find(
    (pkg) => pkg.startsWith('@molecule/app-ui-') && (!hasCatalog || pkg in catalog),
  )
  if (reqUi) return reqUi
  const uiFw = fwMeta?.uiFramework?.toLowerCase()
  if (uiFw) {
    const mapped = `@molecule/app-ui-${uiFw}`
    if (!hasCatalog || mapped in catalog) return mapped
  }
  const direct = `@molecule/app-ui-${fw}`
  if (direct in catalog) return direct
  return '@molecule/app-ui'
}

function pascalCase(value: string): string {
  return value
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map((part) => part[0]!.toUpperCase() + part.slice(1))
    .join('')
}

function featureRouterName(feature: string): string {
  return `${feature.replace(/-(\w)/g, (_match: string, ch: string) => ch.toUpperCase())}Router`
}

interface MountedFactoryInfo {
  pkg: string
  file: string
  options: Record<string, string>
  prefixes: string[]
}

interface ExtractedHandlerRoutes {
  mountedRoutes?: Record<string, string[]>
  mountedFactories: MountedFactoryInfo[]
  extraMountedRoutes: string[]
}

interface HandlerMountBinding {
  defaultPrefixes: string[]
  namedPrefixes: Map<string, string[]>
}

interface MountTableInfo {
  hasAuthoritativeRouter: boolean
  bindingsByFile: Map<string, HandlerMountBinding>
  importedFiles: Set<string>
  nonLeafMounts: Array<{ file: string; exportName: string; prefix: string }>
}

interface ParsedRouterFile {
  localImports: Map<string, { file: string; exportName: string }>
  mountsByRouter: Map<string, Array<{ targetIdent: string; prefix: string }>>
  exportedVars: Map<string, string>
  reExports: Map<string, { file: string; exportName: string }>
}

/** Combine parent and child Express mount prefixes into one normalized prefix. */
function joinMountPrefix(parent: string, child: string): string {
  const cleanParent = parent.replace(/\/+$/, '')
  const cleanChild = child.replace(/\/+$/, '')
  if (!cleanChild || cleanChild === '/') return cleanParent
  const normalizedChild = cleanChild.startsWith('/') ? cleanChild : `/${cleanChild}`
  if (!cleanParent || cleanParent === '/') return normalizedChild
  return `${cleanParent}${normalizedChild}`.replace(/\/{2,}/g, '/')
}

/** Resolve a relative TypeScript/ESM router import specifier to an existing `.ts` file. */
function resolveLocalRouterImport(fromFile: string, specifier: string): string | null {
  if (!specifier.startsWith('.')) return null
  const baseDir = dirname(fromFile)
  const stripped = specifier.replace(/\.[cm]?[jt]s$/, '')
  const candidates = [
    resolve(baseDir, `${stripped}.ts`),
    resolve(baseDir, stripped, 'index.ts'),
    resolve(baseDir, specifier),
  ]
  for (const candidate of candidates) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate
  }
  return null
}

/** All chainable Express `Router` HTTP methods (every Node `http.METHODS` entry + `del`/`all`). */
const EXPRESS_HTTP_ROUTE_METHODS = new Set<string>([
  ...HTTP_NODE_METHODS.map((method) => method.toLowerCase()),
  'del',
  'all',
])

const EXPRESS_ROUTER_CHAIN_METHODS = new Set([
  ...EXPRESS_HTTP_ROUTE_METHODS,
  'use',
  'route',
  'param',
])

/** Strip transparent TypeScript expression wrappers (`(...)`, `as T`, `satisfies T`, `<T>expr`, `expr!`). */
function unwrapTsExpr(expr: ts.Expression, tsMod: typeof ts): ts.Expression {
  let cur: ts.Expression = expr
  while (true) {
    if (
      tsMod.isParenthesizedExpression(cur) ||
      tsMod.isAsExpression(cur) ||
      tsMod.isSatisfiesExpression(cur) ||
      tsMod.isTypeAssertionExpression(cur) ||
      tsMod.isNonNullExpression(cur)
    ) {
      cur = cur.expression
      continue
    }
    return cur
  }
}

/** Extract `{ object, name }` from `obj.prop` or `obj['prop']` / ``obj[`prop`]`` (unwrapping wrappers). */
function getMemberAccess(
  rawExpr: ts.Expression,
  tsMod: typeof ts,
): { object: ts.Expression; name: string } | undefined {
  const expr = unwrapTsExpr(rawExpr, tsMod)
  if (tsMod.isPropertyAccessExpression(expr)) {
    return { object: expr.expression, name: expr.name.text }
  }
  if (tsMod.isElementAccessExpression(expr) && expr.argumentExpression) {
    const arg = unwrapTsExpr(expr.argumentExpression, tsMod)
    if (tsMod.isStringLiteral(arg) || tsMod.isNoSubstitutionTemplateLiteral(arg)) {
      return { object: expr.expression, name: arg.text }
    }
  }
  return undefined
}

/** Extract a single string literal or non-empty array of string literals (resolving known const aliases). */
function extractStringLiteralArgs(
  rawArg: ts.Expression,
  tsMod: typeof ts,
  stringBindings?: ReadonlyMap<string, string[]>,
  shadowed?: ReadonlySet<string>,
): string[] | undefined {
  const arg = unwrapTsExpr(rawArg, tsMod)
  if (tsMod.isStringLiteral(arg) || tsMod.isNoSubstitutionTemplateLiteral(arg)) {
    return [arg.text]
  }
  if (tsMod.isIdentifier(arg)) {
    if (shadowed?.has(arg.text)) return undefined
    const bound = stringBindings?.get(arg.text)
    return bound && bound.length > 0 ? bound : undefined
  }
  if (tsMod.isArrayLiteralExpression(arg) && arg.elements.length > 0) {
    const out: string[] = []
    for (const el of arg.elements) {
      if (tsMod.isSpreadElement(el)) {
        const spreadVals = extractStringLiteralArgs(el.expression, tsMod, stringBindings, shadowed)
        if (!spreadVals || spreadVals.length === 0) return undefined
        out.push(...spreadVals)
        continue
      }
      const itemVals = extractStringLiteralArgs(el, tsMod, stringBindings, shadowed)
      if (!itemVals || itemVals.length === 0) return undefined
      out.push(...itemVals)
    }
    return out.length > 0 ? out : undefined
  }
  return undefined
}

/** Extract Express `.use(...)` edges, local imports, and exported router identifiers from one TS file. */
function parseRouterFile(filePath: string, tsMod: typeof ts | null): ParsedRouterFile | null {
  if (!existsSync(filePath)) return null
  let src: string
  try {
    src = readFileSync(filePath, 'utf8')
  } catch (_error) {
    return null
  }
  const localImports = new Map<string, { file: string; exportName: string }>()
  const mountsByRouter = new Map<string, Array<{ targetIdent: string; prefix: string }>>()
  const exportedVars = new Map<string, string>()
  const reExports = new Map<string, { file: string; exportName: string }>()

  const pushMount = (routerVar: string, targetIdent: string, prefix: string): void => {
    let list = mountsByRouter.get(routerVar)
    if (!list) {
      list = []
      mountsByRouter.set(routerVar, list)
    }
    list.push({ targetIdent, prefix })
  }

  if (tsMod) {
    const sf = tsMod.createSourceFile(
      filePath,
      src,
      tsMod.ScriptTarget.Latest,
      true,
      tsMod.ScriptKind.TS,
    )
    const hasExport = (node: ts.Node): boolean =>
      tsMod.canHaveModifiers(node) &&
      Boolean(tsMod.getModifiers(node)?.some((m) => m.kind === tsMod.SyntaxKind.ExportKeyword))

    const collectMountArgIdents = (
      rawArg: ts.Expression,
      shadowed: ReadonlySet<string>,
      out: string[],
    ): void => {
      const arg = unwrapTsExpr(rawArg, tsMod)
      if (tsMod.isIdentifier(arg)) {
        if (!shadowed.has(arg.text)) out.push(arg.text)
        return
      }
      if (tsMod.isArrayLiteralExpression(arg)) {
        for (const el of arg.elements) {
          if (tsMod.isSpreadElement(el)) continue
          collectMountArgIdents(el, shadowed, out)
        }
      }
    }

    const collectBindingNames = (name: ts.BindingName, out: Set<string>): void => {
      if (tsMod.isIdentifier(name)) {
        out.add(name.text)
        return
      }
      if (tsMod.isObjectBindingPattern(name) || tsMod.isArrayBindingPattern(name)) {
        for (const el of name.elements) {
          if (tsMod.isBindingElement(el)) collectBindingNames(el.name, out)
        }
      }
    }

    const collectStatementsDeclaredNames = (stmts: readonly ts.Statement[]): Set<string> => {
      const names = new Set<string>()
      for (const s of stmts) {
        if (tsMod.isVariableStatement(s)) {
          for (const d of s.declarationList.declarations) {
            collectBindingNames(d.name, names)
          }
        } else if (
          (tsMod.isFunctionDeclaration(s) || tsMod.isClassDeclaration(s)) &&
          s.name &&
          tsMod.isIdentifier(s.name)
        ) {
          names.add(s.name.text)
        }
      }
      return names
    }

    // Collect lexically-scoped `const` string and string-array bindings for a block or module
    // statement list: removes any name redeclared in `stmts` (preventing shadowed outer prefixes
    // from leaking) and resolves local `const prefixes = ['/a', '/b']` bindings transitively.
    const collectScopePrefixBindings = (
      stmts: readonly ts.Statement[],
      parentBindings: ReadonlyMap<string, string[]>,
    ): Map<string, string[]> => {
      const localDeclared = collectStatementsDeclaredNames(stmts)
      const nextBindings = new Map<string, string[]>(parentBindings)
      for (const name of localDeclared) nextBindings.delete(name)
      const resolvedLocal = new Set<string>()
      let changed = true
      let guard = 0
      while (changed && guard++ <= stmts.length + 1) {
        changed = false
        for (const stmt of stmts) {
          if (!tsMod.isVariableStatement(stmt)) continue
          if ((stmt.declarationList.flags & tsMod.NodeFlags.Const) === 0) continue
          for (const decl of stmt.declarationList.declarations) {
            if (!tsMod.isIdentifier(decl.name) || !decl.initializer) continue
            if (resolvedLocal.has(decl.name.text)) continue
            const resolved = extractStringLiteralArgs(decl.initializer, tsMod, nextBindings)
            if (resolved && resolved.length > 0) {
              nextBindings.set(decl.name.text, resolved)
              resolvedLocal.add(decl.name.text)
              changed = true
            }
          }
        }
      }
      return nextBindings
    }

    const stringPrefixBindings = collectScopePrefixBindings(sf.statements, new Map())

    const recordChainedUseCalls = (
      rawExpr: ts.Expression,
      ownerRouterVar: string,
      shadowed: ReadonlySet<string>,
    ): boolean => {
      const expr = unwrapTsExpr(rawExpr, tsMod)
      if (!tsMod.isCallExpression(expr)) return false
      const member = getMemberAccess(expr.expression, tsMod)
      if (!member) return false
      const method = member.name.toLowerCase()
      if (!EXPRESS_ROUTER_CHAIN_METHODS.has(method)) return false
      if (method === 'use' && expr.arguments.length > 0) {
        recordChainedUseCalls(member.object, ownerRouterVar, shadowed)
        const parsedPrefixes = extractStringLiteralArgs(
          expr.arguments[0]!,
          tsMod,
          stringPrefixBindings,
          shadowed,
        )
        const prefixes = parsedPrefixes ?? ['']
        const startIdx = parsedPrefixes ? 1 : 0
        for (let i = startIdx; i < expr.arguments.length; i++) {
          const targets: string[] = []
          collectMountArgIdents(expr.arguments[i]!, shadowed, targets)
          for (const prefix of prefixes) {
            for (const target of targets) {
              pushMount(resolveVarAlias(ownerRouterVar), resolveVarAlias(target), prefix)
            }
          }
        }
        return true
      }
      return recordChainedUseCalls(member.object, ownerRouterVar, shadowed)
    }

    const declaredVars = new Set<string>()
    const varAliases = new Map<string, string>()
    const resolveVarAlias = (name: string): string => {
      let cur = name
      const seen = new Set<string>()
      while (varAliases.has(cur) && !seen.has(cur)) {
        seen.add(cur)
        cur = varAliases.get(cur)!
      }
      return cur
    }
    const rootReceiverName = (expr: ts.Expression): string | undefined => {
      let cur = unwrapTsExpr(expr, tsMod)
      while (tsMod.isCallExpression(cur)) {
        const member = getMemberAccess(cur.expression, tsMod)
        if (!member || !EXPRESS_ROUTER_CHAIN_METHODS.has(member.name.toLowerCase())) {
          break
        }
        cur = unwrapTsExpr(member.object, tsMod)
      }
      return tsMod.isIdentifier(cur) ? cur.text : undefined
    }

    const emptyShadowedInit = new Set<string>()
    for (const stmt of sf.statements) {
      if (
        tsMod.isImportDeclaration(stmt) &&
        tsMod.isStringLiteral(stmt.moduleSpecifier) &&
        stmt.importClause
      ) {
        const resolved = resolveLocalRouterImport(filePath, stmt.moduleSpecifier.text)
        if (!resolved) continue
        if (stmt.importClause.name) {
          localImports.set(stmt.importClause.name.text, { file: resolved, exportName: 'default' })
        }
        if (
          stmt.importClause.namedBindings &&
          tsMod.isNamedImports(stmt.importClause.namedBindings)
        ) {
          for (const el of stmt.importClause.namedBindings.elements) {
            const exportedName = el.propertyName ? el.propertyName.text : el.name.text
            localImports.set(el.name.text, { file: resolved, exportName: exportedName })
          }
        }
      } else if (tsMod.isVariableStatement(stmt)) {
        const isExp = hasExport(stmt)
        for (const decl of stmt.declarationList.declarations) {
          if (!tsMod.isIdentifier(decl.name)) continue
          declaredVars.add(decl.name.text)
          if (isExp) exportedVars.set(decl.name.text, decl.name.text)
          // Support chained variable initializers and router variable aliases:
          // `const child = Router().use('/sub', subRouter); const exported = child`
          if (decl.initializer) {
            const initExpr = unwrapTsExpr(decl.initializer, tsMod)
            if (
              tsMod.isIdentifier(initExpr) &&
              (declaredVars.has(initExpr.text) || localImports.has(initExpr.text)) &&
              initExpr.text !== decl.name.text
            ) {
              varAliases.set(decl.name.text, initExpr.text)
            } else if (tsMod.isCallExpression(initExpr)) {
              const chainedRoot = rootReceiverName(initExpr)
              if (
                chainedRoot &&
                (declaredVars.has(chainedRoot) || localImports.has(chainedRoot)) &&
                chainedRoot !== decl.name.text
              ) {
                varAliases.set(decl.name.text, chainedRoot)
              }
              recordChainedUseCalls(initExpr, resolveVarAlias(decl.name.text), emptyShadowedInit)
            }
          }
        }
      } else if (tsMod.isExportAssignment(stmt) && !stmt.isExportEquals) {
        const defaultExpr = unwrapTsExpr(stmt.expression, tsMod)
        if (tsMod.isIdentifier(defaultExpr)) {
          exportedVars.set('default', resolveVarAlias(defaultExpr.text))
        } else if (tsMod.isCallExpression(defaultExpr)) {
          const chainedRoot = rootReceiverName(defaultExpr)
          if (chainedRoot && declaredVars.has(chainedRoot)) {
            // `const child = Router(); ...; export default child.use('/sub', subRouter)`
            exportedVars.set('default', resolveVarAlias(chainedRoot))
          } else if (recordChainedUseCalls(defaultExpr, '__default__', emptyShadowedInit)) {
            // Inline default-exported chained router: `export default Router().use('/prefix', child)`
            exportedVars.set('default', '__default__')
          }
        }
      } else if (
        tsMod.isExportDeclaration(stmt) &&
        stmt.exportClause &&
        tsMod.isNamedExports(stmt.exportClause)
      ) {
        const modSpec =
          stmt.moduleSpecifier && tsMod.isStringLiteral(stmt.moduleSpecifier)
            ? resolveLocalRouterImport(filePath, stmt.moduleSpecifier.text)
            : null
        for (const el of stmt.exportClause.elements) {
          const local = el.propertyName ? el.propertyName.text : el.name.text
          const exported = el.name.text
          if (modSpec) {
            reExports.set(exported, { file: modSpec, exportName: local })
          } else {
            exportedVars.set(exported, local)
          }
        }
      }
    }

    // Walk ONLY module-level statements and top-level control-flow blocks (skipping function,
    // arrow, method, and class bodies, and respecting block-scoped shadowed declarations) so an
    // unused helper function declaring a local `const router = Router()` can never pollute the
    // module-level router mounts.
    const isScopeBoundary = (node: ts.Node): boolean =>
      tsMod.isFunctionDeclaration(node) ||
      tsMod.isFunctionExpression(node) ||
      tsMod.isArrowFunction(node) ||
      tsMod.isMethodDeclaration(node) ||
      tsMod.isConstructorDeclaration(node) ||
      tsMod.isGetAccessorDeclaration(node) ||
      tsMod.isSetAccessorDeclaration(node) ||
      tsMod.isClassDeclaration(node) ||
      tsMod.isClassExpression(node)

    const collectDeclListNames = (declList: ts.VariableDeclarationList): Set<string> => {
      const names = new Set<string>()
      for (const d of declList.declarations) {
        collectBindingNames(d.name, names)
      }
      return names
    }

    const withoutBindings = (
      parentBindings: ReadonlyMap<string, string[]>,
      shadowedNames: ReadonlySet<string>,
    ): Map<string, string[]> => {
      if (shadowedNames.size === 0) return new Map(parentBindings)
      const next = new Map(parentBindings)
      for (const name of shadowedNames) next.delete(name)
      return next
    }

    const visit = (
      node: ts.Node,
      shadowed: ReadonlySet<string>,
      prefixBindings: ReadonlyMap<string, string[]>,
    ): void => {
      if (isScopeBoundary(node)) return
      if (tsMod.isBlock(node)) {
        const localDecls = collectStatementsDeclaredNames(node.statements)
        const nextShadowed = localDecls.size > 0 ? new Set([...shadowed, ...localDecls]) : shadowed
        const nextPrefixes = collectScopePrefixBindings(node.statements, prefixBindings)
        for (const s of node.statements) visit(s, nextShadowed, nextPrefixes)
        return
      }
      if (tsMod.isSwitchStatement(node)) {
        visit(node.expression, shadowed, prefixBindings)
        const switchDecls = new Set<string>()
        const allClauseStmts: ts.Statement[] = []
        for (const clause of node.caseBlock.clauses) {
          for (const name of collectStatementsDeclaredNames(clause.statements)) {
            switchDecls.add(name)
          }
          allClauseStmts.push(...clause.statements)
        }
        const nextShadowed =
          switchDecls.size > 0 ? new Set([...shadowed, ...switchDecls]) : shadowed
        const nextPrefixes = collectScopePrefixBindings(allClauseStmts, prefixBindings)
        for (const clause of node.caseBlock.clauses) {
          if (tsMod.isCaseClause(clause)) visit(clause.expression, nextShadowed, nextPrefixes)
          for (const s of clause.statements) visit(s, nextShadowed, nextPrefixes)
        }
        return
      }
      if (tsMod.isForOfStatement(node) || tsMod.isForInStatement(node)) {
        visit(node.expression, shadowed, prefixBindings)
        const loopDecls = tsMod.isVariableDeclarationList(node.initializer)
          ? collectDeclListNames(node.initializer)
          : new Set<string>()
        const nextShadowed = loopDecls.size > 0 ? new Set([...shadowed, ...loopDecls]) : shadowed
        const nextPrefixes = withoutBindings(prefixBindings, loopDecls)
        visit(node.statement, nextShadowed, nextPrefixes)
        return
      }
      if (tsMod.isForStatement(node)) {
        const loopDecls =
          node.initializer && tsMod.isVariableDeclarationList(node.initializer)
            ? collectDeclListNames(node.initializer)
            : new Set<string>()
        const nextShadowed = loopDecls.size > 0 ? new Set([...shadowed, ...loopDecls]) : shadowed
        const nextPrefixes = withoutBindings(prefixBindings, loopDecls)
        if (node.initializer) visit(node.initializer, nextShadowed, nextPrefixes)
        if (node.condition) visit(node.condition, nextShadowed, nextPrefixes)
        if (node.incrementor) visit(node.incrementor, nextShadowed, nextPrefixes)
        visit(node.statement, nextShadowed, nextPrefixes)
        return
      }
      if (tsMod.isCatchClause(node)) {
        const catchDecls = new Set<string>()
        if (node.variableDeclaration) collectBindingNames(node.variableDeclaration.name, catchDecls)
        const nextShadowed = catchDecls.size > 0 ? new Set([...shadowed, ...catchDecls]) : shadowed
        const nextPrefixes = withoutBindings(prefixBindings, catchDecls)
        visit(node.block, nextShadowed, nextPrefixes)
        return
      }
      if (tsMod.isCallExpression(node) && node.arguments.length > 0) {
        const member = getMemberAccess(node.expression, tsMod)
        if (member && member.name === 'use') {
          const routerVar = rootReceiverName(member.object)
          if (routerVar && !shadowed.has(routerVar)) {
            const parsedPrefixes = extractStringLiteralArgs(
              node.arguments[0]!,
              tsMod,
              prefixBindings,
            )
            const prefixes = parsedPrefixes ?? ['']
            const startIdx = parsedPrefixes ? 1 : 0
            for (let i = startIdx; i < node.arguments.length; i++) {
              const targets: string[] = []
              collectMountArgIdents(node.arguments[i]!, shadowed, targets)
              for (const prefix of prefixes) {
                for (const target of targets) {
                  pushMount(resolveVarAlias(routerVar), resolveVarAlias(target), prefix)
                }
              }
            }
          }
        }
      }
      tsMod.forEachChild(node, (child) => visit(child, shadowed, prefixBindings))
    }
    const emptyShadowed = new Set<string>()
    for (const stmt of sf.statements) {
      visit(stmt, emptyShadowed, stringPrefixBindings)
    }
    const normalizedMounts = new Map<string, Array<{ targetIdent: string; prefix: string }>>()
    for (const [ownerVar, edges] of mountsByRouter) {
      const resolvedOwner = resolveVarAlias(ownerVar)
      const list = normalizedMounts.get(resolvedOwner) ?? []
      for (const edge of edges) {
        const targetIdent = resolveVarAlias(edge.targetIdent)
        if (!list.some((e) => e.targetIdent === targetIdent && e.prefix === edge.prefix)) {
          list.push({ targetIdent, prefix: edge.prefix })
        }
      }
      normalizedMounts.set(resolvedOwner, list)
    }
    for (const [expName, localVar] of exportedVars) {
      exportedVars.set(expName, resolveVarAlias(localVar))
    }
    return { localImports, mountsByRouter: normalizedMounts, exportedVars, reExports }
  }

  // Regex fallback when TypeScript compiler is unavailable.
  const importRe =
    /import\s+(?:([A-Za-z_$][\w$]*)\s*(?:,\s*)?)?(?:\{([^}]+)\})?\s*from\s*['"](\.[^'"]+)['"]/g
  for (const im of src.matchAll(importRe)) {
    const resolved = resolveLocalRouterImport(filePath, im[3]!)
    if (!resolved) continue
    if (im[1]) localImports.set(im[1], { file: resolved, exportName: 'default' })
    if (im[2]) {
      for (const part of im[2].split(',')) {
        const cleaned = part.trim().replace(/^type\s+/, '')
        if (!cleaned) continue
        const asMatch = /^([A-Za-z_$][\w$]*)\s+as\s+([A-Za-z_$][\w$]*)$/.exec(cleaned)
        if (asMatch) {
          localImports.set(asMatch[2]!, { file: resolved, exportName: asMatch[1]! })
        } else {
          localImports.set(cleaned, { file: resolved, exportName: cleaned })
        }
      }
    }
  }
  for (const em of src.matchAll(/\bexport\s+(?:const|let|var)\s+([A-Za-z_$][\w$]*)\b/g)) {
    exportedVars.set(em[1]!, em[1]!)
  }
  const reExportRe = /export\s*\{([^}]+)\}\s*from\s*['"](\.[^'"]+)['"]/g
  for (const rm of src.matchAll(reExportRe)) {
    const resolved = resolveLocalRouterImport(filePath, rm[2]!)
    if (!resolved) continue
    for (const part of rm[1]!.split(',')) {
      const cleaned = part.trim().replace(/^type\s+/, '')
      if (!cleaned) continue
      const asMatch = /^([A-Za-z_$][\w$]*)\s+as\s+([A-Za-z_$][\w$]*)$/.exec(cleaned)
      if (asMatch) {
        reExports.set(asMatch[2]!, { file: resolved, exportName: asMatch[1]! })
      } else {
        reExports.set(cleaned, { file: resolved, exportName: cleaned })
      }
    }
  }
  const defMatch = /\bexport\s+default\s+([A-Za-z_$][\w$]*)\b/.exec(src)
  if (defMatch?.[1]) exportedVars.set('default', defMatch[1])
  const useRe = /\b([A-Za-z_$][\w$]*)\.use\(\s*(?:['"]([^'"]+)['"]\s*,\s*)?([A-Za-z_$][\w$]*)\s*\)/g
  for (const um of src.matchAll(useRe)) {
    pushMount(um[1]!, um[3]!, um[2] ?? '')
  }
  return { localImports, mountsByRouter, exportedVars, reExports }
}

/**
 * Walk the authoritative Express mount graph starting at `App/router.ts` (falling back to
 * `handlers/index.ts` ONLY when `App/router.ts` does not exist), composing parent `.use('/prefix', ...)`
 * prefixes through nested local and imported sub-routers so unmounted files are never advertised
 * and nested prefixes are preserved accurately.
 */
function collectMountedBindings(handlersDir: string, tsMod: typeof ts | null): MountTableInfo {
  const bindingsByFile = new Map<string, HandlerMountBinding>()
  const importedFiles = new Set<string>()
  const nonLeafMounts: Array<{ file: string; exportName: string; prefix: string }> = []
  const seenNonLeafMounts = new Set<string>()
  const resolvedHandlersDir = resolve(handlersDir)
  const appRouterPath = resolve(dirname(resolvedHandlersDir), 'App', 'router.ts')
  const handlersIndexPath = resolve(resolvedHandlersDir, 'index.ts')
  const hasAuthoritativeRouter = existsSync(appRouterPath)
  const cache = new Map<string, ParsedRouterFile | null>()

  const recordNonLeafMount = (file: string, exportName: string, prefix: string): void => {
    const abs = resolve(file)
    const cleanPrefix = prefix.replace(/\/+$/, '')
    const key = `${abs}::${exportName}::${cleanPrefix}`
    if (seenNonLeafMounts.has(key)) return
    seenNonLeafMounts.add(key)
    nonLeafMounts.push({ file: abs, exportName, prefix: cleanPrefix })
  }

  const getParsed = (filePath: string): ParsedRouterFile | null => {
    const abs = resolve(filePath)
    if (!cache.has(abs)) cache.set(abs, parseRouterFile(abs, tsMod))
    return cache.get(abs) ?? null
  }

  const recordMount = (file: string, exportName: string, prefix: string): void => {
    let entry = bindingsByFile.get(file)
    if (!entry) {
      entry = { defaultPrefixes: [], namedPrefixes: new Map<string, string[]>() }
      bindingsByFile.set(file, entry)
    }
    const cleanPrefix = prefix.replace(/\/+$/, '')
    if (exportName === 'default') {
      if (!entry.defaultPrefixes.includes(cleanPrefix)) entry.defaultPrefixes.push(cleanPrefix)
    } else {
      let list = entry.namedPrefixes.get(exportName)
      if (!list) {
        list = []
        entry.namedPrefixes.set(exportName, list)
      }
      if (!list.includes(cleanPrefix)) list.push(cleanPrefix)
    }
  }

  const isHandlerLeafFile = (absPath: string): boolean =>
    dirname(absPath) === resolvedHandlersDir && basename(absPath) !== 'index.ts'

  const recordedImportFiles = new Set<string>()
  const recordModuleHandlerImports = (absFile: string, depth = 0): void => {
    if (depth > 8) return
    const resolvedFile = resolve(absFile)
    if (recordedImportFiles.has(resolvedFile)) return
    recordedImportFiles.add(resolvedFile)
    const parsed = getParsed(resolvedFile)
    if (!parsed) return
    for (const imp of parsed.localImports.values()) {
      if (isHandlerLeafFile(imp.file)) importedFiles.add(basename(imp.file))
      recordModuleHandlerImports(imp.file, depth + 1)
    }
    for (const reExp of parsed.reExports.values()) {
      if (isHandlerLeafFile(reExp.file)) importedFiles.add(basename(reExp.file))
      recordModuleHandlerImports(reExp.file, depth + 1)
    }
  }

  const shouldFollowTargetModule = (absPath: string): boolean => {
    if (!isHandlerLeafFile(absPath)) return true
    const targetParsed = getParsed(absPath)
    if (!targetParsed) return false
    return (
      targetParsed.mountsByRouter.size > 0 ||
      targetParsed.reExports.size > 0 ||
      targetParsed.localImports.size > 0
    )
  }

  const visited = new Set<string>()
  const walkRouterExport = (
    absFile: string,
    exportName: string,
    prefix: string,
    depth: number,
  ): void => {
    if (depth > 8) return
    const resolvedFile = resolve(absFile)
    if (!isHandlerLeafFile(resolvedFile) && resolvedFile !== appRouterPath) {
      recordNonLeafMount(resolvedFile, exportName, prefix)
    }
    const parsed = getParsed(absFile)
    if (!parsed) return
    recordModuleHandlerImports(absFile)
    const reExp = parsed.reExports.get(exportName)
    if (reExp) {
      if (isHandlerLeafFile(reExp.file)) {
        importedFiles.add(basename(reExp.file))
        recordMount(basename(reExp.file), reExp.exportName, prefix)
      }
      if (shouldFollowTargetModule(reExp.file)) {
        walkRouterExport(reExp.file, reExp.exportName, prefix, depth + 1)
      }
      return
    }
    const routerVar = parsed.exportedVars.get(exportName)
    if (routerVar) {
      if (parsed.localImports.has(routerVar) && !parsed.mountsByRouter.has(routerVar)) {
        const imp = parsed.localImports.get(routerVar)!
        if (isHandlerLeafFile(imp.file)) {
          importedFiles.add(basename(imp.file))
          recordMount(basename(imp.file), imp.exportName, prefix)
        }
        if (shouldFollowTargetModule(imp.file)) {
          walkRouterExport(imp.file, imp.exportName, prefix, depth + 1)
        }
        return
      }
      walkRouterVar(absFile, routerVar, prefix, depth)
      return
    }
    // Fallback if a sub-router module exports default `Router()` inline or via a single router var.
    if (exportName === 'default' && parsed.mountsByRouter.size === 1) {
      const onlyVar = [...parsed.mountsByRouter.keys()][0]!
      walkRouterVar(absFile, onlyVar, prefix, depth)
    }
  }

  const walkRouterVar = (
    absFile: string,
    routerVar: string,
    prefix: string,
    depth: number,
  ): void => {
    if (depth > 8) return
    const visitKey = `${absFile}::${routerVar}::${prefix}`
    if (visited.has(visitKey)) return
    visited.add(visitKey)

    const parsed = getParsed(absFile)
    if (!parsed) return
    recordModuleHandlerImports(absFile)
    const edges = parsed.mountsByRouter.get(routerVar) ?? []
    for (const { targetIdent, prefix: edgePrefix } of edges) {
      const nextPrefix = joinMountPrefix(prefix, edgePrefix)
      if (parsed.mountsByRouter.has(targetIdent)) {
        walkRouterVar(absFile, targetIdent, nextPrefix, depth + 1)
      }
      const imp = parsed.localImports.get(targetIdent)
      if (!imp) continue
      if (isHandlerLeafFile(imp.file)) {
        importedFiles.add(basename(imp.file))
        recordMount(basename(imp.file), imp.exportName, nextPrefix)
      }
      // Also follow into sub-router modules and barrel re-exports regardless of filename
      // (e.g. `handlers/index.ts`, `handlers/barrel.ts`, `App/v1.ts`, or a nested handler sub-router).
      if (shouldFollowTargetModule(imp.file)) {
        walkRouterExport(imp.file, imp.exportName, nextPrefix, depth + 1)
      }
    }
  }

  const startRootFile = (rootFile: string): void => {
    const parsed = getParsed(rootFile)
    if (!parsed) return
    recordModuleHandlerImports(rootFile)
    const mountedTargets = new Set<string>()
    for (const edges of parsed.mountsByRouter.values()) {
      for (const edge of edges) mountedTargets.add(edge.targetIdent)
    }

    let roots: string[] = []
    if (parsed.exportedVars.size > 0) {
      // Only start DFS from the real entry export (`router` or `default`) that is NOT itself
      // mounted as a child by another router in the same file, so default-exported child routers
      // and unused local routers are NEVER promoted to roots without their parent prefix.
      const preferred = ['router', 'default']
        .map((name) => parsed.exportedVars.get(name))
        .filter((v): v is string => typeof v === 'string' && v.length > 0 && !mountedTargets.has(v))
      if (preferred.length > 0) {
        roots = [...new Set(preferred)]
      } else {
        // When neither unmounted `router` nor `default` is exported, start only from exported
        // routers with in-degree 0 among local mounts.
        roots = [
          ...new Set(
            [...parsed.exportedVars.values()].filter(
              (v) => parsed.mountsByRouter.has(v) && !mountedTargets.has(v),
            ),
          ),
        ]
      }
    } else if (!hasAuthoritativeRouter) {
      // Legacy non-exported fallback only when no authoritative `App/router.ts` exists.
      roots = [...parsed.mountsByRouter.keys()].filter((v) => !mountedTargets.has(v))
    }

    for (const rootVar of roots) {
      const imp = parsed.localImports.get(rootVar)
      if (imp) {
        if (isHandlerLeafFile(imp.file)) {
          importedFiles.add(basename(imp.file))
          recordMount(basename(imp.file), imp.exportName, '')
        }
        if (shouldFollowTargetModule(imp.file)) {
          walkRouterExport(imp.file, imp.exportName, '', 0)
        }
      }
      walkRouterVar(rootFile, rootVar, '', 0)
    }
    // Also follow top-level entry re-exports (`export { default } from './child.js'`,
    // `export { router } from './child.js'`) when the root file re-exports its entry router.
    for (const entryName of ['router', 'default']) {
      if (parsed.reExports.has(entryName)) {
        walkRouterExport(rootFile, entryName, '', 0)
      }
    }
  }

  if (hasAuthoritativeRouter) {
    startRootFile(appRouterPath)
  } else if (existsSync(handlersIndexPath)) {
    recordNonLeafMount(handlersIndexPath, 'default', '')
    recordNonLeafMount(handlersIndexPath, 'router', '')
    startRootFile(handlersIndexPath)
  }

  return { hasAuthoritativeRouter, bindingsByFile, importedFiles, nonLeafMounts }
}

interface ExportedFactoryCall {
  fnName: string
  options: Record<string, string>
}

/** Extract literal string/boolean/number properties from a router factory call's first options argument. */
function extractLiteralOptionsFromExpr(
  rawExpr: ts.Expression | undefined,
  tsMod: typeof ts,
): Record<string, string> {
  const options: Record<string, string> = {}
  const expr = rawExpr ? unwrapTsExpr(rawExpr, tsMod) : undefined
  if (!expr || !tsMod.isObjectLiteralExpression(expr)) return options
  for (const prop of expr.properties) {
    if (!tsMod.isPropertyAssignment(prop)) continue
    const key =
      tsMod.isIdentifier(prop.name) || tsMod.isStringLiteral(prop.name) ? prop.name.text : undefined
    if (!key) continue
    const init = unwrapTsExpr(prop.initializer, tsMod)
    if (init.kind === tsMod.SyntaxKind.TrueKeyword) options[key] = 'true'
    else if (init.kind === tsMod.SyntaxKind.FalseKeyword) options[key] = 'false'
    else if (tsMod.isStringLiteral(init) || tsMod.isNoSubstitutionTemplateLiteral(init)) {
      options[key] = `'${init.text}'`
    } else if (tsMod.isNumericLiteral(init)) {
      options[key] = init.text
    }
  }
  return options
}

/**
 * Inspect a handler file to find the router factory call actually exported as `default`
 * (ignoring unexported dead local declarations) and any exported named feature routers.
 * Supports direct factory calls, aliased factory imports (`import { createXRouter as makeX }`),
 * namespace imports (`import * as mod from '...'`; `mod.createXRouter(...)`), destructured
 * namespace aliases, and local variable aliases (`const make = createXRouter`).
 */
function inspectHandlerFactoryExports(
  src: string,
  factoryAliases: ReadonlyMap<string, string>,
  namespaceAliases: ReadonlySet<string>,
  tsMod: typeof ts | null,
  importedRouters: ReadonlyMap<string, string> = new Map(),
  reExportedRouters: ReadonlyMap<string, string> = new Map(),
): {
  defaultFactory?: ExportedFactoryCall
  namedFactories: Map<string, ExportedFactoryCall>
  exportedNamedRouters: Map<string, string>
} {
  const exportedNamedRouters = new Map<string, string>(reExportedRouters)
  const namedFactories = new Map<string, ExportedFactoryCall>()
  const FACTORY_NAME_RE = /^create[A-Z]\w*Router$/
  const IMPORTED_ROUTER_RE = /^[a-z][A-Za-z0-9]*Router$/
  if (tsMod) {
    const sf = tsMod.createSourceFile(
      'handler.ts',
      src,
      tsMod.ScriptTarget.Latest,
      true,
      tsMod.ScriptKind.TS,
    )
    const hasExport = (node: ts.Node): boolean =>
      tsMod.canHaveModifiers(node) &&
      Boolean(tsMod.getModifiers(node)?.some((m) => m.kind === tsMod.SyntaxKind.ExportKeyword))
    const resolvedFactoryAliases = new Map<string, string>(factoryAliases)
    const resolvedNamespaceAliases = new Set<string>(namespaceAliases)
    const resolveFactoryRef = (rawExpr: ts.Expression): string | undefined => {
      const expr = unwrapTsExpr(rawExpr, tsMod)
      if (tsMod.isIdentifier(expr)) {
        return resolvedFactoryAliases.get(expr.text)
      }
      const member = getMemberAccess(expr, tsMod)
      if (member) {
        const obj = unwrapTsExpr(member.object, tsMod)
        if (
          tsMod.isIdentifier(obj) &&
          resolvedNamespaceAliases.has(obj.text) &&
          FACTORY_NAME_RE.test(member.name)
        ) {
          return member.name
        }
        // Property-call factory variants such as `createArticleRouter.follows()` or
        // `articleExpress.createArticleRouter.follows()` (or aliased `make.follows()`).
        const baseFactory = resolveFactoryRef(member.object)
        if (baseFactory && !baseFactory.includes('.') && /^[a-z][A-Za-z0-9-]*$/.test(member.name)) {
          return `${baseFactory}.${member.name}`
        }
      }
      return undefined
    }
    // Pass 0: resolve local variable aliases to imported factories and namespaces transitively
    // (e.g. `const ns = articleExpress; const make = ns.createArticleRouter; const build = make`,
    // `const { createArticleRouter: make } = ns`, and `const { follows } = createArticleRouter`).
    let pass0Changed = true
    while (pass0Changed) {
      pass0Changed = false
      for (const stmt of sf.statements) {
        if (!tsMod.isVariableStatement(stmt)) continue
        for (const decl of stmt.declarationList.declarations) {
          if (!decl.initializer) continue
          if (tsMod.isIdentifier(decl.name)) {
            const init = unwrapTsExpr(decl.initializer, tsMod)
            if (
              tsMod.isIdentifier(init) &&
              resolvedNamespaceAliases.has(init.text) &&
              !resolvedNamespaceAliases.has(decl.name.text)
            ) {
              resolvedNamespaceAliases.add(decl.name.text)
              pass0Changed = true
            }
            if (!resolvedFactoryAliases.has(decl.name.text)) {
              const ref = resolveFactoryRef(decl.initializer)
              if (ref) {
                resolvedFactoryAliases.set(decl.name.text, ref)
                pass0Changed = true
              }
            }
          } else if (tsMod.isObjectBindingPattern(decl.name)) {
            const init = unwrapTsExpr(decl.initializer, tsMod)
            const isNamespace = tsMod.isIdentifier(init) && resolvedNamespaceAliases.has(init.text)
            const baseFactory = !isNamespace ? resolveFactoryRef(init) : undefined
            if (!isNamespace && (!baseFactory || baseFactory.includes('.'))) continue
            for (const el of decl.name.elements) {
              if (!tsMod.isIdentifier(el.name)) continue
              const propName = el.propertyName
                ? tsMod.isIdentifier(el.propertyName) || tsMod.isStringLiteral(el.propertyName)
                  ? el.propertyName.text
                  : undefined
                : el.name.text
              if (!propName || resolvedFactoryAliases.has(el.name.text)) continue
              if (isNamespace && FACTORY_NAME_RE.test(propName)) {
                resolvedFactoryAliases.set(el.name.text, propName)
                pass0Changed = true
              } else if (baseFactory && /^[a-z][A-Za-z0-9-]*$/.test(propName)) {
                resolvedFactoryAliases.set(el.name.text, `${baseFactory}.${propName}`)
                pass0Changed = true
              }
            }
          }
        }
      }
    }
    const varToFactory = new Map<string, ExportedFactoryCall>()
    const varToImportedRouter = new Map<string, string>(importedRouters)
    const resolveImportedRouterRef = (rawExpr: ts.Expression): string | undefined => {
      const expr = unwrapTsExpr(rawExpr, tsMod)
      if (tsMod.isIdentifier(expr)) {
        return varToImportedRouter.get(expr.text)
      }
      const member = getMemberAccess(expr, tsMod)
      if (member) {
        const obj = unwrapTsExpr(member.object, tsMod)
        if (
          tsMod.isIdentifier(obj) &&
          resolvedNamespaceAliases.has(obj.text) &&
          IMPORTED_ROUTER_RE.test(member.name)
        ) {
          return member.name
        }
      }
      return undefined
    }
    let defaultFactory: ExportedFactoryCall | undefined
    const resolveChainRootExpr = (expr: ts.Expression): ts.Expression => {
      let cur = unwrapTsExpr(expr, tsMod)
      while (true) {
        cur = unwrapTsExpr(cur, tsMod)
        if (tsMod.isCallExpression(cur)) {
          const member = getMemberAccess(cur.expression, tsMod)
          if (member && EXPRESS_ROUTER_CHAIN_METHODS.has(member.name.toLowerCase())) {
            cur = unwrapTsExpr(member.object, tsMod)
            continue
          }
        }
        return cur
      }
    }
    const asFactoryCall = (expr: ts.Expression): ExportedFactoryCall | undefined => {
      const cur = resolveChainRootExpr(expr)
      if (tsMod.isCallExpression(cur)) {
        const canonicalFn = resolveFactoryRef(cur.expression)
        if (canonicalFn) {
          return {
            fnName: canonicalFn,
            options: extractLiteralOptionsFromExpr(cur.arguments[0], tsMod),
          }
        }
      }
      if (tsMod.isIdentifier(cur)) {
        return varToFactory.get(cur.text)
      }
      return undefined
    }
    // Pass 1: collect all module-level factory variable declarations and transitive router-variable
    // aliases (e.g. `const base = createArticleRouter(...).get('/a', h); const exported = base`)
    // plus imported package routers (NEVER treating a plain local `Router()` as a package feature
    // router merely because of its variable name).
    let pass1Changed = true
    while (pass1Changed) {
      pass1Changed = false
      for (const stmt of sf.statements) {
        if (!tsMod.isVariableStatement(stmt)) continue
        const isExp = hasExport(stmt)
        for (const decl of stmt.declarationList.declarations) {
          if (!tsMod.isIdentifier(decl.name) || !decl.initializer) continue
          if (!varToFactory.has(decl.name.text)) {
            const call = asFactoryCall(decl.initializer)
            if (call) {
              varToFactory.set(decl.name.text, call)
              if (isExp) namedFactories.set(decl.name.text, call)
              pass1Changed = true
            }
          }
          if (!varToImportedRouter.has(decl.name.text)) {
            const root = resolveChainRootExpr(decl.initializer)
            const importedRouterName = resolveImportedRouterRef(root)
            if (importedRouterName) {
              varToImportedRouter.set(decl.name.text, importedRouterName)
              if (isExp) exportedNamedRouters.set(decl.name.text, importedRouterName)
              pass1Changed = true
            }
          }
        }
      }
    }
    // Pass 2: resolve export assignments and named/default export specifiers against Pass 1.
    for (const stmt of sf.statements) {
      if (tsMod.isExportAssignment(stmt) && !stmt.isExportEquals) {
        const defaultExpr = unwrapTsExpr(stmt.expression, tsMod)
        const direct = asFactoryCall(defaultExpr)
        if (direct) {
          defaultFactory = direct
        }
      } else if (
        tsMod.isExportDeclaration(stmt) &&
        !stmt.moduleSpecifier &&
        stmt.exportClause &&
        tsMod.isNamedExports(stmt.exportClause)
      ) {
        for (const el of stmt.exportClause.elements) {
          const localName = el.propertyName ? el.propertyName.text : el.name.text
          const call = varToFactory.get(localName)
          const importedRouterName = varToImportedRouter.get(localName)
          if (el.name.text === 'default') {
            defaultFactory = call
          } else {
            if (importedRouterName) exportedNamedRouters.set(el.name.text, importedRouterName)
            if (call) namedFactories.set(el.name.text, call)
          }
        }
      }
    }
    return { defaultFactory, namedFactories, exportedNamedRouters }
  }
  for (const [localName, canonicalRouter] of importedRouters) {
    if (
      new RegExp(`\\bexport\\s*\\{[^}]*\\b${localName}\\b[^}]*\\}`).test(src) ||
      new RegExp(`\\bexport\\s+(?:const|let|var)\\s+${localName}\\b`).test(src)
    ) {
      exportedNamedRouters.set(localName, canonicalRouter)
    }
  }
  for (const [localName, canonicalFn] of factoryAliases) {
    if (new RegExp(`export\\s+default\\s+${localName}\\s*\\(`).test(src)) {
      const callRe = new RegExp(`\\b${localName}\\s*\\(\\s*\\{([\\s\\S]*?)\\}\\s*\\)`)
      const options: Record<string, string> = {}
      const match = callRe.exec(src)
      if (match?.[1]) {
        for (const prop of match[1].matchAll(
          /\b([A-Za-z_$][\w$]*)\s*:\s*(true|false|'[^']*'|"[^"]*"|\d+)/g,
        )) {
          options[prop[1]!] = prop[2]!.replace(/^"(.*)"$/, "'$1'")
        }
      }
      return {
        defaultFactory: { fnName: canonicalFn, options },
        namedFactories,
        exportedNamedRouters,
      }
    }
  }
  return { namedFactories, exportedNamedRouters }
}

/**
 * Check whether an optional feature group (e.g. `reactions` covering both `favorite` and
 * `unfavorite`, or `follows` covering `feed`) is enabled via inline factory options.
 */
function isOptionalFeatureEnabledInline(
  feature: string,
  groupRoutes: readonly RegistryRouteEntry[],
  factoryOptions: Readonly<Record<string, string>>,
): boolean {
  const candidateKeys = new Set<string>([`enable${pascalCase(feature)}`])
  for (const route of groupRoutes) {
    if (route.handler) {
      const hPascal = pascalCase(route.handler)
      candidateKeys.add(`enable${hPascal}`)
      candidateKeys.add(`enable${hPascal}s`)
    }
    const tailSeg = route.path
      .split('/')
      .filter((seg) => seg && !seg.startsWith(':'))
      .pop()
    if (tailSeg) {
      const segPascal = pascalCase(tailSeg)
      candidateKeys.add(`enable${segPascal}`)
      candidateKeys.add(`enable${segPascal}s`)
    }
  }
  for (const key of candidateKeys) {
    if (factoryOptions[key] === 'true') return true
  }
  return false
}

/** Join `/api`, optional mount prefix, and route path into a clean normalized HTTP path. */
function formatMountedPath(mountPrefix: string, rawPath: string): string {
  const rawSub = rawPath.startsWith('/') ? rawPath : `/${rawPath}`
  return mountPrefix && rawSub === '/'
    ? `/api${mountPrefix}`
    : `/api${mountPrefix}${rawSub}`.replace(/\/{2,}/g, '/')
}

/** Join `/api`, optional mount prefix, and route path into a clean normalized HTTP route entry. */
function formatMountedRoute(method: string, mountPrefix: string, rawPath: string): string {
  return `${method.toUpperCase()} ${formatMountedPath(mountPrefix, rawPath)}`
}

/**
 * Extract literal HTTP routes (`<router>.get('/path', ...)`, chained `Router().get('/path', ...)`)
 * from ONLY the specified module-level exported router (`default` or a named export) of a mounted
 * handler file, skipping unused helper functions, class/method/arrow scopes, re-exports, and
 * shadowed block/loop/switch-local router declarations.
 */
function extractModuleLevelLiteralRoutes(
  src: string,
  tsMod: typeof ts | null,
  targetExportName = 'default',
): Array<{ method: string; path: string }> {
  const found: Array<{ method: string; path: string }> = []
  if (!tsMod) {
    if (targetExportName !== 'default') return found
    const routePattern =
      /\brouter\.(get|post|put|patch|delete|head|options|all)\(\s*['"]([^'"]+)['"]/g
    let match: RegExpExecArray | null
    while ((match = routePattern.exec(src)) !== null) {
      found.push({ method: match[1]!, path: match[2]! })
    }
    return found
  }

  const sf = tsMod.createSourceFile(
    'handler.ts',
    src,
    tsMod.ScriptTarget.Latest,
    true,
    tsMod.ScriptKind.TS,
  )
  const hasExport = (node: ts.Node): boolean =>
    tsMod.canHaveModifiers(node) &&
    Boolean(tsMod.getModifiers(node)?.some((m) => m.kind === tsMod.SyntaxKind.ExportKeyword))

  let hasExplicitExport = false
  let targetIdent: string | undefined
  let targetExpr: ts.Expression | undefined
  for (const stmt of sf.statements) {
    if (targetExportName === 'default') {
      if (tsMod.isExportAssignment(stmt) && !stmt.isExportEquals) {
        hasExplicitExport = true
        const unwrapped = unwrapTsExpr(stmt.expression, tsMod)
        if (tsMod.isIdentifier(unwrapped)) {
          targetIdent = unwrapped.text
        } else {
          targetExpr = unwrapped
        }
      } else if (
        tsMod.isExportDeclaration(stmt) &&
        stmt.exportClause &&
        tsMod.isNamedExports(stmt.exportClause)
      ) {
        for (const el of stmt.exportClause.elements) {
          if (el.name.text === 'default') {
            hasExplicitExport = true
            if (!stmt.moduleSpecifier) {
              // `export { child as default }` binds the local router variable as the default export.
              targetIdent = el.propertyName ? el.propertyName.text : el.name.text
            }
            // When `stmt.moduleSpecifier` is set (`export { default } from './sub.js'` or
            // `export { child as default } from './sub.js'`), `default` is purely a barrel
            // re-export: leave `targetIdent`/`targetExpr` undefined so an unrelated unmounted
            // local `router` declared in the barrel is NEVER advertised.
          }
        }
      }
    } else {
      if (tsMod.isVariableStatement(stmt) && hasExport(stmt)) {
        for (const decl of stmt.declarationList.declarations) {
          if (tsMod.isIdentifier(decl.name) && decl.name.text === targetExportName) {
            hasExplicitExport = true
            targetIdent = decl.name.text
          }
        }
      } else if (
        tsMod.isExportDeclaration(stmt) &&
        stmt.exportClause &&
        tsMod.isNamedExports(stmt.exportClause)
      ) {
        for (const el of stmt.exportClause.elements) {
          if (el.name.text === targetExportName) {
            hasExplicitExport = true
            if (!stmt.moduleSpecifier) {
              targetIdent = el.propertyName ? el.propertyName.text : el.name.text
            }
          }
        }
      }
    }
  }

  /** Resolve path(s) from an enclosing `router.route('/ping')` chain (e.g. `router.route('/ping').get(a).post(b)`). */
  const extractRouteChainPaths = (rawObj: ts.Expression): string[] | undefined => {
    let cur = unwrapTsExpr(rawObj, tsMod)
    while (tsMod.isCallExpression(cur)) {
      const member = getMemberAccess(cur.expression, tsMod)
      if (!member) return undefined
      const method = member.name.toLowerCase()
      if (method === 'route') {
        return cur.arguments[0] ? extractStringLiteralArgs(cur.arguments[0]!, tsMod) : undefined
      }
      if (!EXPRESS_HTTP_ROUTE_METHODS.has(method)) return undefined
      cur = unwrapTsExpr(member.object, tsMod)
    }
    return undefined
  }

  const recordChainedRoutes = (rawExpr: ts.Expression): void => {
    const expr = unwrapTsExpr(rawExpr, tsMod)
    if (!tsMod.isCallExpression(expr)) return
    const member = getMemberAccess(expr.expression, tsMod)
    if (!member) return
    const method = member.name.toLowerCase()
    if (!EXPRESS_ROUTER_CHAIN_METHODS.has(method)) return
    recordChainedRoutes(member.object)
    if (!EXPRESS_HTTP_ROUTE_METHODS.has(method)) return
    const normalizedMethod = method === 'del' ? 'delete' : method
    const directPaths = expr.arguments[0]
      ? extractStringLiteralArgs(expr.arguments[0]!, tsMod)
      : undefined
    const paths = directPaths ?? extractRouteChainPaths(member.object)
    if (paths) {
      for (const path of paths) {
        found.push({ method: normalizedMethod, path })
      }
    }
  }

  const rootReceiverName = (expr: ts.Expression): string | undefined => {
    let cur = unwrapTsExpr(expr, tsMod)
    while (tsMod.isCallExpression(cur)) {
      const member = getMemberAccess(cur.expression, tsMod)
      if (!member || !EXPRESS_ROUTER_CHAIN_METHODS.has(member.name.toLowerCase())) {
        break
      }
      cur = unwrapTsExpr(member.object, tsMod)
    }
    return tsMod.isIdentifier(cur) ? cur.text : undefined
  }

  if (targetExpr) {
    recordChainedRoutes(targetExpr)
  }

  const targetRouterVar = hasExplicitExport
    ? (targetIdent ?? (targetExpr ? rootReceiverName(targetExpr) : undefined))
    : targetExportName === 'default'
      ? 'router'
      : undefined
  if (!targetRouterVar) return found

  // Follow module-level variable aliases feeding `targetRouterVar` (e.g.
  // `const base = createArticleRouter(...).get('/a', h); const exported = base.post('/b', h); export default exported`)
  // until fixed point. Because `rootReceiverName` stops at non-router calls (such as
  // `ns.createArticleRouter(...)` or `express.Router()`), two distinct router instances created
  // from the same namespace are NEVER treated as aliases of each other.
  const targetRouterVars = new Set<string>([targetRouterVar])
  let aliasChanged = true
  while (aliasChanged) {
    aliasChanged = false
    for (const stmt of sf.statements) {
      if (!tsMod.isVariableStatement(stmt)) continue
      for (const decl of stmt.declarationList.declarations) {
        if (!tsMod.isIdentifier(decl.name) || !decl.initializer) continue
        const rootVar = rootReceiverName(decl.initializer)
        if (!rootVar) continue
        if (targetRouterVars.has(decl.name.text) && !targetRouterVars.has(rootVar)) {
          targetRouterVars.add(rootVar)
          aliasChanged = true
        }
        if (targetRouterVars.has(rootVar) && !targetRouterVars.has(decl.name.text)) {
          targetRouterVars.add(decl.name.text)
          aliasChanged = true
        }
      }
    }
  }

  const isScopeBoundary = (node: ts.Node): boolean =>
    tsMod.isFunctionDeclaration(node) ||
    tsMod.isFunctionExpression(node) ||
    tsMod.isArrowFunction(node) ||
    tsMod.isMethodDeclaration(node) ||
    tsMod.isConstructorDeclaration(node) ||
    tsMod.isGetAccessorDeclaration(node) ||
    tsMod.isSetAccessorDeclaration(node) ||
    tsMod.isClassDeclaration(node) ||
    tsMod.isClassExpression(node)

  const collectBindingNames = (name: ts.BindingName, out: Set<string>): void => {
    if (tsMod.isIdentifier(name)) {
      out.add(name.text)
      return
    }
    if (tsMod.isObjectBindingPattern(name) || tsMod.isArrayBindingPattern(name)) {
      for (const el of name.elements) {
        if (tsMod.isBindingElement(el)) collectBindingNames(el.name, out)
      }
    }
  }

  const collectStatementsDecls = (stmts: readonly ts.Statement[]): Set<string> => {
    const names = new Set<string>()
    for (const s of stmts) {
      if (tsMod.isVariableStatement(s)) {
        for (const d of s.declarationList.declarations) {
          collectBindingNames(d.name, names)
        }
      } else if (
        (tsMod.isFunctionDeclaration(s) || tsMod.isClassDeclaration(s)) &&
        s.name &&
        tsMod.isIdentifier(s.name)
      ) {
        names.add(s.name.text)
      }
    }
    return names
  }

  const collectDeclListDecls = (declList: ts.VariableDeclarationList): Set<string> => {
    const names = new Set<string>()
    for (const d of declList.declarations) {
      collectBindingNames(d.name, names)
    }
    return names
  }

  const visit = (node: ts.Node, shadowed: ReadonlySet<string>): void => {
    if (isScopeBoundary(node)) return
    if (tsMod.isExportAssignment(node)) return
    if (tsMod.isBlock(node)) {
      const localDecls = collectStatementsDecls(node.statements)
      const nextShadowed = localDecls.size > 0 ? new Set([...shadowed, ...localDecls]) : shadowed
      for (const s of node.statements) visit(s, nextShadowed)
      return
    }
    if (tsMod.isSwitchStatement(node)) {
      visit(node.expression, shadowed)
      const switchDecls = new Set<string>()
      for (const clause of node.caseBlock.clauses) {
        for (const name of collectStatementsDecls(clause.statements)) {
          switchDecls.add(name)
        }
      }
      const nextShadowed = switchDecls.size > 0 ? new Set([...shadowed, ...switchDecls]) : shadowed
      for (const clause of node.caseBlock.clauses) {
        if (tsMod.isCaseClause(clause)) visit(clause.expression, nextShadowed)
        for (const s of clause.statements) visit(s, nextShadowed)
      }
      return
    }
    if (tsMod.isForOfStatement(node) || tsMod.isForInStatement(node)) {
      visit(node.expression, shadowed)
      const loopDecls = tsMod.isVariableDeclarationList(node.initializer)
        ? collectDeclListDecls(node.initializer)
        : new Set<string>()
      const nextShadowed = loopDecls.size > 0 ? new Set([...shadowed, ...loopDecls]) : shadowed
      visit(node.statement, nextShadowed)
      return
    }
    if (tsMod.isForStatement(node)) {
      const loopDecls =
        node.initializer && tsMod.isVariableDeclarationList(node.initializer)
          ? collectDeclListDecls(node.initializer)
          : new Set<string>()
      const nextShadowed = loopDecls.size > 0 ? new Set([...shadowed, ...loopDecls]) : shadowed
      if (node.initializer) visit(node.initializer, nextShadowed)
      if (node.condition) visit(node.condition, nextShadowed)
      if (node.incrementor) visit(node.incrementor, nextShadowed)
      visit(node.statement, nextShadowed)
      return
    }
    if (tsMod.isCatchClause(node)) {
      const catchDecls = new Set<string>()
      if (node.variableDeclaration) collectBindingNames(node.variableDeclaration.name, catchDecls)
      const nextShadowed = catchDecls.size > 0 ? new Set([...shadowed, ...catchDecls]) : shadowed
      visit(node.block, nextShadowed)
      return
    }
    if (tsMod.isVariableDeclaration(node) && tsMod.isIdentifier(node.name)) {
      if (
        targetRouterVars.has(node.name.text) &&
        node.initializer &&
        !shadowed.has(node.name.text)
      ) {
        recordChainedRoutes(node.initializer)
      }
      return
    }
    if (tsMod.isCallExpression(node) && node.arguments.length > 0) {
      const member = getMemberAccess(node.expression, tsMod)
      const method = member?.name.toLowerCase()
      if (member && method && EXPRESS_HTTP_ROUTE_METHODS.has(method)) {
        const receiver = rootReceiverName(member.object)
        if (receiver && targetRouterVars.has(receiver) && !shadowed.has(receiver)) {
          const normalizedMethod = method === 'del' ? 'delete' : method
          const directPaths = extractStringLiteralArgs(node.arguments[0]!, tsMod)
          const paths = directPaths ?? extractRouteChainPaths(member.object)
          if (paths) {
            for (const path of paths) {
              found.push({ method: normalizedMethod, path })
            }
          }
        }
      }
    }
    tsMod.forEachChild(node, (child) => visit(child, shadowed))
  }

  const emptyShadowed = new Set<string>()
  for (const stmt of sf.statements) {
    visit(stmt, emptyShadowed)
  }
  return found
}

/** Extract mounted `METHOD /api/...` routes verified against `App/router.ts` (and reachable sub-routers). */
function extractMountedRoutes(
  handlersDir: string,
  files: string[] | undefined,
  catalog: RegistryCatalog,
): ExtractedHandlerRoutes {
  const hasAppRouter = existsSync(resolve(dirname(resolve(handlersDir)), 'App', 'router.ts'))
  if ((!files || files.length === 0) && !hasAppRouter) {
    return { mountedFactories: [], extraMountedRoutes: [] }
  }
  const tsMod = loadTypeScript(handlersDir)
  const mountInfo = collectMountedBindings(handlersDir, tsMod)
  const extraMountedRoutes: string[] = []
  const nonLeafSrcCache = new Map<string, string>()
  for (const { file, exportName, prefix } of mountInfo.nonLeafMounts) {
    if (!existsSync(file)) continue
    try {
      let src = nonLeafSrcCache.get(file)
      if (src === undefined) {
        src = readFileSync(file, 'utf8')
        nonLeafSrcCache.set(file, src)
      }
      for (const lit of extractModuleLevelLiteralRoutes(src, tsMod, exportName)) {
        const formatted = formatMountedRoute(lit.method, prefix, lit.path)
        if (!extraMountedRoutes.includes(formatted)) extraMountedRoutes.push(formatted)
      }
    } catch (_error) {
      // Non-fatal: skip unreadable non-leaf router module.
    }
  }

  let effectiveCatalog = catalog
  let fallbackLoaded = false
  const mounted: Record<string, string[]> = {}
  const mountedFactories: MountedFactoryInfo[] = []
  const factoryImportPattern =
    /import\s*\{([^}]+)\}\s*from\s*['"](@molecule\/[a-z0-9-]+)(?:\/[^'"]*)?['"]/g
  const namespaceImportPattern =
    /import\s*\*\s*as\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*from\s*['"](@molecule\/[a-z0-9-]+)(?:\/[^'"]*)?['"]/g
  const FACTORY_NAME_RE = /^create[A-Z]\w*Router$/
  const IMPORTED_ROUTER_NAME_RE = /^[a-z][A-Za-z0-9]*Router$/
  type PkgFactoryImportInfo = {
    factoryAliases: Map<string, string>
    namespaceAliases: Set<string>
    importedRouters: Map<string, string>
    reExportedRouters: Map<string, string>
  }
  const collectPackageFactoryImports = (src: string): Map<string, PkgFactoryImportInfo> => {
    const byPkg = new Map<string, PkgFactoryImportInfo>()
    const ensure = (pkg: string): PkgFactoryImportInfo => {
      let entry = byPkg.get(pkg)
      if (!entry) {
        entry = {
          factoryAliases: new Map<string, string>(),
          namespaceAliases: new Set<string>(),
          importedRouters: new Map<string, string>(),
          reExportedRouters: new Map<string, string>(),
        }
        byPkg.set(pkg, entry)
      }
      return entry
    }
    if (tsMod) {
      const sf = tsMod.createSourceFile(
        'imports.ts',
        src,
        tsMod.ScriptTarget.Latest,
        true,
        tsMod.ScriptKind.TS,
      )
      for (const stmt of sf.statements) {
        if (
          tsMod.isImportDeclaration(stmt) &&
          tsMod.isStringLiteral(stmt.moduleSpecifier) &&
          stmt.importClause &&
          !stmt.importClause.isTypeOnly
        ) {
          const pkgMatch = /^(@molecule\/[a-z0-9-]+)(?:\/.*)?$/.exec(stmt.moduleSpecifier.text)
          if (!pkgMatch?.[1]) continue
          const pkg = pkgMatch[1]
          const bindings = stmt.importClause.namedBindings
          if (!bindings) continue
          if (tsMod.isNamedImports(bindings)) {
            for (const el of bindings.elements) {
              if (el.isTypeOnly) continue
              const importedName = el.propertyName ? el.propertyName.text : el.name.text
              if (FACTORY_NAME_RE.test(importedName)) {
                ensure(pkg).factoryAliases.set(el.name.text, importedName)
              } else if (IMPORTED_ROUTER_NAME_RE.test(importedName)) {
                ensure(pkg).importedRouters.set(el.name.text, importedName)
              }
            }
          } else if (tsMod.isNamespaceImport(bindings)) {
            ensure(pkg).namespaceAliases.add(bindings.name.text)
          }
        } else if (
          tsMod.isExportDeclaration(stmt) &&
          !stmt.isTypeOnly &&
          stmt.moduleSpecifier &&
          tsMod.isStringLiteral(stmt.moduleSpecifier) &&
          stmt.exportClause &&
          tsMod.isNamedExports(stmt.exportClause)
        ) {
          const pkgMatch = /^(@molecule\/[a-z0-9-]+)(?:\/.*)?$/.exec(stmt.moduleSpecifier.text)
          if (!pkgMatch?.[1]) continue
          const pkg = pkgMatch[1]
          for (const el of stmt.exportClause.elements) {
            if (el.isTypeOnly) continue
            const importedName = el.propertyName ? el.propertyName.text : el.name.text
            if (IMPORTED_ROUTER_NAME_RE.test(importedName)) {
              ensure(pkg).reExportedRouters.set(el.name.text, importedName)
            }
          }
        }
      }
      return byPkg
    }
    for (const imp of src.matchAll(factoryImportPattern)) {
      const pkg = imp[2]!
      for (const part of imp[1]!.split(',')) {
        const cleaned = part.trim()
        if (!cleaned || /^type\s+/.test(cleaned)) continue
        const asMatch = /^([A-Za-z_$][A-Za-z0-9_$]*)\s+as\s+([A-Za-z_$][A-Za-z0-9_$]*)$/.exec(
          cleaned,
        )
        const importedName = asMatch ? asMatch[1]! : cleaned
        const localName = asMatch ? asMatch[2]! : cleaned
        if (FACTORY_NAME_RE.test(importedName)) {
          ensure(pkg).factoryAliases.set(localName, importedName)
        } else if (IMPORTED_ROUTER_NAME_RE.test(importedName)) {
          ensure(pkg).importedRouters.set(localName, importedName)
        }
      }
    }
    for (const imp of src.matchAll(namespaceImportPattern)) {
      ensure(imp[2]!).namespaceAliases.add(imp[1]!)
    }
    return byPkg
  }

  for (const file of files ?? []) {
    if (file === 'index.ts') continue
    const fileMounts = mountInfo.bindingsByFile.get(file)
    // When App/router.ts is present, ONLY handlers reachable via mount edges from App/router.ts
    // are mounted. Even without App/router.ts, skip files explicitly imported without `.use(...)`.
    if (mountInfo.hasAuthoritativeRouter && !fileMounts) continue
    if (!mountInfo.hasAuthoritativeRouter && mountInfo.importedFiles.has(file) && !fileMounts) {
      continue
    }
    const defaultPrefixes = mountInfo.hasAuthoritativeRouter
      ? (fileMounts?.defaultPrefixes ?? [])
      : fileMounts && fileMounts.defaultPrefixes.length > 0
        ? fileMounts.defaultPrefixes
        : ['']
    const defaultMounted = defaultPrefixes.length > 0

    try {
      const src = readFileSync(join(handlersDir, file), 'utf8')
      const routes: string[] = []
      const pushRoute = (entry: string): void => {
        if (!routes.includes(entry)) routes.push(entry)
      }

      // 1. Derive routes generically from exported package router factories + verified mounts.
      for (const [
        pkg,
        { factoryAliases, namespaceAliases, importedRouters, reExportedRouters },
      ] of collectPackageFactoryImports(src)) {
        if (
          factoryAliases.size === 0 &&
          namespaceAliases.size === 0 &&
          importedRouters.size === 0 &&
          reExportedRouters.size === 0
        ) {
          continue
        }

        const inspected = inspectHandlerFactoryExports(
          src,
          factoryAliases,
          namespaceAliases,
          tsMod,
          importedRouters,
          reExportedRouters,
        )
        if (
          !inspected.defaultFactory &&
          inspected.namedFactories.size === 0 &&
          inspected.exportedNamedRouters.size === 0
        ) {
          continue
        }

        if (!effectiveCatalog[pkg] && !fallbackLoaded) {
          fallbackLoaded = true
          const fallback = loadFallbackRegistryCatalog()
          if (Object.keys(fallback).length > 0) {
            effectiveCatalog = { ...fallback, ...effectiveCatalog }
          }
        }
        const entry = effectiveCatalog[pkg]
        const rawPrimaryMounts: Array<{ factory: ExportedFactoryCall; prefixes: string[] }> = []
        if (defaultMounted && inspected.defaultFactory) {
          rawPrimaryMounts.push({ factory: inspected.defaultFactory, prefixes: defaultPrefixes })
        }
        if (fileMounts) {
          for (const [exportName, prefixes] of fileMounts.namedPrefixes) {
            const namedFactory = inspected.namedFactories.get(exportName)
            if (namedFactory && prefixes.length > 0) {
              rawPrimaryMounts.push({ factory: namedFactory, prefixes })
            }
          }
        } else if (!mountInfo.hasAuthoritativeRouter) {
          for (const namedFactory of inspected.namedFactories.values()) {
            rawPrimaryMounts.push({ factory: namedFactory, prefixes: defaultPrefixes })
          }
        }
        const routesByOptional = new Map<string, RegistryRouteEntry[]>()
        for (const route of entry?.routes ?? []) {
          if (!route.optional) continue
          const list = routesByOptional.get(route.optional) ?? []
          list.push(route)
          routesByOptional.set(route.optional, list)
        }
        const optionalFeatures = [...routesByOptional.keys()]
        const standaloneOptionalFeature = (fnName: string): string | undefined => {
          const dotIdx = fnName.indexOf('.')
          if (dotIdx !== -1) {
            const sub = fnName.slice(dotIdx + 1).toLowerCase()
            for (const opt of optionalFeatures) {
              if (opt.toLowerCase() === sub || opt.replace(/-/g, '').toLowerCase() === sub) {
                return opt
              }
            }
            return undefined
          }
          for (const opt of optionalFeatures) {
            const suffix = `${pascalCase(opt)}Router`
            if (fnName.endsWith(suffix) && fnName.length > `create${suffix}`.length) {
              return opt
            }
          }
          return undefined
        }
        const primaryMounts: Array<{ factory: ExportedFactoryCall; prefixes: string[] }> = []
        const standaloneOptionalMounts = new Map<string, string[]>()
        for (const mount of rawPrimaryMounts) {
          const optFeature = standaloneOptionalFeature(mount.factory.fnName)
          if (optFeature) {
            const list = standaloneOptionalMounts.get(optFeature) ?? []
            for (const prefix of mount.prefixes) {
              if (!list.includes(prefix)) list.push(prefix)
            }
            standaloneOptionalMounts.set(optFeature, list)
          } else {
            primaryMounts.push(mount)
          }
        }
        for (const mount of primaryMounts) {
          mountedFactories.push({
            pkg,
            file,
            options: mount.factory.options,
            prefixes: [...mount.prefixes],
          })
        }
        if (!entry?.routes?.length) continue
        for (const route of entry.routes) {
          if (!route.optional) {
            for (const mount of primaryMounts) {
              for (const prefix of mount.prefixes) {
                pushRoute(formatMountedRoute(route.method, prefix, route.path))
              }
            }
            continue
          }
          const standalonePrefixes = standaloneOptionalMounts.get(route.optional)
          if (standalonePrefixes && standalonePrefixes.length > 0) {
            for (const prefix of standalonePrefixes) {
              pushRoute(formatMountedRoute(route.method, prefix, route.path))
            }
          }
          const optRouterIdent = featureRouterName(route.optional)
          for (const [exportName, canonicalRouter] of inspected.exportedNamedRouters) {
            if (canonicalRouter !== optRouterIdent) continue
            const namedPrefixes = fileMounts?.namedPrefixes.get(exportName)
            const mountedAsNamed = mountInfo.hasAuthoritativeRouter
              ? Boolean(namedPrefixes?.length)
              : true
            if (mountedAsNamed) {
              for (const prefix of namedPrefixes?.length ? namedPrefixes : defaultPrefixes) {
                pushRoute(formatMountedRoute(route.method, prefix, route.path))
              }
            }
          }
          // Evaluate inline factory options independently of named/standalone feature mounts so
          // mounting `createArticleRouter({ enableFeed: true })` at `/v1` AND `followsRouter` at
          // `/v2` preserves BOTH mounted endpoints.
          for (const mount of primaryMounts) {
            if (
              isOptionalFeatureEnabledInline(
                route.optional,
                routesByOptional.get(route.optional) ?? [route],
                mount.factory.options,
              )
            ) {
              for (const prefix of mount.prefixes) {
                pushRoute(formatMountedRoute(route.method, prefix, route.path))
              }
            }
          }
        }
      }

      // 2. Also capture module-level literal `<router>.<method>(...)` routes on every mounted
      //    default or named router export (ignoring shadowed routers in helpers/blocks/loops/switches).
      if (defaultMounted) {
        for (const lit of extractModuleLevelLiteralRoutes(src, tsMod, 'default')) {
          for (const prefix of defaultPrefixes) {
            pushRoute(formatMountedRoute(lit.method, prefix, lit.path))
          }
        }
      }
      if (fileMounts) {
        for (const [exportName, prefixes] of fileMounts.namedPrefixes) {
          if (prefixes.length === 0) continue
          for (const lit of extractModuleLevelLiteralRoutes(src, tsMod, exportName)) {
            for (const prefix of prefixes) {
              pushRoute(formatMountedRoute(lit.method, prefix, lit.path))
            }
          }
        }
      }

      if (routes.length > 0) mounted[file] = routes
    } catch (_error) {
      // Skip unreadable handler files cleanly.
    }
  }
  return {
    mountedRoutes: Object.keys(mounted).length > 0 ? mounted : undefined,
    mountedFactories,
    extraMountedRoutes,
  }
}

/** Format a responseRecord field compactly (default type is string). */
function formatRecordField(field: { name: string; type: string; optional?: boolean }): string {
  const opt = field.optional ? '?' : ''
  const compactType = field.type.replace(/\s+/g, ' ').replace(/;\s*/g, ';').trim()
  if (compactType === 'string') return `${field.name}${opt}`
  return `${field.name}${opt}:${compactType}`
}

/** Extract compact response model summaries generically from registry `responseRecord` metadata. */
function extractResourceModels(
  packages: ReadonlySet<string>,
  catalog: RegistryCatalog,
): Record<string, string> | undefined {
  const models: Record<string, string> = {}
  for (const pkg of packages) {
    const record = catalog[pkg]?.responseRecord
    if (!record || !Array.isArray(record.fields) || record.fields.length === 0) continue
    models[record.name] = record.fields.map(formatRecordField).join(', ')
  }
  return Object.keys(models).length > 0 ? models : undefined
}

const INTERNAL_ROUTER_OPTION_RE = /^(?:register|rateLimit|enable|requireAccess)/

/** Locate an installed `@molecule/*` package directory by walking up from candidate roots. */
function findInstalledPackageDir(
  pkg: string,
  roots: readonly (string | undefined)[],
): string | null {
  for (const root of roots) {
    if (!root) continue
    for (let dir = root; ; dir = dirname(dir)) {
      const candidate = join(dir, 'node_modules', pkg)
      if (existsSync(join(candidate, 'package.json'))) return candidate
      if (dirname(dir) === dir) break
    }
  }
  return null
}

/**
 * Derive non-flag behavioral defaults (such as `preserveSlug:'published'` or
 * `allowGuestComments:false`) generically from the installed package's router implementation /
 * declarations or registry metadata, without relying on legacy inline `expressRouter` templates.
 */
function extractPackageRouterDefaults(
  pkg: string,
  entry: RegistryPackageMeta | undefined,
  searchRoots: readonly (string | undefined)[],
  explicitOptions: Readonly<Record<string, string>>,
): string[] {
  const defaults = new Map<string, string>()
  const addDefault = (key: string, value: string): void => {
    if (key in explicitOptions || INTERNAL_ROUTER_OPTION_RE.test(key) || defaults.has(key)) return
    defaults.set(key, value)
  }

  // 1. Inspect installed package `dist/router.js` (and `dist/router.d.ts`) directly.
  const pkgDir = findInstalledPackageDir(pkg, searchRoots)
  if (pkgDir) {
    const routerJs = join(pkgDir, 'dist', 'router.js')
    if (existsSync(routerJs)) {
      try {
        const jsSrc = readFileSync(routerJs, 'utf8')
        for (const m of jsSrc.matchAll(
          /\boptions\.([a-z][A-Za-z0-9]+)\s*\?\?\s*('[^']+'|"[^"]+"|true|false)/g,
        )) {
          addDefault(m[1]!, m[2]!.replace(/^"(.*)"$/, "'$1'"))
        }
      } catch (_error) {
        // Non-fatal: continue to declarations / registry metadata.
      }
    }
    const routerDts = join(pkgDir, 'dist', 'router.d.ts')
    if (defaults.size === 0 && existsSync(routerDts)) {
      try {
        const dtsSrc = readFileSync(routerDts, 'utf8')
        for (const m of dtsSrc.matchAll(
          /\/\*\*[\s\S]*?[Dd]efaults?\s+to\s+`?('[^']+'|true|false)`?[\s\S]*?\*\/\s*([a-z][A-Za-z0-9]+)\??:/g,
        )) {
          addDefault(m[2]!, m[1]!)
        }
      } catch (_error) {
        // Non-fatal: continue to registry metadata.
      }
    }
  }

  // 2. Inspect structured registry metadata (`routerDefaults`, `decisionGuide.configuration`,
  // and `declarations` for tri-state policy options such as `preserveSlug?: boolean | 'published'`).
  if (entry?.routerDefaults && typeof entry.routerDefaults === 'object') {
    for (const [key, val] of Object.entries(entry.routerDefaults)) {
      const formatted = typeof val === 'string' ? `'${val}'` : String(val)
      addDefault(key, formatted)
    }
  }
  for (const line of entry?.decisionGuide?.configuration ?? []) {
    for (const m of line.matchAll(
      /`([a-z][A-Za-z0-9]+)`[^.;]*?\bdefaults?(?:\s+to)?\s+`?('[^']+'|true|false)`?/gi,
    )) {
      addDefault(m[1]!, m[2]!)
    }
  }
  if (entry?.declarations && typeof entry.declarations === 'object') {
    for (const [declName, declText] of Object.entries(entry.declarations)) {
      if (typeof declText !== 'string') continue
      for (const m of declText.matchAll(
        /\/\*\*[\s\S]*?[Dd]efaults?\s+to\s+`?('[^']+'|true|false)`?[\s\S]*?\*\/\s*([a-z][A-Za-z0-9]+)\??:/g,
      )) {
        addDefault(m[2]!, m[1]!)
      }
      if (/^(?:Update\w*Input|\w*RouterOptions)$/.test(declName)) {
        for (const m of declText.matchAll(/\b([a-z][A-Za-z0-9]+)\?:\s*boolean\s*\|\s*('[^']+')/g)) {
          addDefault(m[1]!, m[2]!)
        }
      }
    }
  }

  // 3. Backward-compatible fallback for pre-sync registries that still carry inline expressRouter.
  if (defaults.size === 0 && entry?.expressRouter) {
    for (const m of entry.expressRouter.matchAll(
      /\b([a-z][A-Za-z0-9]+):\s*[A-Za-z0-9_.]+\.\1\s*\?\?\s*('[^']+'|true|false)/g,
    )) {
      addDefault(m[1]!, m[2]!)
    }
  }

  return [...defaults.entries()].map(([k, v]) => `${k}:${v}`)
}

/** Extract top-level property keys from an object literal starting immediately after `{`. */
function extractObjectLiteralKeys(
  src: string,
  openBraceContentStart: number,
): string[] | undefined {
  let depth = 1
  let end = -1
  let quote: string | null = null
  for (let i = openBraceContentStart; i < src.length; i++) {
    const ch = src[i]!
    if (quote) {
      if (ch === '\\') {
        i++
        continue
      }
      if (ch === quote) quote = null
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch
      continue
    }
    if (ch === '{') depth++
    else if (ch === '}') {
      depth--
      if (depth === 0) {
        end = i
        break
      }
    }
  }
  if (end === -1) return undefined
  const body = src.slice(openBraceContentStart, end)
  if (/\berror\s*:/.test(body)) return undefined
  const keys: string[] = []
  let propDepth = 0
  let segStart = 0
  let segQuote: string | null = null
  const pushSeg = (seg: string): void => {
    const part = seg.trim()
    if (!part) return
    const keyMatch = /^([A-Za-z_$][A-Za-z0-9_$]*)(?:\s*:|\s*$)/.exec(part)
    if (keyMatch?.[1] && !keys.includes(keyMatch[1])) keys.push(keyMatch[1])
  }
  for (let i = 0; i < body.length; i++) {
    const ch = body[i]!
    if (segQuote) {
      if (ch === '\\') {
        i++
        continue
      }
      if (ch === segQuote) segQuote = null
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      segQuote = ch
      continue
    }
    if (ch === '{' || ch === '(' || ch === '[') propDepth++
    else if (ch === '}' || ch === ')' || ch === ']') propDepth = Math.max(0, propDepth - 1)
    else if (ch === ',' && propDepth === 0) {
      pushSeg(body.slice(segStart, i))
      segStart = i + 1
    }
  }
  pushSeg(body.slice(segStart))
  return keys.includes('data') ? keys : undefined
}

/** Extract top-level object keys from `res.json({ data: ... })` or `const x = { data: ... }; res.json(x)`. */
function extractResJsonDataEnvelopeKeys(src: string): string[] | undefined {
  const callRe = /\bres(?:\.status\(\s*200\s*\))?\.json\(\s*\{/g
  let m: RegExpExecArray | null
  while ((m = callRe.exec(src)) !== null) {
    const keys = extractObjectLiteralKeys(src, m.index + m[0].length)
    if (keys) return keys
  }
  for (const idMatch of src.matchAll(
    /\bres(?:\.status\(\s*200\s*\))?\.json\(\s*([A-Za-z_$][\w$]*)\s*\)/g,
  )) {
    const varName = idMatch[1]!.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const assignRe = new RegExp(`\\b(?:const|let|var)\\s+${varName}\\s*=\\s*\\{`, 'g')
    let assignMatch: RegExpExecArray | null
    while ((assignMatch = assignRe.exec(src)) !== null) {
      const keys = extractObjectLiteralKeys(src, assignMatch.index + assignMatch[0].length)
      if (keys) return keys
    }
  }
  return undefined
}

/** Extract the element type identifier name if `typeNode` represents `Elem[]` or `Array<Elem>`. */
function extractArrayElementTypeName(
  rawNode: ts.TypeNode | undefined,
  tsMod: typeof ts,
): string | undefined {
  if (!rawNode) return undefined
  let node: ts.TypeNode = rawNode
  while (tsMod.isParenthesizedTypeNode(node)) node = node.type
  if (
    tsMod.isTypeOperatorNode(node) &&
    node.operator === tsMod.SyntaxKind.ReadonlyKeyword &&
    node.type
  ) {
    return extractArrayElementTypeName(node.type, tsMod)
  }
  if (tsMod.isArrayTypeNode(node)) {
    let elem = node.elementType
    while (tsMod.isParenthesizedTypeNode(elem)) elem = elem.type
    if (tsMod.isTypeReferenceNode(elem) && tsMod.isIdentifier(elem.typeName)) {
      return elem.typeName.text
    }
    return undefined
  }
  if (
    tsMod.isTypeReferenceNode(node) &&
    tsMod.isIdentifier(node.typeName) &&
    (node.typeName.text === 'Array' || node.typeName.text === 'ReadonlyArray') &&
    node.typeArguments?.length === 1
  ) {
    let elem = node.typeArguments[0]!
    while (tsMod.isParenthesizedTypeNode(elem)) elem = elem.type
    if (tsMod.isTypeReferenceNode(elem) && tsMod.isIdentifier(elem.typeName)) {
      return elem.typeName.text
    }
  }
  return undefined
}

/** Extract property names from a TypeScript type literal / interface member list. */
function extractTypeMemberNames(
  members: readonly ts.TypeElement[],
  tsMod: typeof ts,
): { names: string[]; dataType?: ts.TypeNode } {
  const names: string[] = []
  let dataType: ts.TypeNode | undefined
  for (const member of members) {
    if (!tsMod.isPropertySignature(member) || !member.name) continue
    const propName = tsMod.isIdentifier(member.name)
      ? member.name.text
      : tsMod.isStringLiteral(member.name)
        ? member.name.text
        : undefined
    if (!propName) continue
    if (!names.includes(propName)) names.push(propName)
    if (propName === 'data') dataType = member.type
  }
  return { names, dataType }
}

/**
 * Extract verified pagination fields from a `.d.ts` source matching `recordName` (or an explicit
 * `expectedTypeName` referenced by the list service return type). Never matches an unrelated
 * `Paginated*` interface whose `data` array holds a different entity type (such as
 * `PaginatedReviews { data: Review[] }` when inspecting `Book`).
 */
function extractPaginatedInterfaceFields(
  dtsSrc: string,
  recordName: string,
  tsMod: typeof ts | null,
  expectedTypeName?: string,
): string[] | undefined {
  if (tsMod) {
    const sf = tsMod.createSourceFile(
      'types.d.ts',
      dtsSrc,
      tsMod.ScriptTarget.Latest,
      true,
      tsMod.ScriptKind.TS,
    )
    let genericMatch: string[] | undefined
    for (const stmt of sf.statements) {
      let declName: string | undefined
      let typeParams: readonly ts.TypeParameterDeclaration[] | undefined
      let members: readonly ts.TypeElement[] | undefined
      if (tsMod.isInterfaceDeclaration(stmt)) {
        declName = stmt.name.text
        typeParams = stmt.typeParameters
        members = stmt.members
      } else if (tsMod.isTypeAliasDeclaration(stmt) && tsMod.isTypeLiteralNode(stmt.type)) {
        declName = stmt.name.text
        typeParams = stmt.typeParameters
        members = stmt.type.members
      }
      if (!declName || !members) continue
      if (expectedTypeName ? declName !== expectedTypeName : !/^Paginated/.test(declName)) continue
      const { names, dataType } = extractTypeMemberNames(members, tsMod)
      if (!names.includes('data')) continue
      if (expectedTypeName) return names
      const elemName = extractArrayElementTypeName(dataType, tsMod)
      if (!elemName) continue
      if (elemName === recordName) return names
      const matchingParam = typeParams?.find((tp) => tp.name.text === elemName)
      if (matchingParam) {
        if (
          matchingParam.default &&
          tsMod.isTypeReferenceNode(matchingParam.default) &&
          tsMod.isIdentifier(matchingParam.default.typeName) &&
          matchingParam.default.typeName.text !== recordName
        ) {
          continue
        }
        genericMatch ??= names
      }
    }
    return genericMatch
  }

  // Regex fallback when TypeScript compiler is unavailable.
  const ifaceRe = /\binterface\s+(Paginated\w*)\s*(?:<([^>]*)>)?[^{]*\{([\s\S]*?)\}/g
  let genericFallback: string[] | undefined
  let m: RegExpExecArray | null
  while ((m = ifaceRe.exec(dtsSrc)) !== null) {
    const ifaceName = m[1]!
    if (expectedTypeName && ifaceName !== expectedTypeName) continue
    const typeParamsRaw = m[2] ?? ''
    const typeParamNames = new Set(
      typeParamsRaw
        .split(',')
        .map((p) => p.trim().split(/[\s=<]/)[0]!)
        .filter(Boolean),
    )
    const cleaned = m[3]!.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
    const fields: string[] = []
    let dataElem: string | undefined
    for (const prop of cleaned.matchAll(
      /(?:^|[;\n])\s*(?:readonly\s+)?([a-zA-Z_$][\w$]*)\??\s*:\s*([^;\n]+)/g,
    )) {
      const name = prop[1]!
      if (!fields.includes(name)) fields.push(name)
      if (name === 'data') {
        const arrMatch =
          /^(?:readonly\s+)?([A-Za-z_$][\w$]*)\s*\[\s*\]/.exec(prop[2]!.trim()) ??
          /^(?:Readonly)?Array<\s*([A-Za-z_$][\w$]*)\s*>/.exec(prop[2]!.trim())
        dataElem = arrMatch?.[1]
      }
    }
    if (!fields.includes('data')) continue
    if (expectedTypeName) return fields
    if (dataElem === recordName) return fields
    if (dataElem && typeParamNames.has(dataElem)) genericFallback ??= fields
  }
  return genericFallback
}

type ServiceListReturnShape =
  | { kind: 'bare-array' }
  | { kind: 'envelope'; fields: string[] }
  | { kind: 'type-ref'; typeName: string }
  | { kind: 'other' }

/** Inspect a service function's declared return type in `dist/*.d.ts` via TypeScript AST. */
function inspectServiceListReturnType(
  pkgDir: string,
  exportedName: string,
  recordName: string,
  tsMod: typeof ts | null,
): ServiceListReturnShape | null {
  if (!tsMod) {
    const escapedExport = exportedName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const escapedRec = recordName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const bareReturnRe = new RegExp(
      `\\bfunction\\s+${escapedExport}\\b[\\s\\S]*?\\)\\s*:\\s*Promise<\\s*(?:${escapedRec}\\s*\\[\\]|(?:Readonly)?Array<\\s*${escapedRec}\\s*>)\\s*>`,
    )
    for (const dtsRel of ['dist/service.d.ts', 'dist/index.d.ts', 'dist/types.d.ts']) {
      const dtsPath = join(pkgDir, dtsRel)
      if (!existsSync(dtsPath)) continue
      try {
        if (bareReturnRe.test(readFileSync(dtsPath, 'utf8'))) return { kind: 'bare-array' }
      } catch (_error) {
        // Non-fatal.
      }
    }
    return null
  }

  for (const dtsRel of ['dist/service.d.ts', 'dist/index.d.ts', 'dist/types.d.ts']) {
    const dtsPath = join(pkgDir, dtsRel)
    if (!existsSync(dtsPath)) continue
    let dtsSrc: string
    try {
      dtsSrc = readFileSync(dtsPath, 'utf8')
    } catch (_error) {
      continue
    }
    const sf = tsMod.createSourceFile(
      dtsPath,
      dtsSrc,
      tsMod.ScriptTarget.Latest,
      true,
      tsMod.ScriptKind.TS,
    )
    let returnType: ts.TypeNode | undefined
    for (const stmt of sf.statements) {
      if (tsMod.isFunctionDeclaration(stmt) && stmt.name?.text === exportedName && stmt.type) {
        returnType = stmt.type
        break
      }
      if (tsMod.isVariableStatement(stmt)) {
        for (const decl of stmt.declarationList.declarations) {
          if (
            tsMod.isIdentifier(decl.name) &&
            decl.name.text === exportedName &&
            decl.type &&
            tsMod.isFunctionTypeNode(decl.type)
          ) {
            returnType = decl.type.type
            break
          }
        }
        if (returnType) break
      }
    }
    if (!returnType) continue
    while (tsMod.isParenthesizedTypeNode(returnType)) returnType = returnType.type
    if (
      tsMod.isTypeReferenceNode(returnType) &&
      tsMod.isIdentifier(returnType.typeName) &&
      returnType.typeName.text === 'Promise' &&
      returnType.typeArguments?.length === 1
    ) {
      returnType = returnType.typeArguments[0]!
      while (tsMod.isParenthesizedTypeNode(returnType)) returnType = returnType.type
    }
    if (extractArrayElementTypeName(returnType, tsMod) === recordName) {
      return { kind: 'bare-array' }
    }
    if (tsMod.isTypeLiteralNode(returnType)) {
      const { names } = extractTypeMemberNames(returnType.members, tsMod)
      return names.includes('data') ? { kind: 'envelope', fields: names } : { kind: 'other' }
    }
    if (tsMod.isTypeReferenceNode(returnType) && tsMod.isIdentifier(returnType.typeName)) {
      return { kind: 'type-ref', typeName: returnType.typeName.text }
    }
    return { kind: 'other' }
  }
  return null
}

type HandlerReturnInspection =
  | { kind: 'bare-array' }
  | { kind: 'envelope'; fields: string[] }
  | { kind: 'resolved-other' }
  | null

const ARRAY_PRESERVING_METHODS = new Set([
  'map',
  'filter',
  'slice',
  'concat',
  'tosorted',
  'toreversed',
  'sort',
  'reverse',
  'flat',
  'flatmap',
])

/**
 * Inspect an installed list handler's `res.json(...)` call via TypeScript AST to determine its
 * exact HTTP response shape (inline object envelope, `findMany` bare array, array-preserving
 * transforms like `.map(...)`, or imported service function return type). Uses AST exclusively
 * when TypeScript is available so commented-out `// res.json(...)` lines can never mislead it.
 */
function inspectHandlerJsReturnEnvelope(
  jsSrc: string,
  pkgDir: string | null,
  entry: RegistryCatalog[string] | undefined,
  recordName: string,
  tsMod: typeof ts | null,
  handlerName?: string,
  handlerFilePath?: string,
  visitedFiles: ReadonlySet<string> = new Set(),
): HandlerReturnInspection {
  const lookupTypeNameFields = (typeName: string): string[] | undefined => {
    if (pkgDir) {
      for (const dtsRel of ['dist/types.d.ts', 'dist/index.d.ts', 'dist/service.d.ts']) {
        const dtsPath = join(pkgDir, dtsRel)
        if (!existsSync(dtsPath)) continue
        try {
          const fields = extractPaginatedInterfaceFields(
            readFileSync(dtsPath, 'utf8'),
            recordName,
            tsMod,
            typeName,
          )
          if (fields) return fields
        } catch (_error) {
          // Non-fatal.
        }
      }
    }
    if (entry?.declarations && typeof entry.declarations === 'object') {
      const declText = entry.declarations[typeName]
      if (typeof declText === 'string') {
        return extractPaginatedInterfaceFields(declText, recordName, tsMod, typeName)
      }
    }
    return undefined
  }

  if (tsMod) {
    const sf = tsMod.createSourceFile(
      'handler.js',
      jsSrc,
      tsMod.ScriptTarget.Latest,
      true,
      tsMod.ScriptKind.JS,
    )
    const importAliases = new Map<string, string>()
    const importSpecifiers = new Map<string, { specifier: string; importedName: string }>()
    const exportAliases = new Map<string, string>()
    const localValueAliases = new Map<string, string>()
    const reExportTargets = new Map<string, { specifier: string; importedName: string }>()
    const exportedLocals = new Set<string>()
    const topScope = new Map<string, ts.Expression>()
    const callSites: Array<{
      arg: ts.Expression
      scope: Map<string, ts.Expression>
      fnName?: string
      isExported: boolean
    }> = []

    const hasExportModifier = (node: ts.Node): boolean =>
      tsMod.canHaveModifiers(node) &&
      Boolean(tsMod.getModifiers(node)?.some((m) => m.kind === tsMod.SyntaxKind.ExportKeyword))
    const hasDefaultModifier = (node: ts.Node): boolean =>
      tsMod.canHaveModifiers(node) &&
      Boolean(tsMod.getModifiers(node)?.some((m) => m.kind === tsMod.SyntaxKind.DefaultKeyword))

    const isResJsonCall = (call: ts.CallExpression, resParamName: string): boolean => {
      const member = getMemberAccess(call.expression, tsMod)
      if (!member || member.name !== 'json' || call.arguments.length !== 1) return false
      const obj = unwrapTsExpr(member.object, tsMod)
      if (tsMod.isIdentifier(obj) && obj.text === resParamName) return true
      if (tsMod.isCallExpression(obj)) {
        const inner = getMemberAccess(obj.expression, tsMod)
        if (inner && inner.name === 'status' && obj.arguments.length === 1) {
          const statusArg = unwrapTsExpr(obj.arguments[0]!, tsMod)
          const resObj = unwrapTsExpr(inner.object, tsMod)
          if (
            tsMod.isIdentifier(resObj) &&
            resObj.text === resParamName &&
            tsMod.isNumericLiteral(statusArg) &&
            statusArg.text === '200'
          ) {
            return true
          }
        }
      }
      return false
    }

    const extractResParamName = (
      params: readonly ts.ParameterDeclaration[],
      fallback: string,
    ): string => {
      const second = params[1]
      if (second && tsMod.isIdentifier(second.name)) return second.name.text
      return fallback
    }

    const extractAstObjectKeys = (obj: ts.ObjectLiteralExpression): string[] => {
      const keys: string[] = []
      for (const prop of obj.properties) {
        let name: string | undefined
        if (tsMod.isPropertyAssignment(prop) || tsMod.isMethodDeclaration(prop)) {
          if (tsMod.isIdentifier(prop.name) || tsMod.isStringLiteral(prop.name)) {
            name = prop.name.text
          }
        } else if (tsMod.isShorthandPropertyAssignment(prop)) {
          name = prop.name.text
        }
        if (name && !keys.includes(name)) keys.push(name)
      }
      return keys
    }

    // Pass 1: collect top-level imports, export/variable aliases, and module-scope variable
    // bindings only (never entering functions).
    for (const stmt of sf.statements) {
      if (tsMod.isImportDeclaration(stmt)) {
        const modSpec = tsMod.isStringLiteral(stmt.moduleSpecifier)
          ? stmt.moduleSpecifier.text
          : undefined
        if (stmt.importClause?.name && modSpec) {
          importSpecifiers.set(stmt.importClause.name.text, {
            specifier: modSpec,
            importedName: 'default',
          })
        }
        if (
          stmt.importClause?.namedBindings &&
          tsMod.isNamedImports(stmt.importClause.namedBindings)
        ) {
          for (const el of stmt.importClause.namedBindings.elements) {
            const imported = el.propertyName ? el.propertyName.text : el.name.text
            importAliases.set(el.name.text, imported)
            if (modSpec) {
              importSpecifiers.set(el.name.text, {
                specifier: modSpec,
                importedName: imported,
              })
            }
          }
        }
      } else if (
        tsMod.isExportDeclaration(stmt) &&
        stmt.exportClause &&
        tsMod.isNamedExports(stmt.exportClause)
      ) {
        const modSpec =
          stmt.moduleSpecifier && tsMod.isStringLiteral(stmt.moduleSpecifier)
            ? stmt.moduleSpecifier.text
            : undefined
        for (const el of stmt.exportClause.elements) {
          const exportedName = el.name.text
          const localName = el.propertyName ? el.propertyName.text : el.name.text
          if (modSpec) {
            reExportTargets.set(exportedName, { specifier: modSpec, importedName: localName })
          } else {
            exportedLocals.add(localName)
            if (localName !== exportedName) {
              exportAliases.set(exportedName, localName)
            }
          }
        }
      } else if (tsMod.isExportAssignment(stmt) && !stmt.isExportEquals) {
        const expr = unwrapTsExpr(stmt.expression, tsMod)
        if (tsMod.isIdentifier(expr)) {
          exportedLocals.add(expr.text)
          exportAliases.set('default', expr.text)
        }
      } else if (tsMod.isFunctionDeclaration(stmt) && hasDefaultModifier(stmt)) {
        if (stmt.name) {
          exportedLocals.add(stmt.name.text)
          exportAliases.set('default', stmt.name.text)
        }
      } else if (tsMod.isVariableStatement(stmt)) {
        const stmtExported = hasExportModifier(stmt)
        for (const decl of stmt.declarationList.declarations) {
          if (!tsMod.isIdentifier(decl.name) || !decl.initializer) continue
          const init = unwrapTsExpr(decl.initializer, tsMod)
          if (tsMod.isIdentifier(init)) {
            localValueAliases.set(decl.name.text, init.text)
            if (stmtExported) exportedLocals.add(init.text)
          }
          if (!tsMod.isFunctionExpression(init) && !tsMod.isArrowFunction(init)) {
            topScope.set(decl.name.text, decl.initializer)
          }
        }
      }
    }

    // Pass 2: walk each function with its own isolated lexical variable scope and actual Express
    // response parameter name (2nd parameter, e.g. `response` or `res`) so declarations in sibling
    // functions can NEVER overwrite handler variables and renamed response params are always tracked.
    // Follow local export and variable aliases (e.g. `export { bookings as getBookings }` or
    // `export const getBookings = bookings`) transitively to the underlying handler function.
    const exactTargetName = handlerName || 'list'
    const resolveLocalTarget = (start: string): { target: string; followedAlias: boolean } => {
      let cur = start
      let followedAlias = false
      const visited = new Set<string>([cur])
      while (true) {
        const next = exportAliases.get(cur) ?? localValueAliases.get(cur)
        if (!next || visited.has(next)) break
        visited.add(next)
        cur = next
        followedAlias = true
      }
      return { target: cur, followedAlias }
    }
    const { target: resolvedTargetName, followedAlias } = resolveLocalTarget(exactTargetName)
    let sawTargetHandlerFn = false
    const isTargetHandlerName = (name: string | undefined): boolean =>
      Boolean(name && name === resolvedTargetName)
    const walkScoped = (
      node: ts.Node,
      scope: Map<string, ts.Expression>,
      fnName: string | undefined,
      isExported: boolean,
      resParamName: string,
    ): void => {
      if (tsMod.isBlock(node)) {
        const blockScope = new Map(scope)
        for (const s of node.statements) {
          walkScoped(s, blockScope, fnName, isExported, resParamName)
        }
        return
      }
      if (tsMod.isVariableStatement(node)) {
        const stmtExported = isExported || hasExportModifier(node)
        for (const decl of node.declarationList.declarations) {
          if (!decl.initializer) continue
          const init = unwrapTsExpr(decl.initializer, tsMod)
          if (tsMod.isIdentifier(decl.name)) {
            const declIsTopLevel = fnName === undefined
            const declIsExported = stmtExported || exportedLocals.has(decl.name.text)
            if (tsMod.isFunctionExpression(init) || tsMod.isArrowFunction(init)) {
              if (declIsTopLevel) {
                if (isTargetHandlerName(decl.name.text)) sawTargetHandlerFn = true
                const fnScope = new Map(topScope)
                const fnResParam = extractResParamName(init.parameters, 'res')
                walkScoped(init.body, fnScope, decl.name.text, declIsExported, fnResParam)
              } else {
                const innerScope = new Map(scope)
                walkScoped(init.body, innerScope, fnName, isExported, resParamName)
              }
            } else if (declIsTopLevel && isTargetHandlerName(decl.name.text)) {
              sawTargetHandlerFn = true
              if (tsMod.isCallExpression(init)) {
                let walkedWrappedCallback = false
                for (const arg of init.arguments) {
                  const unwrappedArg = unwrapTsExpr(arg, tsMod)
                  if (
                    tsMod.isFunctionExpression(unwrappedArg) ||
                    tsMod.isArrowFunction(unwrappedArg)
                  ) {
                    walkedWrappedCallback = true
                    const fnScope = new Map(topScope)
                    const fnResParam = extractResParamName(unwrappedArg.parameters, 'res')
                    walkScoped(
                      unwrappedArg.body,
                      fnScope,
                      decl.name.text,
                      declIsExported,
                      fnResParam,
                    )
                  }
                }
                if (!walkedWrappedCallback) {
                  walkScoped(decl.initializer, scope, decl.name.text, declIsExported, resParamName)
                }
              } else {
                walkScoped(decl.initializer, scope, decl.name.text, declIsExported, resParamName)
              }
              scope.set(decl.name.text, decl.initializer)
            } else {
              walkScoped(decl.initializer, scope, fnName, isExported, resParamName)
              scope.set(decl.name.text, decl.initializer)
            }
          } else {
            walkScoped(decl.initializer, scope, fnName, isExported, resParamName)
          }
        }
        return
      }
      if (tsMod.isFunctionDeclaration(node)) {
        if (node.body) {
          if (fnName === undefined) {
            const declName = node.name?.text ?? (hasDefaultModifier(node) ? 'default' : undefined)
            const matchesDefault = hasDefaultModifier(node) && isTargetHandlerName('default')
            if (isTargetHandlerName(declName) || matchesDefault) sawTargetHandlerFn = true
            const fnScope = new Map(topScope)
            const fnResParam = extractResParamName(node.parameters, 'res')
            const declIsExported =
              hasExportModifier(node) ||
              hasDefaultModifier(node) ||
              Boolean(declName && exportedLocals.has(declName))
            const recordedName =
              matchesDefault && !isTargetHandlerName(declName) ? 'default' : declName
            walkScoped(node.body, fnScope, recordedName, declIsExported, fnResParam)
          } else {
            const innerScope = new Map(scope)
            walkScoped(node.body, innerScope, fnName, isExported, resParamName)
          }
        }
        return
      }
      if (tsMod.isExportAssignment(node) && !node.isExportEquals && fnName === undefined) {
        const expr = unwrapTsExpr(node.expression, tsMod)
        if (tsMod.isFunctionExpression(expr) || tsMod.isArrowFunction(expr)) {
          if (isTargetHandlerName('default')) sawTargetHandlerFn = true
          const fnScope = new Map(topScope)
          const fnResParam = extractResParamName(expr.parameters, 'res')
          walkScoped(expr.body, fnScope, 'default', true, fnResParam)
        } else if (isTargetHandlerName('default')) {
          sawTargetHandlerFn = true
          if (tsMod.isCallExpression(expr)) {
            let walkedWrappedCallback = false
            for (const arg of expr.arguments) {
              const unwrappedArg = unwrapTsExpr(arg, tsMod)
              if (tsMod.isFunctionExpression(unwrappedArg) || tsMod.isArrowFunction(unwrappedArg)) {
                walkedWrappedCallback = true
                const fnScope = new Map(topScope)
                const fnResParam = extractResParamName(unwrappedArg.parameters, 'res')
                walkScoped(unwrappedArg.body, fnScope, 'default', true, fnResParam)
              }
            }
            if (!walkedWrappedCallback) {
              walkScoped(node.expression, scope, 'default', true, resParamName)
            }
          } else {
            walkScoped(node.expression, scope, 'default', true, resParamName)
          }
        } else {
          walkScoped(node.expression, scope, fnName, isExported, resParamName)
        }
        return
      }
      if (tsMod.isFunctionExpression(node) || tsMod.isArrowFunction(node)) {
        const innerScope = new Map(scope)
        walkScoped(node.body, innerScope, fnName, isExported, resParamName)
        return
      }
      if (tsMod.isCallExpression(node) && isResJsonCall(node, resParamName)) {
        callSites.push({
          arg: node.arguments[0]!,
          scope: new Map(scope),
          fnName,
          isExported,
        })
      }
      tsMod.forEachChild(node, (child) =>
        walkScoped(child, scope, fnName, isExported, resParamName),
      )
    }
    for (const stmt of sf.statements) {
      walkScoped(stmt, new Map(topScope), undefined, false, 'res')
    }

    if (!sawTargetHandlerFn) {
      const reExport =
        reExportTargets.get(exactTargetName) ??
        reExportTargets.get(resolvedTargetName) ??
        (followedAlias || exportedLocals.has(resolvedTargetName)
          ? importSpecifiers.get(resolvedTargetName)
          : undefined)
      if (reExport) {
        if (pkgDir && handlerFilePath && reExport.specifier.startsWith('.')) {
          const baseDir = dirname(handlerFilePath)
          const rawTarget = resolve(baseDir, reExport.specifier)
          const candidates = [rawTarget, `${rawTarget}.js`, join(rawTarget, 'index.js')]
          const pkgRootResolved = resolve(pkgDir)
          const nextVisited = new Set(visitedFiles)
          nextVisited.add(resolve(handlerFilePath))
          for (const cand of candidates) {
            if (
              (cand === pkgRootResolved || cand.startsWith(`${pkgRootResolved}${sep}`)) &&
              existsSync(cand) &&
              !nextVisited.has(cand)
            ) {
              try {
                return inspectHandlerJsReturnEnvelope(
                  readFileSync(cand, 'utf8'),
                  pkgDir,
                  entry,
                  recordName,
                  tsMod,
                  reExport.importedName,
                  cand,
                  nextVisited,
                )
              } catch (_error) {
                return null
              }
            }
          }
        }
        // Target handler is explicitly re-exported from another module; never fall through to an
        // unrelated sibling function in this file.
        return null
      }
    }

    const resolveExpr = (
      rawExpr: ts.Expression,
      scope: ReadonlyMap<string, ts.Expression>,
      seenVars: Set<string>,
    ): HandlerReturnInspection => {
      let target = unwrapTsExpr(rawExpr, tsMod)
      while (tsMod.isAwaitExpression(target)) target = unwrapTsExpr(target.expression, tsMod)
      if (tsMod.isIdentifier(target) && scope.has(target.text) && !seenVars.has(target.text)) {
        const nextSeen = new Set(seenVars)
        nextSeen.add(target.text)
        return resolveExpr(scope.get(target.text)!, scope, nextSeen)
      }
      if (tsMod.isObjectLiteralExpression(target)) {
        const keys = extractAstObjectKeys(target)
        if (keys.includes('error')) return null
        if (keys.includes('data')) return { kind: 'envelope', fields: keys }
        // Concrete non-error object literal without `data` (e.g. `{ items: [] }`): stop here
        // rather than crossing into sibling functions or unrelated `Paginated*` declarations.
        return keys.length > 0 ? { kind: 'resolved-other' } : null
      }
      if (tsMod.isArrayLiteralExpression(target)) {
        return { kind: 'bare-array' }
      }
      if (!tsMod.isCallExpression(target)) return null
      const member = getMemberAccess(target.expression, tsMod)
      if (member && ARRAY_PRESERVING_METHODS.has(member.name.toLowerCase())) {
        const inner = resolveExpr(member.object, scope, seenVars)
        if (inner?.kind === 'bare-array') return { kind: 'bare-array' }
        // `.map()` / `.filter()` / `.slice()` on any collection always produces an array,
        // never a `{ data, total }` paginated envelope.
        return { kind: 'bare-array' }
      }
      const calleeExpr = unwrapTsExpr(target.expression, tsMod)
      const callee = tsMod.isIdentifier(calleeExpr) ? calleeExpr.text : member?.name
      if (!callee) return null
      if (callee === 'findMany') return { kind: 'bare-array' }
      if (!pkgDir) return null
      const exportedName = importAliases.get(callee) ?? callee
      const shape = inspectServiceListReturnType(pkgDir, exportedName, recordName, tsMod)
      if (!shape) return null
      if (shape.kind === 'bare-array') return { kind: 'bare-array' }
      if (shape.kind === 'envelope') return { kind: 'envelope', fields: shape.fields }
      if (shape.kind === 'type-ref') {
        const fields = lookupTypeNameFields(shape.typeName)
        return fields ? { kind: 'envelope', fields } : { kind: 'resolved-other' }
      }
      return { kind: 'resolved-other' }
    }

    // When the target list handler function exists in this file (e.g. `getBookings`), inspect ONLY
    // its call sites (never crossing into sibling functions such as a helper named `list` or `stats`).
    const matchingHandlerSites = callSites.filter((s) => isTargetHandlerName(s.fnName))
    const candidateSites = sawTargetHandlerFn ? matchingHandlerSites : callSites
    const prioritized = [...candidateSites].sort((a, b) => {
      const score = (site: (typeof callSites)[number]): number => {
        if (isTargetHandlerName(site.fnName)) return site.isExported ? 4 : 3
        if (site.fnName === 'list') return site.isExported ? 2 : 1
        return site.isExported ? 1 : 0
      }
      return score(b) - score(a)
    })

    let sawResolvedOther = false
    for (const site of prioritized) {
      const resolved = resolveExpr(site.arg, site.scope, new Set())
      if (!resolved) continue
      if (resolved.kind === 'resolved-other') {
        sawResolvedOther = true
        continue
      }
      return resolved
    }
    return sawResolvedOther ? { kind: 'resolved-other' } : null
  }

  // Regex fallback when TypeScript compiler is unavailable (strip comments first).
  const uncommented = jsSrc.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\])\/\/[^\n]*/g, '$1')
  const directKeys = extractResJsonDataEnvelopeKeys(uncommented)
  if (directKeys) return { kind: 'envelope', fields: directKeys }
  for (const m of uncommented.matchAll(
    /\bres(?:\.status\(\s*200\s*\))?\.json\(\s*(?:(?:await\s+)?([A-Za-z_$][\w$.]*)\s*\(|([A-Za-z_$][\w$]*)\s*\))/g,
  )) {
    let callee = m[1]?.split('.').pop()
    if (!callee && m[2]) {
      const escapedVar = m[2].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const assignMatch = new RegExp(
        `\\b(?:const|let|var)\\s+${escapedVar}\\s*=\\s*(?:await\\s+)?([A-Za-z_$][\\w$.]*)\\s*\\(`,
      ).exec(uncommented)
      callee = assignMatch?.[1]?.split('.').pop()
    }
    if (!callee) continue
    if (callee === 'findMany') return { kind: 'bare-array' }
    if (!pkgDir) continue
    const escapedCallee = callee.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const aliasMatch = new RegExp(`\\b([A-Za-z_$][\\w$]*)\\s+as\\s+${escapedCallee}\\b`).exec(
      uncommented,
    )
    const exportedName = aliasMatch?.[1] ?? callee
    const shape = inspectServiceListReturnType(pkgDir, exportedName, recordName, null)
    if (shape?.kind === 'bare-array') return { kind: 'bare-array' }
  }
  return null
}

/** Format a verified list envelope string (never fabricating pagination fields). */
function formatListEnvelope(recordName: string, fields: readonly string[]): string {
  const formatted = fields.map((f) => (f === 'data' ? `data:${recordName}[]` : f))
  return `list->{${formatted.join(',')}}`
}

/**
 * Derive a resource's actual list response envelope ONLY from verified sources (installed `dist/`
 * handlers/declarations or registry `declarations`/`expressRouter`). Returns `undefined` when no
 * verified envelope is available instead of fabricating `{ data, total, limit, offset }`.
 */
function detectResourceListEnvelope(
  pkg: string,
  entry: RegistryCatalog[string] | undefined,
  listRoute: RegistryRouteEntry,
  recordName: string,
  searchRoots: readonly (string | undefined)[],
): string | undefined {
  const tsMod = loadTypeScript(searchRoots.find(Boolean))

  // 1. Check installed package `dist/` handlers and type declarations first.
  const pkgDir = findInstalledPackageDir(pkg, searchRoots)
  if (pkgDir) {
    const handlerNames = listRoute.handler ? [listRoute.handler] : ['list']
    for (const hName of handlerNames) {
      const handlerJs = join(pkgDir, 'dist', 'handlers', `${hName}.js`)
      if (!existsSync(handlerJs)) continue
      try {
        const jsSrc = readFileSync(handlerJs, 'utf8')
        const inspected = inspectHandlerJsReturnEnvelope(
          jsSrc,
          pkgDir,
          entry,
          recordName,
          tsMod,
          hName,
          handlerJs,
        )
        if (inspected?.kind === 'envelope') return formatListEnvelope(recordName, inspected.fields)
        if (inspected?.kind === 'bare-array') return `list->${recordName}[]`
        if (inspected?.kind === 'resolved-other') return undefined
      } catch (_error) {
        // Non-fatal: continue checking declarations.
      }
    }
    for (const dtsRel of ['dist/types.d.ts', 'dist/index.d.ts']) {
      const dtsPath = join(pkgDir, dtsRel)
      if (!existsSync(dtsPath)) continue
      try {
        const fields = extractPaginatedInterfaceFields(
          readFileSync(dtsPath, 'utf8'),
          recordName,
          tsMod,
        )
        if (fields) return formatListEnvelope(recordName, fields)
      } catch (_error) {
        // Non-fatal: continue checking registry metadata.
      }
    }
  }

  // 2. Check structured registry `declarations` for an explicit `Paginated*` interface matching `recordName`.
  if (entry?.declarations && typeof entry.declarations === 'object') {
    for (const [declName, declText] of Object.entries(entry.declarations)) {
      if (!/^Paginated/.test(declName) || typeof declText !== 'string') continue
      const fields = extractPaginatedInterfaceFields(declText, recordName, tsMod)
      if (fields) return formatListEnvelope(recordName, fields)
    }
  }

  // 3. Check inline `entry.expressRouter` for the list handler's exact response shape.
  if (entry?.expressRouter) {
    const fnStartRe = new RegExp(`(?:export\\s+)?(?:async\\s+)?function\\s+${listRoute.handler}\\b`)
    const startMatch = fnStartRe.exec(entry.expressRouter)
    if (startMatch) {
      const tail = entry.expressRouter.slice(startMatch.index)
      const nextFn = /\n(?:export\s+)?(?:async\s+)?function\s+/.exec(tail.slice(1))
      const fnBody = nextFn ? tail.slice(0, nextFn.index + 1) : tail.slice(0, 2_000)
      const inspected = inspectHandlerJsReturnEnvelope(
        fnBody,
        null,
        entry,
        recordName,
        tsMod,
        listRoute.handler,
      )
      if (inspected?.kind === 'envelope') return formatListEnvelope(recordName, inspected.fields)
      if (inspected?.kind === 'bare-array') return `list->${recordName}[]`
    }
  }

  return undefined
}

/** Extract compact request DTO fields (`create:{...}` / `update:{...}`) from installed `.d.ts` or registry `declarations`. */
function extractResourceRequestDtoFields(
  pkg: string,
  entry: RegistryCatalog[string] | undefined,
  recordName: string,
  searchRoots: readonly (string | undefined)[],
  tsMod: typeof ts | null,
): string | undefined {
  const candidates = [
    { prefix: 'create', names: [`Create${recordName}Input`, `Create${recordName}Props`] },
    { prefix: 'update', names: [`Update${recordName}Input`, `Update${recordName}Props`] },
  ]
  const sources: string[] = []
  const pkgDir = findInstalledPackageDir(pkg, searchRoots)
  if (pkgDir) {
    for (const rel of ['dist/types.d.ts', 'dist/index.d.ts']) {
      const p = join(pkgDir, rel)
      if (!existsSync(p)) continue
      try {
        sources.push(readFileSync(p, 'utf8'))
      } catch (_error) {
        // Ignore unreadable declaration file.
      }
    }
  }
  if (entry?.declarations) {
    for (const declText of Object.values(entry.declarations)) {
      if (typeof declText === 'string') sources.push(declText)
    }
  }
  if (sources.length === 0) return undefined

  const extractFieldsFromSource = (src: string, typeName: string): string[] | null => {
    if (tsMod) {
      const sf = tsMod.createSourceFile(
        'dto.d.ts',
        src,
        tsMod.ScriptTarget.Latest,
        true,
        tsMod.ScriptKind.TS,
      )
      for (const stmt of sf.statements) {
        if (tsMod.isInterfaceDeclaration(stmt) && stmt.name.text === typeName) {
          const fields: string[] = []
          for (const member of stmt.members) {
            if (!tsMod.isPropertySignature(member) || !member.name) continue
            const rawName = tsMod.isIdentifier(member.name)
              ? member.name.text
              : tsMod.isStringLiteral(member.name)
                ? member.name.text
                : undefined
            if (!rawName) continue
            fields.push(`${rawName}${member.questionToken ? '?' : ''}`)
          }
          if (fields.length > 0) return fields
        }
      }
    }
    const re = new RegExp(`export\\s+interface\\s+${typeName}\\b[^{]*\\{([\\s\\S]*?)\\}`)
    const m = re.exec(src)
    if (!m?.[1]) return null
    const fields: string[] = []
    for (const line of m[1].split('\n')) {
      const f = /^\s*([A-Za-z_$][\w$]*)(\?)?\s*:/.exec(line)
      if (f?.[1]) fields.push(`${f[1]}${f[2] ?? ''}`)
    }
    return fields.length > 0 ? fields : null
  }

  for (const { prefix, names } of candidates) {
    for (const typeName of names) {
      for (const src of sources) {
        if (!src.includes(typeName)) continue
        const fields = extractFieldsFromSource(src, typeName)
        if (fields && fields.length > 0) {
          const shown = fields.slice(0, 6).join(',')
          const more = fields.length > 6 ? `,+${fields.length - 6}` : ''
          return `${prefix}:{${shown}${more}}`
        }
      }
    }
  }
  return undefined
}

/** Extract compact read/write access policy from mounted handler options or router middleware. */
function extractResourceAccessPolicy(
  pkg: string,
  entry: RegistryCatalog[string] | undefined,
  factory: MountedFactoryInfo | undefined,
  searchRoots: readonly (string | undefined)[],
): string | undefined {
  let routerSrc = entry?.expressRouter ?? ''
  if (!routerSrc) {
    const pkgDir = findInstalledPackageDir(pkg, searchRoots)
    if (pkgDir) {
      for (const rel of ['dist/router.js', 'dist/express.js']) {
        const p = join(pkgDir, rel)
        if (!existsSync(p)) continue
        try {
          routerSrc = readFileSync(p, 'utf8')
          break
        } catch (_error) {
          // Ignore unreadable router file.
        }
      }
    }
  }
  if (!routerSrc) return undefined
  const getAuth = /\brouter\.get\([^;\n]*\b(?:requireAuth|authMiddleware|authenticate|auth)\b/.test(
    routerSrc,
  )
  const getAny = /\brouter\.get\(/.test(routerSrc)
  const writeAuth =
    /\brouter\.(?:post|put|patch|delete)\([^;\n]*\b(?:requireAuth|authMiddleware|authenticate|auth)\b/.test(
      routerSrc,
    )
  const allowGuest = factory?.options?.allowGuestComments === 'true'
  if (allowGuest) return 'access:read=public,write=guest|auth'
  if (getAuth && writeAuth) return 'access:auth'
  if (getAny && !getAuth && writeAuth) return 'access:read=public,write=auth'
  return undefined
}

/** Extract caller-visible 4xx error statuses strictly from installed resource handlers or expressRouter. */
function extractResourceErrorStatuses(
  pkg: string,
  entry: RegistryCatalog[string] | undefined,
  searchRoots: readonly (string | undefined)[],
): string | undefined {
  const statuses = new Set<number>()
  const scan = (src: string): void => {
    for (const m of src.matchAll(/\.status\(\s*(4\d\d)\s*\)/g)) {
      const code = Number(m[1])
      if (code >= 400 && code < 500) statuses.add(code)
    }
  }
  const pkgDir = findInstalledPackageDir(pkg, searchRoots)
  if (pkgDir) {
    const handlersDir = join(pkgDir, 'dist', 'handlers')
    for (const file of listFiles(handlersDir, '.js') ?? []) {
      try {
        scan(readFileSync(join(handlersDir, file), 'utf8'))
      } catch (_error) {
        // Ignore unreadable handler file.
      }
    }
    for (const rel of ['dist/router.js', 'dist/express.js']) {
      const p = join(pkgDir, rel)
      if (!existsSync(p)) continue
      try {
        scan(readFileSync(p, 'utf8'))
      } catch (_error) {
        // Ignore unreadable router file.
      }
    }
  }
  if (statuses.size === 0 && entry?.expressRouter) {
    scan(entry.expressRouter)
  }
  if (statuses.size === 0) return undefined
  return `err:${[...statuses].sort((a, b) => a - b).join('/')}`
}

/** Derive compact, general resource contract notes purely from installed packages, registry metadata, and mounted handler options. */
function buildResourceContractsNote(
  effectivePkgs: ReadonlySet<string>,
  catalog: RegistryCatalog,
  mountedFactories: readonly MountedFactoryInfo[],
  apiPrefix: string,
  searchRoots: readonly (string | undefined)[],
): string {
  const factoriesByPkg = new Map<string, MountedFactoryInfo[]>()
  for (const info of mountedFactories) {
    const list = factoriesByPkg.get(info.pkg) ?? []
    list.push(info)
    factoriesByPkg.set(info.pkg, list)
  }
  const resourcePkgs = new Set<string>()
  for (const pkg of effectivePkgs) {
    if (pkg === '@molecule/api-resource-user' || pkg === '@molecule/api-resource-device') continue
    if (catalog[pkg]?.type === 'resource') resourcePkgs.add(pkg)
  }
  for (const info of mountedFactories) {
    if (
      info.pkg !== '@molecule/api-resource-user' &&
      info.pkg !== '@molecule/api-resource-device'
    ) {
      resourcePkgs.add(info.pkg)
    }
  }
  if (resourcePkgs.size === 0) return ''

  const tsMod = loadTypeScript(searchRoots.find(Boolean))
  const notes: string[] = []
  for (const pkg of resourcePkgs) {
    const entry = catalog[pkg]
    const pkgFactories = factoriesByPkg.get(pkg) ?? []
    const factory = pkgFactories[0]
    const label =
      entry?.responseRecord?.name ??
      (entry?.category
        ? pascalCase(entry.category)
        : pascalCase(pkg.replace('@molecule/api-resource-', '')))
    const parts: string[] = []
    const routes = entry?.routes ?? []
    const listRoute = routes.find(
      (r) => r.method.toLowerCase() === 'get' && (r.handler === 'list' || !r.path.includes(':')),
    )
    if (listRoute && entry?.responseRecord?.name) {
      const envelope = detectResourceListEnvelope(
        pkg,
        entry,
        listRoute,
        entry.responseRecord.name,
        searchRoots,
      )
      if (envelope) parts.push(envelope)
    }
    // Also surface verified response shapes (bare array vs paginated envelope) for secondary
    // non-parameterized GET collection routes (e.g. `GET /articles/tags -> array` vs `list -> {data,...}`).
    const secondaryGetRoutes = routes.filter(
      (r) =>
        r !== listRoute &&
        r.method.toLowerCase() === 'get' &&
        !r.path.includes(':') &&
        Boolean(r.handler),
    )
    for (const secRoute of secondaryGetRoutes.slice(0, 2)) {
      const secEnvelope = detectResourceListEnvelope(pkg, entry, secRoute, 'Item', searchRoots)
      if (!secEnvelope) continue
      const formattedSec = secEnvelope.startsWith('list->')
        ? secEnvelope === 'list->Item[]'
          ? `${secRoute.path}->array`
          : `${secRoute.path}->${secEnvelope.slice('list->'.length)}`
        : undefined
      if (formattedSec && !parts.includes(formattedSec)) parts.push(formattedSec)
    }
    const dtoFields = extractResourceRequestDtoFields(pkg, entry, label, searchRoots, tsMod)
    if (dtoFields) parts.push(dtoFields)
    const accessPolicy = extractResourceAccessPolicy(pkg, entry, factory, searchRoots)
    if (accessPolicy) parts.push(accessPolicy)
    const polyRoute = routes.find((r) => r.path.includes(':resourceType'))
    if (polyRoute) {
      const mountedPrefixes = [
        ...new Set(pkgFactories.flatMap((m) => (m.prefixes.length > 0 ? m.prefixes : ['']))),
      ]
      const prefixes = mountedPrefixes.length > 0 ? mountedPrefixes : ['']
      const mountedPolyPaths = [
        ...new Set(prefixes.map((prefix) => formatMountedPath(prefix, polyRoute.path))),
      ]
      parts.push(`${mountedPolyPaths.join('|')}(:resourceType=singular lowercase)`)
    }
    if (factory && Object.keys(factory.options).length > 0) {
      const pairs = Object.entries(factory.options)
        .map(([k, v]) => `${k}:${v}`)
        .join(',')
      parts.push(`${apiPrefix}src/handlers/${factory.file}(${pairs})`)
    }
    const defaults = extractPackageRouterDefaults(pkg, entry, searchRoots, factory?.options ?? {})
    if (defaults.length > 0) parts.push(`defaults(${defaults.join(',')})`)
    const errorStatuses = extractResourceErrorStatuses(pkg, entry, searchRoots)
    if (errorStatuses) parts.push(errorStatuses)
    if (parts.length > 0) notes.push(` ${label}:${parts.join(';')}.`)
  }
  return notes.join('')
}

/**
 * True when `mlcl create --json`'s `verified` payload reports every executed step passed.
 * Supports both the live step-status map emitted by `create-next.ts`
 * (`{ typecheck: 'passed', lint: 'passed', build: 'passed' }`) and `{ ok: true }`.
 */
function isScaffoldVerified(verified: unknown): boolean {
  if (!verified || typeof verified !== 'object') return false
  const record = verified as Record<string, unknown>
  if ('ok' in record) return record.ok === true
  const ran = Object.values(record).filter((status) => status !== 'skipped')
  return ran.length > 0 && ran.every((status) => status === 'passed')
}

/** Read declared dependency names from a package.json manifest when present. */
function readManifestDependencyNames(filePath: string): string[] | undefined {
  if (!existsSync(filePath)) return undefined
  try {
    const parsed = JSON.parse(readFileSync(filePath, 'utf8')) as {
      dependencies?: Record<string, unknown>
      devDependencies?: Record<string, unknown>
    }
    return [...Object.keys(parsed.dependencies ?? {}), ...Object.keys(parsed.devDependencies ?? {})]
  } catch (_error) {
    return undefined
  }
}

/** Read declared `molecule.framework` from a package.json manifest when present. */
function readManifestFramework(filePath: string): string | undefined {
  if (!existsSync(filePath)) return undefined
  try {
    const parsed = JSON.parse(readFileSync(filePath, 'utf8')) as {
      molecule?: { framework?: unknown }
    }
    return typeof parsed.molecule?.framework === 'string' && parsed.molecule.framework
      ? parsed.molecule.framework
      : undefined
  } catch (_error) {
    return undefined
  }
}

/** Cap a string array cleanly with a trailing count marker when over `limit`. */
function capList(items: readonly string[], limit: number): string[] {
  if (items.length <= limit) return [...items]
  return [...items.slice(0, limit), `... (+${items.length - limit} more)`]
}

/** Bound a string cleanly to at most `maxLen` characters with a char-count suffix. */
function boundString(value: string, maxLen: number): string {
  if (value.length <= maxLen) return value
  if (maxLen <= 24) return `${value.slice(0, Math.max(1, maxLen - 3))}...`
  const suffix = `... (+${value.length - (maxLen - 22)} chars)`
  const prefixLen = Math.max(8, maxLen - suffix.length)
  return `${value.slice(0, prefixLen)}... (+${value.length - prefixLen} chars)`
}

/** Bound an arbitrary JSON-compatible value (including object keys, wide trees, and deep nesting) so nothing can breach the hard budget. */
function boundJsonValue(
  value: unknown,
  maxStrLen: number,
  maxItems: number,
  depth = 0,
  maxKeyLen = Math.min(96, maxStrLen),
  nodeBudget: { remaining: number } = { remaining: 64 },
): unknown {
  if (typeof value === 'string') return boundString(value, maxStrLen)
  if (Array.isArray(value)) {
    if (depth >= 4 || nodeBudget.remaining <= 0) return `[Array(${value.length})]`
    nodeBudget.remaining--
    const capped = value
      .slice(0, maxItems)
      .map((item) => boundJsonValue(item, maxStrLen, maxItems, depth + 1, maxKeyLen, nodeBudget))
    if (value.length > maxItems) capped.push(`... (+${value.length - maxItems} more)`)
    return capped
  }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
    if (depth >= 4 || nodeBudget.remaining <= 0) return `{Object(${entries.length} keys)}`
    nodeBudget.remaining--
    const out: Record<string, unknown> = {}
    let collisionIdx = 0
    for (const [k, v] of entries.slice(0, maxItems)) {
      let key = boundString(k, maxKeyLen)
      if (Object.hasOwn(out, key)) {
        collisionIdx += 1
        key = `${boundString(k, Math.max(8, maxKeyLen - 6))}#${collisionIdx}`
      }
      out[key] = boundJsonValue(v, maxStrLen, maxItems, depth + 1, maxKeyLen, nodeBudget)
    }
    if (entries.length > maxItems) {
      out._truncated = `+${entries.length - maxItems} more keys`
    }
    return out
  }
  return value
}

/** Serialize JSON without throwing RangeError on pathologically deep objects. */
function safeJsonStringify(value: unknown): string | null {
  try {
    return JSON.stringify(value)
  } catch (_error) {
    return null
  }
}

interface CompactServicePlan {
  role: 'api' | 'app' | 'static'
  command: string
  dir?: string
  port: number | 'ephemeral'
  readyPath: string
  dependsOn: Array<'api' | 'app' | 'static'>
  mountPath?: string
  portEnv?: string[]
  upstreamEnv?: Partial<Record<'api' | 'app' | 'static', string>>
  proxyReadyPath?: string
}

interface CompactRuntimePlan {
  version: 1
  projectKind: 'full-stack' | 'static' | 'api' | 'app'
  services: CompactServicePlan[]
}

/**
 * Read the authoritative `molecule.runtime` plan written by `mlcl` into `package.json`,
 * falling back to the canonical plan matching `src/lib/runtime-plan.ts`.
 */
function resolveScaffoldRuntimePlan(options: {
  projectPath?: string
  isEdgeWorker: boolean
  isStaticNode: boolean
  isStatic: boolean
  hasApi: boolean
  hasApp: boolean
  ports: { api?: number; app?: number; worker?: number }
}): CompactRuntimePlan | undefined {
  const { projectPath, isEdgeWorker, isStaticNode, isStatic, hasApi, hasApp, ports } = options
  if (isEdgeWorker) return undefined

  if (projectPath) {
    const rootPkgPath = join(projectPath, 'package.json')
    if (existsSync(rootPkgPath)) {
      try {
        const raw = JSON.parse(readFileSync(rootPkgPath, 'utf8')) as {
          molecule?: { runtime?: unknown }
        }
        const rt = raw?.molecule?.runtime
        if (
          rt &&
          typeof rt === 'object' &&
          !Array.isArray(rt) &&
          (rt as Record<string, unknown>).version === 1 &&
          typeof (rt as Record<string, unknown>).projectKind === 'string' &&
          Array.isArray((rt as Record<string, unknown>).services) &&
          ((rt as Record<string, unknown>).services as unknown[]).length > 0
        ) {
          return rt as CompactRuntimePlan
        }
      } catch (_error) {
        // Fall through to canonical plan derivation below.
      }
    }
  }

  if (isStaticNode) {
    return {
      version: 1,
      projectKind: 'static',
      services: [
        {
          role: 'static',
          command: 'npm run dev',
          port: 4173,
          readyPath: '/',
          dependsOn: [],
        },
      ],
    }
  }
  if (hasApi && hasApp) {
    return {
      version: 1,
      projectKind: 'full-stack',
      services: [
        {
          role: 'api',
          dir: 'api',
          command: 'npm run dev',
          port: ports.api ?? 4000,
          readyPath: '/health/ready',
          dependsOn: [],
          portEnv: ['PORT', 'API_PORT'],
        },
        {
          role: 'app',
          dir: 'app',
          command: 'npm run dev',
          port: ports.app ?? 3000,
          readyPath: '/',
          dependsOn: ['api'],
          portEnv: ['VITE_PORT', 'APP_PORT'],
          upstreamEnv: { api: 'VITE_API_PROXY_TARGET' },
          proxyReadyPath: '/health/ready',
        },
      ],
    }
  }
  if (hasApi) {
    return {
      version: 1,
      projectKind: 'api',
      services: [
        {
          role: 'api',
          command: 'npm run dev',
          port: ports.api ?? 4000,
          readyPath: '/health/ready',
          dependsOn: [],
          portEnv: ['PORT', 'API_PORT'],
        },
      ],
    }
  }
  if (hasApp || isStatic) {
    return {
      version: 1,
      projectKind: 'app',
      services: [
        {
          role: 'app',
          command: 'npm run dev',
          port: ports.app ?? 3000,
          readyPath: '/',
          dependsOn: [],
          portEnv: ['VITE_PORT', 'APP_PORT', 'PORT'],
        },
      ],
    }
  }
  return undefined
}

/** Extract typed slots and imports directly from generated `api/src/resource-options.ts`. */
function extractResourceOptionsContract(
  apiRoot: string | undefined,
  apiPrefix: string,
  tsMod: typeof ts | null,
): {
  file: string
  exports: string
  imports?: string
  timing: string
} | null {
  const file = `${apiPrefix}src/resource-options.ts`
  const timing = 'startup(dev/test/prod) before devSeed+listen'
  if (!apiRoot) {
    return {
      file,
      exports: 'ResourceOptions,resourceOptions,registerResourcePolicies():Promise<void>',
      timing,
    }
  }
  const absPath = join(apiRoot, 'src', 'resource-options.ts')
  if (!existsSync(absPath)) return null
  let src: string
  try {
    src = readFileSync(absPath, 'utf8')
  } catch (_error) {
    return null
  }
  const slots: string[] = []
  const imports: string[] = []
  if (tsMod && src.trim()) {
    try {
      const sf = tsMod.createSourceFile(
        'resource-options.ts',
        src,
        tsMod.ScriptTarget.Latest,
        true,
        tsMod.ScriptKind.TS,
      )
      for (const stmt of sf.statements) {
        if (tsMod.isImportDeclaration(stmt)) {
          imports.push(stmt.getText(sf).trim())
        } else if (tsMod.isInterfaceDeclaration(stmt) && stmt.name.text === 'ResourceOptions') {
          for (const member of stmt.members) {
            if (
              tsMod.isPropertySignature(member) &&
              member.name &&
              (tsMod.isIdentifier(member.name) || tsMod.isStringLiteral(member.name)) &&
              member.name.text !== '_slot'
            ) {
              slots.push(`${member.name.text}${member.questionToken ? '?' : ''}`)
            }
          }
        }
      }
    } catch (_error) {
      // Fall back to regex extraction below.
    }
  } else if (src.trim()) {
    for (const m of src.matchAll(/^import\s+type\s+\{[^}]+\}\s+from\s+['"][^'"]+['"]/gm)) {
      imports.push(m[0])
    }
    const iface = /export\s+interface\s+ResourceOptions\s*\{([\s\S]*?)\}/.exec(src)?.[1] ?? ''
    for (const m of iface.matchAll(/^\s*([A-Za-z_$][\w$]*)(\?)?\s*:/gm)) {
      if (m[1] && m[1] !== '_slot') slots.push(`${m[1]}${m[2] ?? ''}`)
    }
  }
  const slotsLabel = slots.length > 0 ? `ResourceOptions{${slots.join(',')}}` : 'ResourceOptions'
  return {
    file,
    exports: `${slotsLabel},resourceOptions,registerResourcePolicies():Promise<void>`,
    ...(imports.length > 0 ? { imports: imports.join(';') } : {}),
    timing,
  }
}

/** Build the application-owned extension points manifest from the final post-injection files. */
function buildExtensionPointsContract(options: {
  projectPath?: string
  appRoot?: string
  apiRoot?: string
  appPrefix: string
  apiPrefix: string
  hasApp: boolean
  hasApi: boolean
  isReact: boolean
  hasAppAuthUi: boolean
  isStaticNode: boolean
  isStatic: boolean
  isEdgeWorker: boolean
  isTemplate: boolean
  isCloudflareApi: boolean
  isNonExpressRuntime: boolean
  brandingContract?: string
  contractExports?: readonly string[]
  tsMod: typeof ts | null
}): Record<string, unknown> | undefined {
  const {
    projectPath,
    appRoot,
    apiRoot,
    appPrefix,
    apiPrefix,
    hasApp,
    hasApi,
    isReact,
    hasAppAuthUi,
    isStaticNode,
    isStatic,
    isEdgeWorker,
    isTemplate,
    isCloudflareApi,
    isNonExpressRuntime,
    brandingContract,
    contractExports,
    tsMod,
  } = options
  if (isTemplate || isEdgeWorker) return undefined
  if (isStaticNode) {
    const files = ['src/site.ts', 'src/content.ts', 'src/render.ts', 'src/site-hooks.ts'].filter(
      (rel) => !projectPath || existsSync(join(projectPath, rel)),
    )
    return files.length > 0 ? { static: files } : undefined
  }
  if (isStatic) return undefined

  const out: Record<string, unknown> = {}
  if (hasApp) {
    const appSection: Record<string, unknown> = {}
    const hasRoutesFile = Boolean(appRoot && existsSync(join(appRoot, 'src', 'routes.tsx')))
    if (isReact && (!projectPath || hasRoutesFile)) {
      appSection.routes = {
        file: `${appPrefix}src/routes.tsx`,
        exports: hasAppAuthUi
          ? 'appRoutes:AppRoute[],appPrivateViews:readonly RouteView[]'
          : 'appRoutes:AppRoute[]',
        imports: hasAppAuthUi
          ? "import type { AppRoute, RouteView } from './components/AuthGuard.js'"
          : "import type { AppRoute } from './components/AppLayout.js'",
      }
    }
    const hasNavFile = Boolean(appRoot && existsSync(join(appRoot, 'src', 'navigation.ts')))
    if (isReact && (!projectPath || hasNavFile)) {
      appSection.navigation = {
        file: `${appPrefix}src/navigation.ts`,
        exports:
          "NavVisibility('public'|'auth'|'unauth'),AppNavItem{to,label,visibility?,isActive?,dataMolId?},AppNavigationConfig{label?,items,extraAuthPaths?,userMenuActions?,themeToggle?},getAppNavigation(t)",
        imports: "import type { UseTranslationResult } from '@molecule/app-react'",
      }
    }
    const hasBrandingFile = Boolean(appRoot && existsSync(join(appRoot, 'src', 'branding.ts')))
    if (!projectPath || hasBrandingFile) {
      const exportsStr = brandingContract
        ? brandingContract.slice(brandingContract.indexOf(':') + 1)
        : 'APP_NAME,LOGO_SIZE,WEBSITE_URL,APP_DESCRIPTION,BRAND_COLOR'
      appSection.branding = {
        file: `${appPrefix}src/branding.ts`,
        exports: exportsStr,
      }
    }
    appSection.pages = `${appPrefix}src/pages/*`
    const allDecls = [
      `${appPrefix}src/app-colors.d.ts`,
      `${appPrefix}src/app-fonts.d.ts`,
      `${appPrefix}src/app-styles.d.ts`,
    ]
    const decls = projectPath
      ? allDecls.filter((rel) => existsSync(join(projectPath, rel)))
      : allDecls
    if (decls.length > 0) appSection.declarations = decls
    if (Object.keys(appSection).length > 0) out.app = appSection
  }

  if (hasApi && !isCloudflareApi) {
    const apiSection: Record<string, unknown> = {}
    if (!isNonExpressRuntime) {
      const ro = extractResourceOptionsContract(apiRoot, apiPrefix, tsMod)
      if (ro) apiSection.resourceOptions = ro
    }
    const hasDevSeedFile = Boolean(apiRoot && existsSync(join(apiRoot, 'src', 'devSeed.ts')))
    if (!isNonExpressRuntime && (!projectPath || hasDevSeedFile)) {
      apiSection.devSeed = {
        file: `${apiPrefix}src/devSeed.ts`,
        exports: 'seedDevData():Promise<void>',
        timing: 'dev only(!prod&&!test&&!VITEST) before listen',
      }
    }
    const hasContractsFile = Boolean(
      apiRoot && existsSync(join(apiRoot, 'src', 'types', 'contracts.ts')),
    )
    if (!projectPath || hasContractsFile) {
      apiSection.contracts = {
        file: `${apiPrefix}src/types/contracts.ts`,
        exports:
          contractExports && contractExports.length > 0
            ? contractExports.join(',')
            : 'shared FE/BE DTOs',
      }
    }
    const hasHandlersIndex = Boolean(
      apiRoot && existsSync(join(apiRoot, 'src', 'handlers', 'index.ts')),
    )
    if (!projectPath || hasHandlersIndex) {
      apiSection.handlers = `${apiPrefix}src/handlers/index.ts`
    }
    if (Object.keys(apiSection).length > 0) out.api = apiSection
  }

  return Object.keys(out).length > 0 ? out : undefined
}

/**
 * Compute a deterministic `sha256:<16hex>` digest tying the returned scaffold contract
 * to the final post-injection generated files and selected packages.
 */
function computeScaffoldContractDigest(options: {
  projectPath?: string
  type: string
  framework: string
  packages: readonly string[]
  ports: Record<string, number | undefined>
  runtimePlan?: CompactRuntimePlan
  apiPrefix: string
  appPrefix: string
}): string {
  const hash = createHash('sha256')
  hash.update(
    JSON.stringify({
      type: options.type,
      framework: options.framework,
      packages: [...options.packages].sort(),
      ports: options.ports,
      runtimePlan: options.runtimePlan ?? null,
    }),
  )
  const root = options.projectPath
  if (root && existsSync(root)) {
    const candidates = new Set<string>([
      'package.json',
      `${options.apiPrefix}package.json`,
      `${options.appPrefix}package.json`,
      `${options.appPrefix}src/routes.tsx`,
      `${options.appPrefix}src/navigation.ts`,
      `${options.appPrefix}src/branding.ts`,
      `${options.appPrefix}src/App.tsx`,
      `${options.appPrefix}src/bootstrap.tsx`,
      `${options.appPrefix}src/components/Header.tsx`,
      `${options.appPrefix}src/components/AppLayout.tsx`,
      `${options.appPrefix}src/components/AuthGuard.tsx`,
      `${options.appPrefix}src/components/UserMenu.tsx`,
      `${options.appPrefix}src/app-colors.d.ts`,
      `${options.appPrefix}src/app-fonts.d.ts`,
      `${options.appPrefix}src/app-styles.d.ts`,
      `${options.appPrefix}src/test-utils/renderApp.tsx`,
      `${options.apiPrefix}src/server.ts`,
      `${options.apiPrefix}src/App/router.ts`,
      `${options.apiPrefix}src/resource-options.ts`,
      `${options.apiPrefix}src/devSeed.ts`,
      `${options.apiPrefix}src/types/contracts.ts`,
      `${options.apiPrefix}src/test-utils/testServer.ts`,
      'src/site.ts',
      'src/content.ts',
      'src/render.ts',
      'src/site-hooks.ts',
    ])
    for (const dirRel of [
      `${options.apiPrefix}src/handlers`,
      `${options.appPrefix}src/resources`,
    ]) {
      const absDir = join(root, dirRel)
      if (!existsSync(absDir)) continue
      try {
        for (const entry of readdirSync(absDir).sort()) {
          if (entry.endsWith('.ts') || entry.endsWith('.tsx')) {
            candidates.add(`${dirRel}/${entry}`)
          }
        }
      } catch (_error) {
        // Ignore unreadable directory.
      }
    }
    for (const rel of [...candidates].sort()) {
      const abs = join(root, rel)
      if (!existsSync(abs)) continue
      try {
        const content = readFileSync(abs, 'utf8')
        hash.update(`\n---${rel}---\n`)
        hash.update(content)
      } catch (_error) {
        // Ignore unreadable file.
      }
    }
  }
  return `sha256:${hash.digest('hex').slice(0, 16)}`
}

const PRESERVED_ROOT_KEYS = new Set([
  'ok',
  'project',
  'path',
  'type',
  'framework',
  'template',
  'backend',
  'verified',
  'verification',
  'error',
  'errors',
  'warnings',
  'message',
  'envToSet',
  'installSkipped',
  'installFailure',
  'injectFailure',
  'injectSkipped',
  'pendingSetup',
  'unbondedCores',
  'packageOverlaps',
  'brandingCommand',
  'ports',
  'contractDigest',
  'extensionPoints',
  'runtimePlan',
  'packageCount',
  'packages',
  'installedFeatures',
  'configuredCapabilities',
  'existingFiles',
  'editMap',
  'editBoundaries',
  'alreadyWired',
  'mountedRoutes',
  'appResources',
  'contractExports',
  'resourceModels',
  'contracts',
  'example',
  'browserReadiness',
  'infra',
  'continuation',
  'trust',
  'editPoints',
])

const DIAGNOSTIC_BOUND_KEYS = [
  'installFailure',
  'injectFailure',
  'pendingSetup',
  'unbondedCores',
  'packageOverlaps',
  'injectSkipped',
  'warnings',
  'errors',
  'error',
  'message',
  'verification',
  'packages',
  'envToSet',
] as const

/**
 * Ensure `compact.trust` never instructs the caller to trust a field (`alreadyWired`,
 * `editMap`, `editPoints`) that was omitted or dropped from the same compacted response.
 */
function syncTrustFieldReferences(compact: Record<string, unknown>): void {
  if (typeof compact.trust !== 'string') return
  const hasAlreadyWired =
    compact.alreadyWired !== undefined &&
    (Array.isArray(compact.alreadyWired)
      ? compact.alreadyWired.length > 0
      : typeof compact.alreadyWired === 'object' &&
        compact.alreadyWired !== null &&
        Object.keys(compact.alreadyWired as Record<string, unknown>).length > 0)
  const hasEditMap =
    compact.editMap !== undefined &&
    typeof compact.editMap === 'object' &&
    compact.editMap !== null &&
    Object.keys(compact.editMap as Record<string, unknown>).length > 0
  const hasEditPoints =
    compact.editPoints !== undefined &&
    typeof compact.editPoints === 'object' &&
    compact.editPoints !== null &&
    Object.keys(compact.editPoints as Record<string, unknown>).length > 0

  let trust = compact.trust
  if (!hasAlreadyWired && !hasEditMap) {
    trust = trust
      .replace(/\s*Trust alreadyWired\+editMap;\s*/g, ' ')
      .replace(
        /\s*Trust already-wired scaffold files and editMap contracts; (?:only open files you are about to edit \(never bulk-cat boilerplate files\)|open only files you edit \(never bulk-cat boilerplate\))\./g,
        ' Only open edited files.',
      )
      .replace(/\s*Trust already-wired scaffold files and editMap contracts;\s*/g, ' ')
      .replace(/\s*Trust editMap;\s*/g, ' ')
      .replace(/\s*Trust alreadyWired;\s*/g, ' ')
  } else if (!hasAlreadyWired) {
    trust = trust
      .replace(/Trust alreadyWired\+editMap;/g, 'Trust editMap;')
      .replace(
        /Trust already-wired scaffold files and editMap contracts;/g,
        'Trust editMap contracts;',
      )
      .replace(/\s*Trust alreadyWired;\s*/g, ' ')
  } else if (!hasEditMap) {
    trust = trust
      .replace(/Trust alreadyWired\+editMap;/g, 'Trust alreadyWired;')
      .replace(
        /Trust already-wired scaffold files and editMap contracts;/g,
        'Trust already-wired scaffold files;',
      )
      .replace(/\s*Trust editMap;\s*/g, ' ')
  }
  if (!hasEditMap && !hasEditPoints) {
    trust = trust.replace(/Trust editMap \+ editPoints below and /g, 'Edit ')
  } else if (!hasEditMap) {
    trust = trust.replace(/Trust editMap \+ editPoints below/g, 'Trust editPoints below')
  } else if (!hasEditPoints) {
    trust = trust.replace(/Trust editMap \+ editPoints below/g, 'Trust editMap below')
  }
  compact.trust = trust.replace(/\s{2,}/g, ' ').trim()
}

/**
 * Enforce a hard serialized JSON budget (`<= maxChars`) on `compactScaffoldResult` using
 * prioritized structured trimming: ALWAYS preserve actionable status/errors, `ports`,
 * `envToSet`, `installSkipped`/`pendingSetup`/`unbondedCores`, `mountedRoutes`, primary
 * callable `appResources` signatures, `editMap`, mandatory `contracts` (`ui`, `forms`,
 * `pagination`, `tests`), auth/viewer-scoping defaults, and the verification command while
 * shedding directory inventories, secondary catalogs, and verbose `editPoints` prose FIRST.
 */
function enforceScaffoldBudget(
  compact: Record<string, unknown>,
  maxChars: number,
  shortFallbacks: {
    trust?: string
    verify: string
    verifyMinimal?: string
    migrations?: string
    api?: string
    app?: string
    static?: string
    staticMinimal?: string
    staticPointer?: string
    staticPathsOnly?: string
    uiCompact?: string
    uiMinimal?: string
  },
  continuationHint?: string,
): string {
  const savedUiContract =
    shortFallbacks.uiMinimal ??
    shortFallbacks.uiCompact ??
    (compact.contracts &&
    typeof compact.contracts === 'object' &&
    typeof (compact.contracts as Record<string, unknown>).ui === 'string'
      ? String((compact.contracts as Record<string, unknown>).ui)
      : undefined)
  const savedStaticPointer =
    shortFallbacks.staticPointer || shortFallbacks.staticPathsOnly || undefined
  syncTrustFieldReferences(compact)
  let serialized = safeJsonStringify(compact)
  if (serialized === null) {
    // Deeply nested values (e.g. >5,000-level error objects) can throw RangeError in JSON.stringify;
    // bound all keys to depth <= 4 immediately so serialization always succeeds and stays <= maxChars.
    for (const key of Object.keys(compact)) {
      compact[key] = boundJsonValue(compact[key], 1_200, 16)
    }
    syncTrustFieldReferences(compact)
    serialized =
      safeJsonStringify(compact) ?? JSON.stringify({ ok: Boolean(compact.ok), truncated: true })
  }
  let out = serialized
  if (out.length <= maxChars) return out

  let shedDetail = false
  const withContinuationIfFits = (current: string): string => {
    if (!shedDetail || !continuationHint || compact.continuation !== undefined) return current
    compact.continuation = continuationHint
    const next = safeJsonStringify(compact)
    if (next !== null && next.length <= maxChars) return next
    delete compact.continuation
    return current
  }

  const tryStep = (fn: () => void, marksShed = false): boolean => {
    fn()
    syncTrustFieldReferences(compact)
    if (marksShed) shedDetail = true
    const next = safeJsonStringify(compact)
    if (next === null) return false
    out = next
    if (out.length <= maxChars) {
      out = withContinuationIfFits(out)
      if (
        shedDetail &&
        continuationHint &&
        maxChars >= 3_500 &&
        compact.continuation === undefined
      ) {
        return false
      }
      return true
    }
    return false
  }

  // 1. Shed directory inventories, secondary feature/capability catalogs, redundant type
  // lists, and unknown root keys FIRST before touching primary contracts or routes.
  if (
    tryStep(() => {
      const ef = compact.existingFiles as Record<string, unknown> | undefined
      if (ef && typeof ef === 'object') {
        delete ef.appPages
        delete ef.migrationCount
        if (Object.keys(ef).length === 0) delete compact.existingFiles
      }
    }, true)
  )
    return out
  if (
    tryStep(() => {
      if (Array.isArray(compact.installedFeatures) && compact.installedFeatures.length > 6) {
        compact.installedFeatures = capList(compact.installedFeatures as string[], 6)
      }
    }, true)
  )
    return out
  if (tryStep(() => delete compact.installedFeatures, true)) return out
  if (
    tryStep(() => {
      if (
        Array.isArray(compact.configuredCapabilities) &&
        compact.configuredCapabilities.length > 12
      ) {
        compact.configuredCapabilities = capList(compact.configuredCapabilities as string[], 12)
      }
    }, true)
  )
    return out
  if (
    tryStep(() => {
      if (
        Array.isArray(compact.configuredCapabilities) &&
        compact.configuredCapabilities.length > 6
      ) {
        compact.configuredCapabilities = capList(compact.configuredCapabilities as string[], 6)
      }
    }, true)
  )
    return out
  if (tryStep(() => delete compact.configuredCapabilities, true)) return out
  if (
    tryStep(() => {
      if (
        Array.isArray(compact.packages) &&
        (compact.contracts || compact.editMap || compact.editPoints)
      ) {
        delete compact.packages
      }
    }, true)
  )
    return out
  if (tryStep(() => delete compact.contractExports, true)) return out
  if (
    tryStep(() => {
      if (compact.template === null) delete compact.template
    }, true)
  )
    return out
  if (
    tryStep(() => {
      if (compact.packageCount !== undefined) delete compact.packageCount
    }, true)
  )
    return out
  if (
    tryStep(() => {
      for (const key of Object.keys(compact)) {
        if (!PRESERVED_ROOT_KEYS.has(key)) delete compact[key]
      }
    })
  )
    return out

  // 2. Bound individual oversized diagnostic/setup entries early (e.g. an 8,000-char pendingSetup
  // item) to a generous prefix + char count so one bloated diagnostic never evicts routes or
  // mandatory code contracts, while keeping actionable diagnostic prefixes visible.
  if (
    tryStep(() => {
      for (const key of DIAGNOSTIC_BOUND_KEYS) {
        if (compact[key] !== undefined) {
          compact[key] = boundJsonValue(compact[key], 1_200, 16)
        }
      }
    })
  )
    return out

  // 3. Trim redundant prose, duplicate metadata, and whitespace FIRST, before shedding usable
  // edit contracts (`editMap.app` styling/branding paths, `contracts.shell`/`header`/`auth`,
  // `alreadyWired` Login/Signup/AppLayout contracts, `resourceModels`, `editPoints.api` DTO inputs,
  // `appResources` hook signatures + cache invalidation prefixes, or `editPoints.static`).
  if (
    tryStep(() => {
      const c = compact.contracts as Record<string, unknown> | undefined
      if (c && typeof c === 'object' && typeof c.tests === 'string') {
        const stripped = c.tests.replace(
          /;const a=await startTestApi\(\);try\{[^}]*\}finally\{await a\.cleanup\(\)\}/g,
          '',
        )
        if (stripped !== c.tests) c.tests = stripped
      }
    })
  )
    return out
  // Tighten whitespace in `resourceModels` and `appResources` without dropping any DTO fields,
  // nullability, callable signatures, or cache invalidation prefixes.
  if (
    tryStep(() => {
      const rm = compact.resourceModels as Record<string, string> | undefined
      if (!rm || typeof rm !== 'object') return
      let changed = false
      for (const [k, v] of Object.entries(rm)) {
        const tight = v
          .replace(/\s*\|\s*/g, '|')
          .replace(/,\s+/g, ',')
          .replace(/;\s+/g, ';')
          .replace(/:\s+/g, ':')
          .replace(/\{\s+/g, '{')
          .replace(/\s+\}/g, '}')
        if (tight !== v) {
          rm[k] = tight
          changed = true
        }
      }
      if (!changed) return
    })
  )
    return out
  if (
    tryStep(() => {
      const ar = compact.appResources as Record<string, string[]> | undefined
      if (!ar || typeof ar !== 'object') return
      let changed = false
      for (const [file, items] of Object.entries(ar)) {
        const tight = items.map((s) =>
          s
            .replace(/:\s+/g, ':')
            .replace(/,\s+/g, ',')
            .replace(/;\s+/g, ';')
            .replace(/\s*\|\s*/g, '|'),
        )
        if (tight.some((t, i) => t !== items[i])) {
          ar[file] = tight
          changed = true
        }
      }
      if (!changed) return
    })
  )
    return out
  const needsContinuationRoom = (): boolean =>
    Boolean(shedDetail && continuationHint && compact.continuation === undefined)
  const tryStepWithContinuation = (fn: () => void, marksShed = false): boolean => {
    const fits = tryStep(fn, marksShed)
    return fits && !needsContinuationRoom()
  }
  const ep = compact.editPoints as Record<string, string> | undefined
  if (ep && typeof ep === 'object') {
    if (
      shortFallbacks.migrations &&
      ep.migrations &&
      tryStep(() => {
        ep.migrations = shortFallbacks.migrations!
      })
    )
      return out
    if (
      tryStep(() => {
        ep.verify = shortFallbacks.verify
      })
    )
      return out
    if (
      shortFallbacks.app &&
      ep.app &&
      tryStepWithContinuation(() => {
        ep.app = shortFallbacks.app!
        const c = compact.contracts as Record<string, unknown> | undefined
        if (
          c &&
          typeof c === 'object' &&
          typeof c.ui === 'string' &&
          !c.ui.includes("NOT 'edit'")
        ) {
          c.ui = c.ui.replace(/\.$/, ";Icon('pencil'|'file'|'trash'|'plus',NOT 'edit').")
        }
      })
    )
      return out
    if (
      shortFallbacks.api &&
      ep.api &&
      tryStep(() => {
        ep.api = shortFallbacks.api!
      })
    )
      return out
  }
  // Priority-ordered trimming: shed optional discovery prose and non-contract metadata BEFORE
  // touching any protected contract field (`editMap`, `alreadyWired`, `contracts`, `tests`, `verify`).
  if (
    tryStep(() => {
      if (compact.brandingCommand !== undefined) delete compact.brandingCommand
    }, true)
  )
    return out
  if (
    tryStep(() => {
      if (typeof compact.infra === 'string' && compact.infra.includes(';env:')) {
        compact.infra = compact.infra.replace(/;env:[^;]+/, '')
      }
    }, true)
  )
    return out
  if (
    shortFallbacks.static &&
    ep &&
    typeof ep === 'object' &&
    ep.static &&
    tryStep(() => {
      if (Array.isArray(compact.editBoundaries)) delete compact.editBoundaries
    }, true)
  )
    return out
  if (tryStep(() => delete compact.infra, true)) return out
  if (
    shortFallbacks.static &&
    ep &&
    typeof ep === 'object' &&
    ep.static &&
    tryStep(() => {
      const tightenedStatic = ep.static
        .replace(/ \[slugFrom:[^\]]+\]/, '')
        .replace(/ \(excludes dist\/ and e2e\/\)/, '')
        .replace(/ \[loaded BEFORE site\.css\]/, '')
        .replace(/\s{2,}/g, ' ')
        .trim()
      if (tightenedStatic !== ep.static) ep.static = tightenedStatic
    }, true)
  )
    return out
  if (
    shortFallbacks.static &&
    ep &&
    typeof ep === 'object' &&
    ep.static &&
    shortFallbacks.verifyMinimal &&
    tryStep(() => {
      ep.verify = shortFallbacks.verifyMinimal!
    })
  )
    return out
  if (
    shortFallbacks.static &&
    ep &&
    typeof ep === 'object' &&
    ep.static &&
    shortFallbacks.trust &&
    compact.trust &&
    tryStep(() => {
      compact.trust = shortFallbacks.trust
    })
  )
    return out
  if (
    shortFallbacks.static &&
    ep &&
    typeof ep === 'object' &&
    ep.static &&
    tryStep(() => {
      ep.static = shortFallbacks.static!
    }, true)
  )
    return out
  if (
    shortFallbacks.static &&
    ep &&
    typeof ep === 'object' &&
    ep.static &&
    tryStep(() => {
      const rp = compact.runtimePlan as { services?: Array<Record<string, unknown>> } | undefined
      if (rp?.services) {
        for (const svc of rp.services) {
          delete svc.portEnv
          if (svc.mountPath === svc.readyPath) delete svc.mountPath
        }
      }
    }, true)
  )
    return out
  if (
    shortFallbacks.static &&
    ep &&
    typeof ep === 'object' &&
    ep.static &&
    tryStep(() => {
      ep.static =
        shortFallbacks.staticMinimal ??
        'src/site.ts,src/content.ts,src/site-hooks.ts,src/render.ts; add_package({ names }) (legacy-peer-deps=true).'
    }, true)
  )
    return out
  if (
    shortFallbacks.trust &&
    compact.trust &&
    tryStep(() => {
      compact.trust = shortFallbacks.trust
    })
  )
    return out
  if (ep && typeof ep === 'object') {
    if (
      tryStep(() => {
        delete ep.migrations
        delete ep.app
      })
    )
      return out
  }
  if (
    tryStep(() => {
      const aw = compact.alreadyWired as Record<string, string> | undefined
      if (!aw || typeof aw !== 'object') return
      const shortened: Record<string, string> = {}
      let changed = false
      for (const [file, summary] of Object.entries(aw)) {
        const isProtected =
          /(?:^|\/)(?:pages\/(?:Login|Signup)\.tsx|components\/Header\.test\.tsx|__tests__\/navigation\.test\.tsx)$/.test(
            file,
          )
        const compactSummary = isProtected ? summary : summary.replace(/\s+\([^)]*\)$/, '').trim()
        shortened[file] = compactSummary || summary
        if (shortened[file] !== summary) changed = true
      }
      if (changed) compact.alreadyWired = shortened
    })
  )
    return out
  const hasResourceApiContract = Boolean(
    ep &&
    typeof ep === 'object' &&
    typeof ep.api === 'string' &&
    ep.api !== 'handlers/index.ts. DB:$1,$2,"camelCase",ISO.',
  )
  if (!hasResourceApiContract && ep && typeof ep === 'object') {
    if (
      tryStep(() => {
        delete ep.api
      }, true)
    )
      return out
  }
  // Compact verbose prose in `contracts` and `alreadyWired` (preserving every usable edit contract:
  // Login/Signup IDs & exact accessible labels, AppLayout `layout:'none'`, UserMenu `/login,/signup`,
  // server `/health/ready`, testServer/renderApp/smoke contracts, theme.css/Header/branding).
  if (
    tryStep(() => {
      const c = compact.contracts as Record<string, unknown> | undefined
      if (c && typeof c === 'object' && typeof c.tests === 'string') {
        // Shed only optional trailing cleanup & inline snippet hints; NEVER rewrite valid ESM import
        // statements or call signatures into invalid path-as-argument syntax.
        const tighter = c.tests
          .replace(
            /;const a=await startTestApi\(\);try\{[^}]*\}finally\{await a\.cleanup\(\)\}/g,
            '',
          )
          .replace(/;isolated rate-limits/g, '')
          .replace(/,opts\.fetch\+auto unmount cleanup/g, '')
          .replace(/,getQueryClient\(\)\.clear\(\) \('@molecule\/app-query'\)/g, '')
          .replace(/,authClient\.logout\(\)/g, '')
        if (tighter !== c.tests) c.tests = tighter
      }
    }, true)
  )
    return out
  if (
    tryStep(() => {
      const c = compact.contracts as Record<string, unknown> | undefined
      if (!c || typeof c !== 'object') return
      let changed = false
      if (typeof c.header === 'string') {
        const next = c.header
          .replace(/userMenu=\{<UserMenu \/>\}/, 'userMenu={<UserMenu/>}')
          .replace(/,no custom <nav>/, ',no <nav>')
          .replace(
            /only without dark-mode CSS;keep toggle with dark styles/,
            'only without dark CSS',
          )
        if (next !== c.header) {
          c.header = next
          changed = true
        }
      }
      if (typeof c.auth === 'string') {
        const next = c.auth
          .replace(/\(no header login\/signup links on auth pages\)/g, '')
          .replace(/responseInterceptor->queryCache,/g, '')
          .replace(/logout clears session\+cache\(/g, 'logout(')
          .replace(
            /(^|;)config:authScheme:'Bearer',storage:'memory',currentUserEndpoint:'\/users\/me',autoRefresh:false/g,
            '$1cfg:Bearer,memory,/users/me',
          )
        if (next !== c.auth) {
          c.auth = next
          changed = true
        }
      }
      if (typeof c.query === 'string') {
        const next = c.query.replace(
          /\(no isLoading:(?:check )?status==='idle'\|\|(?:status===)?'loading'/,
          "(no isLoading:status==='idle'|'loading'",
        )
        if (next !== c.query) {
          c.query = next
          changed = true
        }
      }
      if (typeof c.tests === 'string') {
        const next = c.tests
          .replace(
            /only for intentional error actions \(e\.g\. invalid login, unauthorized access\); unexpected 401s fail\./,
            'only for intentional error actions (no guest 401s); unexpected 401s fail.',
          )
          .replace(
            /,(?:resp:)?MountedApp\{container,rerender,unmount\},opts:/,
            ',MountedApp{container,rerender,unmount},',
          )
        if (next !== c.tests) {
          c.tests = next
          changed = true
        }
      }
      if (typeof c.runtime === 'string') {
        const next = c.runtime
          .replace(
            /Vite (?:proxies )?\/api->:(\d+);(?:leave |unset )?VITE_API_URL[^;]*;README(?::| uses )local URLs,never sandbox :5173/,
            'Vite /api->:$1;VITE_API_URL unset or +/api;README local,never sandbox :5173',
          )
          .replace(
            /\/health\/ready 503 at boot:poll(?: w\/timeout)?(?: or |\/)check_project\(\{steps:"smoke"\}\)/,
            '/health/ready 503 at boot:poll or check_project smoke',
          )
        if (next !== c.runtime) {
          c.runtime = next
          changed = true
        }
      }
      if (!changed) return
    }, true)
  )
    return out
  if (
    tryStep(() => {
      const aw = compact.alreadyWired as Record<string, string> | string[] | undefined
      if (!aw || typeof aw !== 'object' || Array.isArray(aw)) return
      const tightened: Record<string, string> = {}
      let changed = false
      for (const [file, summary] of Object.entries(aw)) {
        const next = summary
          .replace(/^starter test:\s*/, 'test:')
          .replace(
            /create\(port\?\): Express \/api,\/health\/ready\(503 until ready\),CSRF,static;devSeed\.ts/,
            'create(port?):/api,/health/ready(503->200),CSRF,static;devSeed',
          )
          .replace(
            /startTestApi\(\): (signupAuthenticatedUser,)?signupUser,createClient\/actor,assertLogoutRevokes,restart\[re-acquire\],rate-limit isolation,cleanup/,
            'startTestApi():$1signupUser,createClient,assertLogoutRevokes,restart,cleanup',
          )
          .replace(/matched-ancestor access\+publicQuery/, 'matched-ancestor+publicQuery')
          .replace(
            /AuthGuard,RouteAccess,AppRoute,privateViews,getSafeRedirectFrom:\s*matched-ancestor\+publicQuery/,
            'AuthGuard,RouteAccess,AppRoute,privateViews:matched-ancestor',
          )
          .replace(
            /BrowserRouter>AppRoot>AppLayout>RouteAccess>App \+ initializeApp\(\)/,
            'BrowserRouter>AppRoot>AppLayout>RouteAccess',
          )
          .replace(
            /BrowserRouter\(signInPath=false\)>AppRoot>AppLayout>App \+ initializeApp\(\)/,
            'BrowserRouter(signInPath=false)>AppRoot>AppLayout',
          )
          .replace(
            /AppLayout\(\{children,routes\}\): layout:'none' opts branch out/,
            "AppLayout:layout:'none' opts out",
          )
          .replace(
            /UserMenu\(\):guest \/login\+\/signup(,returns null on \/login,\/signup)?;authed direct button "Log out"\[data-mol-id="log-out"\]\[no dropdown\]/,
            'UserMenu():null on /login,/signup;direct button "Log out"[data-mol-id="log-out"][no dropdown]',
          )
          .replace(
            /UserMenu\(\):guest \/login\+\/signup(,returns null on \/login,\/signup)?;authed drawer button\[data-mol-id="user-menu"\]\+logout/,
            'UserMenu():null on /login,/signup;drawer button[data-mol-id="user-menu"]+logout',
          )
          .replace(
            /renderRoute\(path,\{session\?,fetch\?\}\)\[auto setupProviders\+clearQueryCache\],createTestSession,jsonResponse,mockFetch,renderApp,waitForCondition,cleanupMountedApps/,
            'renderRoute(path,{session?,fetch?})[auto setupProviders+clearQueryCache],createTestSession,mockFetch,renderApp,waitForCondition',
          )
          .replace(
            /renderRoute\(path,\{fetch\?\}\)\[auto setupProviders\+clearQueryCache\],jsonResponse,mockFetch,renderApp,waitForCondition,cleanupMountedApps/,
            'renderRoute(path,{fetch?})[auto setupProviders+clearQueryCache],mockFetch,renderApp,waitForCondition',
          )
          .replace(
            /private->\/login,omits \/login\+\/signup in header on \/login,public shows \/login\+\/signup,authed nav\+aria-current\+h1/,
            'private->/login,omits /login+/signup on /login,authed nav+aria-current+h1',
          )
          .replace(/default globalSetup\(config\)/, 'globalSetup(config)')
          .replace(
            /Playwright smoke \(expectHttpResponse\(\{method,path,status,phase,count\},fn\) from '@molecule\/app-e2e-fixtures-default' only for intentional error actions\)/,
            'Playwright smoke(expectHttpResponse)',
          )
          .trim()
        tightened[file] = next || summary
        if (tightened[file] !== summary) changed = true
      }
      if (changed) compact.alreadyWired = tightened
    }, true)
  )
    return out
  // Trim duplicate stock `/api/users/*` auth endpoints in `mountedRoutes` when stock auth routes
  // are already documented in `trust`, preserving the handler key and all non-auth resource routes.
  if (
    tryStep(() => {
      const mr = compact.mountedRoutes as Record<string, string[]> | undefined
      if (!mr || typeof mr !== 'object') return
      let changed = false
      for (const [file, routes] of Object.entries(mr)) {
        if (
          Array.isArray(routes) &&
          routes.length > 4 &&
          routes.every((r) => /^(?:GET|POST|PUT|PATCH|DELETE)\s+\/api\/users(?:\/|$)/i.test(r))
        ) {
          const core = routes.filter((r) =>
            /^(?:POST\s+\/api\/users(?:\/log-in|\/logout)?|GET\s+\/api\/users\/me)$/i.test(r),
          )
          if (core.length > 0 && core.length < routes.length) {
            mr[file] = [...core, `... (+${routes.length - core.length} /api/users/:id)`]
            changed = true
          }
        }
      }
      if (!changed) return
    }, true)
  )
    return out
  if (
    ep &&
    typeof ep === 'object' &&
    shortFallbacks.static &&
    ep.static &&
    tryStep(() => {
      ep.static = shortFallbacks.static!
    }, true)
  )
    return out

  // 4. Secondary edit-contract tightening (preserving Login/Signup labels, styling/theme/branding,
  // `appResources` hooks + invalidation prefixes, `resourceModels`, and `editMap.app` as long as
  // possible before ever shedding any edit contract).
  if (
    tryStep(() => {
      const c = compact.contracts as Record<string, unknown> | undefined
      if (c && typeof c === 'object' && typeof c.shell === 'string') {
        const compactShell = c.shell
          .replace(/\(MoleculeProvider awaitSession\)/g, '')
          .replace(/\(bootstrap\.tsx\)/g, '')
          .replace(/,LOGO_SIZE,WEBSITE_URL,APP_DESCRIPTION,BRAND_COLOR/g, '')
          .replace(/; Home\.tsx\(replace \/\)/g, '')
        if (compactShell !== c.shell) c.shell = compactShell
      }
    }, true)
  )
    return out
  if (
    tryStep(() => {
      const ar = compact.appResources as Record<string, string[]> | undefined
      if (!ar || typeof ar !== 'object') return
      let changed = false
      for (const [file, items] of Object.entries(ar)) {
        const callables = items.filter((item) => item.includes('('))
        const source = callables.length > 0 ? callables : items
        const collapsed = source.map((sig) =>
          sig
            .replace(/Record<string,unknown>/g, 'Obj')
            .replace(/Promise<\{[^}]+\}>/g, 'Promise<Obj>'),
        )
        if (
          collapsed.length !== items.length ||
          collapsed.some((next, idx) => next !== items[idx])
        ) {
          ar[file] = collapsed
          changed = true
        }
      }
      if (!changed) return
    }, true)
  )
    return out
  // Bound oversized diagnostic fields before touching secondary edit contracts or `alreadyWired`.
  for (const [strCap, listCap] of [
    [600, 10],
    [300, 6],
  ] as const) {
    if (
      tryStep(() => {
        for (const key of DIAGNOSTIC_BOUND_KEYS) {
          if (compact[key] !== undefined) {
            compact[key] = boundJsonValue(compact[key], strCap, listCap)
          }
        }
      })
    )
      return out
  }
  // Secondary concise deduplication BEFORE shedding any `editMap`, `resourceModels`, `contracts.shell`,
  // or collapsing `alreadyWired` into bare filenames: preserves Login/Signup labels, AppLayout
  // `layout:'none'`, and real per-file behavior while freeing headroom for rich multi-resource apps.
  if (
    tryStep(() => {
      const aw = compact.alreadyWired as Record<string, string> | string[] | undefined
      const c = compact.contracts as Record<string, unknown> | undefined
      let changed = false
      if (aw && typeof aw === 'object' && !Array.isArray(aw)) {
        const terse: Record<string, string> = {}
        for (const [file, summary] of Object.entries(aw)) {
          const next = summary
            .replace(
              /^create\(port\?\):\/api,\/health\/ready\(503->200\),CSRF,static;devSeed$/,
              'create():/api,/health/ready(503->200),CSRF;devSeed',
            )
            .replace(
              /^startTestApi\(\):(signupAuthenticatedUser,)?signupUser,createClient,assertLogoutRevokes,restart,cleanup$/,
              'startTestApi():$1signupUser,createClient,assertLogoutRevokes',
            )
            .replace(/^BrowserRouter>AppRoot>AppLayout>RouteAccess$/, 'AppLayout>RouteAccess')
            .replace(/^AppLayout:layout:'none' opts out$/, "layout:'none'")
            .replace(
              /^AuthGuard,RouteAccess,AppRoute,privateViews:matched-ancestor$/,
              'RouteAccess,privateViews',
            )
            .replace(
              /^UserMenu\(\):null on \/login,\/signup;direct button "Log out"\[data-mol-id="log-out"\]\[no dropdown\]$/,
              'null /login,/signup;direct "Log out"[data-mol-id="log-out"][no dropdown]',
            )
            .replace(
              /^UserMenu\(\):null on \/login,\/signup;drawer button\[data-mol-id="user-menu"\]\+logout$/,
              'null /login,/signup;drawer button[data-mol-id="user-menu"]+logout',
            )
            .replace(
              /^renderRoute\(path,\{session\?,fetch\?\}\)\[auto setupProviders\+clearQueryCache\],createTestSession,mockFetch,renderApp,waitForCondition$/,
              'renderRoute,renderApp,waitForCondition',
            )
            .replace(
              /^renderRoute\(path,\{fetch\?\}\)\[auto setupProviders\+clearQueryCache\],mockFetch,renderApp,waitForCondition$/,
              'renderRoute,renderApp,waitForCondition',
            )
            .replace(
              /^test:guest private->\/login redirect \(omits \/login\+\/signup in header on \/login\),public \/login\+\/signup,authed nav\+aria-current\+h1,logout transitions \(public stays guest,private->\/login\)$/,
              'test:guest->/login redirect (omits /login+/signup on /login),authed nav+aria-current,logout transitions',
            )
            .replace(
              /^test:derives header nav visibility from routes\+isPrivateRouteLocation,checks a\[href="\/"\],retains auth controls,updates aria-current$/,
              'test:nav visibility from routes+isPrivateRouteLocation,a[href="/"],auth controls,aria-current',
            )
            .replace(/^globalSetup\(config\)$/, 'globalSetup')
            .replace(/^Playwright smoke\(expectHttpResponse\)$/, 'smoke(expectHttpResponse)')
            .replace(/^(?:Login|Signup):\s*/, '')
            .replace(/;\s*redirects via getSafeRedirectFrom$/, ';getSafeRedirectFrom')
            .replace(/,\s+(?=#|submit\s+")/g, ',')
          terse[file] = next
          if (next !== summary) changed = true
        }
        if (changed) compact.alreadyWired = terse
      }
      if (c && typeof c === 'object') {
        if (
          typeof c.auth === 'string' &&
          aw &&
          typeof aw === 'object' &&
          !Array.isArray(aw) &&
          Object.keys(aw).some((k) => k.endsWith('UserMenu.tsx'))
        ) {
          const next = c.auth
            .replace(/;UserMenu returns null on \/login,\/signup\([^)]*\)$/, '')
            .replace(/;UserMenu\([^)]*\)$/, '')
            .replace(/;UserMenu returns null on \/login,\/signup$/, '')
          if (next !== c.auth) {
            c.auth = next
            changed = true
          }
        }
        if (
          typeof c.tests === 'string' &&
          c.tests.includes('[auto setupProviders+clearQueryCache]') &&
          aw &&
          typeof aw === 'object' &&
          !Array.isArray(aw)
        ) {
          for (const [file, summary] of Object.entries(aw)) {
            if (!file.endsWith('renderApp.tsx')) continue
            const nextSummary = summary.replace(/\[auto setupProviders\+clearQueryCache\]/, '')
            if (nextSummary !== summary) {
              aw[file] = nextSummary
              changed = true
            }
          }
        }
        if (typeof c.runtime === 'string') {
          const next = c.runtime.replace(
            /local:app http:\/\/localhost:(\d+),api http:\/\/localhost:(\d+),API_BASE_URL=([^()]+)\(Vite \/api->:\2;VITE_API_URL unset or \+\/api;README local,never sandbox :5173\)/,
            'local:http://localhost:$1(app),:$2(api),API_BASE_URL=$3(Vite /api->:$2;README local,no :5173)',
          )
          if (next !== c.runtime) {
            c.runtime = next
            changed = true
          }
        }
        if (typeof c.query === 'string') {
          const next = c.query.replace(
            /status:'idle'\|'loading'\|'success'\|'error',isFetching,refetch\}\(no isLoading:status==='idle'\|'loading'/,
            "status,isFetching,refetch}(status:'idle'|'loading'|'success'|'error'",
          )
          if (next !== c.query) {
            c.query = next
            changed = true
          }
        }
        if (typeof c.tests === 'string') {
          const next = c.tests
            .replace(
              /E2E:expectHttpResponse\(\{method,path,status,phase,count\},fn\) \('@molecule\/app-e2e-fixtures-default'\) only for intentional error actions \(no guest 401s\); unexpected 401s fail\./,
              "E2E:expectHttpResponse({method,path,status,phase,count},fn) '@molecule/app-e2e-fixtures-default'(only for intentional error actions;no guest 401s).",
            )
            .replace(
              /(?:resp:)?TestResponse<T>\{status,ok,body,headers,text,setCookies\}/,
              'TestResponse{status,ok,body,headers,text,setCookies}',
            )
            .replace(
              /signupAuthenticatedUser\(input,client\?\)->\{client,user,accessToken\};/,
              'signupAuthenticatedUser(input)->{client,user,accessToken};',
            )
            .replace(
              /signupUser\(\{email,password,username\?,name\?\},client\?\)->\{response,user\?,accessToken\?\}/,
              'signupUser(input,client?)->{user?,accessToken?}',
            )
            .replace(
              /;pair API\(400\/403\/restart\)\+UI\(load\/error\/delete->empty,no neg text on unmounted\)/,
              ';API(400/403/restart)+UI(load/err/delete->empty)',
            )
            .replace(
              /createClient\(\) per actor \(\{headers\?,cookies\?\}\)/,
              'createClient() per actor',
            )
            .replace(
              /assertLogoutRevokes\(tokenOrOpts\?\)->\{before,logout,after\}/,
              'assertLogoutRevokes()',
            )
          if (next !== c.tests) {
            c.tests = next
            changed = true
          }
        }
      }
      if (
        ep &&
        typeof ep === 'object' &&
        typeof ep.api === 'string' &&
        c &&
        typeof c === 'object' &&
        typeof c.api === 'string' &&
        c.api.includes('err:')
      ) {
        const nextApi = ep.api
          .replace(/;err:[0-9/]+/g, '')
          .replace(/\(:resourceType=singular lowercase\)/g, '(:resourceType=singular)')
        if (nextApi !== ep.api) {
          ep.api = nextApi
          changed = true
        }
      }
      if (ep && typeof ep === 'object' && typeof ep.verify === 'string') {
        const nextVerify = ep.verify
          .replace(
            / \(preflight-browser,e2e; expectHttpResponse\(\) only for intentional error actions\)/,
            ' (preflight-browser,e2e)',
          )
          .replace(
            /check_project\(\{steps:"typecheck,lint,build,unit,e2e",fix:true\}\)(;[^.]+)?\. Playwright E2E is configured \(preflight-browser,e2e\)\./,
            'check_project({steps:"typecheck,lint,build,unit,preflight-browser,e2e",fix:true})$1.',
          )
        if (nextVerify !== ep.verify) {
          ep.verify = nextVerify
          changed = true
        }
      }
      if (typeof compact.trust === 'string') {
        const nextTrust = compact.trust.replace(/^Installed scaffold\.\s*/, '')
        if (nextTrust !== compact.trust) {
          compact.trust = nextTrust
          changed = true
        }
      }
      if (!changed) return
    }, true)
  )
    return out
  // Deduplicate `provisionUser` out of `editPoints.api` ONLY when `contracts.api` already preserves it,
  // saving ~45 chars with zero loss of user-provisioning guidance before shedding routes or `contracts.shell`.
  if (
    tryStep(() => {
      const c = compact.contracts as Record<string, unknown> | undefined
      if (
        ep &&
        typeof ep === 'object' &&
        typeof ep.api === 'string' &&
        c &&
        typeof c === 'object' &&
        typeof c.api === 'string' &&
        c.api.includes('provisionUser')
      ) {
        const nextApi = ep.api.replace(/\s*provisionUser\(no (?:raw )?users INSERT\)\./, '').trim()
        if (nextApi !== ep.api) ep.api = nextApi
      }
    }, true)
  )
    return out
  // Deduplicate repeated nested object shapes in `resourceModels` (e.g. identical `author?:{...}|null`
  // across models) losslessly BEFORE merging `mountedRoutes` or shedding `contracts.shell`.
  if (
    tryStep(() => {
      let changed = false
      const rm = compact.resourceModels as Record<string, string> | undefined
      if (rm && typeof rm === 'object') {
        const seenNested = new Map<string, string>()
        for (const [modelName, rawFields] of Object.entries(rm)) {
          let next = rawFields.replace(/Record<string,unknown>/g, 'Obj')
          next = next.replace(
            /\b([a-z][A-Za-z0-9]*)(\??):(\{[^}]{32,}\}(?:\|null)?)/g,
            (full, prop: string, opt: string, shape: string) => {
              const firstRef = seenNested.get(shape)
              if (firstRef) return `${prop}${opt}:${firstRef}`
              seenNested.set(shape, `${modelName}['${prop}']`)
              return full
            },
          )
          if (next !== rawFields) {
            rm[modelName] = next
            changed = true
          }
        }
      }
      if (!changed) return
    }, true)
  )
    return out
  // Deduplicate redundant copies of already-preserved facts (coverage rule already in
  // `editPoints.verify`, auth ownership already in `contracts.header`, verbose README prod
  // boilerplate, and `app-styles.d.ts` boundary already in `editMap.app` + `contracts.ui`)
  // BEFORE merging `mountedRoutes` or shedding `contracts.shell`.
  if (
    tryStep(() => {
      let changed = false
      const c = compact.contracts as Record<string, unknown> | undefined
      if (ep && typeof ep === 'object' && typeof ep.verify === 'string') {
        const nextVerify = ep.verify
          .replace(/^README\([^)]*\.env\.example[^)]*\);/, 'README(.env.example);')
          .replace(/^README\((?!\.env\.example\))[^)]*\);/, 'README;')
        if (nextVerify !== ep.verify) {
          ep.verify = nextVerify
          changed = true
        }
        if (
          c &&
          typeof c === 'object' &&
          typeof c.tests === 'string' &&
          ep.verify.includes('custom domain page') &&
          ep.verify.includes('>=3')
        ) {
          const nextTests = c.tests.replace(
            /;cover (?:>= \d+(?: of \d+)? )?custom domain pages? via unit(?: renderRoute)? or e2e(?: w\/destination assertions)?(?: \([^)]+\))?(;assert destinations)?\./,
            '$1.',
          )
          if (nextTests !== c.tests) {
            c.tests = nextTests
            changed = true
          }
        }
      }
      if (
        c &&
        typeof c === 'object' &&
        typeof c.header === 'string' &&
        c.header.includes('UserMenu owns /login+/signup')
      ) {
        if (typeof c.auth === 'string') {
          const nextAuth = c.auth
            .replace(/\(owns guest auth links\)/g, '')
            .replace(/;UserMenu owns \/login\+\/signup$/, '')
          if (nextAuth !== c.auth) {
            c.auth = nextAuth
            changed = true
          }
        }
        const aw = compact.alreadyWired as Record<string, string> | string[] | undefined
        if (aw && typeof aw === 'object' && !Array.isArray(aw)) {
          for (const [file, summary] of Object.entries(aw)) {
            if (!file.endsWith('UserMenu.tsx')) continue
            const nextSummary = summary.replace(/^owns guest \/login\+\/signup;/, '')
            if (nextSummary !== summary) {
              aw[file] = nextSummary
              changed = true
            }
          }
        }
      }
      if (!changed) return
    }, true)
  )
    return out
  // Merge same-path HTTP methods in `mountedRoutes` (e.g. GET|PUT|DELETE /api/items/:id) BEFORE
  // shedding `contracts.shell`, `resourceModels`, `editPoints.api` DTO shapes, or `editMap.app`.
  if (
    tryStep(() => {
      const mr = compact.mountedRoutes as Record<string, string[]> | undefined
      if (!mr || typeof mr !== 'object') return
      let changed = false
      for (const [file, routes] of Object.entries(mr)) {
        if (!Array.isArray(routes) || routes.length < 2) continue
        const byPath = new Map<string, string[]>()
        const passthrough: string[] = []
        for (const r of routes) {
          const m = /^([A-Z]+)\s+(\S+)$/.exec(r)
          if (!m) {
            passthrough.push(r)
            continue
          }
          const methods = byPath.get(m[2]!) ?? []
          if (!methods.includes(m[1]!)) methods.push(m[1]!)
          byPath.set(m[2]!, methods)
        }
        const merged = [
          ...[...byPath.entries()].map(([p, ms]) => `${ms.join('|')} ${p}`),
          ...passthrough,
        ]
        if (merged.length < routes.length) {
          mr[file] = merged
          changed = true
        }
      }
      if (!changed) return
    }, true)
  )
    return out
  // Tighten secondary `contracts` boilerplate BEFORE shedding `contracts.shell`,
  // `resourceModels`, or `editMap.app`.
  if (
    tryStep(() => {
      let changed = false
      const c = compact.contracts as Record<string, unknown> | undefined
      if (c && typeof c === 'object') {
        if (typeof c.auth === 'string') {
          const next = c.auth
            .replace(/^setAuthTokenSource,/, '')
            .replace(/(?:^cfg:Bearer,memory,\/users\/me;\s*|;cfg:Bearer,memory,\/users\/me)/, '')
          if (next !== c.auth) {
            c.auth = next
            changed = true
          }
        }
        if (typeof c.runtime === 'string') {
          const next = c.runtime
            .replace(/^local:http:\/\/localhost:(\d+)\(app\),:(\d+)\(api\),/, ':$1(app),:$2(api),')
            .replace(
              /\/health\/ready 503 at boot:poll(?: w\/timeout)? or check_project smoke/,
              '/health/ready 503:poll or smoke',
            )
          if (next !== c.runtime) {
            c.runtime = next
            changed = true
          }
        }
        if (typeof c.query === 'string') {
          const next = c.query.replace(
            /;getQueryClient\(\)\.invalidate\(prefix\)$/,
            ';invalidate(prefix)',
          )
          if (next !== c.query) {
            c.query = next
            changed = true
          }
        }
        if (typeof c.tests === 'string') {
          const next = c.tests.replace(/\|renderApp\(el\)/, '')
          if (next !== c.tests) {
            c.tests = next
            changed = true
          }
        }
        if (typeof c.shell === 'string') {
          const emApp = (compact.editMap as { app?: string[] } | undefined)?.app
          const hasLocaleInEditMap =
            Array.isArray(emApp) && emApp.some((p) => /locales\/[^/]+\/ui\.ts$/.test(p))
          // Split on `;` segments rather than `[^.;]+` so file paths like `ui.ts` never leave
          // a stray `.ts` glued onto the preceding symbol (e.g. `APP_NAME.ts`).
          const segments = c.shell
            .replace(/\.$/, '')
            .split(/;\s*/)
            .filter((seg) => seg.length > 0 && !(hasLocaleInEditMap && /^i18n:/.test(seg)))
          const next = segments.join(';')
          if (next !== c.shell) {
            c.shell = next
            changed = true
          }
        }
      }
      if (!changed) return
    }, true)
  )
    return out
  if (
    tryStep(() => {
      const c = compact.contracts as Record<string, unknown> | undefined
      if (
        c &&
        typeof c === 'object' &&
        typeof c.api === 'string' &&
        !c.api.includes('->') &&
        !c.api.includes('err:') &&
        !c.api.includes('provisionUser')
      ) {
        delete c.api
      }
    }, true)
  )
    return out
  if (
    tryStep(() => {
      const c = compact.contracts as Record<string, unknown> | undefined
      if (c && typeof c === 'object' && typeof c.forms === 'string') {
        const tighter = c.forms.replace(/;<Form role="search" onFormSubmit>\.$/, '.')
        if (tighter !== c.forms) c.forms = tighter
      }
      const eb = compact.editBoundaries as string[] | undefined
      if (Array.isArray(eb) && eb.length > 0) {
        const tightened = eb.map((entry) => entry.replace(/\([^)]*\)/g, ''))
        if (tightened.some((t, idx) => t !== eb[idx])) {
          compact.editBoundaries = tightened
        }
      }
    }, true)
  )
    return out
  if (
    tryStep(() => {
      const c = compact.contracts as Record<string, unknown> | undefined
      if (c && typeof c === 'object' && typeof c.tests === 'string') {
        const next = c.tests.replace(
          /;cover (?:>= \d+(?: of \d+)? )?custom domain pages? via unit(?: renderRoute)? or e2e(?: w\/destination assertions)?(?: \([^)]+\))?(;assert destinations)?\./,
          '$1.',
        )
        // Only strip duplicate coverage hint from `contracts.tests` when `editPoints.verify` STILL holds the full rule!
        const verifyText =
          ep && typeof ep === 'object' && typeof ep.verify === 'string' ? ep.verify : ''
        if (
          next !== c.tests &&
          verifyText.includes('custom domain page') &&
          verifyText.includes('>=3')
        ) {
          c.tests = next
        }
      }
    }, true)
  )
    return out
  // Only under sustained overflow after all prose & duplicate trimming: shed edit-contract fields
  // gradually, keeping `theme.css`/`index.css`/`branding.ts`/`Header.tsx` ahead of bare pruning.
  if (
    ep &&
    typeof ep === 'object' &&
    typeof ep.api === 'string' &&
    /;(?:create|update):\{[^}]+\}/.test(ep.api)
  ) {
    if (
      tryStep(() => {
        ep.api = ep.api.replace(/;(?:create|update):\{[^}]+\}/g, '')
      }, true)
    )
      return out
  }
  if (
    tryStep(() => {
      const em = compact.editMap as { api?: string[]; app?: string[] } | undefined
      if (!em || typeof em !== 'object' || !Array.isArray(em.app) || em.app.length <= 4) return
      // Shed only `locales/brand.ts`; NEVER strip `routes.tsx`, `navigation.ts`, or `app-*.d.ts`.
      const withoutMinor = em.app.filter((p) => !/(?:^|\/)locales\/brand\.ts$/.test(p))
      if (withoutMinor.length > 0 && withoutMinor.length < em.app.length) {
        em.app = withoutMinor
      }
    }, true)
  )
    return out
  if (
    tryStep(() => {
      const c = compact.contracts as Record<string, unknown> | undefined
      let changed = false
      if (c && typeof c === 'object') {
        if (typeof c.ui === 'string') {
          const next = c.ui
            .replace(
              / \+ getClassMap\(\) inside render \+ cm\.cn\(\); JS classes: /,
              '+getClassMap() in render+cm.cn();JS:',
            )
            .replace(
              / or hardcoded palette values, semantic colors\//,
              '/hardcoded palette,semantic colors/',
            )
            .replace(
              /, cm\.textTruncate \(string\), cm\.lineClamp\(1\) \(fn\); CSS: no custom page\/component \.css files, /,
              ',cm.textTruncate:string,cm.lineClamp(1):fn;CSS:no custom .css,',
            )
            .replace(
              /, effects outside primitives via @utility in index\.css \+ /,
              ',@utility in index.css+',
            )
            .replace(
              / \+ cm\.appStyle\(name\) \(app-styles\.d\.ts\)/,
              '+cm.appStyle(name)(app-styles.d.ts)',
            )
            .replace(
              /; cm patterns: borderWidth\(1,'top'\), flex\(\{direction:'col',wrap:'wrap'\}\), when\(\{from:'md'\}\)\.flexDirection\('row'\), wordBreak\('words'\)/,
              ";cm:borderWidth(1,'top'),flex({direction:'col',wrap:'wrap'}),when({from:'md'}).flexDirection('row'),wordBreak('words')",
            )
          if (next.length < c.ui.length && next !== c.ui) {
            c.ui = next
            changed = true
          }
        }
        if (typeof c.header === 'string') {
          const next = c.header
            .replace(/\('@molecule\/app-header-react';/, '(')
            .replace(/;themeToggle=\{null\} (?:only without|w\/o) dark CSS\)\./, ';themeToggle).')
          if (next !== c.header) {
            c.header = next
            changed = true
          }
        }
        if (typeof c.shell === 'string') {
          const next = c.shell.replace(
            /^App\.tsx:AppRoot\+routes:AppRoute\[\];/,
            'App.tsx:AppRoot,routes;',
          )
          if (next !== c.shell) {
            c.shell = next
            changed = true
          }
        }
        if (typeof c.tests === 'string') {
          const next = c.tests
            .replace(/;createClient\(\) per actor/g, ';createClient()')
            .replace(/;restart\(\):re-acquire createClient/g, ';restart()')
            .replace(
              /E2E:expectHttpResponse\(\{method,path,status,phase,count\},fn\) '@molecule\/app-e2e-fixtures-default'\((?:only for intentional error actions|intentional errors only);no guest 401s\)\./,
              "E2E:expectHttpResponse(opts,fn) '@molecule/app-e2e-fixtures-default'(only for intentional error actions;no guest 401s).",
            )
          if (next !== c.tests) {
            c.tests = next
            changed = true
          }
        }
      }
      const eb = compact.editBoundaries as string[] | undefined
      if (Array.isArray(eb) && eb.length > 0) {
        const tightened = eb.map((entry) =>
          entry
            .replace(/\([^)]*\)/g, '')
            .replace(/^((?:api\/)?src\/types\/contracts\.ts:L\d+-\d+)\s+\S+$/, '$1 types'),
        )
        if (tightened.some((t, idx) => t !== eb[idx])) {
          compact.editBoundaries = tightened
          changed = true
        }
      }
      if (!changed) return
    }, true)
  )
    return out
  // Before dropping `contracts.shell` (which holds `branding.ts:APP_NAME`), drop redundant
  // alreadyWired entries already fully documented in `contracts.tests` / `contracts.runtime`
  // (always preserving Login/Signup accessible labels and AppLayout `layout:'none'`).
  if (
    tryStep(() => {
      const aw = compact.alreadyWired as Record<string, string> | string[] | undefined
      if (!aw || typeof aw !== 'object' || Array.isArray(aw)) return
      const redundantEntries = Object.keys(aw).filter((file) =>
        /(?:^|\/)(?:e2e\/global-setup\.ts|main\.tsx)$/.test(file),
      )
      if (redundantEntries.length === 0) return
      const trimmedAw: Record<string, string> = {}
      for (const [k, v] of Object.entries(aw)) {
        if (!redundantEntries.includes(k)) trimmedAw[k] = v
      }
      if (Object.keys(trimmedAw).length > 0) compact.alreadyWired = trimmedAw
    }, true)
  )
    return out
  if (
    tryStep(() => {
      const c = compact.contracts as Record<string, unknown> | undefined
      if (c && typeof c === 'object') {
        let changed = false
        if (typeof c.runtime === 'string') {
          const next = c.runtime.replace(
            /,API_BASE_URL=(?:VITE_API_URL\|\|')?\/api'?\(Vite \/api->:(\d+);README local,no :5173\)/,
            ',/api(Vite->:$1;no :5173)',
          )
          if (next !== c.runtime) {
            c.runtime = next
            changed = true
          }
        }
        if (typeof c.tests === 'string') {
          const next = c.tests
            .replace(
              /E2E:expectHttpResponse\(opts,fn\) '@molecule\/app-e2e-fixtures-default'\((?:only for intentional error actions|intentional errors only);no guest 401s\)\./,
              'E2E:expectHttpResponse(only for intentional error actions;no guest 401s).',
            )
            .replace(
              /import \{ startTestApi \} from '\.\.\/test-utils\/testServer\.js' \(startTestApi\(\)\);/,
              "import { startTestApi } from '../test-utils/testServer.js';",
            )
          if (next !== c.tests) {
            c.tests = next
            changed = true
          }
        }
        if (!changed) return
      }
    }, true)
  )
    return out
  if (
    tryStep(() => {
      let changed = false
      const c = compact.contracts as Record<string, unknown> | undefined
      if (c && typeof c === 'object') {
        if (typeof c.ui === 'string' && shortFallbacks.uiCompact) {
          const iconSuffixMatch = /;Icon\([^)]+\)\.$/.exec(c.ui)
          const next = iconSuffixMatch
            ? shortFallbacks.uiCompact.replace(/\.$/, iconSuffixMatch[0])
            : shortFallbacks.uiCompact
          if (next !== c.ui) {
            c.ui = next
            changed = true
          }
        }
        if (typeof c.auth === 'string') {
          const next = c.auth
            .replace(
              /states:loading\|authenticated\|unauthenticated\|unavailable/,
              'states:loading|authed|unauthed|unavailable',
            )
            .replace(/,public stays guest\)/, ',public guest)')
          if (next !== c.auth) {
            c.auth = next
            changed = true
          }
        }
        if (typeof c.pagination === 'string') {
          const next = c.pagination.replace(
            /<Pagination page=\{page\} totalPages=\{totalPages\} onChange=\{setPage\}\/>\(useListRoute\(\),never useState\(1\)\)\./,
            '<Pagination page totalPages onChange/>(useListRoute(),no useState(1)).',
          )
          if (next !== c.pagination) {
            c.pagination = next
            changed = true
          }
        }
        if (
          typeof c.forms === 'string' &&
          typeof c.ui === 'string' &&
          c.ui.includes('@molecule/app-ui-react')
        ) {
          const next = c.forms.replace(/\('@molecule\/app-ui-react'\)/, '')
          if (next !== c.forms) {
            c.forms = next
            changed = true
          }
        }
        if (typeof c.query === 'string') {
          const next = c.query.replace(/,keepPreviousData\?/, '')
          if (next !== c.query) {
            c.query = next
            changed = true
          }
        }
        if (typeof c.tests === 'string') {
          const next = c.tests
            .replace(
              /signupUser\(input,client\?\)->\{user\?,accessToken\?\}/,
              'signupUser(input)->{user?,accessToken?}',
            )
            .replace(/renderRoute\(initialPath,/g, 'renderRoute(path,')
            .replace(
              / \(renderRoute\(path,\{session\?,fetch\?\}\)\)/,
              ' renderRoute(path,{session?,fetch?})',
            )
            .replace(/ \(renderRoute\(path,\{fetch\?\}\)\)/, ' renderRoute(path,{fetch?})')
            .replace(/\[auto setupProviders\+clearQueryCache\]/, '[auto setup+clearCache]')
          if (next !== c.tests) {
            c.tests = next
            changed = true
          }
        }
      }
      if (typeof compact.trust === 'string') {
        const nextTrust = compact.trust.replace(
          /Trust alreadyWired\+editMap; only open edited files\./,
          'Trust alreadyWired+editMap;open edited only.',
        )
        if (nextTrust !== compact.trust) {
          compact.trust = nextTrust
          changed = true
        }
      }
      const aw = compact.alreadyWired as Record<string, string> | string[] | undefined
      if (aw && typeof aw === 'object' && !Array.isArray(aw)) {
        for (const [file, summary] of Object.entries(aw)) {
          const next = summary
            .replace(
              /^null \/login,\/signup;direct "Log out"\[data-mol-id="log-out"\]\[no dropdown\]$/,
              'null /login,/signup;direct[data-mol-id="log-out",no dropdown]',
            )
            .replace(/^renderRoute,renderApp,waitForCondition$/, 'renderRoute,renderApp')
          if (next !== summary) {
            aw[file] = next
            changed = true
          }
        }
      }
      if (!changed) return
    }, true)
  )
    return out
  if (
    tryStep(() => {
      const aw = compact.alreadyWired as Record<string, string> | string[] | undefined
      const c = compact.contracts as Record<string, unknown> | undefined
      if (!aw || typeof aw !== 'object' || Array.isArray(aw)) return
      if (!c || typeof c !== 'object' || typeof c.tests !== 'string') return
      const secondaryRedundant = Object.keys(aw).filter((file) =>
        /(?:^|\/)src\/bootstrap\.tsx$/.test(file),
      )
      if (secondaryRedundant.length === 0) return
      const trimmedAw: Record<string, string> = {}
      for (const [k, v] of Object.entries(aw)) {
        if (!secondaryRedundant.includes(k)) trimmedAw[k] = v
      }
      if (Object.keys(trimmedAw).length > 0) compact.alreadyWired = trimmedAw
    }, true)
  )
    return out
  if (
    tryStep(() => {
      const eb = compact.editBoundaries as string[] | undefined
      if (!Array.isArray(eb) || eb.length <= 4) return
      const primary = eb.filter((entry) =>
        /(?:^|\/)(?:routes\.tsx|navigation\.ts|resource-options\.ts|devSeed\.ts|handlers\/index\.ts|contracts\.ts|App\.tsx|Header\.tsx|Home\.tsx|theme\.css):/.test(
          entry,
        ),
      )
      if (primary.length > 0 && primary.length < eb.length) {
        compact.editBoundaries = primary
      }
    }, true)
  )
    return out
  if (
    tryStep(() => {
      const aw = compact.alreadyWired as Record<string, string> | string[] | undefined
      const c = compact.contracts as Record<string, unknown> | undefined
      if (!aw || typeof aw !== 'object' || Array.isArray(aw)) return
      if (!c || typeof c !== 'object' || typeof c.tests !== 'string') return
      const redundantWithTests = Object.keys(aw).filter((file) =>
        /(?:^|\/)(?:test-utils\/testServer\.ts|test-utils\/renderApp\.tsx|e2e\/smoke\.spec\.ts)$/.test(
          file,
        ),
      )
      if (redundantWithTests.length === 0) return
      const trimmedAw: Record<string, string> = {}
      for (const [k, v] of Object.entries(aw)) {
        if (!redundantWithTests.includes(k)) trimmedAw[k] = v
      }
      if (Object.keys(trimmedAw).length > 0) compact.alreadyWired = trimmedAw
    }, true)
  )
    return out
  if (
    tryStep(() => {
      const c = compact.contracts as Record<string, unknown> | undefined
      if (c && typeof c === 'object' && 'shell' in c) delete c.shell
    }, true)
  )
    return out
  if (tryStep(() => delete compact.resourceModels, true)) return out
  if (ep && typeof ep === 'object') {
    if (
      tryStep(() => {
        delete ep.api
      }, true)
    )
      return out
    if (
      !shortFallbacks.static &&
      tryStep(() => {
        delete ep.static
      }, true)
    )
      return out
  }
  if (
    tryStep(() => {
      const em = compact.editMap as { api?: string[]; app?: string[] } | undefined
      if (!em || typeof em !== 'object' || !Array.isArray(em.app) || em.app.length <= 4) return
      const primary = em.app.filter((p) =>
        /(?:^|\/)(?:routes\.tsx|navigation\.ts|branding\.ts|App\.(?:tsx|vue|svelte)|app\.component\.ts|pages\/Home\.tsx|app-(?:colors|fonts|styles)\.d\.ts|locales\/[^/]+\/ui\.ts)$/.test(
          p,
        ),
      )
      if (primary.length > 0 && primary.length < em.app.length) {
        em.app = primary
      }
    }, true)
  )
    return out
  if (
    tryStep(() => {
      const aw = compact.alreadyWired as Record<string, string> | string[] | undefined
      if (!aw || typeof aw !== 'object' || Array.isArray(aw)) return
      compact.alreadyWired = Object.keys(aw)
    }, true)
  )
    return out
  if (
    tryStep(() => {
      const c = compact.contracts as Record<string, unknown> | undefined
      if (c && typeof c === 'object' && 'runtime' in c) delete c.runtime
    }, true)
  )
    return out
  if (
    tryStep(() => {
      const c = compact.contracts as Record<string, unknown> | undefined
      if (c && typeof c === 'object' && 'query' in c) delete c.query
    }, true)
  )
    return out
  if (
    tryStep(() => {
      const c = compact.contracts as Record<string, unknown> | undefined
      if (c && typeof c === 'object' && 'header' in c) {
        if (
          typeof c.header === 'string' &&
          c.header.includes('UserMenu owns /login+/signup') &&
          typeof c.auth === 'string' &&
          !c.auth.includes('UserMenu owns')
        ) {
          c.auth = `${c.auth};UserMenu owns /login+/signup`
        }
        delete c.header
      }
    }, true)
  )
    return out

  // 5. Tightly bound remaining oversized diagnostic fields (preserving diagnostic prefixes + counts)
  // and cap pathological resource/route maps while preserving `contracts` and continuation hints.
  for (const [strCap, listCap] of [
    [140, 4],
    [72, 2],
  ] as const) {
    if (
      tryStep(() => {
        for (const key of DIAGNOSTIC_BOUND_KEYS) {
          if (compact[key] !== undefined) {
            compact[key] = boundJsonValue(compact[key], strCap, listCap)
          }
        }
      })
    )
      return out
  }

  for (const cap of [8, 4, 2]) {
    if (
      tryStep(() => {
        const ar = compact.appResources as Record<string, string[]> | undefined
        if (ar && typeof ar === 'object') {
          for (const [file, items] of Object.entries(ar)) {
            if (items.length > cap) ar[file] = capList(items, cap)
          }
        }
      }, true)
    )
      return out
    if (
      tryStep(() => {
        const mr = compact.mountedRoutes as Record<string, string[]> | undefined
        if (mr && typeof mr === 'object') {
          for (const [file, items] of Object.entries(mr)) {
            if (items.length > cap) mr[file] = capList(items, cap)
          }
        }
      }, true)
    )
      return out
  }

  // 6. Under extreme pressure (e.g. tight explicit caller maxChars), shed non-contract metadata
  // and secondary prose FIRST while protecting `extensionPoints`, `runtimePlan`, `editMap`,
  // `alreadyWired`, `contracts.tests` (including `mockFetch`/`MockFetchRequest`/`MockFetchController`),
  // `contracts.ui`, `contracts.auth`, `contracts.forms`, `contracts.pagination`, and `editPoints.verify`.
  if (
    tryStep(() => {
      const c = compact.contracts as Record<string, unknown> | undefined
      if (c && typeof c === 'object') {
        delete c.header
        delete c.runtime
        delete c.query
      }
    })
  )
    return out
  if (
    tryStep(() => {
      const c = compact.contracts as Record<string, unknown> | undefined
      if (c && typeof c === 'object') {
        delete c.api
      }
    })
  )
    return out
  if (tryStep(() => delete compact.trust)) return out
  if (
    shortFallbacks.verifyMinimal &&
    tryStep(() => {
      const epObj = compact.editPoints as Record<string, string> | undefined
      if (epObj && typeof epObj === 'object') {
        compact.editPoints = {
          ...(shortFallbacks.static && typeof epObj.static === 'string'
            ? { static: epObj.static }
            : {}),
          verify: shortFallbacks.verifyMinimal,
        }
      }
    })
  )
    return out
  for (const key of [
    'verification',
    'packages',
    'brandingCommand',
    'infra',
    'appResources',
    'mountedRoutes',
    'packageCount',
    'template',
    'type',
    'framework',
    'project',
    'editBoundaries',
  ]) {
    if (tryStep(() => delete compact[key], true)) return out
  }
  for (const key of ['alreadyWired', 'editMap', 'runtimePlan', 'extensionPoints']) {
    if (tryStep(() => delete compact[key], true)) return out
  }
  if (tryStep(() => delete compact.continuation)) return out
  if (
    tryStep(() => {
      const c = compact.contracts as Record<string, unknown> | undefined
      if (c && typeof c === 'object' && typeof c.tests === 'string') {
        const stripped = c.tests.replace(
          /;mockFetch->MockFetchRequest\{[^}]+\},MockFetchController\{[^}]+\}(?:;waitForCondition\([^)]+\))?/,
          '',
        )
        if (stripped !== c.tests) c.tests = stripped
      }
    })
  )
    return out
  if (
    tryStep(() => {
      const c = compact.contracts as Record<string, unknown> | undefined
      if (c && typeof c === 'object') {
        delete c.pagination
        delete c.forms
      }
    })
  )
    return out
  if (
    tryStep(() => {
      const c = compact.contracts as Record<string, unknown> | undefined
      if (c && typeof c === 'object') {
        delete c.auth
      }
    })
  )
    return out

  // 7. Final hard mathematical ceiling (tiny explicit caller micro-budgets): drop remaining
  // secondary contracts before `contracts.ui`, and preserve compact static facts or an
  // actionable local-file pointer before deleting `editPoints`.
  if (
    tryStep(() => {
      const c = compact.contracts as Record<string, unknown> | undefined
      if (c && typeof c === 'object') delete c.tests
    })
  )
    return out
  if (
    (shortFallbacks.staticMinimal || savedStaticPointer) &&
    tryStep(() => {
      if (compact.contractDigest !== undefined) delete compact.contractDigest
    })
  )
    return out
  if (
    shortFallbacks.staticMinimal &&
    tryStep(() => {
      compact.editPoints = { static: shortFallbacks.staticMinimal! }
    })
  )
    return out
  if (
    shortFallbacks.staticPointer &&
    tryStep(() => {
      compact.editPoints = { static: shortFallbacks.staticPointer! }
    })
  )
    return out
  if (
    shortFallbacks.staticPathsOnly &&
    tryStep(() => {
      compact.editPoints = { static: shortFallbacks.staticPathsOnly! }
    })
  )
    return out
  if (tryStep(() => delete compact.editPoints)) return out
  if (
    tryStep(() => {
      const c = compact.contracts as Record<string, unknown> | undefined
      const uiTarget = shortFallbacks.uiMinimal ?? shortFallbacks.uiCompact
      if (c && typeof c === 'object' && typeof c.ui === 'string' && uiTarget) {
        if (c.ui !== uiTarget) c.ui = uiTarget
      }
    })
  )
    return out
  for (const [strCap, listCap, keyCap] of [
    [48, 2, 32],
    [32, 1, 20],
  ] as const) {
    if (
      tryStep(() => {
        if (compact.path !== undefined) {
          compact.path = boundJsonValue(compact.path, strCap, 1, 0, keyCap)
        }
        for (const key of DIAGNOSTIC_BOUND_KEYS) {
          if (compact[key] !== undefined) {
            compact[key] = boundJsonValue(compact[key], strCap, listCap, 0, keyCap)
          }
        }
      })
    )
      return out
  }
  if (out.length > maxChars) {
    const uiReserve = savedUiContract
      ? JSON.stringify({ contracts: { ui: savedUiContract } }).length
      : 0
    if (
      tryStep(() => {
        const c = compact.contracts as Record<string, unknown> | undefined
        const uiTarget = shortFallbacks.uiMinimal ?? shortFallbacks.uiCompact
        if (c && typeof c === 'object' && typeof c.ui === 'string' && uiTarget) {
          if (c.ui !== uiTarget) c.ui = uiTarget
        }
      })
    )
      return out
    for (const [strCap, listCap, keyCap] of [
      [200, 3, 64],
      [120, 2, 40],
      [60, 1, 24],
      [32, 1, 16],
    ] as const) {
      const minimal: Record<string, unknown> = {
        ok: compact.ok,
        ...(compact.backend !== undefined ? { backend: compact.backend } : {}),
        ...(savedUiContract ? { contracts: { ui: savedUiContract } } : {}),
        ...(savedStaticPointer ? { editPoints: { static: savedStaticPointer } } : {}),
        path: boundJsonValue(compact.path, strCap, 1, 0, keyCap),
        ports: compact.ports,
        ...(compact.installFailure !== undefined
          ? { installFailure: boundJsonValue(compact.installFailure, strCap, listCap, 0, keyCap) }
          : {}),
        ...(compact.injectFailure !== undefined
          ? { injectFailure: boundJsonValue(compact.injectFailure, strCap, listCap, 0, keyCap) }
          : {}),
        ...(compact.pendingSetup !== undefined
          ? { pendingSetup: boundJsonValue(compact.pendingSetup, strCap, listCap, 0, keyCap) }
          : {}),
        ...(compact.warnings !== undefined
          ? { warnings: boundJsonValue(compact.warnings, strCap, listCap, 0, keyCap) }
          : {}),
        ...(compact.error !== undefined
          ? { error: boundJsonValue(compact.error, strCap, listCap, 0, keyCap) }
          : {}),
        ...(compact.errors !== undefined
          ? { errors: boundJsonValue(compact.errors, strCap, listCap, 0, keyCap) }
          : {}),
        ...(compact.message !== undefined
          ? { message: boundJsonValue(compact.message, strCap, listCap, 0, keyCap) }
          : {}),
      }
      const next = safeJsonStringify(minimal)
      if (next !== null && next.length <= maxChars) return next
      if (next !== null) out = next
    }
    const diagBudget = Math.max(24, Math.floor((maxChars - uiReserve - 180) / 4))
    const safeInstallFailure =
      compact.installFailure !== undefined
        ? boundString(
            typeof compact.installFailure === 'string'
              ? compact.installFailure
              : (safeJsonStringify(boundJsonValue(compact.installFailure, 60, 2, 0, 20)) ??
                  String(compact.installFailure)),
            diagBudget,
          )
        : undefined
    const safeInjectFailure =
      compact.injectFailure !== undefined
        ? boundJsonValue(compact.injectFailure, Math.min(48, diagBudget), 1, 0, 20)
        : undefined
    const safePendingSetup =
      compact.pendingSetup !== undefined
        ? boundJsonValue(compact.pendingSetup, Math.min(48, diagBudget), 1, 0, 20)
        : undefined
    const safeErrSummary =
      compact.error !== undefined
        ? boundString(
            safeJsonStringify(boundJsonValue(compact.error, 60, 1, 0, 20)) ?? String(compact.error),
            diagBudget,
          )
        : undefined
    const safeWarnSummary =
      compact.warnings !== undefined
        ? boundJsonValue(compact.warnings, Math.min(48, diagBudget), 1, 0, 20)
        : undefined
    const bare: Record<string, unknown> = {
      ok: Boolean(compact.ok),
      ...(compact.backend !== undefined ? { backend: compact.backend } : {}),
      ...(savedUiContract ? { contracts: { ui: savedUiContract } } : {}),
      ...(savedStaticPointer
        ? { editPoints: { static: shortFallbacks.staticPathsOnly || savedStaticPointer } }
        : {}),
      ...(safeInstallFailure !== undefined ? { installFailure: safeInstallFailure } : {}),
      ...(safeInjectFailure !== undefined ? { injectFailure: safeInjectFailure } : {}),
      ...(safePendingSetup !== undefined ? { pendingSetup: safePendingSetup } : {}),
      ...(safeWarnSummary !== undefined ? { warnings: safeWarnSummary } : {}),
      ...(safeErrSummary !== undefined ? { error: safeErrSummary } : {}),
      truncated: true,
    }
    out = safeJsonStringify(bare) ?? JSON.stringify({ ok: Boolean(compact.ok), truncated: true })
    if (out.length > maxChars) {
      const uiOnly = savedUiContract
        ? safeJsonStringify({
            ok: Boolean(compact.ok),
            contracts: { ui: savedUiContract },
            truncated: true,
          })
        : null
      out =
        uiOnly !== null && uiOnly.length <= maxChars
          ? uiOnly
          : JSON.stringify({ ok: Boolean(compact.ok), truncated: true })
    }
  }
  return out
}

/**
 * Strip the multi-kilobyte `capabilityMap` prose and large `packages` list from
 * `mlcl create --json` so an MCP caller does not replay 18-37 KB on every turn,
 * and include a compact 1-turn trust & edit-points brief bounded <= 7,800 chars.
 */
export function compactScaffoldResult(
  out: string,
  registryFile?: string,
  maxChars?: number,
  options?: {
    intent?: string
    templatesDir?: string
  },
): string {
  const start = out.indexOf('{')
  if (start === -1) return out
  const raw = out.slice(start)
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    if (parsed.backend === 'python') {
      const fullStack = parsed.type === 'full-stack'
      const pythonCompact: Record<string, unknown> = {
        ok: parsed.ok,
        path: parsed.path,
        type: fullStack ? 'full-stack' : 'api',
        ...(fullStack ? { framework: parsed.framework } : {}),
        backend: 'python',
        ports: fullStack ? { api: 4000, app: 3000 } : { api: 4000 },
        packages: parsed.packages,
        ...(parsed.error !== undefined ? { error: parsed.error } : {}),
        ...(parsed.errors !== undefined ? { errors: parsed.errors } : {}),
        ...(parsed.warnings !== undefined ? { warnings: parsed.warnings } : {}),
        ...(parsed.message !== undefined ? { message: parsed.message } : {}),
        ...(parsed.envToSet !== undefined ? { envToSet: parsed.envToSet } : {}),
        ...(parsed.installSkipped === true ? { installSkipped: true } : {}),
        ...(parsed.installFailure !== undefined ? { installFailure: parsed.installFailure } : {}),
        ...(parsed.injectFailure !== undefined ? { injectFailure: parsed.injectFailure } : {}),
        ...(parsed.injectSkipped !== undefined ? { injectSkipped: parsed.injectSkipped } : {}),
        ...(parsed.pendingSetup !== undefined ? { pendingSetup: parsed.pendingSetup } : {}),
        ...(parsed.unbondedCores !== undefined ? { unbondedCores: parsed.unbondedCores } : {}),
        ...(parsed.verification !== undefined ? { verification: parsed.verification } : {}),
        editPoints: {
          api: fullStack ? 'api/app.py' : 'app.py',
          ...(fullStack ? { app: 'app/src' } : {}),
          packageSelection: fullStack ? 'api/molecule.python.json' : 'molecule.python.json',
          serve: fullStack
            ? 'npm run dev'
            : 'uv run --env-file .env uvicorn app:app --no-access-log --port 4000',
          verify: `${CLI_COMMAND} check --steps typecheck,lint,build,unit`,
        },
      }
      const pythonBudget =
        maxChars !== undefined && Number.isFinite(maxChars)
          ? Math.max(500, Math.min(Math.floor(maxChars), SCAFFOLD_COMPACT_MAX_CHARS))
          : parsed.ok === false
            ? 7_800
            : SCAFFOLD_COMPACT_TARGET_CHARS
      return enforceScaffoldBudget(pythonCompact, pythonBudget, {
        verify: `${CLI_COMMAND} check --steps typecheck,lint,build,unit`,
      })
    }
    const pkgs = Array.isArray(parsed.packages) ? parsed.packages : []
    const map = Array.isArray(parsed.capabilityMap)
      ? (parsed.capabilityMap as Array<{ name?: string }>)
      : []
    const type = String(parsed.type ?? 'full-stack')
    const projectPath = typeof parsed.path === 'string' ? parsed.path : undefined
    const hasWranglerAtRoot = Boolean(
      projectPath &&
      (existsSync(join(projectPath, 'wrangler.toml')) ||
        existsSync(join(projectPath, 'wrangler.jsonc')) ||
        existsSync(join(projectPath, 'wrangler.json'))),
    )
    // Distinguish standalone edge workers (`status-page-edge`: wrangler + `src/index.ts`, no
    // `api/src` or `src/server.ts`) from Cloudflare API scaffolds (which have `src/server.ts` /
    // `api/src/server.ts` + D1 + port 4000).
    const isEdgeWorker =
      type === 'status-page-edge' ||
      Boolean(
        projectPath &&
        hasWranglerAtRoot &&
        !existsSync(join(projectPath, 'api', 'src')) &&
        !existsSync(join(projectPath, 'src', 'server.ts')),
      )
    const hasApi =
      !isEdgeWorker && (type === 'full-stack' || type === 'api' || type === 'status-page')
    const hasApp =
      !isEdgeWorker &&
      (type === 'full-stack' || type === 'app' || type === 'static' || type === 'status-page')
    const ports = isEdgeWorker
      ? { worker: 8787 }
      : hasApi && hasApp
        ? { api: 4000, app: 3000 }
        : hasApi
          ? { api: 4000 }
          : { app: 3000 }
    const loadedRegistry = loadRegistryData(registryFile)
    const hasUiEntries = Object.keys(loadedRegistry.packages).some((k) =>
      k.startsWith('@molecule/app-ui-'),
    )
    const fallbackRegData =
      Object.keys(loadedRegistry.appFrameworks).length === 0 ||
      Object.keys(loadedRegistry.apiRuntimes).length === 0 ||
      !hasUiEntries
        ? loadFallbackRegistryData()
        : null
    const catalog = loadedRegistry.packages
    const effectiveCatalogForUi = fallbackRegData
      ? { ...fallbackRegData.packages, ...catalog }
      : catalog
    const appFrameworks =
      Object.keys(loadedRegistry.appFrameworks).length > 0
        ? loadedRegistry.appFrameworks
        : (fallbackRegData?.appFrameworks ?? {})
    const apiRuntimes =
      Object.keys(loadedRegistry.apiRuntimes).length > 0
        ? loadedRegistry.apiRuntimes
        : (fallbackRegData?.apiRuntimes ?? {})
    const apiRoot =
      projectPath && hasApi
        ? type === 'api' && !existsSync(join(projectPath, 'api', 'src'))
          ? projectPath
          : join(projectPath, 'api')
        : undefined
    const apiPrefix = apiRoot && apiRoot === projectPath ? '' : 'api/'
    const appRoot =
      projectPath && hasApp
        ? type === 'app' && !existsSync(join(projectPath, 'app', 'src'))
          ? projectPath
          : join(projectPath, 'app')
        : undefined
    const appPrefix = appRoot && appRoot === projectPath ? '' : 'app/'
    const handlersDir = apiRoot ? join(apiRoot, 'src', 'handlers') : undefined
    const contractExports = apiRoot
      ? extractContractExports(join(apiRoot, 'src', 'types', 'contracts.ts'))
      : undefined
    const apiHandlers = handlersDir ? listFiles(handlersDir, '.ts') : undefined
    const { mountedRoutes, mountedFactories, extraMountedRoutes } = handlersDir
      ? extractMountedRoutes(handlersDir, apiHandlers, catalog)
      : { mountedRoutes: undefined, mountedFactories: [], extraMountedRoutes: [] }
    const manifestSets = projectPath
      ? [
          readManifestDependencyNames(join(projectPath, 'package.json')),
          readManifestDependencyNames(join(projectPath, 'api', 'package.json')),
          readManifestDependencyNames(join(projectPath, 'app', 'package.json')),
        ].filter((deps): deps is string[] => deps !== undefined)
      : []
    const effectivePkgs = new Set<string>([
      ...pkgs.filter((p): p is string => typeof p === 'string'),
      ...manifestSets.flat(),
      ...mountedFactories.map((f) => f.pkg),
    ])
    const declaredFw =
      typeof parsed.framework === 'string' && parsed.framework
        ? parsed.framework.toLowerCase()
        : ((appRoot
            ? readManifestFramework(join(appRoot, 'package.json'))
            : undefined
          )?.toLowerCase() ??
          (projectPath
            ? readManifestFramework(join(projectPath, 'package.json'))
            : undefined
          )?.toLowerCase())
    const framework = hasApp ? (declaredFw ?? 'react') : 'none'
    const isReact = hasApp && framework === 'react'
    const fwSharedDir = hasApp ? appFrameworks[framework]?.sharedCodeDir : undefined
    // Generated resource clients live under `src/resources/*.ts` across all frameworks
    // (matching `app-resource-modules.ts` / `registry.json`), while Svelte/SvelteKit place
    // locales under `src/lib/locales/<locale>/ui.ts`. Detect the actual locale directory on
    // disk (or `parsed.locales`) instead of assuming `en`.
    const appResourcesGlob = `${appPrefix}src/resources/*.ts`
    const appLocalePath = (() => {
      const candidateLocaleRoots = fwSharedDir
        ? [
            {
              relBase: `${appPrefix}src/${fwSharedDir}/locales`,
              absBase: appRoot ? join(appRoot, 'src', fwSharedDir, 'locales') : undefined,
            },
            {
              relBase: `${appPrefix}src/locales`,
              absBase: appRoot ? join(appRoot, 'src', 'locales') : undefined,
            },
          ]
        : [
            {
              relBase: `${appPrefix}src/locales`,
              absBase: appRoot ? join(appRoot, 'src', 'locales') : undefined,
            },
          ]
      for (const { relBase, absBase } of candidateLocaleRoots) {
        if (!absBase || !existsSync(absBase)) continue
        if (existsSync(join(absBase, 'en', 'ui.ts'))) return `${relBase}/en/ui.ts`
        try {
          const dirs = readdirSync(absBase, { withFileTypes: true })
            .filter((d) => d.isDirectory())
            .map((d) => d.name)
            .sort()
          const firstWithUi = dirs.find((loc) => existsSync(join(absBase, loc, 'ui.ts')))
          if (firstWithUi) return `${relBase}/${firstWithUi}/ui.ts`
          if (dirs[0]) return `${relBase}/${dirs[0]}/ui.ts`
        } catch (_error) {
          // Ignore unreadable locales dir.
        }
      }
      const firstLocale =
        Array.isArray(parsed.locales) && typeof parsed.locales[0] === 'string' && parsed.locales[0]
          ? parsed.locales[0]
          : 'en'
      const defaultBase = fwSharedDir
        ? `${appPrefix}src/${fwSharedDir}/locales`
        : `${appPrefix}src/locales`
      return `${defaultBase}/${firstLocale}/ui.ts`
    })()
    const resourceModels = hasApi ? extractResourceModels(effectivePkgs, catalog) : undefined
    const appPages = appRoot
      ? listFiles(join(appRoot, 'src', 'pages'), ['.tsx', '.vue', '.svelte', '.ts'])
      : undefined
    const appResourcesDir = appRoot ? join(appRoot, 'src', 'resources') : undefined
    const appResources = appResourcesDir
      ? extractAppResources(appResourcesDir, contractExports)
      : undefined
    const migrations = apiRoot ? listFiles(join(apiRoot, 'migrations'), '.sql') : undefined
    const maxMigrationTs = (migrations ?? []).reduce((max, file) => {
      const m = /^(\d+)_/.exec(file)
      if (!m) return max
      const n = Number(m[1])
      return Number.isSafeInteger(n) && n > max ? n : max
    }, 0)
    const nextMigrationPrefix = maxMigrationTs > 0 ? String(maxMigrationTs + 1000) : '<epochMs>'
    const unmountedHandlers = apiHandlers?.filter(
      (file) => file !== 'index.ts' && !mountedRoutes?.[file],
    )
    const existingFiles =
      (unmountedHandlers && unmountedHandlers.length > 0) || appPages || migrations
        ? {
            ...(unmountedHandlers && unmountedHandlers.length > 0
              ? { apiHandlers: unmountedHandlers }
              : {}),
            ...(appPages ? { appPages } : {}),
            ...(migrations ? { migrationCount: migrations.length } : {}),
          }
        : undefined
    const isTemplate = Boolean(parsed.template)
    const explicitAuthRouteRe =
      /\/(?:auth|log-?in|log-?out|sign-?up|register|password)(?:\/|$)|\/users\/(?:log-?in|log-?out|me)(?:\/|$)/i
    const stockUserRouteRe = /\/users(?:\/(?:log-?in|log-?out|me))?$/i
    const isAuthSessionRoute = (methodAndPath: string): boolean =>
      /^(?:POST\s+\S*\/sessions|DELETE\s+\S*\/sessions(?:\/(?:current|me|:[^/\s]+))?|GET\s+\S*\/sessions\/(?:current|me))$/i.test(
        methodAndPath.trim(),
      )
    const isDomainSessionSubRoute = (methodAndPath: string): boolean =>
      /\/sessions\/:[^/\s]+\/[^/\s]+/i.test(methodAndPath)
    const isExplicitAuthRoute = (routeLabel: string): boolean =>
      !isDomainSessionSubRoute(routeLabel) && explicitAuthRouteRe.test(routeLabel)
    const isAuthHandlerFile = (file: string): boolean => {
      const base = (file.split('/').pop() ?? file).replace(/\.[^.]+$/, '')
      return /^auth(?:$|[-_.])/i.test(base)
    }
    const normalizeApiAuthPath = (rawPath: string): string => {
      const normalized = rawPath.startsWith('/') ? rawPath : `/${rawPath}`
      if (normalized === '/api' || normalized.startsWith('/api/')) {
        return normalized.replace(/\/{2,}/g, '/')
      }
      return formatMountedPath('', normalized)
    }
    const formatApiAuthRoute = (method: string, rawPath: string): string =>
      `${method.toUpperCase()} ${normalizeApiAuthPath(rawPath)}`
    const authContractParsed = ((): {
      routes: Array<{ method: string; path: string; handler?: string }>
      scheme?: string
      cookie?: boolean
      requestEnvelopes?: { login?: string; register?: string; profile?: string }
      response?: { envelope?: string; accessTokenField?: string; userField?: string }
    } | null => {
      const contractCandidates = [
        apiRoot ? join(apiRoot, 'auth-contract.json') : undefined,
        projectPath ? join(projectPath, 'auth-contract.json') : undefined,
      ].filter((p): p is string => Boolean(p && existsSync(p)))
      for (const contractPath of contractCandidates) {
        try {
          const rawContract = JSON.parse(readFileSync(contractPath, 'utf8')) as {
            routes?: Array<{ method?: string; path?: string; handler?: string }>
            signupPath?: string
            loginPath?: string
            scheme?: string
            cookie?: boolean
            requestEnvelopes?: { login?: string; register?: string; profile?: string }
            response?: { envelope?: string; accessTokenField?: string; userField?: string }
          }
          if (Array.isArray(rawContract.routes) && rawContract.routes.length > 0) {
            const validRoutes = rawContract.routes.filter(
              (r): r is { method: string; path: string; handler?: string } =>
                typeof r.method === 'string' && typeof r.path === 'string',
            )
            if (validRoutes.length > 0) {
              return {
                routes: validRoutes,
                scheme: typeof rawContract.scheme === 'string' ? rawContract.scheme : undefined,
                cookie: rawContract.cookie === true ? true : undefined,
                requestEnvelopes: rawContract.requestEnvelopes,
                response: rawContract.response,
              }
            }
          }
          const shorthandRoutes: Array<{ method: string; path: string; handler?: string }> = []
          if (typeof rawContract.signupPath === 'string' && rawContract.signupPath) {
            shorthandRoutes.push({
              method: 'post',
              path: rawContract.signupPath,
              handler: 'create',
            })
          }
          if (typeof rawContract.loginPath === 'string' && rawContract.loginPath) {
            shorthandRoutes.push({ method: 'post', path: rawContract.loginPath, handler: 'logIn' })
          }
          if (shorthandRoutes.length > 0) {
            return {
              routes: shorthandRoutes,
              scheme: typeof rawContract.scheme === 'string' ? rawContract.scheme : undefined,
              cookie: rawContract.cookie === true ? true : undefined,
              requestEnvelopes: rawContract.requestEnvelopes,
              response: rawContract.response,
            }
          }
        } catch (_error) {
          // Ignore malformed auth-contract.json and fall through to route inspection.
        }
      }
      return null
    })()
    const appRouterDirectRoutes = ((): Array<{ method: string; path: string }> => {
      const appRouterFile = apiRoot ? join(apiRoot, 'src', 'App', 'router.ts') : undefined
      if (!appRouterFile || !existsSync(appRouterFile)) return []
      try {
        const routerSrc = readFileSync(appRouterFile, 'utf8')
        const tsModForAuth = loadTypeScript(apiRoot)
        return [
          ...extractModuleLevelLiteralRoutes(routerSrc, tsModForAuth, 'router'),
          ...extractModuleLevelLiteralRoutes(routerSrc, tsModForAuth, 'default'),
        ]
      } catch (_error) {
        return []
      }
    })()
    const directFormattedRoutes = appRouterDirectRoutes.map((r) =>
      formatApiAuthRoute(r.method, r.path),
    )
    const directAndExtraRoutes = [...new Set([...directFormattedRoutes, ...extraMountedRoutes])]
    const allProjectRoutes = [...Object.values(mountedRoutes ?? {}).flat(), ...directAndExtraRoutes]
    const hasUserResourcePkg = effectivePkgs.has('@molecule/api-resource-user')
    const hasAppAuthPkg = effectivePkgs.has('@molecule/app-auth')
    const projectAllowGenericSession =
      !hasUserResourcePkg && !allProjectRoutes.some(isDomainSessionSubRoute)
    const hasMountedAuthHandler = Boolean(
      mountedRoutes &&
      Object.entries(mountedRoutes).some(([file, routes]) => {
        if (routes.length === 0) return false
        if (isAuthHandlerFile(file)) return true
        return routes.some(
          (r) => isExplicitAuthRoute(r) || (projectAllowGenericSession && isAuthSessionRoute(r)),
        )
      }),
    )
    const hasDirectRouterAuth = directAndExtraRoutes.some(
      (r) => isExplicitAuthRoute(r) || (projectAllowGenericSession && isAuthSessionRoute(r)),
    )
    const hasJwtPkg =
      hasUserResourcePkg ||
      [...effectivePkgs].some(
        (p) => p === '@molecule/api-jwt' || p.startsWith('@molecule/api-jwt-'),
      )
    const hasAppAuthUi = hasAppAuthPkg || hasUserResourcePkg
    const hasAuth =
      hasUserResourcePkg ||
      hasAppAuthPkg ||
      hasMountedAuthHandler ||
      hasDirectRouterAuth ||
      Boolean(authContractParsed)
    const hasSearchCapability = [...effectivePkgs].some(
      (pkg) =>
        pkg === '@molecule/api-search' ||
        pkg.startsWith('@molecule/api-search-') ||
        catalog[pkg]?.implements === '@molecule/api-search' ||
        catalog[pkg]?.category === 'search',
    )
    const searchContract = hasSearchCapability
      ? ' Search(@molecule/api-search):createIndex(idx,{fields:{name:"text"}})(memoized per DB pool);index/deleteDocument;search(idx,{text,page,perPage})->{hits:[{id}],total}+IN.'
      : ' Search:LOWER("col") LIKE %_\\ ESCAPE \'\\\'.'
    const resourceContracts = buildResourceContractsNote(
      effectivePkgs,
      catalog,
      mountedFactories,
      apiPrefix,
      [apiRoot, projectPath],
    )
    const isStatic = type === 'static'
    const isStaticNode = isStatic && framework === 'none'
    const staticNodeInfo = isStaticNode ? inspectStaticNodeProject(projectPath) : undefined
    const staticNodeFallbacks = staticNodeInfo
      ? buildStaticNodeCompactFallback(staticNodeInfo)
      : undefined
    const isNativeApp =
      !isStatic &&
      !isEdgeWorker &&
      hasApp &&
      (framework === 'react-native' ||
        appFrameworks[framework]?.bundler === 'metro' ||
        /^(?:native|ios|android|flutter|swiftui|compose)$/.test(framework))
    const effectivePorts = isStaticNode ? { app: 4173 } : ports
    const isCloudflareApi =
      hasApi &&
      Boolean(
        apiRoot &&
        (existsSync(join(apiRoot, 'wrangler.jsonc')) ||
          existsSync(join(apiRoot, 'wrangler.toml')) ||
          existsSync(join(apiRoot, 'wrangler.json'))),
      )
    const serverTsText =
      hasApi && apiRoot && existsSync(join(apiRoot, 'src', 'server.ts'))
        ? (() => {
            try {
              return readFileSync(join(apiRoot, 'src', 'server.ts'), 'utf8')
            } catch (_error) {
              return ''
            }
          })()
        : ''
    const declaredRuntime =
      typeof parsed.runtime === 'string' && parsed.runtime
        ? parsed.runtime.toLowerCase()
        : undefined
    const isFastifyApi =
      hasApi &&
      (declaredRuntime === 'fastify' ||
        effectivePkgs.has('@molecule/api-server-default-fastify') ||
        effectivePkgs.has('@molecule/api-bonds-default-fastify') ||
        serverTsText.includes('@molecule/api-server-default-fastify'))
    const isNestjsApi =
      hasApi &&
      (declaredRuntime === 'nestjs' ||
        effectivePkgs.has('@molecule/api-server-default-nestjs') ||
        effectivePkgs.has('@molecule/api-bonds-default-nestjs') ||
        serverTsText.includes('@molecule/api-server-default-nestjs'))
    const isHonoApi =
      hasApi &&
      !isCloudflareApi &&
      (declaredRuntime === 'hono' ||
        declaredRuntime === 'bun' ||
        declaredRuntime === 'deno' ||
        effectivePkgs.has('@molecule/api-server-default-hono') ||
        effectivePkgs.has('@molecule/api-bonds-default-hono') ||
        serverTsText.includes('@molecule/api-server-default-hono'))
    const detectedRuntimeKey = isCloudflareApi
      ? 'cloudflare'
      : isFastifyApi
        ? 'fastify'
        : isNestjsApi
          ? 'nestjs'
          : isHonoApi
            ? declaredRuntime === 'bun' || declaredRuntime === 'deno'
              ? declaredRuntime
              : 'node'
            : undefined
    const detectedRuntimeMeta = detectedRuntimeKey ? apiRuntimes[detectedRuntimeKey] : undefined
    const isNonExpressRuntime = Boolean(isCloudflareApi || isFastifyApi || isNestjsApi || isHonoApi)
    const isD1 =
      isCloudflareApi ||
      effectivePkgs.has('@molecule/api-database-cloudflare-d1') ||
      effectivePkgs.has('@molecule/api-database-d1')
    const isSqlite =
      !isD1 &&
      (effectivePkgs.has('@molecule/api-database-sqlite') ||
        ![...effectivePkgs].some((p) => p.startsWith('@molecule/api-database-')))
    const hasInstallFailure = Boolean(parsed.installFailure)
    const hasInjectFailure =
      Boolean(parsed.injectFailure) &&
      (typeof parsed.injectFailure !== 'object' ||
        Object.keys(parsed.injectFailure as Record<string, unknown>).length > 0)
    const hasPendingInstall =
      Array.isArray(parsed.pendingSetup) &&
      parsed.pendingSetup.some(
        (item) =>
          typeof item === 'string' &&
          /\b(?:npm|pnpm|yarn|bun|uv)\s+(?:install|ci|sync)\b/i.test(item),
      )
    const scaffoldState =
      parsed.ok === false
        ? 'Scaffold failed'
        : hasInstallFailure
          ? 'Scaffolded (install failed)'
          : hasInjectFailure
            ? 'Scaffolded (inject failed)'
            : isScaffoldVerified(parsed.verified)
              ? 'Verified scaffold'
              : parsed.installSkipped === true || hasPendingInstall
                ? 'Scaffolded (install pending)'
                : 'Installed scaffold'
    const templateVerifiedSuffix =
      parsed.ok === false
        ? ' (scaffold failed)'
        : hasInstallFailure
          ? ' (dependency install failed)'
          : hasInjectFailure
            ? ' (wiring inject failed)'
            : isScaffoldVerified(parsed.verified)
              ? ' (typecheck+lint+build passed)'
              : parsed.installSkipped === true || hasPendingInstall
                ? ' (dependencies not installed yet)'
                : ''
    const dbMigrationsReady = isD1
      ? `Cloudflare D1 (${apiPrefix}wrangler.jsonc)`
      : isSqlite
        ? `SQLITE_PATH ${apiPrefix}data/app.db`
        : 'DATABASE_URL'
    const tsModForProject = loadTypeScript(apiRoot ?? appRoot ?? projectPath)
    const testServerPath = apiRoot ? join(apiRoot, 'src', 'test-utils', 'testServer.ts') : undefined
    const testServerInfo =
      !isNonExpressRuntime && isSqlite
        ? extractTestServerHelpers(testServerPath, tsModForProject)
        : null
    const hasTestServer =
      !isNonExpressRuntime &&
      isSqlite &&
      (testServerInfo !== null
        ? testServerInfo.hasStartTestApi
        : !apiRoot || !existsSync(join(apiRoot, 'src', 'server.ts')))
    const testServerHasHelper = (name: string): boolean =>
      testServerInfo ? testServerInfo.helpers.includes(name) : true
    const dbApiRule = isD1
      ? 'DB(@molecule/api-database,zod):portable $1,$2,"camelCase"(no rowid;ISO);query<T>->{rows:T[],rowCount:number|null}(Cloudflare D1 single-statement/batch execution).'
      : isSqlite
        ? 'DB(@molecule/api-database,zod):portable $1,$2,"camelCase"(no rowid;ISO,SQLite rejects NOW());query<T>->{rows:T[],rowCount:number|null},withTransaction.'
        : 'DB(@molecule/api-database,zod):portable $1,$2,"camelCase"(no rowid;ISO);query<T>->{rows:T[],rowCount:number|null},withTransaction.'
    const dbReadmeEnv = isD1 ? 'wrangler.jsonc D1' : isSqlite ? 'SQLITE_PATH' : 'DATABASE_URL'
    // Derive the auth endpoint summary from any custom `auth-contract.json`, mounted handler
    // routes (such as `auth.ts` mounting `POST /api/v2/sessions`), or direct `App/router.ts`
    // routes so custom auth contracts never receive hardcoded `/users/log-in` or incompatible
    // `signupUser` helper instructions.
    const authContractInfo = ((): { note: string; isCustom: boolean; signupHint?: string } => {
      const defaultAuthNote =
        'auth(POST /users, POST /users/log-in flat {email,password,username?,name?}->{user,accessToken} 201/400/403|200/206/403 dup/bad->403, GET /users/me->{user:{id,username,email,name},props} 401, POST /users/logout->200)'
      if (!hasAuth) return { note: '', isCustom: false }
      if (authContractParsed) {
        const validRoutes = authContractParsed.routes
        const routeLabels = validRoutes.slice(0, 6).map((r) => formatApiAuthRoute(r.method, r.path))
        const tokenField = authContractParsed.response?.accessTokenField
        const userField = authContractParsed.response?.userField
        const envelope = authContractParsed.response?.envelope
        const scheme = authContractParsed.scheme
        const isCustomScheme = Boolean(scheme) && scheme !== 'Bearer'
        const isCustomUserField =
          Boolean(userField) && userField !== 'user' && userField !== 'props'
        const reqEnvs = authContractParsed.requestEnvelopes
          ? Object.entries(authContractParsed.requestEnvelopes)
              .filter(([, v]) => Boolean(v))
              .map(([k, v]) => `${k}:${v}`)
          : []
        const fieldHints = [
          isCustomScheme ? `scheme:${scheme}` : undefined,
          authContractParsed.cookie ? 'cookie:true' : undefined,
          reqEnvs.length > 0 ? `req:{${reqEnvs.join(',')}}` : undefined,
          envelope ? `env:${envelope}` : undefined,
          tokenField ? `token:${tokenField}` : undefined,
          isCustomUserField ? `user:${userField}` : undefined,
          'auth 401',
        ].filter((h): h is string => Boolean(h))
        const fieldSuffix = fieldHints.length > 0 ? `;${fieldHints.join(',')}` : ''
        const hasStockSignup = validRoutes.some(
          (r) => r.method.toLowerCase() === 'post' && normalizeApiAuthPath(r.path) === '/api/users',
        )
        const hasStockLogin = validRoutes.some(
          (r) =>
            r.method.toLowerCase() === 'post' &&
            normalizeApiAuthPath(r.path) === '/api/users/log-in',
        )
        const isCustom =
          !hasStockSignup ||
          !hasStockLogin ||
          isCustomScheme ||
          Boolean(authContractParsed.cookie) ||
          reqEnvs.length > 0 ||
          Boolean(envelope) ||
          (Boolean(tokenField) && tokenField !== 'accessToken') ||
          isCustomUserField
        const signupRoute = validRoutes.find(
          (r) => r.handler === 'create' || r.method.toLowerCase() === 'post',
        )
        return {
          note: `auth(${routeLabels.join(', ')}${fieldSuffix})`,
          isCustom,
          signupHint: signupRoute
            ? formatApiAuthRoute(signupRoute.method, signupRoute.path)
            : undefined,
        }
      }
      const matchesAuthRoute = (routeLabel: string): boolean =>
        isExplicitAuthRoute(routeLabel) ||
        (projectAllowGenericSession && isAuthSessionRoute(routeLabel)) ||
        (hasUserResourcePkg && stockUserRouteRe.test(routeLabel))
      const mountedAuthEntries = mountedRoutes
        ? Object.entries(mountedRoutes).flatMap(([file, routes]) =>
            isAuthHandlerFile(file) ? routes : routes.filter((r) => matchesAuthRoute(r)),
          )
        : []
      const directAuthEntries = directAndExtraRoutes.filter((r) => matchesAuthRoute(r))
      const allAuthEntries = [...new Set([...mountedAuthEntries, ...directAuthEntries])].sort(
        (a, b) => {
          const score = (route: string): number => (isExplicitAuthRoute(route) ? 0 : 1)
          return score(a) - score(b)
        },
      )
      if (allAuthEntries.length > 0) {
        const hasStockLogin = allAuthEntries.some((r) => /^POST\s+\/api\/users\/log-in$/i.test(r))
        const hasStockSignup = allAuthEntries.some((r) => /^POST\s+\/api\/users$/i.test(r))
        if (!hasStockLogin || !hasStockSignup) {
          const uniqueAuth = allAuthEntries.slice(0, 6)
          const signupHint =
            uniqueAuth.find((r) => r.startsWith('POST ') && isExplicitAuthRoute(r)) ??
            uniqueAuth.find((r) => r.startsWith('POST '))
          return {
            note: `auth(${uniqueAuth.join(', ')})`,
            isCustom: true,
            signupHint,
          }
        }
      }
      return { note: defaultAuthNote, isCustom: false }
    })()
    const authTrustNote = authContractInfo.note
    const apiTestRule = isCloudflareApi
      ? ' Tests:Vitest against Cloudflare Workers/D1 handlers.'
      : isFastifyApi
        ? " Tests:Vitest with createServer({ setup, mount }) from '@molecule/api-server-default-fastify' and app.inject(...) (env from .env.local);>=4 tests,exact status codes."
        : isNestjsApi || isHonoApi
          ? ` Tests:Vitest via the ${detectedRuntimeKey ?? 'runtime'} server factory in src/server.ts (env from ${detectedRuntimeMeta?.settingsFile ?? '.env.local'});>=4 tests,exact status codes.`
          : hasTestServer
            ? (() => {
                const parts: string[] = [
                  'await startTestApi()',
                  'TestResponse<T>{status,ok,body,headers,text,setCookies}',
                ]
                if (hasAuth && authContractInfo.isCustom) {
                  parts.push(
                    `call contract auth routes${authContractInfo.signupHint ? ` (${authContractInfo.signupHint})` : ''} via client`,
                  )
                } else if (hasAuth) {
                  if (testServerHasHelper('signupAuthenticatedUser')) {
                    parts.push('signupAuthenticatedUser(input,client?)->{client,user,accessToken}')
                  }
                  if (testServerHasHelper('signupUser')) {
                    parts.push('signupUser(input,client?)->{response,user?,accessToken?}')
                  }
                }
                if (testServerHasHelper('createClient'))
                  parts.push('createClient({headers?,cookies?})')
                if (
                  hasAuth &&
                  !authContractInfo.isCustom &&
                  testServerHasHelper('assertLogoutRevokes')
                ) {
                  parts.push('assertLogoutRevokes()')
                }
                if (testServerHasHelper('resetRateLimits')) parts.push('isolated rate-limits')
                if (testServerHasHelper('restart')) parts.push('restart()')
                if (testServerHasHelper('cleanup')) parts.push('cleanup()')
                return ` Tests:import { startTestApi } from '../test-utils/testServer.js' (${parts.join(';')});>=4 tests,exact status codes.`
              })()
            : isSqlite
              ? " Tests:tmpdir SQLITE_PATH;import { create } from '../server.js' (await create(0), returns http.Server);closeDefaultPool() '@molecule/api-database-sqlite';>=4 tests,exact status codes."
              : " Tests:DATABASE_URL;import { create } from '../server.js' (await create(0), returns http.Server);>=4 tests,exact status codes."
    const hasPlaywrightConfig = Boolean(
      projectPath &&
      (existsSync(join(projectPath, 'app', 'playwright.config.ts')) ||
        existsSync(join(projectPath, 'playwright.config.ts'))),
    )
    const hasPlaywrightDep =
      manifestSets.length === 0 ||
      effectivePkgs.has('@playwright/test') ||
      effectivePkgs.has('playwright')
    const hasE2E = hasPlaywrightConfig && hasPlaywrightDep
    const verifySteps = hasE2E ? 'typecheck,lint,build,unit,e2e' : 'typecheck,lint,build,unit'
    const runtimeSettingsFile = detectedRuntimeMeta?.settingsFile
    const runtimeSettingsKey = detectedRuntimeMeta?.settingsKey
    const usesHmacJwt =
      Boolean(runtimeSettingsKey === 'JWT_HMAC_SECRET') ||
      isCloudflareApi ||
      effectivePkgs.has('@molecule/api-jwt-webcrypto')
    const jwtReadmeEnv = usesHmacJwt
      ? `${runtimeSettingsFile ?? (isCloudflareApi ? '.dev.vars' : '.env.local')}/${runtimeSettingsKey ?? 'JWT_HMAC_SECRET'}`
      : 'JWT_PRIVATE_KEY/JWT_PUBLIC_KEY'
    const prodStartCmd = isCloudflareApi
      ? 'wrangler deploy'
      : 'npm run build && NODE_ENV=production npm start'
    const readmeNote = !hasApi
      ? 'README(Prod build/start)'
      : hasJwtPkg
        ? `README(Prod:${prodStartCmd},.env.example,${jwtReadmeEnv}/${dbReadmeEnv})`
        : runtimeSettingsFile
          ? `README(Prod:${prodStartCmd},.env.example,${runtimeSettingsFile}/${dbReadmeEnv})`
          : `README(Prod:${prodStartCmd},.env.example,${dbReadmeEnv})`
    const fullStackStartNote = isCloudflareApi
      ? ''
      : isNonExpressRuntime
        ? ',npm start (API only)'
        : ',npm start (serves app/dist)'
    const jwtTrustSegment = hasJwtPkg ? ',JWT' : ''
    const usersTableSegment = hasUserResourcePkg
      ? ';users(id,email,username,name,bio,avatar,createdAt,updatedAt)'
      : ''
    const appAuthUiSegment = hasAppAuthUi ? ',Login/Signup/UserMenu/AuthGuard' : ''
    const noBulkCatNote =
      'Trust already-wired scaffold files and editMap contracts; only open files you are about to edit (never bulk-cat boilerplate files).'
    const effectiveCatalogForMetadata = fallbackRegData
      ? { ...fallbackRegData.packages, ...catalog }
      : catalog
    const staticUiSearchCatalog =
      registryFile && Object.keys(loadedRegistry.packages).length > 0
        ? loadedRegistry.packages
        : effectiveCatalogForMetadata
    const explicitStaticIntent =
      options?.intent?.trim() ||
      (typeof parsed.intent === 'string' && parsed.intent.trim() ? parsed.intent.trim() : undefined)
    const staticUiDiscovery =
      isStatic || isStaticNode
        ? buildStaticUiDiscoveryNote(
            effectivePkgs,
            effectiveCatalogForMetadata,
            staticUiSearchCatalog,
            appFrameworks,
            explicitStaticIntent,
          )
        : undefined
    const trust = isEdgeWorker
      ? `${scaffoldState}. Cloudflare Workers edge project (Wrangler + KV, no Node Express server or SQLite). Scripts: npm run dev (wrangler dev :8787), test (vitest), build (tsc), deploy (wrangler deploy). Edit src/index.ts and wrangler.toml.`
      : isStaticNode
        ? (() => {
            const editTargets = [
              ...(staticNodeInfo &&
              (staticNodeInfo.hasSiteTs ||
                staticNodeInfo.hasContentTs ||
                staticNodeInfo.hasRenderTs ||
                staticNodeInfo.hasSiteHooksTs)
                ? [
                    `src/{${[
                      ...(staticNodeInfo.hasSiteTs ? ['site'] : []),
                      ...(staticNodeInfo.hasContentTs ? ['content'] : []),
                      ...(staticNodeInfo.hasRenderTs ? ['render'] : []),
                      ...(staticNodeInfo.hasSiteHooksTs ? ['site-hooks'] : []),
                    ].join(',')}}.ts`,
                  ]
                : []),
              ...(staticNodeInfo?.hasSiteCss ? ['public/site.css'] : []),
              ...(staticNodeInfo?.hasPostsDir ? ['posts/*.md'] : []),
            ]
            const editPhrase = editTargets.length > 0 ? ` Edit ${editTargets.join(', ')};` : ''
            return `Node + TypeScript static-site generator (@molecule/api-static-site +/dev). Pair build-time @molecule/api-* packages with framework-free @molecule/app-* HTML UI packages. ${staticUiDiscovery!.full}${editPhrase} check_project({ steps: "${verifySteps}", fix: true }).`
          })()
        : isStatic
          ? `Complete static-site app (Vite + React prerendered to dist/, no API server). Pair build-time @molecule/api-* packages with framework-free @molecule/app-* HTML UI packages. ${staticUiDiscovery!.full} Only read files you plan to edit; trust untouched Vite/shell/locale files, then run check_project({ steps: "typecheck,lint,build,unit", fix: true }).`
          : isTemplate
            ? `Complete template app${templateVerifiedSuffix}. Trust server, bonds, auth, migrations, and pages: edit only what needs adapting, then run check_project({ steps: "typecheck,lint,build,unit", fix: true }).`
            : !hasApi
              ? hasAppAuthUi
                ? `${scaffoldState}. App-only workspace (no API server). Scripts: npm run dev (:3000),test,build. Header/AppLayout,Login/Signup/UserMenu/AuthGuard. ${noBulkCatNote}`
                : `${scaffoldState}. App-only workspace (no API server). Scripts: npm run dev (:3000),test,build. Header/AppLayout(no auth/login scaffolded). ${noBulkCatNote}`
              : hasAuth
                ? hasApp
                  ? `${scaffoldState}. Scripts: npm run dev (:3000/:4000),test,build${fullStackStartNote}. Server(browser-only CSRF)${jwtTrustSegment},migrations(${dbMigrationsReady}${usersTableSegment}),${authTrustNote}${appAuthUiSegment}. Never auto-seed demo rows on boot in prod/tests (put dev-only sample data in devSeed.ts). ${noBulkCatNote}`
                  : `${scaffoldState}. Scripts: npm run dev (:4000),test,build${isCloudflareApi ? '' : ',npm start'}. Server(browser-only CSRF)${jwtTrustSegment},migrations(${dbMigrationsReady}${usersTableSegment}),${authTrustNote}. Never auto-seed demo rows on boot in prod/tests (put dev-only sample data in devSeed.ts). ${noBulkCatNote}`
                : hasApp
                  ? `${scaffoldState}. Scripts: npm run dev (:3000/:4000),test,build${fullStackStartNote}. Server(browser-only CSRF),migrations(${dbMigrationsReady}),Header/AppLayout(no auth/login scaffolded). Never auto-seed demo rows on boot in prod/tests (put dev-only sample data in devSeed.ts). ${noBulkCatNote}`
                  : `${scaffoldState}. Scripts: npm run dev (:4000),test,build${isCloudflareApi ? '' : ',npm start'}. Server(browser-only CSRF),migrations(${dbMigrationsReady}) (no auth scaffolded). Never auto-seed demo rows on boot in prod/tests (put dev-only sample data in devSeed.ts). ${noBulkCatNote}`
    const uiApiCheatSheet =
      "cm.flex({direction:'row'|'col'})/cm.container({size});Icon('pencil'|'file'|'trash'|'plus'|'search'|'check'|'user',NOT 'edit');Input(leftElement,rightElement)/Textarea/Select(onValueChange;Textarea supports rows,maxLength)/Badge(color,variant:'solid'|'outline'|'subtle')/Alert(status)."
    const e2ePolicyNote = hasE2E
      ? 'Playwright E2E is configured (preflight-browser,e2e; expectHttpResponse() only for intentional error actions).'
      : hasApp
        ? 'No Playwright/dev-server curls; HTTP+route tests complete; no ad-hoc headless browsers (@sparticuz/chromium).'
        : 'No Playwright/dev-server curls; HTTP tests complete; no ad-hoc headless browsers.'
    const uiKitPkg = resolveFrameworkUiPackage(framework, effectiveCatalogForUi, appFrameworks)
    const reactUiKitPkg = uiKitPkg === '@molecule/app-ui' ? '@molecule/app-ui-react' : uiKitPkg
    const apiTestsContractPart = hasApi
      ? hasTestServer
        ? (() => {
            const parts: string[] = [
              "API:import { startTestApi } from '../test-utils/testServer.js' (startTestApi())",
            ]
            if (!testServerInfo || testServerInfo.usesTestResponse) {
              parts.push('TestResponse<T>{status,ok,body,headers,text,setCookies}')
            }
            const helpers: string[] = []
            if (hasAuth && !authContractInfo.isCustom) {
              if (testServerHasHelper('signupAuthenticatedUser')) {
                helpers.push('signupAuthenticatedUser(input,client?)->{client,user,accessToken}')
              }
              if (testServerHasHelper('signupUser')) {
                helpers.push(
                  'signupUser({email,password,username?,name?},client?)->{response,user?,accessToken?}',
                )
              }
            }
            if (testServerHasHelper('createClient')) {
              helpers.push('createClient() per actor ({headers?,cookies?})')
            }
            if (
              hasAuth &&
              !authContractInfo.isCustom &&
              testServerHasHelper('assertLogoutRevokes')
            ) {
              helpers.push('assertLogoutRevokes(tokenOrOpts?)->{before,logout,after}')
            }
            if (helpers.length > 0) parts.push(helpers.join(';'))
            if (testServerHasHelper('restart')) {
              parts.push(
                testServerHasHelper('createClient')
                  ? 'restart():re-acquire createClient'
                  : 'restart()',
              )
            }
            if (testServerHasHelper('cleanup')) parts.push('cleanup()')
            if (testServerHasHelper('resetRateLimits')) parts.push('isolated rate-limits')
            if (testServerInfo?.customHelpers.length) {
              parts.push(`custom:${testServerInfo.customHelpers.join(',')}`)
            }
            return `${parts.join(';')}; `
          })()
        : isCloudflareApi
          ? 'API:Vitest(Workers/D1); '
          : "API:import { create } from '../server.js' (create(0)); "
      : ''
    const renderAppInfo =
      hasApp && isReact ? extractRenderAppHelpers(appRoot, tsModForProject) : null
    const renderAppCustomSuffix =
      renderAppInfo && renderAppInfo.customHelpers.length > 0
        ? `;custom:${renderAppInfo.customHelpers.join(',')}`
        : ''
    const e2eContractPart = hasE2E
      ? " E2E:expectHttpResponse({method,path,status,phase,count},fn) ('@molecule/app-e2e-fixtures-default') only for intentional error actions (no guest 401s); unexpected 401s fail."
      : ''
    const domainPageCoverageHint =
      hasApp && !isStatic && !isEdgeWorker
        ? deriveDomainPageCoverageHint(appRoot, isReact)
        : undefined
    const renderAppAutoInitNote =
      !renderAppInfo || (renderAppInfo.autoSetupProviders && renderAppInfo.autoClearQueryCache)
        ? '[auto setupProviders+clearQueryCache]'
        : renderAppInfo.autoSetupProviders
          ? '[auto setupProviders]'
          : ''
    const reactTestsContract = `${apiTestsContractPart}UI:import { renderRoute, renderApp, waitForCondition } from '../test-utils/renderApp.js' (renderRoute(initialPath${hasAppAuthUi ? ',{session?,fetch?}' : ',{fetch?}'})|renderApp(el))${renderAppAutoInitNote},MountedApp{container,rerender,unmount};mockFetch->MockFetchRequest{method,url,parsedUrl,pathname,searchParams,init?},MockFetchController{calls,pending,errors,restore}${renderAppCustomSuffix};pair API(400/403/restart)+UI(load/error/delete->empty,no neg text on unmounted);new tests in separate files;${domainPageCoverageHint ?? 'cover >= 2 custom domain pages via unit renderRoute or e2e (>=3 if 4+,1 if 1)'};assert destinations.${e2eContractPart}`
    const otherFwTestsContract = `${apiTestsContractPart}UI: setupProviders(), getQueryClient().clear(); new tests in separate files; ${domainPageCoverageHint ?? 'cover >= 2 custom domain pages via unit or e2e (>=3 if 4+,1 if 1)'};assert destinations.${e2eContractPart}`
    const hasAppEntryFile = Boolean(appRoot && existsSync(join(appRoot, 'src', 'App.tsx')))
    const brandingContract = extractBrandingContract(appRoot, appPrefix)
    const hasBrandingFile = Boolean(brandingContract)
    const hasHomePageFile = Boolean(
      appRoot && existsSync(join(appRoot, 'src', 'pages', 'Home.tsx')),
    )
    const hasBootstrapFile = Boolean(appRoot && existsSync(join(appRoot, 'src', 'bootstrap.tsx')))
    const hasAppRoutesFile = Boolean(appRoot && existsSync(join(appRoot, 'src', 'routes.tsx')))
    const hasAppNavFile = Boolean(appRoot && existsSync(join(appRoot, 'src', 'navigation.ts')))
    const reactShellParts = [
      ...(hasAppRoutesFile
        ? [
            `routes.tsx:appRoutes:AppRoute[]${hasAppAuthUi ? '+appPrivateViews:readonly RouteView[]' : ''} (App.tsx:AppRoot+routes:AppRoute[])`,
          ]
        : hasAppEntryFile
          ? [
              `App.tsx:AppRoot(MoleculeProvider${hasAppAuthUi ? ' awaitSession' : ''})+routes:AppRoute[]${hasBootstrapFile ? '(bootstrap.tsx)' : ''}`,
            ]
          : []),
      ...(hasAppNavFile ? ['navigation.ts:getAppNavigation(t)'] : []),
      ...(hasHomePageFile ? ['Home.tsx(replace /)'] : []),
      ...(brandingContract ? [brandingContract] : []),
      ...(hasAppEntryFile || hasBrandingFile ? [`i18n:${appLocalePath}`] : []),
    ]
    const otherFwShellParts = [
      ...(brandingContract ? [brandingContract] : []),
      ...(hasBrandingFile ? [`i18n:${appLocalePath}`] : []),
    ]
    const themeCssContract =
      !isStatic && !isEdgeWorker && hasApp && !isNativeApp
        ? extractThemeCssContract(appRoot, appPrefix)
        : undefined
    const declaredAppColors =
      !isStatic && !isEdgeWorker && hasApp
        ? extractDeclaredAugmentationKeys(appRoot, 'app-colors.d.ts', 'AppColors')
        : []
    const declaredAppStyles =
      !isStatic && !isEdgeWorker && hasApp && !isNativeApp
        ? extractDeclaredAugmentationKeys(appRoot, 'app-styles.d.ts', 'AppStyles')
        : []
    const appColorsContractRef =
      declaredAppColors.length > 0
        ? `AppColors{${declaredAppColors.join(',')}}(app-colors.d.ts)`
        : 'AppColors(app-colors.d.ts)'
    const appStylesContractRef =
      declaredAppStyles.length > 0 ? `AppStyles{${declaredAppStyles.join(',')}}` : 'AppStyles'
    const activeUiKitPkg = isReact ? reactUiKitPkg : uiKitPkg
    const uiContractFull =
      !isStatic && !isEdgeWorker && hasApp
        ? isNativeApp
          ? `Use ${activeUiKitPkg} + getClassMap() inside render + cm.cn(); no raw class strings or hardcoded palette values; semantic colors${declaredAppColors.length > 0 ? `/${appColorsContractRef}` : ''}; cm.textTruncate (string), cm.lineClamp(1) (fn).`
          : `Use ${activeUiKitPkg} + getClassMap() inside render + cm.cn(); JS classes: no raw class strings or hardcoded palette values, semantic colors/${appColorsContractRef}, cm.textTruncate (string), cm.lineClamp(1) (fn); CSS: no custom page/component .css files, ${themeCssContract!}, effects outside primitives via @utility in index.css + ${appStylesContractRef} + cm.appStyle(name) (app-styles.d.ts); cm patterns: borderWidth(1,'top'), flex({direction:'col',wrap:'wrap'}), when({from:'md'}).flexDirection('row'), wordBreak('words')${isReact ? '; useListRoute()' : ''}.`
        : undefined
    const uiContractCompact =
      !isStatic && !isEdgeWorker && hasApp
        ? isNativeApp
          ? `Use ${activeUiKitPkg}+getClassMap() in render+cm.cn();no raw class strings/hardcoded palette;semantic colors${declaredAppColors.length > 0 ? `/${appColorsContractRef}` : ''};cm.textTruncate:string,cm.lineClamp(1):fn.`
          : `Use ${activeUiKitPkg}+getClassMap() in render+cm.cn();JS:no raw class strings/hardcoded palette,semantic colors/${appColorsContractRef},cm.textTruncate:string,cm.lineClamp(1):fn;CSS:no custom .css,${themeCssContract!},@utility in index.css+${appStylesContractRef}+cm.appStyle(name)(app-styles.d.ts);cm:borderWidth(1,'top'),flex({direction:'col',wrap:'wrap'}),when({from:'md'}).flexDirection('row'),wordBreak('words')${isReact ? ';useListRoute()' : ''}.`
        : undefined
    const uiContractMinimal =
      !isStatic && !isEdgeWorker && hasApp
        ? isNativeApp
          ? `Use ${activeUiKitPkg}+getClassMap() in render+cm.cn();no raw class strings/hardcoded palette;semantic colors${declaredAppColors.length > 0 ? `/${appColorsContractRef}` : ''};cm.textTruncate:string,cm.lineClamp(1):fn.`
          : `Use ${activeUiKitPkg}+getClassMap() in render+cm.cn();JS:no raw class strings/hardcoded palette,semantic colors/${appColorsContractRef},cm.textTruncate:string,cm.lineClamp(1):fn;CSS:no custom .css,theme.css,@utility in index.css+${appStylesContractRef}+cm.appStyle(name)(app-styles.d.ts)${isReact ? ';useListRoute()' : ''}.`
        : undefined
    const headerContract =
      !isStatic && !isEdgeWorker && hasApp && isReact
        ? extractHeaderContract(appRoot, appPrefix, hasAppAuthUi)
        : undefined
    const dtoOwnershipNote =
      !isStatic && !isEdgeWorker && hasApi
        ? extractDtoOwnershipNote(
            apiRoot,
            hasApp ? appRoot : undefined,
            apiPrefix,
            appPrefix,
            contractExports,
          )
        : undefined
    const callerVisibleErrorsNote =
      !isStatic && !isEdgeWorker && hasApi
        ? extractCallerVisibleErrorsNote(apiRoot, tsModForProject)
        : undefined
    const baseApiSourceContract = [dtoOwnershipNote, callerVisibleErrorsNote]
      .filter(Boolean)
      .join('; ')
    const userProvisioningContract =
      !isStatic && !isEdgeWorker && hasApi && hasUserResourcePkg && Boolean(baseApiSourceContract)
        ? 'provisionUser(no users INSERT)'
        : undefined
    const apiSourceContract = [baseApiSourceContract, userProvisioningContract]
      .filter(Boolean)
      .join('; ')
    const authCallbacksNote =
      !isStatic && !isEdgeWorker && hasApp
        ? extractAuthCallbacksNote(appRoot, fwSharedDir, tsModForProject)
        : undefined
    const authUiBehavior =
      !isStatic && !isEdgeWorker && hasApp && isReact
        ? extractAuthUiBehaviorNote(appRoot)
        : { userMenuOmitsAuthPaths: false }
    const combinedAuthContract = [authCallbacksNote, authUiBehavior.summary]
      .filter(Boolean)
      .join('; ')
    const queryStateContract =
      !isStatic && !isEdgeWorker && hasApp
        ? extractQueryStateContract(effectivePkgs, [appRoot, projectPath])
        : undefined
    const runtimeUrlContract =
      !isStatic && !isEdgeWorker
        ? extractRuntimeUrlContract(
            hasApi,
            hasApp,
            effectivePorts,
            appRoot,
            hasApi && !isCloudflareApi,
          )
        : undefined
    const contracts =
      !isStatic && !isEdgeWorker && hasApp
        ? isReact
          ? {
              ui: uiContractFull!,
              ...(reactShellParts.length > 0 ? { shell: `${reactShellParts.join('; ')}.` } : {}),
              header: headerContract!,
              forms:
                '<Form noValidate onFormSubmit={...}>(\'@molecule/app-ui-react\');<Form role="search" onFormSubmit>.',
              pagination:
                '<Pagination page={page} totalPages={totalPages} onChange={setPage}/>(useListRoute(),never useState(1)).',
              ...(queryStateContract ? { query: queryStateContract } : {}),
              ...(apiSourceContract ? { api: apiSourceContract } : {}),
              ...(combinedAuthContract ? { auth: combinedAuthContract } : {}),
              ...(runtimeUrlContract ? { runtime: runtimeUrlContract } : {}),
              tests: reactTestsContract,
            }
          : {
              ui: uiContractFull!,
              ...(otherFwShellParts.length > 0
                ? { shell: `${otherFwShellParts.join('; ')}.` }
                : {}),
              forms: `Use ${uiKitPkg} form controls and ${appLocalePath} for i18n keys.`,
              ...(queryStateContract ? { query: queryStateContract } : {}),
              ...(apiSourceContract ? { api: apiSourceContract } : {}),
              ...(combinedAuthContract ? { auth: combinedAuthContract } : {}),
              ...(runtimeUrlContract ? { runtime: runtimeUrlContract } : {}),
              tests: otherFwTestsContract,
            }
        : !isStatic && !isEdgeWorker && hasApi
          ? (() => {
              const apiOnlyContracts: Record<string, string> = {}
              if (apiSourceContract) apiOnlyContracts.api = apiSourceContract
              if (runtimeUrlContract) apiOnlyContracts.runtime = runtimeUrlContract
              if (apiTestsContractPart) {
                apiOnlyContracts.tests = apiTestsContractPart.trim().replace(/;$/, '')
              }
              return Object.keys(apiOnlyContracts).length > 0 ? apiOnlyContracts : undefined
            })()
          : undefined
    const searchMigrationSuffix = isSqlite ? ';@molecule/api-search-sqlite' : ''
    const migrationDialectsNote = isSqlite ? 'portable,no FTS5;' : 'portable;'
    const hasApiResourceCore = effectivePkgs.has('@molecule/api-resource')
    const apiAuthHelpersNote = hasUserResourcePkg
      ? ` Auth:getUserId/requireUser(res)->string|null '@molecule/api-resource';getPublicProfiles(ids)->Promise<Map<string,{id,username,name,bio,avatar}>>&provisionUser(resource,input) '@molecule/api-resource-user'(no users INSERT;COALESCE(NULLIF(u."name",''),NULLIF(u."username",''),'Member')).`
      : hasAuth && hasApiResourceCore
        ? " Auth:getUserId/requireUser(res)->string|null '@molecule/api-resource'."
        : ''
    const editPoints: Record<string, string> = isEdgeWorker
      ? {
          worker:
            'src/index.ts (Cloudflare Worker fetch/scheduled handlers, Env bindings) and wrangler.toml (KV namespaces, cron triggers). Tests: Vitest unit tests against Worker fetch/scheduled handlers.',
          verify: 'README,check_project({steps:"typecheck,lint,build,unit",fix: true}).',
        }
      : isStaticNode
        ? {
            static: buildStaticNodeContractsNote(staticNodeInfo!),
            verify: hasE2E
              ? staticNodeInfo?.hasManagedWebServer
                ? `Edit code + Vitest (src/__tests__/) + Playwright (e2e/*.spec.ts) + README.md, then check_project({ steps: "${verifySteps}", fix: true }) (0 errors/warnings). playwright.config.ts manages local webServer against built dist/ (manual preview${staticNodeInfo.hasExternalBaseOverride ? '/BASE_URL' : ''} supported).`
                : `Edit code + Vitest (src/__tests__/) + Playwright (e2e/*.spec.ts) + README.md, then check_project({ steps: "${verifySteps}", fix: true }) (0 errors/warnings). Playwright is already configured (no managed webServer in playwright.config.ts; supply a running server or BASE_URL).`
              : `Edit code + Vitest + README.md, then check_project({ steps: "${verifySteps}", fix: true }) ONCE (0 errors/warnings; Vitest checks are complete, do not download ad-hoc headless browsers such as @sparticuz/chromium for routine visual checks).`,
          }
        : isStatic
          ? {
              static:
                'Content & build seams: app/src/content-loader.ts (createSiteBuilder({ enrichPosts }), toClientContent strips server-only text from client bundle), app/vite-content-plugin.ts (passes mode:"build"|"dev" + merged .env), app/src/entry-server.tsx (SSR + staticFiles map for RSS/Atom/sitemap/JSON/raw files), app/scripts/prerender.mjs (atomic dist/ staging + verifyStagedOutput secret/output scan), app/src/pages/*, app/src/index.css. Build-time @molecule/api-* packages belong in app/package.json devDependencies (use add_package with `names` batch; batch doc lookups with read_package_doc `packages`/`sections`). Do not cat untouched config/shell/locale files.',
              verify:
                'Edit code + tests + README.md, then run check_project({ steps: "typecheck,lint,build,unit", fix: true }) (0 errors/warnings; do not download ad-hoc headless browsers for routine visual checks; rerun only affected steps after fixes).',
            }
          : {
              ...(!isTemplate && hasApi
                ? {
                    migrations: hasUserResourcePkg
                      ? `${apiPrefix}migrations/${nextMigrationPrefix}_<name>.sql(>users;${migrationDialectsNote}"camelCase";uuid+REFERENCES "users"("id") ON DELETE CASCADE;ISO;("createdAt" DESC,"id") idx${searchMigrationSuffix}).`
                      : `${apiPrefix}migrations/${nextMigrationPrefix}_<name>.sql(${migrationDialectsNote}"camelCase";uuid;ISO;("createdAt" DESC,"id") idx${searchMigrationSuffix}).`,
                    api: `handlers/index.ts(router.ts mounts it).${searchContract}${resourceContracts}${apiAuthHelpersNote} ${dbApiRule}${apiTestRule}`,
                  }
                : {}),
              ...(!isTemplate && hasApp
                ? {
                    app: isReact
                      ? hasAppAuthUi
                        ? `UI:resources/*.ts,PageHeader,QueryContent,LoadErrorBanner(message,onRetry={query.refetch}),ConfirmButton;key={record?.id??'new'};routes: AppRoute[];<AppHeader appName={APP_NAME} userMenu={<UserMenu />} />. useAuth<UserProfile>()(NEVER bare useAuth()),useTranslation()(${appLocalePath},NEVER pass t(\`k.\${x}\`)). useQuery(all incl secondary:handle status==='idle'||status==='loading', status==='error'+Retry;query.refetch());getQueryClient().invalidate(['/path']) '@molecule/app-query'. MemoryRouter, useListRoute ('@molecule/app-routing-react-router':useListRoute({filters:{q:{}}})->{page,pageSize,offset,filters,setFilters,setPage,href,navigate}). ALWAYS use @molecule/app-ui-react + getClassMap()(theme.css:--color-{background,surface,muted,foreground,primary,border,error};no bg-white/bg-neutral-*). ${uiApiCheatSheet}`
                        : `UI:resources/*.ts,PageHeader,QueryContent,LoadErrorBanner(message,onRetry={query.refetch}),ConfirmButton;key={record?.id??'new'};routes: AppRoute[];<AppHeader appName={APP_NAME} />. useTranslation()(${appLocalePath},NEVER pass t(\`k.\${x}\`)). useQuery(principal:'public';all incl secondary:handle status==='idle'||status==='loading', status==='error'+Retry;query.refetch());getQueryClient().invalidate(['/path']) '@molecule/app-query'. MemoryRouter, useListRoute ('@molecule/app-routing-react-router':useListRoute({filters:{q:{}}})->{page,pageSize,offset,filters,setFilters,setPage,href,navigate};signInPath={false}). ALWAYS use @molecule/app-ui-react + getClassMap()(theme.css:--color-{background,surface,muted,foreground,primary,border,error};no bg-white/bg-neutral-*). ${uiApiCheatSheet}`
                      : isNativeApp
                        ? `UI (${framework}): use ${appResourcesGlob}, ${uiKitPkg} + getClassMap() inside render + cm.cn() (semantic colors; no raw class strings or hardcoded palette values), @molecule/app-i18n (${appLocalePath}; static keys only), @molecule/app-query (${hasAppAuthUi ? 'authenticated + public queries; ' : "principal:'public'; "}getQueryClient().invalidate(['/path'])), and @molecule/app-routing.`
                        : `UI (${framework}): use ${appResourcesGlob}, ${uiKitPkg} + getClassMap() (theme.css:--color-{background,surface,muted,foreground,primary,border,error}; no bg-white/bg-neutral-*), @molecule/app-i18n (${appLocalePath}; static keys only), @molecule/app-query (${hasAppAuthUi ? 'authenticated + public queries; ' : "principal:'public'; "}getQueryClient().invalidate(['/path'])), and @molecule/app-routing.`,
                  }
                : {}),
              verify: !hasApp
                ? `${readmeNote};check_project({steps:"${verifySteps}",fix: true}). ${e2ePolicyNote}`
                : isReact
                  ? hasAppAuthUi
                    ? `${readmeNote};check_project({steps:"${verifySteps}",fix: true}). import { renderRoute, renderApp } from "../test-utils/renderApp.js" (renderRoute(initialPath,{session?}):setupProviders()+getQueryClient().clear() ('@molecule/app-query');MemoryRouter ("@molecule/app-routing-react-router"));503 retries x2;no @testing-library/react. ${e2ePolicyNote}`
                    : `${readmeNote};check_project({steps:"${verifySteps}",fix: true}). import { renderRoute, renderApp } from "../test-utils/renderApp.js" (renderRoute(initialPath):setupProviders()+getQueryClient().clear() ('@molecule/app-query');MemoryRouter signInPath={false} ("@molecule/app-routing-react-router"));503 retries x2;no @testing-library/react. ${e2ePolicyNote}`
                  : `${readmeNote};check_project({steps:"${verifySteps}",fix: true}). UI tests: setupProviders(), getQueryClient().clear() ('@molecule/app-query'). ${e2ePolicyNote}`,
            }
    const {
      packages: _p,
      capabilityMap: _c,
      next: _next,
      secrets: _secrets,
      envToSet,
      installSkipped,
      injectSkipped,
      pendingSetup,
      unbondedCores,
      ...rest
    } = parsed
    const configuredCapabilities = map.map((e) => e.name).filter((n): n is string => Boolean(n))
    const configuredSet = new Set(configuredCapabilities)
    // Generically identify core packages whose provider is already installed and resource
    // packages already surfaced via mountedRoutes / resourceModels so installedFeatures stays
    // focused on additional capabilities with zero package-name special cases.
    const implementedCoresInstalled = new Set<string>()
    for (const pkg of effectivePkgs) {
      const target = catalog[pkg]?.implements
      if (target) implementedCoresInstalled.add(target)
    }
    const surfacedResources = new Set<string>(mountedFactories.map((f) => f.pkg))
    if (resourceModels) {
      for (const pkg of effectivePkgs) {
        const recName = catalog[pkg]?.responseRecord?.name
        if (recName && recName in resourceModels) surfacedResources.add(pkg)
      }
    }
    const corePlumbingRe =
      /^@molecule\/(?:api-(?:bond|database|http|logger|secrets|jwt|password|middleware(?:-[a-z-]+)?|process-lifecycle|resource(?:-(?:device|user))?|i18n|config|cors|rate-limit|testing|utilities(?:-[a-z-]+)?|server|bonds)|app-(?:bond|bonds|http|i18n|theme|storage|logger|state|routing|query|ui|react|forms|version|window|header|shell-layout|auth|config|utilities|icons|device|fonts|platform|styling|lifecycle|root-error-boundary|safe-link|vite-config))(?:$|-(?:default|memory|express|tailwind|css-variables|localstorage|react|react-router|env|bcrypt|jsonwebtoken|sqlite|postgresql|cors|helmet|lucide|heroicons|zod|fetch|axios|tanstack|clsx|i18next|molecule))/
    const installedFeatures =
      !isTemplate && pkgs.length > 12
        ? pkgs.filter(
            (pkg): pkg is string =>
              typeof pkg === 'string' &&
              pkg.startsWith('@molecule/') &&
              !pkg.includes('-locales-') &&
              pkg !== '@molecule/api-bond' &&
              pkg !== '@molecule/app-bond' &&
              pkg !== '@molecule/eslint-config' &&
              !configuredSet.has(pkg) &&
              (pkgs.length <= 20 ||
                (!corePlumbingRe.test(pkg) &&
                  !implementedCoresInstalled.has(pkg) &&
                  !surfacedResources.has(pkg) &&
                  !(
                    catalog[pkg]?.type === 'core' &&
                    [...effectivePkgs].some((other) => other.startsWith(`${pkg}-`))
                  ))),
          )
        : []
    const compactInstalledFeatures = capList(installedFeatures, 12)
    const hasEnvToSet =
      envToSet !== null &&
      typeof envToSet === 'object' &&
      Object.keys(envToSet as Record<string, unknown>).length > 0
    const editMap =
      projectPath && !isTemplate
        ? (() => {
            const pick = (...rels: string[]): string[] =>
              rels.filter((rel) => existsSync(join(projectPath, rel)))
            if (isEdgeWorker) {
              const workerFiles = pick(
                'src/index.ts',
                'wrangler.toml',
                'wrangler.jsonc',
                'wrangler.json',
                'vitest.config.ts',
              )
              return workerFiles.length > 0 ? { worker: workerFiles } : undefined
            }
            if (isStaticNode) {
              const staticFiles = pick(
                'src/site.ts',
                'src/content.ts',
                'src/render.ts',
                'src/site-hooks.ts',
                'src/build.ts',
                'src/dev.ts',
                'public/site.css',
                'public/site.js',
                'vitest.config.ts',
                ...(hasE2E ? ['playwright.config.ts'] : []),
              )
              return staticFiles.length > 0 ? { static: staticFiles } : undefined
            }
            if (isStatic) return undefined
            const apiFiles = hasApi
              ? pick(
                  `${apiPrefix}src/resource-options.ts`,
                  `${apiPrefix}src/devSeed.ts`,
                  `${apiPrefix}src/handlers/index.ts`,
                  `${apiPrefix}src/types/contracts.ts`,
                  `${apiPrefix}src/dev-seed.ts`,
                  `${apiPrefix}src/seed.ts`,
                  ...(isCloudflareApi
                    ? [
                        `${apiPrefix}src/server.ts`,
                        `${apiPrefix}wrangler.jsonc`,
                        `${apiPrefix}wrangler.toml`,
                      ]
                    : []),
                )
              : []
            const appFiles = hasApp
              ? pick(
                  ...(hasAppRoutesFile
                    ? [`${appPrefix}src/routes.tsx`]
                    : [`${appPrefix}src/App.tsx`]),
                  `${appPrefix}src/App.vue`,
                  `${appPrefix}src/App.svelte`,
                  `${appPrefix}src/app/app.component.ts`,
                  `${appPrefix}src/routes.ts`,
                  ...(hasAppNavFile
                    ? [`${appPrefix}src/navigation.ts`]
                    : [`${appPrefix}src/components/Header.tsx`]),
                  `${appPrefix}src/pages/Home.tsx`,
                  `${appPrefix}src/branding.ts`,
                  `${appPrefix}src/locales/brand.ts`,
                  `${appPrefix}src/theme.css`,
                  `${appPrefix}src/index.css`,
                  `${appPrefix}src/app-colors.d.ts`,
                  `${appPrefix}src/app-fonts.d.ts`,
                  `${appPrefix}src/app-styles.d.ts`,
                  appLocalePath,
                )
              : []
            if (apiFiles.length === 0 && appFiles.length === 0) return undefined
            return {
              ...(apiFiles.length > 0 ? { api: apiFiles } : {}),
              ...(appFiles.length > 0 ? { app: appFiles } : {}),
            }
          })()
        : undefined
    const editBoundaries =
      projectPath && !isTemplate && !isEdgeWorker && !isStatic
        ? extractStarterEditBoundaries({
            appRoot: hasApp ? appRoot : undefined,
            apiRoot: hasApi ? apiRoot : undefined,
            apiPrefix,
            tsMod: tsModForProject,
          })
        : projectPath && isStaticNode
          ? extractStarterEditBoundaries({
              staticRoot: projectPath,
              apiPrefix,
              tsMod: tsModForProject,
            })
          : undefined
    const alreadyWired =
      projectPath && !isTemplate && !isStatic && !isStaticNode && !isEdgeWorker
        ? (() => {
            const entries: Record<string, string> = {}
            const addIfExists = (rel: string, summary: string): void => {
              if (existsSync(join(projectPath, rel))) entries[rel] = summary
            }
            if (hasApi && !isCloudflareApi) {
              addIfExists(
                `${apiPrefix}src/server.ts`,
                isNonExpressRuntime
                  ? 'server factory: /api,/health/ready(503 until ready)'
                  : 'create(port?): Express /api,/health/ready(503 until ready),CSRF,static;devSeed.ts',
              )
              if (hasTestServer) {
                const wiredHelpers: string[] = []
                if (hasAuth && !authContractInfo.isCustom) {
                  if (testServerHasHelper('signupAuthenticatedUser')) {
                    wiredHelpers.push('signupAuthenticatedUser')
                  }
                  if (testServerHasHelper('signupUser')) {
                    wiredHelpers.push('signupUser')
                  }
                }
                if (testServerHasHelper('createClient')) wiredHelpers.push('createClient/actor')
                if (
                  hasAuth &&
                  !authContractInfo.isCustom &&
                  testServerHasHelper('assertLogoutRevokes')
                ) {
                  wiredHelpers.push('assertLogoutRevokes')
                }
                if (testServerHasHelper('restart')) {
                  wiredHelpers.push(
                    testServerHasHelper('createClient') ? 'restart[re-acquire]' : 'restart',
                  )
                }
                if (testServerHasHelper('resetRateLimits'))
                  wiredHelpers.push('rate-limit isolation')
                if (testServerHasHelper('cleanup')) wiredHelpers.push('cleanup')
                if (testServerInfo?.customHelpers.length) {
                  wiredHelpers.push(...testServerInfo.customHelpers)
                }
                addIfExists(
                  `${apiPrefix}src/test-utils/testServer.ts`,
                  `startTestApi(): ${wiredHelpers.join(',')}`,
                )
              }
            }
            if (hasApp && isReact) {
              if (hasAppRoutesFile) {
                addIfExists(
                  `${appPrefix}src/App.tsx`,
                  `AppRoot + composes appRoutes${hasAppAuthUi ? '/appPrivateViews' : ''} from routes.tsx + framework/fallback routes`,
                )
              }
              if (hasAppNavFile) {
                addIfExists(
                  `${appPrefix}src/components/Header.tsx`,
                  `consumes getAppNavigation(t) from navigation.ts + APP_NAME/LOGO_SIZE${hasAppAuthUi ? ' + UserMenu' : ''}`,
                )
              }
              addIfExists(
                `${appPrefix}src/bootstrap.tsx`,
                hasAppAuthUi
                  ? 'BrowserRouter>AppRoot>AppLayout>RouteAccess>App + initializeApp()'
                  : 'BrowserRouter(signInPath=false)>AppRoot>AppLayout>App + initializeApp()',
              )
              addIfExists(
                `${appPrefix}src/components/AppLayout.tsx`,
                "AppLayout({children,routes}): layout:'none' opts branch out",
              )
              addIfExists(
                `${appPrefix}src/components/AuthGuard.tsx`,
                'AuthGuard,RouteAccess,AppRoute,privateViews,getSafeRedirectFrom: matched-ancestor access+publicQuery',
              )
              const hasSettingsPanel =
                authUiBehavior.userMenuMode === 'drawer' ||
                Boolean(
                  appRoot && existsSync(join(appRoot, 'src', 'components', 'SettingsPanel.tsx')),
                )
              const authPageClause = authUiBehavior.userMenuOmitsAuthPaths
                ? ',returns null on /login,/signup'
                : ''
              addIfExists(
                `${appPrefix}src/components/UserMenu.tsx`,
                hasSettingsPanel
                  ? `UserMenu():guest /login+/signup${authPageClause};authed drawer button[data-mol-id="user-menu"]+logout`
                  : `UserMenu():guest /login+/signup${authPageClause};authed direct button "Log out"[data-mol-id="log-out"][no dropdown]`,
              )
              addIfExists(
                `${appPrefix}src/pages/Login.tsx`,
                extractAuthPageContract(
                  join(projectPath, `${appPrefix}src/pages/Login.tsx`),
                  'login',
                ),
              )
              addIfExists(
                `${appPrefix}src/pages/Signup.tsx`,
                extractAuthPageContract(
                  join(projectPath, `${appPrefix}src/pages/Signup.tsx`),
                  'signup',
                ),
              )
              const renderAppInitTag =
                !renderAppInfo ||
                (renderAppInfo.autoSetupProviders && renderAppInfo.autoClearQueryCache)
                  ? '[auto setupProviders+clearQueryCache]'
                  : ''
              addIfExists(
                `${appPrefix}src/test-utils/renderApp.tsx`,
                hasAppAuthUi
                  ? `renderRoute(path,{session?,fetch?})${renderAppInitTag},createTestSession,jsonResponse,mockFetch,renderApp,waitForCondition,cleanupMountedApps${renderAppCustomSuffix}`
                  : `renderRoute(path,{fetch?})${renderAppInitTag},jsonResponse,mockFetch,renderApp,waitForCondition,cleanupMountedApps${renderAppCustomSuffix}`,
              )
              addIfExists(
                `${appPrefix}src/__tests__/navigation.test.tsx`,
                hasAppAuthUi
                  ? 'starter test: guest private->/login redirect (omits /login+/signup in header on /login),public /login+/signup,authed nav+aria-current+h1,logout transitions (public stays guest,private->/login)'
                  : 'starter test: primary nav click+aria-current+h1',
              )
              addIfExists(
                `${appPrefix}src/components/Header.test.tsx`,
                hasAppAuthUi
                  ? 'starter test: derives header nav visibility from routes+isPrivateRouteLocation,checks a[href="/"],retains auth controls,updates aria-current'
                  : 'starter test: scoped header nav a[href="/"]+aria-current',
              )
            } else if (hasApp && !isReact) {
              addIfExists(`${appPrefix}src/components/AppLayout.vue`, 'AppLayout shell')
              addIfExists(`${appPrefix}src/components/AppLayout.svelte`, 'AppLayout shell')
              addIfExists(`${appPrefix}src/components/AppLayout.tsx`, 'AppLayout shell')
              addIfExists(
                `${appPrefix}src/app/components/app-layout.component.ts`,
                'AppLayoutComponent shell',
              )
              addIfExists(
                `${appPrefix}src/__tests__/navigation.test.ts`,
                'starter test: routes/nav (update with route/nav edits)',
              )
              addIfExists(
                `${appPrefix}src/__tests__/navigation.test.tsx`,
                'starter test: routes/nav (update with route/nav edits)',
              )
              addIfExists(
                `${appPrefix}src/components/Header.test.ts`,
                'starter test: Header nav/brand (update with Header edits)',
              )
              addIfExists(
                `${appPrefix}src/components/Header.test.tsx`,
                'starter test: Header nav/brand (update with Header edits)',
              )
            }
            const e2ePrefix = existsSync(join(projectPath, `${appPrefix}e2e`, 'global-setup.ts'))
              ? `${appPrefix}e2e/`
              : 'e2e/'
            addIfExists(`${e2ePrefix}global-setup.ts`, 'default globalSetup(config)')
            addIfExists(
              `${e2ePrefix}smoke.spec.ts`,
              "Playwright smoke (expectHttpResponse({method,path,status,phase,count},fn) from '@molecule/app-e2e-fixtures-default' only for intentional error actions)",
            )
            return Object.keys(entries).length > 0 ? entries : undefined
          })()
        : undefined
    const packageOverlaps = findSupersededPackageOverlaps(
      effectivePkgs,
      effectiveCatalogForMetadata,
    )
    const brandingCommand = ((): string | undefined => {
      if (!hasApp || isEdgeWorker || isStaticNode) return undefined
      if (appRoot) {
        const hasScriptFile = existsSync(join(appRoot, 'scripts', 'generate-icons.mjs'))
        let hasAppScript = false
        try {
          const appPkgJson = JSON.parse(readFileSync(join(appRoot, 'package.json'), 'utf8')) as {
            scripts?: Record<string, unknown>
          }
          hasAppScript = typeof appPkgJson.scripts?.['generate-icons'] === 'string'
        } catch (_error) {
          // Ignore absent/unreadable app package.json.
        }
        if (!hasScriptFile && !hasAppScript) return undefined
        if (appPrefix === '') return 'npm run generate-icons'
        if (projectPath) {
          try {
            const rootPkgJson = JSON.parse(
              readFileSync(join(projectPath, 'package.json'), 'utf8'),
            ) as { scripts?: Record<string, unknown> }
            if (typeof rootPkgJson.scripts?.['generate-icons'] === 'string') {
              return 'npm run generate-icons'
            }
          } catch (_error) {
            // Fall back to workspace command below.
          }
        }
        return 'npm run generate-icons --workspace=app'
      }
      return undefined
    })()
    const infra = ((): string | undefined => {
      if (isEdgeWorker) return 'cfg:wrangler.toml'
      if (isStaticNode) return 'out:dist/;env:SITE_URL,BASE_PATH'
      if (isStatic) return 'out:app/dist/;env:SITE_URL,BASE_PATH'
      const parts: string[] = []
      if (hasApi) {
        parts.push(
          isD1
            ? `db:D1(${apiPrefix}wrangler.jsonc)`
            : isSqlite
              ? `db:SQLITE_PATH(${apiPrefix}data/app.db,init)`
              : 'db:DATABASE_URL(init)',
        )
        const seedPath = projectPath
          ? ([
              `${apiPrefix}src/devSeed.ts`,
              `${apiPrefix}src/dev-seed.ts`,
              `${apiPrefix}src/seed.ts`,
            ].find((rel) => existsSync(join(projectPath, rel))) ??
            (!isNonExpressRuntime ? `${apiPrefix}src/devSeed.ts` : undefined))
          : !isNonExpressRuntime
            ? `${apiPrefix}src/devSeed.ts`
            : undefined
        if (seedPath) parts.push(`seed:${seedPath}`)
      }
      const hasViteProxy =
        hasApi &&
        hasApp &&
        !isCloudflareApi &&
        (['react', 'vue', 'svelte', 'solid', 'preact', 'angular'].includes(framework) ||
          Boolean(
            appRoot &&
            (existsSync(join(appRoot, 'vite.config.ts')) ||
              existsSync(join(appRoot, 'vite.config.mjs'))),
          ))
      if (hasViteProxy) parts.push('proxy:Vite /api->:4000')
      const envNames: string[] = []
      const pushEnv = (name: string): void => {
        if (/^[A-Z][A-Z0-9_]*$/.test(name) && !envNames.includes(name)) envNames.push(name)
      }
      if (hasApi) {
        if (isSqlite) pushEnv('SQLITE_PATH')
        else if (!isD1) pushEnv('DATABASE_URL')
        if (hasJwtPkg) {
          if (usesHmacJwt) pushEnv(runtimeSettingsKey ?? 'JWT_HMAC_SECRET')
          else {
            pushEnv('JWT_PRIVATE_KEY')
            pushEnv('JWT_PUBLIC_KEY')
          }
        }
      }
      if (hasEnvToSet) {
        for (const k of Object.keys(envToSet as Record<string, unknown>)) pushEnv(k)
      }
      const envExamplePath = apiRoot
        ? join(apiRoot, '.env.example')
        : projectPath
          ? join(projectPath, '.env.example')
          : undefined
      if (envExamplePath && existsSync(envExamplePath)) {
        try {
          for (const line of readFileSync(envExamplePath, 'utf8').split('\n')) {
            const m = /^\s*([A-Z][A-Z0-9_]*)\s*=/.exec(line)
            if (m?.[1]) pushEnv(m[1])
          }
        } catch (_error) {
          // Non-fatal: ignore unreadable .env.example.
        }
      }
      if (envNames.length > 0) parts.push(`env:${envNames.slice(0, 6).join(',')}`)
      return parts.length > 0 ? parts.join(';') : undefined
    })()
    const runtimePlan = resolveScaffoldRuntimePlan({
      projectPath,
      isEdgeWorker,
      isStaticNode,
      isStatic,
      hasApi,
      hasApp,
      ports: effectivePorts,
    })
    const extensionPoints = buildExtensionPointsContract({
      projectPath,
      appRoot,
      apiRoot,
      appPrefix,
      apiPrefix,
      hasApp,
      hasApi,
      isReact,
      hasAppAuthUi,
      isStaticNode,
      isStatic,
      isEdgeWorker,
      isTemplate,
      isCloudflareApi,
      isNonExpressRuntime,
      brandingContract,
      contractExports,
      tsMod: tsModForProject,
    })
    const contractDigest = computeScaffoldContractDigest({
      projectPath,
      type,
      framework,
      packages: [...effectivePkgs],
      ports: effectivePorts,
      runtimePlan,
      apiPrefix,
      appPrefix,
    })
    const compact: Record<string, unknown> = {
      ...rest,
      ...(hasEnvToSet ? { envToSet } : {}),
      ...(installSkipped === true ? { installSkipped } : {}),
      ...(Array.isArray(injectSkipped) && injectSkipped.length > 0 ? { injectSkipped } : {}),
      ...(Array.isArray(pendingSetup) && pendingSetup.length > 0 ? { pendingSetup } : {}),
      ...(Array.isArray(unbondedCores) && unbondedCores.length > 0 ? { unbondedCores } : {}),
      ...(packageOverlaps.length > 0 ? { packageOverlaps } : {}),
      ...(brandingCommand ? { brandingCommand } : {}),
      ports: effectivePorts,
      contractDigest,
      ...(extensionPoints ? { extensionPoints } : {}),
      ...(runtimePlan ? { runtimePlan } : {}),
      ...(infra ? { infra } : {}),
      packageCount: pkgs.length,
      ...(pkgs.length <= 12 ? { packages: pkgs } : {}),
      ...(compactInstalledFeatures.length > 0
        ? { installedFeatures: compactInstalledFeatures }
        : {}),
      ...(configuredCapabilities.length > 0 ? { configuredCapabilities } : {}),
      ...(existingFiles ? { existingFiles } : {}),
      ...(editMap ? { editMap } : {}),
      ...(editBoundaries ? { editBoundaries } : {}),
      ...(alreadyWired ? { alreadyWired } : {}),
      ...(mountedRoutes ? { mountedRoutes } : {}),
      ...(appResources ? { appResources } : {}),
      ...(contractExports ? { contractExports } : {}),
      ...(resourceModels ? { resourceModels } : {}),
      ...(contracts ? { contracts } : {}),
      trust,
      editPoints,
    }
    const hasDiagnosticFailure =
      compact.ok === false ||
      compact.installFailure !== undefined ||
      compact.injectFailure !== undefined ||
      compact.error !== undefined ||
      compact.errors !== undefined
    const defaultBudgetChars = isStaticNode
      ? SCAFFOLD_STATIC_NODE_TARGET_CHARS
      : hasDiagnosticFailure
        ? 7_800
        : SCAFFOLD_COMPACT_TARGET_CHARS
    const budgetChars =
      maxChars !== undefined && Number.isFinite(maxChars)
        ? Math.max(500, Math.min(Math.floor(maxChars), SCAFFOLD_COMPACT_MAX_CHARS))
        : defaultBudgetChars
    const continuationParts = [
      ...(isStaticNode && staticNodeFallbacks?.pointer
        ? [`local files: ${staticNodeFallbacks.pointer}`]
        : []),
      'read_package_doc({ name, symbols: ["<sym>"] }) for package APIs',
      ...(hasApi && !dtoOwnershipNote ? [`${apiPrefix}src/types/contracts.ts`] : []),
    ]
    const continuationHint = `More: ${continuationParts.join('; ')}`
    const compactNoBulkCat = alreadyWired
      ? 'Trust alreadyWired+editMap; only open edited files.'
      : 'Trust editMap; only open edited files.'
    const fallbackAuthNote =
      hasAuth && !authContractInfo.isCustom
        ? 'auth(POST /users 201/400/403,/users/log-in 200/206/403,401;flat {email,password}->{user,accessToken} dup/bad->403)'
        : authTrustNote
    const compactTrustFallback = isEdgeWorker
      ? `${scaffoldState}. Cloudflare Workers edge project (wrangler dev, test, build, deploy).`
      : isStaticNode
        ? `${scaffoldState}. Static Node generator (@molecule/api-static-site +/dev). ${staticUiDiscovery!.compact}`
        : hasAuth
          ? `${compactNoBulkCat} ${fallbackAuthNote}${hasUserResourcePkg && !userProvisioningContract ? ';provisionUser(no users INSERT)' : ''};principal:String(user.id)|'anonymous'|'public'.`
          : `${compactNoBulkCat} No auth/login;principal:'public'.`
    const verifyFallback = isStaticNode
      ? hasE2E
        ? staticNodeInfo?.hasManagedWebServer
          ? `README;check_project({steps:"${verifySteps}",fix:true}). playwright.config.ts manages local webServer (preflight-browser,e2e; manual preview${staticNodeInfo.hasExternalBaseOverride ? '/BASE_URL' : ''} supported).`
          : `README;check_project({steps:"${verifySteps}",fix:true}). Playwright is already configured (preflight-browser,e2e; no managed webServer in playwright.config.ts).`
        : `README;check_project({steps:"${verifySteps}",fix:true}). Vitest checks are complete; do not download ad-hoc headless browsers (@sparticuz/chromium) for routine visual checks.`
      : hasApp
        ? hasE2E
          ? `${readmeNote};check_project({steps:"${verifySteps}",fix:true});${domainPageCoverageHint}. Playwright E2E is configured (preflight-browser,e2e; expectHttpResponse() only for intentional error actions).`
          : `${readmeNote};check_project({steps:"${verifySteps}",fix:true});${domainPageCoverageHint}. HTTP+rendered route tests via check_project are complete; do not download ad-hoc headless browsers (Playwright/@sparticuz/chromium) for visual checks.`
        : `${readmeNote};check_project({steps:"${verifySteps}",fix:true}). HTTP tests via check_project are complete; do not download ad-hoc headless browsers.`
    const verifyMinimal = isStaticNode
      ? hasE2E
        ? staticNodeInfo?.hasManagedWebServer
          ? `check_project({steps:"${verifySteps}",fix:true});playwright.config.ts webServer (preflight-browser,e2e; manual preview/BASE_URL supported).`
          : `check_project({steps:"${verifySteps}",fix:true});Playwright E2E (preflight-browser,e2e).`
        : `check_project({steps:"${verifySteps}",fix:true});do not download ad-hoc headless browsers (@sparticuz/chromium).`
      : hasApp && domainPageCoverageHint
        ? `check_project({steps:"${verifySteps}",fix:true});${hasApi ? '.env.example;' : ''}${hasApi && hasTestServer ? 'startTestApi,' : ''}${isReact ? 'renderRoute;' : ''}${domainPageCoverageHint}.`
        : hasApi
          ? `check_project({steps:"${verifySteps}",fix:true});.env.example`
          : `check_project({steps:"${verifySteps}",fix:true})`
    return enforceScaffoldBudget(
      compact,
      budgetChars,
      {
        trust: compactTrustFallback,
        verify: verifyFallback,
        verifyMinimal,
        ...(uiContractCompact ? { uiCompact: uiContractCompact } : {}),
        ...(uiContractMinimal ? { uiMinimal: uiContractMinimal } : {}),
        ...(isStaticNode && staticNodeFallbacks
          ? {
              static: staticNodeFallbacks.compact,
              staticMinimal: staticNodeFallbacks.minimal,
              ...(staticNodeFallbacks.pointer
                ? { staticPointer: staticNodeFallbacks.pointer }
                : {}),
              ...(staticNodeFallbacks.pathsOnly
                ? { staticPathsOnly: staticNodeFallbacks.pathsOnly }
                : {}),
            }
          : {}),
        ...(hasApi
          ? {
              migrations: `${apiPrefix}migrations/${nextMigrationPrefix}_<name>.sql`,
              api: [
                resourceContracts
                  ? resourceContracts.trim()
                  : 'handlers/index.ts. DB:$1,$2,"camelCase",ISO.',
                ...(hasUserResourcePkg ? ['provisionUser(no users INSERT).'] : []),
              ].join(' '),
            }
          : {}),
        ...(hasApp
          ? {
              app: isReact
                ? 'Use app/src/resources/*.ts, @molecule/app-ui-react + getClassMap(), useQuery(principal), useTranslation().'
                : `Use ${appResourcesGlob}, ${uiKitPkg} + getClassMap(), @molecule/app-query, @molecule/app-i18n.`,
            }
          : {}),
      },
      continuationHint,
    )
  } catch (_error) {
    // Non-JSON CLI output (e.g. unexpected banner or error text): pass through unchanged.
    return raw
  }
}

const SNAPSHOT_SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  '.cache',
  '.next',
  '.nuxt',
  '.svelte-kit',
  'coverage',
  '.turbo',
  'playwright-report',
  'test-results',
])

const SNAPSHOT_SKIP_FILES = new Set([
  'package-lock.json',
  'pnpm-lock.yaml',
  'yarn.lock',
  'bun.lock',
  'bun.lockb',
])

const SNAPSHOT_MAX_FILES = 4_000
const SNAPSHOT_HASH_MAX_BYTES = 262_144

/**
 * Snapshot source and configuration files under `projectRoot` before/after `add_package` so the
 * MCP tool can report the exact list of files created or modified (and explicitly state when no
 * `app/src` files changed).
 */
export function snapshotProjectFiles(projectRoot: string): Map<string, string> {
  const out = new Map<string, string>()
  if (!projectRoot || !existsSync(projectRoot)) return out
  const walk = (absDir: string, relPrefix: string): void => {
    if (out.size >= SNAPSHOT_MAX_FILES) return
    let entries
    try {
      entries = readdirSync(absDir, { withFileTypes: true })
    } catch (_error) {
      return
    }
    for (const entry of entries) {
      if (out.size >= SNAPSHOT_MAX_FILES) return
      const name = entry.name
      if (entry.isDirectory()) {
        if (SNAPSHOT_SKIP_DIRS.has(name)) continue
        walk(join(absDir, name), relPrefix ? `${relPrefix}/${name}` : name)
        continue
      }
      if (!entry.isFile()) continue
      if (SNAPSHOT_SKIP_FILES.has(name)) continue
      const rel = relPrefix ? `${relPrefix}/${name}` : name
      const abs = join(absDir, name)
      try {
        const st = statSync(abs)
        if (st.size <= SNAPSHOT_HASH_MAX_BYTES) {
          const digest = createHash('sha1').update(readFileSync(abs)).digest('hex')
          out.set(rel, `${st.size}:${digest}`)
        } else {
          out.set(rel, `${st.size}:${Math.trunc(st.mtimeMs)}`)
        }
      } catch (_error) {
        // Ignore unreadable transient files.
      }
    }
  }
  walk(projectRoot, '')
  return out
}

/**
 * Format the exact list of files created/modified/removed by `add_package`, explicitly calling
 * out `(no app/src files modified)` when `app/src` exists and was untouched so callers never
 * re-read unchanged frontend files after installing a backend package.
 */
export function formatAddPackageFileChanges(
  before: ReadonlyMap<string, string>,
  after: ReadonlyMap<string, string>,
  projectRoot: string,
): string | null {
  const created: string[] = []
  const modified: string[] = []
  const removed: string[] = []
  for (const [rel, sig] of after) {
    const prev = before.get(rel)
    if (prev === undefined) created.push(rel)
    else if (prev !== sig) modified.push(rel)
  }
  for (const rel of before.keys()) {
    if (!after.has(rel)) removed.push(rel)
  }
  created.sort()
  modified.sort()
  removed.sort()

  const formatList = (items: readonly string[]): string => {
    const shown = items.slice(0, 12)
    return items.length > shown.length
      ? `${shown.join(', ')}, +${items.length - shown.length} more`
      : shown.join(', ')
  }

  const hasAppSrcDir = existsSync(join(projectRoot, 'app', 'src'))
  const hasProjectFiles =
    hasAppSrcDir ||
    existsSync(join(projectRoot, 'package.json')) ||
    existsSync(join(projectRoot, 'api', 'src')) ||
    existsSync(join(projectRoot, 'src'))
  const allChanged = [...created, ...modified, ...removed]
  if (allChanged.length === 0 && !hasProjectFiles) return null
  const touchedAppSrc = allChanged.some((rel) => rel.startsWith('app/src/'))
  const appSrcNote = hasAppSrcDir && !touchedAppSrc ? ' (no app/src files modified)' : ''

  const parts: string[] = []
  if (created.length > 0) parts.push(`created [${formatList(created)}]`)
  if (modified.length > 0) parts.push(`modified [${formatList(modified)}]`)
  if (removed.length > 0) parts.push(`removed [${formatList(removed)}]`)
  if (parts.length === 0) return `Files changed: none${appSrcNote}.`
  return `Files changed: ${parts.join('; ')}${appSrcNote}.`
}
