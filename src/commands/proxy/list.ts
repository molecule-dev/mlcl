import { Command, Flags } from '@oclif/core'

import {
  isValidEnvironmentName,
  listProxyRoutes,
  type PlatformEnvScope,
  type ProxyRouteRule,
} from '../../lib/platform.js'
import { ui } from '../../lib/ui.js'
import { projectFlag, requireAuth } from '../../shared/project-flag.js'

function formatRuleTarget(rule: ProxyRouteRule): string {
  if (rule.targetProjectId) {
    return `project:${rule.targetProjectId} (${rule.targetEnvironment ?? 'prod'})`
  }
  return rule.target ?? ''
}

function formatRuleOptions(rule: ProxyRouteRule): string {
  const tags: string[] = []
  if (rule.stripPrefix) tags.push('strip-prefix')
  if (rule.rewriteCookies === false) tags.push('no-rewrite-cookies')
  return tags.length > 0 ? ` ${ui.dim(`[${tags.join(', ')}]`)}` : ''
}

export default class ProxyListCmd extends Command {
  static override description = 'List per-environment HTTP/WebSocket proxy routes'

  static override examples = [
    '<%= config.bin %> proxy list --project <id>',
    '<%= config.bin %> proxy list --project <id> --env staging',
    '<%= config.bin %> proxy list --project <id> --env prod --json',
  ]

  static override flags = {
    project: projectFlag,
    env: Flags.string({
      description: 'Environment scope to list (all, dev, staging, prod, or custom name)',
      default: 'all',
    }),
    json: Flags.boolean({
      description: 'Output raw JSON response',
      default: false,
    }),
  }

  public async run(): Promise<void> {
    const { flags } = await this.parse(ProxyListCmd)
    const env = flags.env.trim().toLowerCase()
    if (!isValidEnvironmentName(env)) {
      this.error(
        `Invalid environment "${flags.env}". Use all, dev, staging, prod, or a lowercase name matching ^[a-z][a-z0-9-]{0,31}$ (not ending with "-").`,
      )
    }

    await requireAuth()
    const res = await listProxyRoutes(flags.project, env as PlatformEnvScope)

    if (flags.json) {
      this.log(JSON.stringify(res, null, 2))
      return
    }

    const routes = res.routes ?? []
    this.log(ui.heading(`${routes.length} proxy route(s) (${res.environment ?? env})`))
    for (const rule of routes) {
      this.log(
        `  ${ui.id(rule.pathPrefix)}  →  ${formatRuleTarget(rule)}${formatRuleOptions(rule)}`,
      )
    }

    const resolved = res.resolved ?? []
    const declaredPrefixes = new Set(routes.map((r) => r.pathPrefix))
    const inherited = resolved.filter((r) => !declaredPrefixes.has(r.pathPrefix))
    if (env !== 'all' && inherited.length > 0) {
      this.log(ui.dim(`\nEffective inherited routes (${inherited.length}):`))
      for (const rule of inherited) {
        this.log(
          `  ${ui.dim(rule.pathPrefix)}  →  ${ui.dim(rule.target)}${formatRuleOptions(rule)}`,
        )
      }
    }
  }
}
