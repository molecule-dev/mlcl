/**
 * The feature routers of a resource's editable Express router: the exported `<feature>Router`
 * blocks (`oauthRouter`, `emailsRouter`, `twoFactorRouter`, `paymentsRouter`) that the generated
 * App router mounts only when the stack has that feature.
 *
 * A custom scaffold writes a feature router's code only with its feature, as the mounts already
 * did. In the r18 scaffold eval (2026-11-24) every stack without them still carried all four in
 * `handlers/auth.ts` as exported, unmounted code, and Codex rewrote the file to delete them in one
 * of five runs. A later inject that brings the feature (an email transport added with `mlcl add`)
 * appends its block to the project's file, which the project owns and may have edited.
 *
 * A block is the router's declaration, every statement that names it, and each module-scope
 * constant only those statements use (two-factor's own rate limit). The comment above a statement
 * goes with it.
 *
 * @module
 */

import { ts } from 'ts-morph'

/**
 * The exported name of a feature's router: `two-factor` → `twoFactorRouter`.
 *
 * @param feature - The feature name, as resource routes mark it (`optional`).
 * @returns The router's exported name.
 */
export function featureRouterName(feature: string): string {
  return `${feature.replace(/-(\w)/g, (_match: string, ch: string) => ch.toUpperCase())}Router`
}

/** The identifiers a node reads, its own declared names left out. */
function referencedNames(node: ts.Node): Set<string> {
  const names = new Set<string>()
  const visit = (child: ts.Node): void => {
    if (ts.isIdentifier(child)) {
      const parent = child.parent
      const declares =
        (ts.isVariableDeclaration(parent) && parent.name === child) ||
        (ts.isPropertyAccessExpression(parent) && parent.name === child) ||
        (ts.isPropertyAssignment(parent) && parent.name === child)
      if (!declares) names.add(child.text)
    }
    ts.forEachChild(child, visit)
  }
  visit(node)
  return names
}

/** The names a top-level statement declares. */
function declaredNames(statement: ts.Statement): string[] {
  if (ts.isFunctionDeclaration(statement) && statement.name) return [statement.name.text]
  if (!ts.isVariableStatement(statement)) return []
  return statement.declarationList.declarations.flatMap((declaration) =>
    ts.isIdentifier(declaration.name) ? [declaration.name.text] : [],
  )
}

/**
 * The top-level statements of each feature router's block, by feature.
 *
 * @param file - The parsed router source.
 * @param features - The features the resource's routes mark (`optional`).
 * @returns The statement indexes of each feature present in the source.
 */
function featureBlocks(file: ts.SourceFile, features: readonly string[]): Map<string, Set<number>> {
  const statements = [...file.statements]
  const declared = statements.map(declaredNames)
  const reads = statements.map(referencedNames)
  const blocks = new Map<string, Set<number>>()
  for (const feature of features) {
    const router = featureRouterName(feature)
    const own = new Set<number>()
    statements.forEach((_statement, index) => {
      if (declared[index]!.includes(router) || reads[index]!.has(router)) own.add(index)
    })
    if (own.size === 0) continue
    // A module-scope constant only this block reads goes with it.
    for (let grown = true; grown;) {
      grown = false
      statements.forEach((_statement, index) => {
        if (own.has(index) || declared[index]!.length === 0) return
        const readers = statements
          .map((_other, other) => other)
          .filter(
            (other) => other !== index && declared[index]!.some((name) => reads[other]!.has(name)),
          )
        if (readers.length > 0 && readers.every((other) => own.has(other))) {
          own.add(index)
          grown = true
        }
      })
    }
    blocks.set(feature, own)
  }
  return blocks
}

/**
 * Property assignments marked with a leading `// optional: <feature>` comment
 * inside a resource's scaffold router (e.g. `favoritedBy` on `GET /articles`
 * when `@molecule/api-resource-reaction` is absent). Returned as character spans
 * `[start, end)` to delete when that feature is disabled.
 */
function optionalPropertyDrops(
  file: ts.SourceFile,
  source: string,
  features: readonly string[],
  enabled: ReadonlySet<string>,
): Array<{ start: number; end: number; node: ts.PropertyAssignment }> {
  const featureSet = new Set(features)
  const drops: Array<{ start: number; end: number; node: ts.PropertyAssignment }> = []
  const visit = (node: ts.Node): void => {
    if (ts.isPropertyAssignment(node)) {
      const leading = source.slice(node.getFullStart(), node.getStart(file))
      const match = /\/\/\s*optional:\s*([a-z0-9-]+)\b/i.exec(leading)
      const feature = match?.[1]
      if (feature && featureSet.has(feature) && !enabled.has(feature)) {
        let end = node.getEnd()
        if (source[end] === ',') end += 1
        drops.push({ start: node.getFullStart(), end, node })
        return
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return drops
}

/**
 * A resource router's source with only the feature routers (and optional
 * `// optional: <feature>` properties) the stack has.
 *
 * @param source - The resource's editable router source (registry `expressRouter`).
 * @param features - The features its routes mark (`optional`).
 * @param enabled - The features the stack has.
 * @returns The source without the blocks of the features it lacks.
 */
export function routerWithFeatures(
  source: string,
  features: readonly string[],
  enabled: ReadonlySet<string>,
): string {
  const file = ts.createSourceFile('router.ts', source, ts.ScriptTarget.Latest, true)
  const drop = new Set<number>()
  for (const [feature, block] of featureBlocks(file, features))
    if (!enabled.has(feature)) for (const index of block) drop.add(index)
  const propDrops = optionalPropertyDrops(file, source, features, enabled).filter((d) => {
    // Ignore properties already inside a dropped top-level statement.
    return !file.statements.some(
      (stmt, idx) => drop.has(idx) && d.start >= stmt.getFullStart() && d.end <= stmt.getEnd(),
    )
  })
  if (drop.size === 0 && propDrops.length === 0) return source
  const droppedPropNodes = new Set<ts.Node>(propDrops.map((d) => d.node))
  // Identifiers still referenced by kept non-import statements: named imports
  // used only by stripped feature blocks are pruned so `noUnusedLocals` stays clean.
  const keptRefs = new Set<string>()
  const collectKeptRefs = (node: ts.Node): void => {
    if (droppedPropNodes.has(node)) return
    if (ts.isIdentifier(node)) {
      const parent = node.parent
      const declares =
        (ts.isVariableDeclaration(parent) && parent.name === node) ||
        (ts.isPropertyAccessExpression(parent) && parent.name === node) ||
        (ts.isPropertyAssignment(parent) && parent.name === node)
      if (!declares) keptRefs.add(node.text)
    }
    ts.forEachChild(node, collectKeptRefs)
  }
  file.statements.forEach((statement, index) => {
    if (drop.has(index) || ts.isImportDeclaration(statement)) return
    collectKeptRefs(statement)
  })
  const replacements = new Map<number, string>()
  file.statements.forEach((statement, index) => {
    if (drop.has(index) || !ts.isImportDeclaration(statement)) return
    const clause = statement.importClause
    if (
      !clause ||
      clause.name ||
      !clause.namedBindings ||
      !ts.isNamedImports(clause.namedBindings)
    ) {
      return
    }
    const elements = clause.namedBindings.elements
    const kept = elements.filter((el) => keptRefs.has(el.name.text))
    if (kept.length === elements.length) return
    if (kept.length === 0) {
      drop.add(index)
      return
    }
    const multiline = clause.namedBindings.getText(file).includes('\n')
    const specifiers = multiline
      ? `\n  ${kept.map((el) => el.getText(file)).join(',\n  ')},\n`
      : ` ${kept.map((el) => el.getText(file)).join(', ')} `
    const prefix = clause.isTypeOnly ? 'import type' : 'import'
    const mod = statement.moduleSpecifier.getText(file)
    const leading = source.slice(statement.getFullStart(), statement.getStart(file))
    replacements.set(index, `${leading}${prefix} {${specifiers}} from ${mod}`)
  })
  const edits: Array<{ start: number; end: number; text: string }> = []
  file.statements.forEach((statement, index) => {
    if (drop.has(index)) {
      edits.push({ start: statement.getFullStart(), end: statement.getEnd(), text: '' })
    } else if (replacements.has(index)) {
      edits.push({
        start: statement.getFullStart(),
        end: statement.getEnd(),
        text: replacements.get(index)!,
      })
    }
  })
  for (const propDrop of propDrops) {
    edits.push({ start: propDrop.start, end: propDrop.end, text: '' })
  }
  edits.sort((a, b) => a.start - b.start)
  let out = ''
  let at = 0
  for (const edit of edits) {
    out += source.slice(at, edit.start) + edit.text
    at = edit.end
  }
  return out + source.slice(at)
}

/**
 * The project's router file with the feature routers it lacks added, for the features the stack
 * now has.
 *
 * @param existing - The project's router file.
 * @param source - The resource's editable router source (registry `expressRouter`).
 * @param features - The features its routes mark (`optional`).
 * @param enabled - The features the stack has.
 * @returns The file with each missing block inserted before its default export (else at its end),
 *   or undefined when nothing is missing.
 */
export function routerWithAddedFeatures(
  existing: string,
  source: string,
  features: readonly string[],
  enabled: ReadonlySet<string>,
): string | undefined {
  const file = ts.createSourceFile('router.ts', source, ts.ScriptTarget.Latest, true)
  const target = ts.createSourceFile('router.ts', existing, ts.ScriptTarget.Latest, true)
  const has = new Set(target.statements.flatMap(declaredNames))
  const add: string[] = []
  const neededIdentifiers = new Set<string>()
  for (const [feature, block] of featureBlocks(file, features)) {
    if (!enabled.has(feature) || has.has(featureRouterName(feature))) continue
    // Each statement keeps the spacing above it in the source; the block starts at its first.
    const stmts = file.statements.filter((_statement, index) => block.has(index))
    for (const stmt of stmts) {
      for (const id of referencedNames(stmt)) neededIdentifiers.add(id)
    }
    const text = stmts.map((statement) => statement.getFullText(file)).join('')
    add.push(text.replace(/^\s+/, '').trimEnd())
  }
  if (add.length === 0) return undefined

  // Re-add any imports from `source` that were pruned at scaffold time and are referenced by
  // the newly added feature block(s).
  const existingImports = target.statements.filter(ts.isImportDeclaration)
  const importedByExisting = new Set<string>()
  for (const imp of existingImports) {
    if (imp.importClause?.name) importedByExisting.add(imp.importClause.name.text)
    const nb = imp.importClause?.namedBindings
    if (nb && ts.isNamedImports(nb)) {
      for (const el of nb.elements) importedByExisting.add(el.name.text)
    } else if (nb && ts.isNamespaceImport(nb)) {
      importedByExisting.add(nb.name.text)
    }
  }
  const importEdits: Array<{ at: number; text: string }> = []
  const newImportLines: string[] = []
  for (const srcImp of file.statements.filter(ts.isImportDeclaration)) {
    if (!ts.isStringLiteral(srcImp.moduleSpecifier)) continue
    const spec = srcImp.moduleSpecifier.text
    const clause = srcImp.importClause
    if (!clause) continue
    const missingDefault =
      clause.name &&
      neededIdentifiers.has(clause.name.text) &&
      !importedByExisting.has(clause.name.text)
        ? clause.name.text
        : undefined
    const nb = clause.namedBindings
    const missingNamed =
      nb && ts.isNamedImports(nb)
        ? nb.elements.filter(
            (el) => neededIdentifiers.has(el.name.text) && !importedByExisting.has(el.name.text),
          )
        : []
    if (!missingDefault && missingNamed.length === 0) continue

    const prior = existingImports.find(
      (imp) =>
        ts.isStringLiteral(imp.moduleSpecifier) &&
        imp.moduleSpecifier.text === spec &&
        !imp.importClause?.isTypeOnly,
    )
    if (prior && missingNamed.length > 0 && !missingDefault) {
      const priorBindings = prior.importClause?.namedBindings
      const names = missingNamed.map((el) => el.getText(file)).join(', ')
      if (priorBindings && ts.isNamedImports(priorBindings)) {
        const last = priorBindings.elements.at(-1)
        const at = last ? last.end : priorBindings.getStart(target) + 1
        const multiline = priorBindings.getText(target).includes('\n')
        const sep = multiline ? ',\n  ' : ', '
        const joined = missingNamed.map((el) => el.getText(file)).join(sep)
        importEdits.push({ at, text: `${last ? sep : ''}${joined}` })
        continue
      }
      if (!priorBindings && prior.importClause?.name) {
        importEdits.push({ at: prior.importClause.name.end, text: `, { ${names} }` })
        continue
      }
    }
    const parts: string[] = []
    if (missingDefault) parts.push(missingDefault)
    if (missingNamed.length > 0)
      parts.push(`{ ${missingNamed.map((el) => el.getText(file)).join(', ')} }`)
    newImportLines.push(`import ${parts.join(', ')} from '${spec}'`)
  }

  let withImports = existing
  for (const edit of importEdits.sort((a, b) => b.at - a.at)) {
    withImports = `${withImports.slice(0, edit.at)}${edit.text}${withImports.slice(edit.at)}`
  }
  if (newImportLines.length > 0) {
    const lastImp = existingImports.at(-1)
    if (lastImp) {
      const delta = withImports.length - existing.length
      const insertAt = lastImp.getEnd() + delta
      withImports = `${withImports.slice(0, insertAt)}\n${newImportLines.join('\n')}${withImports.slice(insertAt)}`
    } else {
      withImports = `${newImportLines.join('\n')}\n\n${withImports}`
    }
  }

  const updatedTarget = ts.createSourceFile('router.ts', withImports, ts.ScriptTarget.Latest, true)
  const block = `${add.join('\n\n')}\n`
  const exported = updatedTarget.statements.find(ts.isExportAssignment)
  if (!exported) return `${withImports.trimEnd()}\n\n${block}`
  const at = exported.getFullStart()
  return `${withImports.slice(0, at).trimEnd()}\n\n${block}\n${withImports.slice(at).replace(/^\s*\n/, '')}`
}
