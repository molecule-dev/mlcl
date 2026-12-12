import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { Flags } from '@oclif/core'

import { getRawRegistry } from './registry.js'
import type { ApiRuntimeConfig } from './schema.js'

/** Flag shared by commands operating on a generated API. */
export const apiRuntimeFlag = Flags.string({
  description: 'Native API runtime. Existing projects use their saved runtime by default.',
})

/**
 * Resolves the runtime settings from the registry.
 * @param runtime - The project or command runtime name.
 * @returns Settings for an explicitly selected native host.
 */
export function apiRuntimeConfig(runtime?: string): ApiRuntimeConfig | undefined {
  if (!runtime) return undefined
  const profiles = getRawRegistry().apiRuntimes ?? {}
  if (!Object.hasOwn(profiles, runtime)) {
    throw new Error(`Unknown API runtime ${runtime}. Select ${Object.keys(profiles).join(', ')}.`)
  }
  return profiles[runtime]
}

/**
 * Reads the API runtime recorded by the scaffold.
 * @param project - The standalone API directory or full-stack root.
 * @returns The selected runtime, with Node as the legacy default.
 */
function savedApiRuntime(project: string): string | undefined {
  const apiManifest = join(project, 'api', 'package.json')
  const manifest = existsSync(apiManifest) ? apiManifest : join(project, 'package.json')
  if (!existsSync(manifest)) return undefined
  const details = JSON.parse(readFileSync(manifest, 'utf8')) as {
    molecule?: { apiRuntime?: string }
  }
  return details.molecule?.apiRuntime
}

/** Resolves the saved runtime profile. A legacy Express project has no saved profile. */
export function projectApiRuntimeConfig(project: string): ApiRuntimeConfig | undefined {
  return apiRuntimeConfig(savedApiRuntime(project))
}

/**
 * Verifies an explicit runtime against the project before any writes or checks.
 * @param project - The project directory.
 * @param requested - Optional runtime flag.
 */
export function assertProjectRuntime(project: string, requested?: string): void {
  if (requested === undefined) return
  apiRuntimeConfig(requested)
  const actual = savedApiRuntime(project) ?? 'node'
  if (actual !== requested) {
    throw new Error(
      `This API uses runtime ${actual}. Select that runtime or run the command without --runtime.`,
    )
  }
}

/**
 * Rejects packages without a compatible implementation in the selected runtime.
 * @param config - Native API settings.
 * @param names - API packages that will be installed or wired by the command.
 */
export function assertRuntimePackages(
  config: ApiRuntimeConfig | undefined,
  names: readonly string[],
): void {
  if (!config) return
  const packages = getRawRegistry().packages
  for (const name of names) {
    const entry = packages[name]
    if (
      config.unsupportedPackages.includes(name) ||
      (entry?.type === 'provider' &&
        entry.category === 'database' &&
        !config.databases.includes(name))
    ) {
      throw new Error(`${name} is unavailable for this API runtime.`)
    }
    if (entry?.middlewareMountPath) {
      throw new Error(
        `${name} needs a framework-specific route mount and is unavailable for this API runtime.`,
      )
    }
  }
}
