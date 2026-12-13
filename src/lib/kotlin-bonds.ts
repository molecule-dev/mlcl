import { existsSync, lstatSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { withProjectLock } from './project-lock.js'
import { getRawRegistry } from './registry.js'

const bindings = 'src/commonMain/kotlin/Bonds.kt'

/** Whether this directory itself contains the generated Kotlin app. */
export function isKotlinApp(dir: string): boolean {
  return existsSync(join(dir, 'build.gradle.kts')) && existsSync(join(dir, bindings))
}

/** Locate the Kotlin workspace from either the project root or its app directory. */
export function detectKotlinApp(dir: string): string | undefined {
  if (isKotlinApp(dir)) return dir
  const app = join(dir, 'app')
  if (isKotlinApp(app)) return app
  return undefined
}

type KotlinChange = { inject: boolean } | { swap: true; replace?: string }

/**
 * The pinned Gradle workspace already includes each provider. No dependency
 * install is needed. Only replace literal selections in the scaffold's dedicated
 * configuration file, rejecting an entire batch before making any change.
 */
export async function changeKotlinBonds(
  app: string,
  names: readonly string[],
  options: KotlinChange,
): Promise<void> {
  const registry = getRawRegistry()
  const providers = registry.kotlinApp?.providers
  if (!providers) throw new Error('Kotlin provider metadata is missing from the registry.')
  const catalog = Object.entries(providers)
  await withProjectLock(app, async () => {
    const path = join(app, bindings)
    if (!lstatSync(path).isFile() || realpathSync(path) !== join(realpathSync(app), bindings)) {
      throw new Error(`Expected a regular file at ${bindings}.`)
    }
    const source = readFileSync(path, 'utf8')
    const lines = source.split('\n')
    const declarations = new Map<string, { index: number; name: string }>()
    for (const [index, raw] of lines.entries()) {
      const line = raw.trim()
      if (!line || line.startsWith('//') || line === 'package dev.molecule') continue
      const match =
        /^const val ([A-Z_]+)_PROVIDER\s*(?::\s*String\s*)?=\s*"(@molecule\/app-[a-z0-9-]+)"\s*(?:\/\/.*)?$/.exec(
          line,
        )
      if (!match || declarations.has(match[1])) {
        throw new Error(`Expected unique literal provider selections in ${bindings}.`)
      }
      declarations.set(match[1], { index, name: match[2] })
    }

    const selections = new Set<string>()
    for (const name of names) {
      const entry = registry.packages[name]
      const core = entry?.stack === 'app' && (entry.type === 'core' || entry.type === 'feature')
      const match = catalog.find(([category, choices]) =>
        core
          ? entry.category === category && name === `@molecule/app-${category}`
          : choices.includes(name),
      )
      if (!match) {
        throw new Error(
          `Unknown Kotlin provider ${name}. Available: ${catalog.flatMap(([, choices]) => choices).join(', ')}`,
        )
      }
      const [category, choices] = match
      if (core && 'swap' in options) {
        throw new Error(
          `Cannot swap to core ${name}. Choose a Kotlin provider: ${choices.join(', ')}.`,
        )
      }
      const selection = category.replaceAll('-', '_').toUpperCase()
      const current = declarations.get(selection)
      if (!current || !choices.includes(current.name)) {
        throw new Error(`Expected a known ${selection}_PROVIDER selection in ${bindings}.`)
      }
      // A core requests the existing binding. Only explicit provider names select
      // an implementation, so a core can accompany one in either argument order.
      if (core) continue
      if (selections.has(category)) throw new Error(`Specify only one Kotlin ${category} provider.`)
      selections.add(category)
      if ('swap' in options && options.replace !== undefined && options.replace !== current.name) {
        throw new Error(
          `Cannot replace ${options.replace}. The active Kotlin ${category} provider is ${current.name}.`,
        )
      }
      if ('swap' in options || options.inject) {
        lines[current.index] = lines[current.index].replace(current.name, name)
      }
    }
    const updated = lines.join('\n')
    if (updated !== source) writeFileSync(path, updated)
  })
}
