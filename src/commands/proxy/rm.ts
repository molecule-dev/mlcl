import { Command, Flags } from '@oclif/core'

import {
  isValidEnvironmentName,
  listProxyRoutes,
  type PlatformEnvScope,
  putProxyRoutes,
} from '../../lib/platform.js'
import { ui } from '../../lib/ui.js'
import { projectFlag, requireAuth } from '../../shared/project-flag.js'
import { normalizeProxyPrefix } from './set.js'

export default class ProxyRmCmd extends Command {
  static override description = 'Remove a per-environment HTTP/WebSocket proxy route'

  static override examples = [
    '<%= config.bin %> proxy rm --project <id> --prefix /api',
    '<%= config.bin %> proxy rm --project <id> --env staging --prefix /api',
  ]

  static override flags = {
    project: projectFlag,
    env: Flags.string({
      description: 'Environment scope (all, dev, staging, prod, or custom name)',
      default: 'all',
    }),
    prefix: Flags.string({
      description: 'Path prefix to remove (e.g. /api)',
      required: true,
    }),
  }

  public async run(): Promise<void> {
    const { flags } = await this.parse(ProxyRmCmd)
    const env = flags.env.trim().toLowerCase()
    if (!isValidEnvironmentName(env)) {
      this.error(
        `Invalid environment "${flags.env}". Use all, dev, staging, prod, or a lowercase name matching ^[a-z][a-z0-9-]{0,31}$ (not ending with "-").`,
      )
    }

    const pathPrefix = normalizeProxyPrefix(flags.prefix)
    if (!pathPrefix) {
      this.error(`Invalid --prefix "${flags.prefix}" — must start with "/".`)
    }

    await requireAuth()
    const current = await listProxyRoutes(flags.project, env as PlatformEnvScope)
    const existing = current.routes ?? []
    const next = existing.filter((r) => r.pathPrefix !== pathPrefix)
    if (next.length === existing.length) {
      this.error(`No proxy route found for "${pathPrefix}" in environment "${env}".`)
    }

    await putProxyRoutes(flags.project, env as PlatformEnvScope, next)
    this.log(`${ui.check('Removed proxy route')} ${ui.id(pathPrefix)} ${ui.dim(`(${env})`)}`)
  }
}
