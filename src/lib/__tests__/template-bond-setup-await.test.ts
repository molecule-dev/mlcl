/**
 * A flagship template's API bond setup awaits every setup it calls.
 *
 * A setup helper may bond its provider only after its own `await` (33 of the shared
 * package's setups do), so a bare call lets `setupBonds()` resolve before that provider
 * exists: `hasProvider()` then answers false right after the boot, a migration or seed
 * step that needs the provider runs without it, and a failing setup rejects outside the
 * boot path instead of failing the boot at its own line. The generator awaits every call
 * it writes for a scaffold (`injector.test.ts`); a flagship is copied as it stands, so its
 * own file has to hold the rule.
 *
 * Every call is awaited, a synchronous setup's too: a later release may load one of them
 * lazily (`setupAiOpenai` went that way), and a call that was safe beside it must not turn
 * into a race when it does.
 *
 * The app's `setupProviders()` is not covered: the generator writes the app's setups as
 * synchronous functions (`setupX(): void`), and the flagship app files already await the
 * lazily loaded ones (`setupAppAnalytics`, and six others).
 *
 * @module
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

import ts from 'typescript'
import { describe, expect, it } from 'vitest'

const APPS = join(import.meta.dirname, '..', '..', '..', 'templates', 'apps')

const bondFiles = readdirSync(APPS)
  .map((slug) => join(APPS, slug, 'api', 'src', 'bonds', 'index.ts'))
  .filter((file) => statSync(file, { throwIfNoEntry: false })?.isFile() === true)

/** How `api/src` outside `bonds/` and the tests calls `setupBonds`: awaited, or handed over as a value. */
function bareSetupBondsCalls(slug: string): number {
  const walk = (dir: string, out: string[] = []): string[] => {
    for (const entry of readdirSync(dir)) {
      if (['node_modules', 'dist', '__tests__', 'bonds'].includes(entry)) continue
      const path = join(dir, entry)
      if (statSync(path).isDirectory()) walk(path, out)
      else if (/\.[cm]?[jt]s$/.test(entry) && !entry.endsWith('.d.ts')) out.push(path)
    }
    return out
  }
  let bare = 0
  for (const file of walk(join(APPS, slug, 'api', 'src'))) {
    const source = ts.createSourceFile(
      file,
      readFileSync(file, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
    )
    const visit = (node: ts.Node): void => {
      if (
        ts.isCallExpression(node) &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === 'setupBonds' &&
        !ts.isAwaitExpression(node.parent)
      ) {
        bare++
      }
      ts.forEachChild(node, visit)
    }
    visit(source)
  }
  return bare
}

describe('flagship templates — the API bond setup awaits its setups', () => {
  it('found the templates', () => {
    expect(bondFiles.length).toBeGreaterThan(100)
  })

  it('every setup call in the bond file is awaited', () => {
    const offenders: string[] = []
    for (const file of bondFiles) {
      const source = ts.createSourceFile(
        file,
        readFileSync(file, 'utf8'),
        ts.ScriptTarget.Latest,
        true,
      )
      const visit = (node: ts.Node): void => {
        const awaited = ts.isExpressionStatement(node) && ts.isAwaitExpression(node.expression)
        const expression = awaited
          ? (node as ts.ExpressionStatement).expression.expression
          : ts.isExpressionStatement(node)
            ? (node as ts.ExpressionStatement).expression
            : undefined
        if (
          expression &&
          ts.isCallExpression(expression) &&
          ts.isIdentifier(expression.expression) &&
          /^setup[A-Z]/.test(expression.expression.text) &&
          !awaited
        ) {
          const { line } = source.getLineAndCharacterOfPosition(expression.getStart(source))
          offenders.push(
            `${relative(APPS, file)}:${line + 1}: ${expression.getText(source)} is not awaited`,
          )
        }
        ts.forEachChild(node, visit)
      }
      visit(source)
    }
    expect(offenders).toEqual([])
  })

  it('setupBonds is async, and nothing calls it without awaiting it', () => {
    // The server factory awaits the setups it is handed; a direct call awaits too.
    const offenders: string[] = []
    for (const file of bondFiles) {
      const slug = relative(APPS, file).split('/')[0]
      const source = ts.createSourceFile(
        file,
        readFileSync(file, 'utf8'),
        ts.ScriptTarget.Latest,
        true,
      )
      const setup = source.statements.find(
        (node): node is ts.FunctionDeclaration =>
          ts.isFunctionDeclaration(node) && node.name?.text === 'setupBonds',
      )
      if (!setup?.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.AsyncKeyword)) {
        offenders.push(`${slug}: setupBonds is not async`)
      }
      if (bareSetupBondsCalls(slug) > 0)
        offenders.push(`${slug}: setupBonds() is called without await`)
    }
    expect(offenders).toEqual([])
  })
})
