/**
 * Shared CSS policy analyzer for Molecule app workspaces.
 *
 * Enforces the ClassMap / UI kit stylesheet architecture across every `.css` file
 * in an app workspace (including `index.css`, `theme.css`, and nested directories)
 * without granting filename-based immunity (`index.css`, `theme.css`, `generated-*`,
 * or unverified `supplied-styles/`).
 *
 * Zero external dependencies: uses a self-contained recursive-descent CSS parser
 * that preserves exact 1-indexed line numbers across comments, strings, nested
 * `@media`/`@layer`/`@supports`/`@container`/`@scope` blocks, and native CSS nesting.
 *
 * @module
 */

/** A single CSS property declaration (`prop: value`). */
export interface CssDeclaration {
  prop: string
  value: string
  line: number
}

/** A parsed CSS style rule (`selector { ... }`). */
export interface CssStyleRule {
  kind: 'rule'
  selector: string
  line: number
  endLine: number
  declarations: CssDeclaration[]
  nestedRules: CssStyleRule[]
  nestedAtRules: CssAtRule[]
}

/** A parsed CSS at-rule (`@media ... { ... }`, `@import ...;`, `@utility ... { ... }`). */
export interface CssAtRule {
  kind: 'at-rule'
  name: string
  params: string
  line: number
  endLine: number
  hasBlock: boolean
  declarations: CssDeclaration[]
  children: CssNode[]
}

/** Top-level or nested CSS AST node. */
export type CssNode = CssStyleRule | CssAtRule

/** Single CSS file submitted to {@link analyzeAppCssPolicy}. */
export interface CssPolicyFileInput {
  /** Path relative to the app `src/` root using forward slashes (e.g. `index.css`, `pages/Home.css`). */
  relPath: string
  /** Display or absolute file path returned in diagnostics. */
  filePath: string
  /** Current stylesheet source text. */
  content: string
  /**
   * Optional baseline source text (for example from the initial scaffold commit or shipped
   * template baseline). Rules whose normalized signature already existed in `baselineContent`
   * are preserved as existing template-owned styling rather than flagged as newly authored.
   */
  baselineContent?: string
  /** Whether this file is in the active lint/check scope (defaults to `true`). */
  inScope?: boolean
}

/** Options for {@link analyzeAppCssPolicy}. */
export interface AnalyzeCssPolicyOptions {
  /** All `.css` files in the app `src/` directory (including `index.css` and `theme.css`). */
  files: CssPolicyFileInput[]
  /** Static HTML site workspaces skip the ClassMap CSS policy. */
  isStatic?: boolean
  /** Framework UI kit package name cited in actionable remediation messages. */
  uiKitPackage?: string
  /** Whether the workspace has verified visual-token generator provenance (`generatedVisualClassMap.ts`). */
  hasGeneratedVisualClassMap?: boolean
}

/** Structured diagnostic produced by {@link analyzeAppCssPolicy}. */
export interface CssPolicyDiagnostic {
  filePath: string
  relPath: string
  line: number
  code:
    'large-custom-stylesheet' | 'split-custom-stylesheets' | 'custom-selector' | 'hardcoded-color'
  message: string
}

/** Aggregate result of {@link analyzeAppCssPolicy}. */
export interface CssPolicyAnalysisResult {
  diagnostics: CssPolicyDiagnostic[]
  summary: {
    unauthorizedFiles: number
    unauthorizedRules: number
    unauthorizedLines: number
    hardcodedColorRules: number
  }
}

// ---------------------------------------------------------------------------
// Recursive-descent CSS parser (zero dependencies, exact line tracking)
// ---------------------------------------------------------------------------

interface ParserState {
  src: string
  pos: number
  line: number
  len: number
}

function advance(st: ParserState, count = 1): void {
  const end = Math.min(st.pos + count, st.len)
  while (st.pos < end) {
    if (st.src.charCodeAt(st.pos) === 10) st.line++
    st.pos++
  }
}

function skipWsAndComments(st: ParserState): void {
  while (st.pos < st.len) {
    const ch = st.src.charCodeAt(st.pos)
    if (ch === 32 || ch === 9 || ch === 10 || ch === 13 || ch === 12) {
      advance(st)
      continue
    }
    if (ch === 47 && st.pos + 1 < st.len && st.src.charCodeAt(st.pos + 1) === 42) {
      // /* ... */
      advance(st, 2)
      while (st.pos < st.len) {
        if (
          st.src.charCodeAt(st.pos) === 42 &&
          st.pos + 1 < st.len &&
          st.src.charCodeAt(st.pos + 1) === 47
        ) {
          advance(st, 2)
          break
        }
        advance(st)
      }
      continue
    }
    break
  }
}

function readQuotedString(st: ParserState): string {
  const quote = st.src[st.pos]!
  const start = st.pos
  advance(st)
  while (st.pos < st.len) {
    const ch = st.src[st.pos]!
    if (ch === '\\') {
      advance(st, 2)
      continue
    }
    advance(st)
    if (ch === quote) break
  }
  return st.src.slice(start, st.pos)
}

/**
 * Read a CSS prelude or declaration fragment up to one of the stop characters (`;`, `{`, `}`)
 * at paren/bracket depth 0, skipping comments cleanly while preserving exact line counts.
 */
function readUntilStop(st: ParserState): { text: string; stopChar: string } {
  let out = ''
  let parenDepth = 0
  let bracketDepth = 0
  while (st.pos < st.len) {
    const ch = st.src[st.pos]!
    if (ch === '/' && st.src[st.pos + 1] === '*') {
      advance(st, 2)
      while (st.pos < st.len) {
        if (st.src[st.pos] === '*' && st.src[st.pos + 1] === '/') {
          advance(st, 2)
          break
        }
        advance(st)
      }
      out += ' '
      continue
    }
    if (ch === '"' || ch === "'") {
      out += readQuotedString(st)
      continue
    }
    if (ch === '\\' && st.pos + 1 < st.len) {
      out += st.src.slice(st.pos, st.pos + 2)
      advance(st, 2)
      continue
    }
    if (ch === '(') {
      parenDepth++
      out += ch
      advance(st)
      continue
    }
    if (ch === ')' && parenDepth > 0) {
      parenDepth--
      out += ch
      advance(st)
      continue
    }
    if (ch === '[') {
      bracketDepth++
      out += ch
      advance(st)
      continue
    }
    if (ch === ']' && bracketDepth > 0) {
      bracketDepth--
      out += ch
      advance(st)
      continue
    }
    if (parenDepth === 0 && bracketDepth === 0 && (ch === ';' || ch === '{' || ch === '}')) {
      return { text: out, stopChar: ch }
    }
    out += ch
    advance(st)
  }
  return { text: out, stopChar: '' }
}

function splitDeclaration(raw: string, line: number): CssDeclaration | null {
  let parenDepth = 0
  let bracketDepth = 0
  let quote: string | null = null
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]!
    if (quote) {
      if (ch === '\\') {
        i++
        continue
      }
      if (ch === quote) quote = null
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      continue
    }
    if (ch === '(') parenDepth++
    else if (ch === ')' && parenDepth > 0) parenDepth--
    else if (ch === '[') bracketDepth++
    else if (ch === ']' && bracketDepth > 0) bracketDepth--
    else if (ch === ':' && parenDepth === 0 && bracketDepth === 0) {
      const prop = raw.slice(0, i).trim()
      const value = raw.slice(i + 1).trim()
      if (!prop) return null
      return { prop: prop.startsWith('--') ? prop : prop.toLowerCase(), value, line }
    }
  }
  return null
}

function parseBlockBody(
  st: ParserState,
  allowDeclarations: boolean,
): { nodes: CssNode[]; declarations: CssDeclaration[] } {
  const nodes: CssNode[] = []
  const declarations: CssDeclaration[] = []

  while (st.pos < st.len) {
    skipWsAndComments(st)
    if (st.pos >= st.len) break
    if (st.src[st.pos] === '}') {
      advance(st)
      break
    }
    const startLine = st.line
    if (st.src[st.pos] === '@') {
      const { text, stopChar } = readUntilStop(st)
      const trimmed = text.trim()
      const match = /^@([a-zA-Z_-][\w-]*)\s*([\s\S]*)$/.exec(trimmed)
      const name = match ? match[1]!.toLowerCase() : ''
      const params = match ? match[2]!.trim() : ''
      if (stopChar === '{') {
        advance(st)
        const declAllowed =
          name === 'theme' ||
          name === 'utility' ||
          name === 'font-face' ||
          name === 'page' ||
          name === 'property' ||
          allowDeclarations
        const body = parseBlockBody(st, declAllowed)
        nodes.push({
          kind: 'at-rule',
          name,
          params,
          line: startLine,
          endLine: st.line,
          hasBlock: true,
          declarations: body.declarations,
          children: body.nodes,
        })
      } else {
        if (stopChar === ';') advance(st)
        nodes.push({
          kind: 'at-rule',
          name,
          params,
          line: startLine,
          endLine: st.line,
          hasBlock: false,
          declarations: [],
          children: [],
        })
      }
      continue
    }

    const { text, stopChar } = readUntilStop(st)
    const trimmed = text.trim()
    if (stopChar === '{') {
      advance(st)
      const body = parseBlockBody(st, true)
      if (trimmed) {
        nodes.push({
          kind: 'rule',
          selector: trimmed,
          line: startLine,
          endLine: st.line,
          declarations: body.declarations,
          nestedRules: body.nodes.filter((n): n is CssStyleRule => n.kind === 'rule'),
          nestedAtRules: body.nodes.filter((n): n is CssAtRule => n.kind === 'at-rule'),
        })
      }
    } else {
      if (stopChar === ';') advance(st)
      if (allowDeclarations && trimmed) {
        const decl = splitDeclaration(trimmed, startLine)
        if (decl) declarations.push(decl)
      }
    }
  }
  return { nodes, declarations }
}

/** Parse a CSS stylesheet into a structured AST with exact 1-based line numbers. */
export function parseCssNodes(source: string): CssNode[] {
  const st: ParserState = { src: source, pos: 0, line: 1, len: source.length }
  return parseBlockBody(st, false).nodes
}

// ---------------------------------------------------------------------------
// Selector & color classification
// ---------------------------------------------------------------------------

const ROOT_MOUNT_IDS = new Set(['root', 'app', '__next', 'svelte'])

const ALLOWED_BASE_ATTRS = new Set([
  'type',
  'tabindex',
  'disabled',
  'hidden',
  'readonly',
  'required',
  'checked',
  'selected',
  'open',
  'dir',
  'lang',
  'role',
  'href',
  'src',
  'alt',
  'title',
  'colspan',
  'rowspan',
  'contenteditable',
  'draggable',
  'data-mol-mode',
  'data-theme',
  'data-reduced-motion',
])

const THEME_ROOT_TOKENS_RE =
  /^(?::root|:host|html|body|\.(?:dark|light)|\[data-mol-mode(?:=[^\]]+)?\]|\[data-theme(?:=[^\]]+)?\]|\[data-mode(?:=[^\]]+)?\]|\[data-color-scheme(?:=[^\]]+)?\]|\[data-contrast-grid(?:=[^\]]+)?\]|\s|>|\+|~)*$/i

const HARDCODED_COLOR_RE =
  /\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\s*\(\s*[\d.+-][^)]*\)|#[0-9a-fA-F]{3,8}\b/

const STATEMENT_AT_RULES = new Set([
  'charset',
  'namespace',
  'import',
  'plugin',
  'source',
  'custom-variant',
])

const SKIPPED_BLOCK_AT_RULES = new Set(['font-face', 'keyframes', '-webkit-keyframes', 'property'])

/** Split a comma-separated CSS selector list while ignoring commas inside `(...)` and `[...]`. */
function splitSelectorList(selector: string): string[] {
  const parts: string[] = []
  let depthParen = 0
  let depthBracket = 0
  let quote: string | null = null
  let start = 0
  for (let i = 0; i < selector.length; i++) {
    const ch = selector[i]!
    if (quote) {
      if (ch === '\\') {
        i++
        continue
      }
      if (ch === quote) quote = null
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      continue
    }
    if (ch === '(') depthParen++
    else if (ch === ')' && depthParen > 0) depthParen--
    else if (ch === '[') depthBracket++
    else if (ch === ']' && depthBracket > 0) depthBracket--
    else if (ch === ',' && depthParen === 0 && depthBracket === 0) {
      const part = selector.slice(start, i).trim()
      if (part) parts.push(part)
      start = i + 1
    }
  }
  const tail = selector.slice(start).trim()
  if (tail) parts.push(tail)
  return parts
}

function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

type SelectorKind = 'base-reset' | 'non-root-id' | 'unauthorized'

/**
 * Classify a single (non-comma) CSS selector.
 * Inspects nested functional pseudo-classes (`:is(...)`, `:where(...)`, `:not(...)`, `:has(...)`)
 * so custom class/attribute selectors cannot hide inside them.
 */
function classifySingleSelector(rawSelector: string, allowNestingAmpersand = false): SelectorKind {
  const sel = normalizeWhitespace(rawSelector)
  if (!sel) return 'base-reset'

  let result: SelectorKind = 'base-reset'
  let i = 0
  const len = sel.length

  while (i < len) {
    const ch = sel[i]!
    if (ch === '"' || ch === "'") {
      const q = ch
      i++
      while (i < len) {
        if (sel[i] === '\\') {
          i += 2
          continue
        }
        if (sel[i] === q) {
          i++
          break
        }
        i++
      }
      continue
    }
    if (ch === '\\') {
      i += 2
      continue
    }
    // Attribute selector [...]
    if (ch === '[') {
      const end = findClosingBracket(sel, i, '[', ']')
      const inner = sel.slice(i + 1, end).trim()
      const attrMatch = /^([a-zA-Z_-][\w-]*)/.exec(inner)
      const attrName = attrMatch ? attrMatch[1]!.toLowerCase() : ''
      if (attrName && !ALLOWED_BASE_ATTRS.has(attrName) && !attrName.startsWith('aria-')) {
        return 'unauthorized'
      }
      i = end + 1
      continue
    }
    // Functional pseudo-classes (:is, :where, :not, :has)
    if (ch === '(') {
      const end = findClosingBracket(sel, i, '(', ')')
      const before = sel.slice(0, i)
      const fnMatch = /:([a-zA-Z-]+)$/.exec(before)
      const fnName = fnMatch ? fnMatch[1]!.toLowerCase() : ''
      if (fnName === 'is' || fnName === 'where' || fnName === 'not' || fnName === 'has') {
        const inner = sel.slice(i + 1, end)
        for (const sub of splitSelectorList(inner)) {
          const subKind = classifySingleSelector(sub, allowNestingAmpersand)
          if (subKind === 'unauthorized') return 'unauthorized'
          if (subKind === 'non-root-id') result = 'non-root-id'
        }
      }
      i = end + 1
      continue
    }
    // Class selector .foo
    if (ch === '.') {
      const m = /^\.([a-zA-Z_-][\w-]*)/.exec(sel.slice(i))
      if (m) {
        const className = m[1]!
        if (className !== 'dark' && className !== 'light') {
          return 'unauthorized'
        }
        i += m[0].length
        continue
      }
    }
    // ID selector #foo
    if (ch === '#') {
      const m = /^#([a-zA-Z_-][\w-]*)/.exec(sel.slice(i))
      if (m) {
        const idName = m[1]!
        if (!ROOT_MOUNT_IDS.has(idName)) {
          result = 'non-root-id'
        }
        i += m[0].length
        continue
      }
    }
    // `&` nesting combinator outside `@utility`
    if (ch === '&' && !allowNestingAmpersand) {
      // Allowed only when parent rule itself is allowed; outer rule is checked separately.
    }
    i++
  }

  return result
}

function findClosingBracket(str: string, openIdx: number, openCh: string, closeCh: string): number {
  let depth = 0
  let quote: string | null = null
  for (let i = openIdx; i < str.length; i++) {
    const ch = str[i]!
    if (quote) {
      if (ch === '\\') {
        i++
        continue
      }
      if (ch === quote) quote = null
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      continue
    }
    if (ch === openCh) depth++
    else if (ch === closeCh) {
      depth--
      if (depth === 0) return i
    }
  }
  return str.length
}

function isThemeVariableScope(selector: string): boolean {
  const parts = splitSelectorList(selector)
  if (parts.length === 0) return false
  return parts.every((part) => THEME_ROOT_TOKENS_RE.test(normalizeWhitespace(part)))
}

/**
 * Strip comments, quoted strings, and balanced `var(...)` calls (including their fallback
 * argument, e.g. `var(--color-border-focus, #4070e0)`) before checking for raw RGB/hex colors.
 */
function stripSafeColorContexts(value: string): string {
  let out = ''
  let i = 0
  const len = value.length
  while (i < len) {
    const ch = value[i]!
    if (ch === '"' || ch === "'") {
      const q = ch
      i++
      while (i < len) {
        if (value[i] === '\\') {
          i += 2
          continue
        }
        if (value[i] === q) {
          i++
          break
        }
        i++
      }
      out += ' '
      continue
    }
    // Strip `url(...)` so SVG fragment refs like `url(#clip)` never look like hex colors.
    if (
      (ch === 'u' || ch === 'U') &&
      /^url\s*\(/i.test(value.slice(i)) &&
      (i === 0 || !/[a-zA-Z0-9_-]/.test(value[i - 1]!))
    ) {
      const openIdx = value.indexOf('(', i)
      const closeIdx = findClosingBracket(value, openIdx, '(', ')')
      if (closeIdx < len) {
        out += ' '
        i = closeIdx + 1
        continue
      }
    }
    // Strip balanced `var(...)` including its fallback argument so `var(--token, #4070e0)` is allowed.
    if (
      (ch === 'v' || ch === 'V') &&
      /^var\s*\(/i.test(value.slice(i)) &&
      (i === 0 || !/[a-zA-Z0-9_-]/.test(value[i - 1]!))
    ) {
      const openIdx = value.indexOf('(', i)
      const closeIdx = findClosingBracket(value, openIdx, '(', ')')
      if (closeIdx < len) {
        out += 'var()'
        i = closeIdx + 1
        continue
      }
    }
    out += ch
    i++
  }
  return out
}

/** Return the first raw RGB/hex/HSL color literal outside `var(...)`/`url(...)`, or `null`. */
export function findHardcodedCssColor(value: string): string | null {
  const cleaned = stripSafeColorContexts(value)
  const match = HARDCODED_COLOR_RE.exec(cleaned)
  return match ? match[0] : null
}

// ---------------------------------------------------------------------------
// Provenance helpers (supplied-styles + generated visual tokens + baseline)
// ---------------------------------------------------------------------------

function normalizeRelPath(rel: string): string {
  return rel.replace(/\\/g, '/').replace(/^\.\//, '')
}

function resolveCssImportPath(fromRelPath: string, specifier: string): string | null {
  if (!specifier.startsWith('./') && !specifier.startsWith('../')) return null
  const baseParts = normalizeRelPath(fromRelPath).split('/')
  baseParts.pop()
  for (const part of specifier.split('/')) {
    if (!part || part === '.') continue
    if (part === '..') {
      if (baseParts.length === 0) return null
      baseParts.pop()
    } else {
      baseParts.push(part)
    }
  }
  return baseParts.join('/')
}

function extractLocalCssImports(nodes: CssNode[], fromRelPath: string): string[] {
  const out: string[] = []
  for (const node of nodes) {
    if (node.kind !== 'at-rule' || node.name !== 'import') continue
    const m = /^(?:url\s*\(\s*)?(['"])([^'"]+)\1/.exec(node.params.trim())
    if (!m) continue
    const resolved = resolveCssImportPath(fromRelPath, m[2]!)
    if (resolved) out.push(resolved)
  }
  return out
}

/**
 * Determine which `supplied-styles/*` files have real scaffold provenance:
 * `index.css` must explicitly `@import './supplied-styles/entry.css'`, and any
 * secondary partial under `supplied-styles/` must be transitively `@import`ed
 * from `supplied-styles/entry.css`.
 */
function resolveVerifiedSuppliedStylePaths(
  filesByRel: ReadonlyMap<string, CssPolicyFileInput>,
  astByRel: ReadonlyMap<string, CssNode[]>,
): Set<string> {
  const verified = new Set<string>()
  const indexAst = astByRel.get('index.css')
  if (!indexAst) return verified
  const indexImports = extractLocalCssImports(indexAst, 'index.css')
  if (!indexImports.includes('supplied-styles/entry.css')) return verified

  const queue: string[] = ['supplied-styles/entry.css']
  while (queue.length > 0) {
    const current = queue.shift()!
    if (verified.has(current)) continue
    if (!current.startsWith('supplied-styles/')) continue
    verified.add(current)
    const ast = astByRel.get(current)
    if (!ast) continue
    for (const next of extractLocalCssImports(ast, current)) {
      if (next.startsWith('supplied-styles/') && filesByRel.has(next) && !verified.has(next)) {
        queue.push(next)
      }
    }
  }
  return verified
}

/**
 * Verify whether a stylesheet is a genuine generator-produced visual-tokens file:
 * requires `/* AUTO-GENERATED * /` header, generator provenance (`generatedVisualClassMap.ts`),
 * and every rule strictly matching `.fv[0-9a-f]{8}` with `@apply` directives only.
 */
function isVerifiedGeneratedVisualTokensFile(
  file: CssPolicyFileInput,
  ast: CssNode[],
  hasGeneratorProvenance: boolean,
): boolean {
  if (!hasGeneratorProvenance) return false
  if (!file.content.trimStart().startsWith('/* AUTO-GENERATED */')) return false
  let tokenRuleCount = 0
  const checkLayerChildren = (nodes: CssNode[]): boolean => {
    for (const node of nodes) {
      if (node.kind === 'at-rule') {
        if (node.name === 'layer' && node.params.trim() === 'components' && node.hasBlock) {
          if (!checkLayerChildren(node.children)) return false
          continue
        }
        return false
      }
      if (!/^\.fv[0-9a-f]{8}$/.test(normalizeWhitespace(node.selector))) return false
      if (node.declarations.length > 0 || node.nestedRules.length > 0) return false
      if (node.nestedAtRules.length === 0) return false
      if (!node.nestedAtRules.every((a) => a.name === 'apply' && !a.hasBlock)) return false
      tokenRuleCount++
    }
    return true
  }
  return checkLayerChildren(ast) && tokenRuleCount > 0
}

interface BaselineSignatures {
  selectorKeys: Set<string>
  declSigs: Set<string>
}

function collectBaselineSignatures(nodes: CssNode[]): BaselineSignatures {
  const selectorKeys = new Set<string>()
  const declSigs = new Set<string>()

  const visitNodes = (list: CssNode[], context: string[]): void => {
    for (const node of list) {
      if (node.kind === 'at-rule') {
        if (node.hasBlock) {
          const ctx = `@${node.name}${node.params ? ` ${normalizeWhitespace(node.params)}` : ''}`
          visitNodes(node.children, [...context, ctx])
        }
        continue
      }
      const ctxKey = context.join(' > ')
      const selKey = `${ctxKey}||${normalizeWhitespace(node.selector)}`
      selectorKeys.add(selKey)
      for (const decl of node.declarations) {
        declSigs.add(`${selKey}||${decl.prop}:${normalizeWhitespace(decl.value)}`)
      }
      if (node.nestedRules.length > 0 || node.nestedAtRules.length > 0) {
        const nextCtx = [...context, normalizeWhitespace(node.selector)]
        visitNodes(node.nestedRules, nextCtx)
        visitNodes(node.nestedAtRules, nextCtx)
      }
    }
  }

  visitNodes(nodes, [])
  return { selectorKeys, declSigs }
}

// ---------------------------------------------------------------------------
// Main analyzer
// ---------------------------------------------------------------------------

interface UnauthorizedSelectorHit {
  filePath: string
  relPath: string
  line: number
  endLine: number
  selector: string
  inUtility?: boolean
}

interface HardcodedColorHit {
  filePath: string
  relPath: string
  line: number
  prop: string
  color: string
}

/**
 * Analyze all app `.css` files against Molecule's ClassMap / UI kit stylesheet policy.
 *
 * Detects:
 * - Custom component/page class or data-attribute selectors in any `.css` file
 *   (separate files, split across multiple small files, smuggled into `index.css`
 *   or `theme.css`, renamed `generated-*.css` without generator provenance, or
 *   nested inside `@media`/`@layer`/`@supports`/parent rules).
 * - Hardcoded raw RGB/hex/HSL colors outside approved `:root`/dark-mode theme variable
 *   declarations (`theme.css` / `@theme`) and `@utility` effect definitions.
 *
 * Allows:
 * - `@import`, `@source`, `@plugin`, `@theme`, `@custom-variant`, `@utility`, `@font-face`, `@keyframes`
 * - Theme custom property declarations (`--*`) in `:root`, `[data-mol-mode=...]`, `[data-theme=...]`, `.dark`, `html`, `body`
 * - Standard element/universal/root/scrollbar base resets without hardcoded raw colors
 * - Verified `supplied-styles/` files imported from `index.css` via `./supplied-styles/entry.css`
 * - Verified `generated-visual-tokens.css` files with generator provenance
 * - Baseline-preserved rules from existing template-owned stylesheets (`baselineContent`)
 * - Static HTML site workspaces (`isStatic: true`)
 */
export function analyzeAppCssPolicy(options: AnalyzeCssPolicyOptions): CssPolicyAnalysisResult {
  if (options.isStatic) {
    return {
      diagnostics: [],
      summary: {
        unauthorizedFiles: 0,
        unauthorizedRules: 0,
        unauthorizedLines: 0,
        hardcodedColorRules: 0,
      },
    }
  }

  const uiKit = options.uiKitPackage ?? '@molecule/app-ui-react'
  const filesByRel = new Map<string, CssPolicyFileInput>()
  const astByRel = new Map<string, CssNode[]>()

  for (const rawFile of options.files) {
    const relPath = normalizeRelPath(rawFile.relPath)
    const file: CssPolicyFileInput = { ...rawFile, relPath }
    filesByRel.set(relPath, file)
    astByRel.set(relPath, parseCssNodes(file.content))
  }

  const verifiedSupplied = resolveVerifiedSuppliedStylePaths(filesByRel, astByRel)
  const indexContent = filesByRel.get('index.css')?.content ?? ''
  const hasGeneratorProvenance =
    Boolean(options.hasGeneratedVisualClassMap) ||
    /@source\s+['"][^'"]*generatedVisualClassMap\.ts['"]/.test(indexContent)

  const unauthorizedByFile = new Map<
    string,
    {
      file: CssPolicyFileInput
      hits: UnauthorizedSelectorHit[]
      lineSpan: number
      totalFileLines: number
    }
  >()
  const hardcodedColorByFile = new Map<
    string,
    { file: CssPolicyFileInput; hits: HardcodedColorHit[] }
  >()
  const nonRootIdHits: Array<{
    file: CssPolicyFileInput
    hit: UnauthorizedSelectorHit
    declCount: number
  }> = []
  const separateElementRuleHits: Array<{
    file: CssPolicyFileInput
    hit: UnauthorizedSelectorHit
  }> = []

  const recordUnauthorized = (
    file: CssPolicyFileInput,
    line: number,
    endLine: number,
    selector: string,
    inUtility = false,
  ): void => {
    let bucket = unauthorizedByFile.get(file.relPath)
    if (!bucket) {
      bucket = {
        file,
        hits: [],
        lineSpan: 0,
        totalFileLines: file.content.split('\n').length,
      }
      unauthorizedByFile.set(file.relPath, bucket)
    }
    bucket.hits.push({
      filePath: file.filePath,
      relPath: file.relPath,
      line,
      endLine,
      selector: normalizeWhitespace(selector),
      ...(inUtility ? { inUtility: true } : {}),
    })
    bucket.lineSpan += Math.max(1, endLine - line + 1)
  }

  const recordHardcodedColor = (
    file: CssPolicyFileInput,
    line: number,
    prop: string,
    color: string,
  ): void => {
    let bucket = hardcodedColorByFile.get(file.relPath)
    if (!bucket) {
      bucket = { file, hits: [] }
      hardcodedColorByFile.set(file.relPath, bucket)
    }
    bucket.hits.push({ filePath: file.filePath, relPath: file.relPath, line, prop, color })
  }

  for (const file of filesByRel.values()) {
    if (file.inScope === false) continue
    if (verifiedSupplied.has(file.relPath)) continue
    if (file.baselineContent !== undefined && file.baselineContent === file.content) continue

    const ast = astByRel.get(file.relPath) ?? []
    if (isVerifiedGeneratedVisualTokensFile(file, ast, hasGeneratorProvenance)) continue

    const baseline =
      file.baselineContent !== undefined
        ? collectBaselineSignatures(parseCssNodes(file.baselineContent))
        : null
    const isThemeFile = file.relPath === 'theme.css'
    const isIndexFile = file.relPath === 'index.css'

    const visit = (
      nodes: CssNode[],
      context: string[],
      inUtility: boolean,
      inThemeBlock: boolean,
      inResetLayer: boolean,
    ): void => {
      for (const node of nodes) {
        if (node.kind === 'at-rule') {
          if (!node.hasBlock || STATEMENT_AT_RULES.has(node.name)) continue
          if (SKIPPED_BLOCK_AT_RULES.has(node.name)) continue
          const ctxLabel = `@${node.name}${node.params ? ` ${normalizeWhitespace(node.params)}` : ''}`
          const nextCtx = [...context, ctxLabel]
          if (node.name === 'theme') {
            // @theme allows --* custom property declarations (including palette colors).
            // Check any nested rules so custom component selectors cannot hide inside @theme.
            visit(node.children, nextCtx, inUtility, true, inResetLayer)
            continue
          }
          if (node.name === 'utility') {
            // @utility <name> { ... } is the supported typed-utility mechanism.
            // Direct declarations (including radial glow / dot-grid rgba effects) are allowed,
            // while nested custom `.class`, `[data-...]`, or `#id` rules inside @utility are rejected.
            visit(node.children, nextCtx, true, inThemeBlock, inResetLayer)
            continue
          }
          const nextResetLayer =
            inResetLayer ||
            (node.name === 'layer' && /^(?:base|molecule-reset)\b/i.test(node.params.trim()))
          // @media, @supports, @layer, @container, @scope: recurse into children.
          visit(node.children, nextCtx, inUtility, inThemeBlock, nextResetLayer)
          continue
        }

        const ctxKey = context.join(' > ')
        const normSel = normalizeWhitespace(node.selector)
        const selKey = `${ctxKey}||${normSel}`
        const isBaselineSelector = Boolean(baseline?.selectorKeys.has(selKey))

        const newDeclarations = baseline
          ? node.declarations.filter(
              (d) => !baseline.declSigs.has(`${selKey}||${d.prop}:${normalizeWhitespace(d.value)}`),
            )
          : node.declarations

        // Check nested rules/at-rules even when outer rule is baseline or allowed.
        const nextCtx = [...context, normSel]

        // Pure theme custom-property block (e.g. `:root { --color-primary: #1565c0; }`,
        // `[data-mol-mode='dark'] { color-scheme: dark; --color-primary: #42a5f5; }`)
        const isPureCustomProps =
          node.declarations.length > 0 &&
          node.declarations.every((d) => d.prop.startsWith('--') || d.prop === 'color-scheme') &&
          node.nestedRules.length === 0 &&
          node.nestedAtRules.length === 0

        if (isPureCustomProps && isThemeVariableScope(normSel)) {
          // Theme variables with raw hex/rgb colors are approved in theme.css (and index.css).
          if (!isThemeFile && !isIndexFile && !inThemeBlock) {
            for (const decl of newDeclarations) {
              const color = findHardcodedCssColor(decl.value)
              if (color) recordHardcodedColor(file, decl.line, decl.prop, color)
            }
          }
          continue
        }

        // Classify each comma-separated selector.
        const parts = splitSelectorList(normSel)
        let worstKind: SelectorKind = 'base-reset'
        for (const part of parts) {
          const kind = classifySingleSelector(part, inUtility)
          if (kind === 'unauthorized') {
            worstKind = 'unauthorized'
            break
          }
          if (kind === 'non-root-id') worstKind = 'non-root-id'
        }

        const isUnauthorizedInsideUtility =
          inUtility && (worstKind === 'unauthorized' || worstKind === 'non-root-id')

        if (!isBaselineSelector) {
          if (worstKind === 'unauthorized' || isUnauthorizedInsideUtility) {
            recordUnauthorized(file, node.line, node.endLine, normSel, inUtility)
          } else if (worstKind === 'non-root-id') {
            nonRootIdHits.push({
              file,
              hit: {
                filePath: file.filePath,
                relPath: file.relPath,
                line: node.line,
                endLine: node.endLine,
                selector: normSel,
              },
              declCount: node.declarations.length,
            })
          } else if (
            !isIndexFile &&
            !isThemeFile &&
            !inResetLayer &&
            !inUtility &&
            node.declarations.length > 0
          ) {
            separateElementRuleHits.push({
              file,
              hit: {
                filePath: file.filePath,
                relPath: file.relPath,
                line: node.line,
                endLine: node.endLine,
                selector: normSel,
              },
            })
          }
        }

        // Check declarations for hardcoded raw RGB/hex/HSL colors (skip only legitimate
        // `@utility` rules; unauthorized nested rules inside `@utility` are still checked).
        if (!inUtility || isUnauthorizedInsideUtility) {
          for (const decl of newDeclarations) {
            if (decl.prop.startsWith('--') && (isThemeFile || isIndexFile || inThemeBlock)) {
              if (isThemeVariableScope(normSel) || inThemeBlock) continue
            }
            const color = findHardcodedCssColor(decl.value)
            if (color) {
              recordHardcodedColor(file, decl.line, decl.prop, color)
            }
          }
        }

        if (node.nestedRules.length > 0) {
          visit(node.nestedRules, nextCtx, inUtility, inThemeBlock, inResetLayer)
        }
        if (node.nestedAtRules.length > 0) {
          visit(node.nestedAtRules, nextCtx, inUtility, inThemeBlock, inResetLayer)
        }
      }
    }

    visit(ast, [], false, false, false)
  }

  // Escalate non-root `#id` selectors when used across >= 2 rules or > 10 declarations
  // (prevents bypassing the class-selector check with IDs while preserving minimal single-ID layout rules).
  const totalNonRootIdDecls = nonRootIdHits.reduce((acc, item) => acc + item.declCount, 0)
  if (nonRootIdHits.length >= 2 || totalNonRootIdDecls > 10) {
    for (const item of nonRootIdHits) {
      recordUnauthorized(item.file, item.hit.line, item.hit.endLine, item.hit.selector)
    }
  }

  // Escalate separate custom `.css` files (outside index.css/theme.css/@layer base)
  // that author >= 2 element-only rules to prevent bypassing class-selector checks with tag rules.
  if (separateElementRuleHits.length >= 2) {
    for (const item of separateElementRuleHits) {
      recordUnauthorized(item.file, item.hit.line, item.hit.endLine, item.hit.selector)
    }
  }

  // Build crisp, bounded, actionable diagnostics (zero em-dashes).
  const diagnostics: CssPolicyDiagnostic[] = []
  const unauthorizedBuckets = [...unauthorizedByFile.values()]
  const totalUnauthorizedRules = unauthorizedBuckets.reduce((acc, b) => acc + b.hits.length, 0)
  const totalUnauthorizedLines = unauthorizedBuckets.reduce((acc, b) => acc + b.lineSpan, 0)
  const hardcodedBuckets = [...hardcodedColorByFile.values()]
  const totalHardcodedColorRules = hardcodedBuckets.reduce((acc, b) => acc + b.hits.length, 0)

  // 1. Multi-file split bypass aggregate diagnostic (e.g. 6 small stylesheets).
  if (unauthorizedBuckets.length >= 2) {
    const firstBucket = unauthorizedBuckets[0]!
    const firstHit = firstBucket.hits[0]!
    const sampleList = unauthorizedBuckets
      .slice(0, 4)
      .map((b) => `${b.file.relPath}:${b.hits[0]!.line} (${b.hits[0]!.selector})`)
      .join(', ')
    const extraFiles =
      unauthorizedBuckets.length > 4 ? `, +${unauthorizedBuckets.length - 4} more file(s)` : ''
    diagnostics.push({
      filePath: firstBucket.file.filePath,
      relPath: firstBucket.file.relPath,
      line: firstHit.line,
      code: 'split-custom-stylesheets',
      message: `Custom component/page CSS is split across ${unauthorizedBuckets.length} stylesheets (${totalUnauthorizedRules} custom rule(s), ${totalUnauthorizedLines} line(s): ${sampleList}${extraFiles}): style components with ${uiKit} and getClassMap(), keep palette tokens in theme.css, or declare reusable effects via @utility in index.css + src/app-styles.d.ts AppStyles + cm.appStyle().`,
    })
  }

  // 2. Per-file selector / large-stylesheet diagnostics (capped to 5 representative files).
  const maxPerFileDiagnostics = 5
  for (const bucket of unauthorizedBuckets.slice(0, maxPerFileDiagnostics)) {
    const first = bucket.hits[0]!
    const extraCount = bucket.hits.length - 1
    const extraSuffix = extraCount > 0 ? ` (+${extraCount} more custom rule(s))` : ''
    const isEntryOrTheme =
      bucket.file.relPath === 'index.css' || bucket.file.relPath === 'theme.css'

    if (!isEntryOrTheme && bucket.totalFileLines > 150) {
      diagnostics.push({
        filePath: bucket.file.filePath,
        relPath: bucket.file.relPath,
        line: 1,
        code: 'large-custom-stylesheet',
        message: `Large custom stylesheet (${bucket.totalFileLines} lines) bypasses ClassMap/UI kit (${bucket.hits.length} custom rule(s), first '${first.selector}' at line ${first.line}): use ${uiKit} components and getClassMap() tokens, keep palette variables in theme.css, or declare reusable effects via @utility in index.css + AppStyles + cm.appStyle().`,
      })
    } else if (first.inUtility) {
      diagnostics.push({
        filePath: bucket.file.filePath,
        relPath: bucket.file.relPath,
        line: first.line,
        code: 'custom-selector',
        message: `${bucket.file.relPath}:${first.line} defines unsupported nested selector '${first.selector}' inside @utility${extraSuffix}: @utility blocks only allow flat CSS declarations (or simple element child combinators like '& > a:first-child'), never nested .class, [data-...], or #id selectors. Fix in one edit: move styles into a flat '@utility my-effect { property: value; }' in index.css, add "'my-effect': true" to 'interface AppStyles' in src/app-styles.d.ts, and consume via cm.appStyle('my-effect') (or style components directly with ${uiKit} and getClassMap()).`,
      })
    } else if (isEntryOrTheme) {
      diagnostics.push({
        filePath: bucket.file.filePath,
        relPath: bucket.file.relPath,
        line: first.line,
        code: 'custom-selector',
        message: `${bucket.file.relPath}:${first.line} defines unsupported custom component selector '${first.selector}'${extraSuffix}: custom .class, [data-...], element, and nested selectors (e.g. '& [data-...]') are disallowed in ${bucket.file.relPath}. Fix in one edit: style components with ${uiKit} and getClassMap(), keep palette variables (--color-*, --mol-color-*) in theme.css, or for reusable effects declare flat '@utility my-effect { property: value; }' in index.css + "'my-effect': true" in src/app-styles.d.ts (AppStyles) + cm.appStyle().`,
      })
    } else {
      diagnostics.push({
        filePath: bucket.file.filePath,
        relPath: bucket.file.relPath,
        line: first.line,
        code: 'custom-selector',
        message: `Custom page/component stylesheet defines bespoke CSS classes outside theme.css ('${first.selector}'${extraSuffix}): delete custom page/component CSS rules and style with ${uiKit} components and getClassMap() tokens, keep palette variables in theme.css, or declare flat '@utility my-effect { property: value; }' in index.css + src/app-styles.d.ts AppStyles + cm.appStyle().`,
      })
    }
  }

  // 3. Per-file hardcoded raw color diagnostics (capped to 5 representative files).
  for (const bucket of hardcodedBuckets.slice(0, maxPerFileDiagnostics)) {
    const first = bucket.hits[0]!
    const extraCount = bucket.hits.length - 1
    const extraSuffix = extraCount > 0 ? ` (+${extraCount} more hardcoded color(s))` : ''
    diagnostics.push({
      filePath: bucket.file.filePath,
      relPath: bucket.file.relPath,
      line: first.line,
      code: 'hardcoded-color',
      message: `Custom stylesheet hardcodes raw RGB/hex color '${first.color}' on '${first.prop}'${extraSuffix} that breaks dark mode: style with ${uiKit} components, getClassMap(), or CSS variables in theme.css.`,
    })
  }

  return {
    diagnostics,
    summary: {
      unauthorizedFiles: unauthorizedBuckets.length,
      unauthorizedRules: totalUnauthorizedRules,
      unauthorizedLines: totalUnauthorizedLines,
      hardcodedColorRules: totalHardcodedColorRules,
    },
  }
}
