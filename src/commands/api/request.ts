import { resolve } from 'node:path'

import { Args, Command, Flags } from '@oclif/core'

import {
  API_INSPECTOR_METHODS,
  normalizeApiInspectorRequest,
  resolveLocalApiConfig,
  runLocalApiRequest,
} from '../../lib/api-inspector.js'
import { sendProjectApiRequest } from '../../lib/platform.js'
import { ui } from '../../lib/ui.js'
import { requireAuth } from '../../shared/project-flag.js'

function parseKeyValueFlags(items: string[] | undefined, sep: '=' | ':'): Record<string, string> {
  const out: Record<string, string> = {}
  if (!items) return out
  for (const raw of items) {
    const idx = raw.indexOf(sep)
    if (idx <= 0) continue
    const key = raw.slice(0, idx).trim()
    const value = raw.slice(idx + 1).trim()
    if (key) out[key] = value
  }
  return out
}

export default class ApiRequestCmd extends Command {
  static override description =
    'Execute an SSRF-safe loopback HTTP request against a local API or a hosted molecule.dev sandbox API'

  static override examples = [
    '<%= config.bin %> api request /health',
    '<%= config.bin %> api request /api/items -X POST -d \'{"name":"Widget"}\' -H "Authorization: Bearer <token>"',
    '<%= config.bin %> api request /api/items --project <id> -q limit=10 --json',
  ]

  static override args = {
    path: Args.string({
      description: 'Relative API route path, e.g. /health or /api/users',
      required: true,
    }),
  }

  static override flags = {
    project: Flags.string({
      char: 'p',
      description: 'molecule.dev project id (omit to target a local API on 127.0.0.1)',
    }),
    method: Flags.string({
      char: 'X',
      description: `HTTP method (${API_INSPECTOR_METHODS.join(', ')})`,
      default: 'GET',
    }),
    query: Flags.string({
      char: 'q',
      description: 'Query parameter as key=value (repeatable)',
      multiple: true,
    }),
    header: Flags.string({
      char: 'H',
      description: 'HTTP request header as "Name: Value" (repeatable)',
      multiple: true,
    }),
    body: Flags.string({
      char: 'd',
      description: 'Request body (JSON string or raw text)',
    }),
    port: Flags.integer({
      description: 'Loopback API port (1024-65535)',
    }),
    dir: Flags.string({
      description: 'Local project directory for reading molecule.json apiPort (defaults to cwd)',
    }),
    mirror: Flags.boolean({
      description: 'Mirror hosted requests live into open molecule.dev IDE API Inspector tabs',
      default: true,
      allowNo: true,
    }),
    json: Flags.boolean({
      description: 'Output full JSON response',
      default: false,
    }),
  }

  public async run(): Promise<void> {
    const { args, flags } = await this.parse(ApiRequestCmd)
    const query = parseKeyValueFlags(flags.query, '=')
    const headers = parseKeyValueFlags(flags.header, ':')

    if (flags.project) {
      await requireAuth()
      const normalized = normalizeApiInspectorRequest(
        {
          method: flags.method,
          path: args.path,
          query,
          headers,
          body: flags.body,
          port: flags.port,
        },
        4000,
      )
      if ('error' in normalized) this.error(normalized.error)

      const result = await sendProjectApiRequest(flags.project, {
        method: normalized.request.method,
        path: normalized.request.path,
        ...(Object.keys(normalized.request.headers).length > 0
          ? { headers: normalized.request.headers }
          : {}),
        ...(normalized.request.body !== undefined ? { body: normalized.request.body } : {}),
        ...(flags.port !== undefined ? { port: normalized.request.port } : {}),
        mirror: flags.mirror,
      })
      this.printResult(result, flags.json)
      return
    }

    const dir = resolve(flags.dir ?? process.cwd())
    const localCfg = resolveLocalApiConfig(dir)
    const normalized = normalizeApiInspectorRequest(
      {
        method: flags.method,
        path: args.path,
        query,
        headers,
        body: flags.body,
        port: flags.port,
      },
      localCfg.apiPort,
    )
    if ('error' in normalized) this.error(normalized.error)

    const result = await runLocalApiRequest(normalized.request, { dir })
    this.printResult(result, flags.json)
  }

  private printResult(
    result: {
      ok: boolean
      status: number
      statusText: string
      durationMs: number
      headers: Record<string, string>
      body: string
      truncated: boolean
      url: string
      error?: string
    },
    asJson: boolean,
  ): void {
    if (asJson) {
      this.log(JSON.stringify(result, null, 2))
      return
    }
    const statusLine =
      result.status > 0
        ? `HTTP ${result.status}${result.statusText ? ` ${result.statusText}` : ''} (${result.durationMs}ms)`
        : `Connection failed (${result.durationMs}ms)`
    this.log(result.ok ? statusLine : ui.warn(statusLine))
    if (result.error) {
      this.log(ui.warn(result.error))
      return
    }
    if (result.body) {
      const trimmed = result.body.trim()
      if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        try {
          this.log(JSON.stringify(JSON.parse(trimmed), null, 2))
          return
        } catch (_error) {
          // Print raw text below.
        }
      }
      this.log(result.body)
    }
  }
}
