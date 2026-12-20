import { Command, Flags } from '@oclif/core'

import {
  isValidDeployEnvironment,
  isValidEnvironmentName,
  listProxyRoutes,
  type PlatformEnvScope,
  type ProxyRouteRule,
  putProxyRoutes,
} from '../../lib/platform.js'
import { ui } from '../../lib/ui.js'
import { projectFlag, requireAuth } from '../../shared/project-flag.js'

/** Normalize a path prefix the same way the platform API does. */
export function normalizeProxyPrefix(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed || trimmed.length > 128) return null
  if (!trimmed.startsWith('/')) return null
  if (/[\s?#"<>\\\0]/.test(trimmed) || trimmed.includes('..') || trimmed.includes('//')) return null
  return trimmed.length > 1 ? trimmed.replace(/\/+$/, '') : '/'
}

export default class ProxySetCmd extends Command {
  static override description = 'Create or update a per-environment HTTP/WebSocket proxy route'

  static override examples = [
    '<%= config.bin %> proxy set --project <id> --env prod --prefix /api --target https://api.example.com',
    '<%= config.bin %> proxy set --project <id> --env staging --prefix /api --target-project <backendId> --target-env staging',
    '<%= config.bin %> proxy set --project <id> --prefix /api --target https://api.example.com --strip-prefix --no-rewrite-cookies',
  ]

  static override flags = {
    project: projectFlag,
    env: Flags.string({
      description: 'Environment scope (all, dev, staging, prod, or custom name)',
      default: 'all',
    }),
    prefix: Flags.string({
      description: 'Path prefix on the frontend origin (must start with "/", e.g. /api)',
      required: true,
    }),
    target: Flags.string({
      description: 'External target origin URL (e.g. https://api.example.com)',
    }),
    'target-project': Flags.string({
      description: 'Linked Molecule backend project id (alternative to --target)',
    }),
    'target-env': Flags.string({
      description: 'Target environment of --target-project (prod, staging, or custom name)',
      default: 'prod',
    }),
    'strip-prefix': Flags.boolean({
      description: 'Strip --prefix from the request path before forwarding',
      default: false,
    }),
    'rewrite-cookies': Flags.boolean({
      description: 'Rewrite Set-Cookie Domain to host-only (pass --no-rewrite-cookies to disable)',
      default: true,
      allowNo: true,
    }),
  }

  public async run(): Promise<void> {
    const { flags } = await this.parse(ProxySetCmd)
    const env = flags.env.trim().toLowerCase()
    if (!isValidEnvironmentName(env)) {
      this.error(
        `Invalid environment "${flags.env}". Use all, dev, staging, prod, or a lowercase name matching ^[a-z][a-z0-9-]{0,31}$ (not ending with "-").`,
      )
    }

    const pathPrefix = normalizeProxyPrefix(flags.prefix)
    if (!pathPrefix) {
      this.error(
        `Invalid --prefix "${flags.prefix}" — must start with "/" and contain no spaces or "..".`,
      )
    }

    const hasTarget = Boolean(flags.target?.trim())
    const hasTargetProject = Boolean(flags['target-project']?.trim())
    if (hasTarget === hasTargetProject) {
      this.error('Specify either --target <url> or --target-project <id> (not both).')
    }

    let rule: ProxyRouteRule
    if (hasTargetProject) {
      const targetEnv = flags['target-env'].trim().toLowerCase()
      if (!isValidDeployEnvironment(targetEnv)) {
        this.error(
          `Invalid --target-env "${flags['target-env']}". Use "prod", "staging", or a lowercase name matching ^[a-z][a-z0-9-]{0,31}$ (not ending with "-").`,
        )
      }
      rule = {
        pathPrefix,
        targetProjectId: flags['target-project']!.trim(),
        targetEnvironment: targetEnv,
        stripPrefix: flags['strip-prefix'],
        rewriteCookies: flags['rewrite-cookies'],
      }
    } else {
      rule = {
        pathPrefix,
        target: flags.target!.trim(),
        stripPrefix: flags['strip-prefix'],
        rewriteCookies: flags['rewrite-cookies'],
      }
    }

    await requireAuth()
    const current = await listProxyRoutes(flags.project, env as PlatformEnvScope)
    const next = (current.routes ?? []).filter((r) => r.pathPrefix !== pathPrefix)
    next.push(rule)

    await putProxyRoutes(flags.project, env as PlatformEnvScope, next)
    const targetDesc = rule.targetProjectId
      ? `project:${rule.targetProjectId} (${rule.targetEnvironment})`
      : (rule.target ?? '')
    this.log(
      `${ui.check('Saved proxy route')} ${ui.id(pathPrefix)} → ${targetDesc} ${ui.dim(`(${env})`)}`,
    )
  }
}
