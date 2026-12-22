import { resolve } from 'node:path'

import { Command, Flags } from '@oclif/core'

import { discoverLocalApiRoutes, resolveLocalApiConfig } from '../../lib/api-inspector.js'
import { getProjectApiRoutes } from '../../lib/platform.js'
import { ui } from '../../lib/ui.js'
import { requireAuth } from '../../shared/project-flag.js'

export default class ApiRoutesCmd extends Command {
  static override description =
    'Discover API endpoints from a running local API or a hosted molecule.dev sandbox (OpenAPI/Swagger or source scan)'

  static override examples = [
    '<%= config.bin %> api routes',
    '<%= config.bin %> api routes --port 4000 --json',
    '<%= config.bin %> api routes --project <id>',
  ]

  static override flags = {
    project: Flags.string({
      char: 'p',
      description: 'molecule.dev project id (omit to inspect a local project)',
    }),
    dir: Flags.string({
      description: 'Local project directory (defaults to current working directory)',
    }),
    port: Flags.integer({
      description: 'Local API loopback port (defaults to molecule.json apiPort or 4000)',
    }),
    'health-path': Flags.string({
      description: 'Fallback health endpoint path (default /health)',
    }),
    json: Flags.boolean({
      description: 'Output raw JSON',
      default: false,
    }),
  }

  public async run(): Promise<void> {
    const { flags } = await this.parse(ApiRoutesCmd)
    if (flags.project) {
      await requireAuth()
      const result = await getProjectApiRoutes(flags.project)
      if (flags.json) {
        this.log(JSON.stringify(result, null, 2))
        return
      }
      this.printResult(result)
      return
    }

    const dir = resolve(flags.dir ?? process.cwd())
    const localCfg = resolveLocalApiConfig(dir)
    const result = await discoverLocalApiRoutes({
      dir,
      port: flags.port ?? localCfg.apiPort,
      healthPath: flags['health-path'] ?? localCfg.healthPath,
    })
    if (flags.json) {
      this.log(JSON.stringify({ apiPort: flags.port ?? localCfg.apiPort, ...result }, null, 2))
      return
    }
    this.printResult(result)
  }

  private printResult(result: {
    source: string
    specPath?: string
    title?: string
    version?: string
    endpoints: Array<{ method: string; path: string; summary?: string; tag?: string }>
  }): void {
    const title = [result.title, result.version].filter(Boolean).join(' ')
    const sourceMeta = result.specPath ? `${result.source} (${result.specPath})` : result.source
    this.log(ui.dim(`${title ? `${title} · ` : ''}source: ${sourceMeta}`))
    if (result.endpoints.length === 0) {
      this.log(ui.dim('No endpoints discovered.'))
      return
    }
    for (const ep of result.endpoints) {
      const method = ep.method.toUpperCase().padEnd(7)
      const summary = ep.summary ? `  ${ui.dim(ep.summary)}` : ''
      const tag = ep.tag ? ui.dim(`[${ep.tag}] `) : ''
      this.log(`${method} ${tag}${ep.path}${summary}`)
    }
  }
}
