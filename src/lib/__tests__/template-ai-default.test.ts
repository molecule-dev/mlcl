/**
 * A flagship template's chat provider is a one-line swap: `mlcl add
 * @molecule/api-ai-<vendor>` rewrites the bond, and nothing else changes. That
 * only holds if the template's own code never names a vendor. A handler that
 * asks for `getProviderByName('anthropic')`, a hard-coded Claude model id or an
 * `ANTHROPIC_API_KEY` check keeps working right up to the swap and then fails
 * silently: the named provider is gone, so the feature reports "unbonded" on a
 * project that has a perfectly good provider bonded.
 *
 * This guard fails on any of that in the request path of every template under
 * templates/apps. The bond files are exempt: naming the vendor is their job.
 * Code that calls `getProvider()` gets whichever provider is bonded, and a
 * call that names no model gets the bond's default model.
 *
 * `VENDOR_AWARE_FILES` lists the only files allowed to name a vendor, each with
 * the reason. Keep it short.
 *
 * A template's boot has to agree with its own metadata too, so two more rules
 * hold for every template that bonds the default vendor: the key is resolved
 * before the bonds, and a template that calls the key optional bonds no chat
 * provider without one.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

import ts from 'typescript'
import { describe, expect, it } from 'vitest'

const APPS = join(import.meta.dirname, '..', '..', '..', 'templates', 'apps')

/**
 * Files whose product is offering several vendors side by side. The playground
 * is a model comparison tool: a user picks a vendor per agent, so the handler
 * has to name them. Its default is the bonded provider like every other
 * template.
 */
const VENDOR_AWARE_FILES = new Set([
  'ai-agent-playground/api/src/handlers/agents.ts',
  'ai-agent-playground/api/src/handlers/api-credentials.ts',
])

/** Templates that bond a second, optional chat vendor on top of the default. */
const MULTI_VENDOR_TEMPLATES = new Set(['ai-agent-playground'])

const SKIP_DIR = new Set(['bonds', '__tests__', 'fixtures', 'node_modules', 'dist'])

/** Every source file under a template's `api/src`, outside the skipped folders. */
function requestPathFiles(slug: string): string[] {
  const out: string[] = []
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir)) {
      if (SKIP_DIR.has(entry)) continue
      const path = join(dir, entry)
      if (statSync(path).isDirectory()) walk(path)
      else if (/\.[cm]?[jt]sx?$/.test(entry)) out.push(path)
    }
  }
  walk(join(APPS, slug, 'api', 'src'))
  return out
}

const templates = readdirSync(APPS).filter(
  (slug) =>
    statSync(join(APPS, slug, 'api', 'src', 'bonds', 'index.ts'), {
      throwIfNoEntry: false,
    })?.isFile() === true,
)

type Env = Record<string, { required?: boolean }>

/** A template's bond setup without its comments, which may name what the code does not use. */
function setupSource(slug: string): string {
  return readFileSync(join(APPS, slug, 'api', 'src', 'bonds', 'index.ts'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
}

/** Whether every `setupAiOpenai()` in a bond setup runs under a test of the key. */
function everyChatSetupTestsTheKey(source: string): boolean {
  const file = ts.createSourceFile('index.ts', source, ts.ScriptTarget.Latest, true)
  let every = true
  const visit = (node: ts.Node): void => {
    const call = ts.isCallExpression(node) && node.expression
    if (call && ts.isIdentifier(call) && call.text === 'setupAiOpenai') {
      // Up to the statement that holds the call, then to the `if` that holds that statement.
      let statement: ts.Node = node
      while (statement.parent && !ts.isStatement(statement)) statement = statement.parent
      const holder = statement.parent
      const condition = ts.isIfStatement(holder)
        ? holder.expression
        : ts.isBlock(holder) && ts.isIfStatement(holder.parent)
          ? holder.parent.expression
          : undefined
      if (!condition || !condition.getText(file).includes('OPENAI_API_KEY')) every = false
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return every
}

describe('flagship templates — the chat provider is a one-line swap', () => {
  it('found the templates', () => {
    expect(templates.length).toBeGreaterThan(10)
  })

  it('no request-path code names a vendor or looks a provider up by name', () => {
    const offenders: string[] = []
    for (const slug of templates) {
      for (const file of requestPathFiles(slug)) {
        const path = relative(APPS, file)
        if (VENDOR_AWARE_FILES.has(path)) continue
        const source = readFileSync(file, 'utf8')
        if (/getProviderByName\s*\(\s*['"`]/.test(source)) {
          offenders.push(`${path}: looks a provider up by name; use getProvider()`)
        }
        if (/anthropic|claude-/i.test(source)) {
          offenders.push(`${path}: names Anthropic; say "the bonded provider"`)
        }
        if (/ANTHROPIC_API_KEY/.test(source)) {
          offenders.push(`${path}: reads Anthropic's key; the bond brings the key`)
        }
      }
    }
    expect(offenders).toEqual([])
  })

  it('every template but the multi-vendor ones bonds exactly one chat vendor', () => {
    const offenders: string[] = []
    for (const slug of templates) {
      const exempt = MULTI_VENDOR_TEMPLATES.has(slug)
      const pkg = JSON.parse(readFileSync(join(APPS, slug, 'api', 'package.json'), 'utf8')) as {
        dependencies?: Record<string, string>
      }
      const anthropic = Object.keys(pkg.dependencies ?? {}).filter((name) =>
        name.startsWith('@molecule/api-ai-anthropic'),
      )
      const locales = Object.keys(pkg.dependencies ?? {}).filter((name) =>
        name.startsWith('@molecule/api-locales-ai-anthropic'),
      )
      if (exempt) continue
      if (anthropic.length || locales.length) {
        offenders.push(`${slug}: depends on ${[...anthropic, ...locales].join(', ')}`)
      }
    }
    expect(offenders).toEqual([])
  })

  it('names each package once, in a template and in the catalog', () => {
    // A vendor swap rewrites a package name. Where the template already had
    // the new one, that left the name twice.
    const registry = JSON.parse(readFileSync(join(APPS, 'registry.json'), 'utf8')) as {
      templates: Record<string, { packages?: string[] }>
    }
    const offenders: string[] = []
    for (const slug of templates) {
      const own = JSON.parse(readFileSync(join(APPS, slug, 'template.json'), 'utf8')) as {
        packages?: string[]
      }
      const sources: Array<[string, string[] | undefined]> = [
        ['template.json', own.packages],
        ['apps/registry.json', registry.templates[slug]?.packages],
      ]
      for (const [where, packages] of sources) {
        const seen = new Set<string>()
        for (const name of packages ?? []) {
          if (seen.has(name)) offenders.push(`${slug} (${where}): ${name} is listed twice`)
          seen.add(name)
        }
      }
    }
    expect(offenders).toEqual([])
  })

  it("a template's metadata never asks for Anthropic's key as a requirement", () => {
    const registry = JSON.parse(readFileSync(join(APPS, 'registry.json'), 'utf8')) as {
      templates: Record<string, { env?: Env }>
    }
    const offenders: string[] = []
    for (const slug of templates) {
      const own = JSON.parse(readFileSync(join(APPS, slug, 'template.json'), 'utf8')) as {
        env?: Env
      }
      const sources: Array<[string, Env | undefined]> = [
        ['template.json', own.env],
        ['apps/registry.json', registry.templates[slug]?.env],
      ]
      for (const [where, env] of sources) {
        if (env?.ANTHROPIC_API_KEY?.required === true) {
          offenders.push(`${slug} (${where}): ANTHROPIC_API_KEY is required`)
        }
      }
    }
    expect(offenders).toEqual([])
  })

  it("resolves the default vendor's key before it bonds anything", () => {
    // The list decides which keys the secrets provider copies into the
    // environment. A key left out leaves the bond without it.
    const offenders: string[] = []
    for (const slug of templates) {
      const source = setupSource(slug)
      if (!source.includes('setupAiOpenai()')) continue
      const resolved = source.match(/resolveAll\(\[([^\]]*)\]/)?.[1] ?? ''
      if (!/['"]OPENAI_API_KEY['"]/.test(resolved)) {
        offenders.push(`${slug}: bonds OpenAI chat but does not resolve OPENAI_API_KEY`)
      }
    }
    expect(offenders).toEqual([])
  })

  it('bonds no chat provider without a key the template calls optional', () => {
    // Building the provider without a key throws, and one bonded without it
    // fails every call instead of handing over to the template's fallback.
    const offenders: string[] = []
    for (const slug of templates) {
      const source = setupSource(slug)
      if (!source.includes('setupAiOpenai()')) continue
      const { env } = JSON.parse(readFileSync(join(APPS, slug, 'template.json'), 'utf8')) as {
        env?: Env
      }
      if (env?.OPENAI_API_KEY?.required !== false) continue
      if (!everyChatSetupTestsTheKey(source)) {
        offenders.push(
          `${slug}: OPENAI_API_KEY is optional, but setupAiOpenai() runs without testing it`,
        )
      }
    }
    expect(offenders).toEqual([])
  })
})
