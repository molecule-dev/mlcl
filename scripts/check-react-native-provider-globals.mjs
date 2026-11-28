#!/usr/bin/env node
/**
 * Check app provider source against the device's runtime globals. This is a projection of the
 * compiler's diagnostics onto runtime availability: the package's own build checks imports and
 * types, with its renderer libraries installed. This check only reads provider source and React
 * Native's declarations, so a dependency's lib.dom reference cannot supply browser globals.
 *
 * Run via tsx from mlcl with the molecule source checkout as a sibling, or pass --molecule=<dir>.
 * Use the React Native installation in that checkout or pass --react-native=<package dir>.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

import ts from 'typescript'

import { getRawRegistry, loadRegistry } from '../src/lib/registry.js'
import { reactNativeRuntimeGlobals } from './react-native-runtime-globals.mjs'

const runtimeAdditionsPath = join(import.meta.dirname, 'react-native-runtime-globals.d.ts')
const missingName = new Set([2304, 2552, 2580, 2584, 2693])
const missingMember = new Set([2339, 2551, 7017, 7053])

const options = {
  allowJs: true,
  checkJs: true,
  jsx: ts.JsxEmit.ReactJSX,
  module: ts.ModuleKind.ESNext,
  moduleDetection: ts.ModuleDetectionKind.Force,
  noEmit: true,
  noLib: true,
  noResolve: true,
  strict: true,
  target: ts.ScriptTarget.ES2022,
  types: [],
}

/** Give the compiler the runtime additions and, on the flow pass, optional bindings. */
function compilerHost(compilerOptions, virtualFiles) {
  const host = ts.createCompilerHost(compilerOptions)
  const originalSource = host.getSourceFile
  host.getSourceFile = (file, ...args) => {
    const text = virtualFiles.get(file)
    return text === undefined
      ? originalSource(file, ...args)
      : ts.createSourceFile(file, text, compilerOptions.target, true)
  }
  return host
}

/** Package entry point sources, excluding tests and declarations, which have no runtime values. */
function sourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      return ['__tests__', '__mocks__', 'node_modules'].includes(entry.name)
        ? []
        : sourceFiles(path)
    }
    return /\.(?:[cm][jt]s|[jt]sx?)$/.test(entry.name) &&
      !/\.(?:d|spec|test)\.[cm]?[jt]sx?$/.test(entry.name)
      ? [path]
      : []
  })
}

/** Runtime bindings omitted from the device declaration, as identified by TypeScript. */
function missingUses(program, sourceNames) {
  const checker = program.getTypeChecker()
  const directlyNative = (expr) => {
    const type = checker.getTypeAtLocation(expr)
    return type.symbol?.declarations?.some(
      (d) => d.getSourceFile().fileName === runtimeAdditionsPath,
    )
  }
  const globalObject = (expr) =>
    checker.typeToString(checker.getTypeAtLocation(expr)) === 'typeof globalThis'

  const diagnostics = [...sourceNames.keys()].flatMap((file) =>
    program.getSemanticDiagnostics(program.getSourceFile(file)),
  )
  return diagnostics.flatMap((diagnostic) => {
    const { file, start, code } = diagnostic
    if (!file || start === undefined || !sourceNames.has(file.fileName)) return []
    if (!missingName.has(code) && !missingMember.has(code)) return []
    const token = ts.getTokenAtPosition(file, start)
    if (ts.isPartOfTypeNode(token) || ts.isInTypeQuery(token)) return []
    if (missingName.has(code) && ts.isIdentifier(token)) {
      return [{ file, start, expression: token, name: token.text, optionalGlobal: token.text }]
    }

    const parent = token.parent
    let access
    if (ts.isPropertyAccessExpression(parent) && parent.name === token) {
      access = { expression: parent, receiver: parent.expression, name: token.getText(file) }
    } else if (ts.isElementAccessExpression(parent) && parent.expression === token) {
      const key = checker.getTypeAtLocation(parent.argumentExpression)
      access = {
        expression: parent,
        receiver: parent.expression,
        name: parent.argumentExpression.getText(file),
        property: key.isStringLiteral() ? key.value : undefined,
      }
    } else if (ts.isBindingElement(parent) && ts.isObjectBindingPattern(parent.parent)) {
      const declaration = parent.parent.parent
      if (ts.isVariableDeclaration(declaration) && declaration.initializer) {
        access = {
          expression: parent,
          receiver: declaration.initializer,
          name: token.getText(file),
        }
      }
    }
    if (!access) return []
    const isGlobalObject = globalObject(access.receiver)
    if (!isGlobalObject && !directlyNative(access.receiver)) return []
    const optionalGlobal = ts.isBindingElement(access.expression)
      ? undefined
      : isGlobalObject &&
        (ts.isPropertyAccessExpression(access.expression) ? access.name : access.property)
    return [{ file, start, expression: access.expression, name: access.name, optionalGlobal }]
  })
}

/** A `typeof` check is safe even when the referenced global binding is absent. */
function typeofProbe(expression) {
  let node = expression
  while (ts.isParenthesizedExpression(node.parent)) node = node.parent
  return ts.isTypeOfExpression(node.parent)
}

/** Ask TypeScript's control-flow analysis whether a missing binding is defined at each use. */
function unguardedUses(program, uses, virtualFiles) {
  const unchecked = uses.filter(({ expression }) => !typeofProbe(expression))
  if (!unchecked.some(({ optionalGlobal }) => optionalGlobal)) return unchecked
  const names = new Set(
    unchecked.flatMap(({ optionalGlobal }) =>
      optionalGlobal && /^[\p{ID_Start}$_][\p{ID_Continue}$]*$/u.test(optionalGlobal)
        ? [optionalGlobal]
        : [],
    ),
  )
  const sourceText = [...names].map((name) => `declare var ${name}: object | undefined`).join('\n')
  const virtualPath = join(import.meta.dirname, 'optional-provider-globals.d.ts')
  const host = compilerHost(options, new Map([...virtualFiles, [virtualPath, sourceText]]))

  const withOptionalGlobals = ts.createProgram({
    rootNames: [...program.getRootFileNames(), virtualPath],
    options,
    host,
    oldProgram: program,
  })
  const checker = withOptionalGlobals.getTypeChecker()
  return unchecked.filter(({ file, start, expression, optionalGlobal }) => {
    if (!names.has(optionalGlobal)) return true
    const projected = withOptionalGlobals.getSourceFile(file.fileName)
    const token = ts.getTokenAtPosition(projected, start)
    const reference = ts.isIdentifier(expression) ? token : token.parent

    // Property lookup on an existing object is safe with an optional call/access or a fallback.
    // An optional chain on an unbound bare name still throws, so it needs a typeof guard.
    if (!ts.isIdentifier(expression)) {
      if (reference.parent.expression === reference && reference.parent.questionDotToken)
        return false
      if (
        ts.isBinaryExpression(reference.parent) &&
        reference.parent.left === reference &&
        reference.parent.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken
      )
        return false
    }
    const type = checker.getTypeAtLocation(reference)
    return checker.isTypeAssignableTo(checker.getUndefinedType(), type)
  })
}

function main() {
  const flag = (name) =>
    process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3)
  const molecule = resolve(flag('molecule') ?? join(import.meta.dirname, '../../molecule'))
  const reactNative = resolve(flag('react-native') ?? join(molecule, 'node_modules/react-native'))
  if (flag('registry')) process.env.MLCL_REGISTRY_PATH = resolve(flag('registry'))
  const packages = loadRegistry('app').filter(({ molecule }) => molecule?.type === 'provider')
  if (!packages.length) throw new Error('Registry has no app providers to check')

  const pin = getRawRegistry().appFrameworks?.['react-native']?.dependencies?.['react-native']
  const { version } = JSON.parse(readFileSync(join(reactNative, 'package.json'), 'utf8'))
  if (version !== pin)
    throw new Error(`Expected React Native ${pin} declarations, found ${version} at ${reactNative}`)
  const runtimePath = join(reactNative, 'src/types/globals.d.ts')
  readFileSync(runtimePath) // A missing declaration must fail the gate.
  const virtualFiles = new Map([[runtimeAdditionsPath, reactNativeRuntimeGlobals]])

  const sourceNames = new Map()
  for (const { name, molecule: entry } of packages) {
    if (entry.webOnlyReason?.trim()) continue
    const files = sourceFiles(join(molecule, entry.path, 'src'))
    if (!files.length) throw new Error(`${name} has no provider source files at ${entry.path}/src`)
    for (const file of files) sourceNames.set(file, name)
  }
  if (!sourceNames.size)
    throw new Error('Registry has no device-eligible provider source files to check')

  // Resolve just the compiler's ES2022 standard library from a trusted root. The checked
  // program uses those exact files as roots, so no provider triple-slash lib reference can
  // reintroduce DOM types into the runtime projection.
  const runtimeOptions = { ...options, noLib: false, lib: ['lib.es2022.d.ts'] }
  const runtime = ts.createProgram(
    [runtimePath, runtimeAdditionsPath],
    runtimeOptions,
    compilerHost(runtimeOptions, virtualFiles),
  )
  const runtimeFiles = runtime.getSourceFiles().map((file) => file.fileName)
  const program = ts.createProgram(
    [...runtimeFiles, ...sourceNames.keys()],
    options,
    compilerHost(options, virtualFiles),
  )
  const uses = missingUses(program, sourceNames)
  const violations = unguardedUses(program, uses, virtualFiles)
  for (const { file, start, name } of violations) {
    const { line, character } = file.getLineAndCharacterOfPosition(start)
    const where = `${relative(molecule, file.fileName)}:${line + 1}:${character + 1}`
    console.error(
      `${where}: ${sourceNames.get(file.fileName)} uses ${name} outside the React Native runtime; guard the access or set webOnlyReason in registry.json.`,
    )
  }
  if (violations.length) {
    process.exitCode = 1
  } else {
    const checked = new Set(sourceNames.values()).size
    console.log(
      `Checked ${sourceNames.size} source files in ${checked} of ${packages.length} registered app providers against React Native ${version}.`,
    )
  }
}

main()
