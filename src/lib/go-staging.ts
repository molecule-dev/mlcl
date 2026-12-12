import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, realpathSync } from 'node:fs'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'

import { execa } from 'execa'
import semver from 'semver'
import { z } from 'zod'

import type { StagingDriver, StagingDriverConfig, StagingEnvironment } from '@molecule/api-staging'

import { GO_OFFLINE_MODEL_SETTINGS, goOfflineStagingOverride } from './go-offline-staging.js'
import { detectGoProject } from './go-project.js'
import { getRawRegistry } from './registry.js'
import { getTemplatesDir } from './scaffold.js'

const GoWorkspace = z.object({
  molecule: z.object({ projectType: z.literal('full-stack'), backend: z.literal('go') }),
})
const GoMod = z.object({
  Require: z.array(z.object({ Path: z.string(), Version: z.string() })).nullish(),
  Replace: z
    .array(z.object({ Old: z.object({ Path: z.string(), Version: z.string().optional() }) }))
    .nullish(),
})
const GoState = z.object({ injected: z.array(z.string()) })
const Prerequisites = z.object({ met: z.boolean(), missing: z.array(z.string()).nullable() })
const URLs = z.object({ api: z.string().optional(), app: z.string().optional() })
const Service = z.object({ status: z.string(), latencyMs: z.number().optional() })
const Health = z.object({ healthy: z.boolean(), api: Service.optional(), app: Service.optional() })
const Logs = z.object({ lines: z.array(z.string()), service: z.enum(['all', 'api', 'app']) })
const Environment = z.object({
  slug: z.string(),
  branch: z.string(),
  type: z.literal('staging'),
  name: z.string(),
  createdAt: z.string(),
  driver: z.string(),
  apiUrl: z.string().optional(),
  appUrl: z.string().optional(),
  driverMeta: z.record(z.string(), z.unknown()).optional(),
})
const ConfigCheck = z.object({ services: z.array(z.enum(['api', 'app', 'db'])) })

export interface GoStagingProject {
  root: string
  api: string
  frontend: boolean
}

function regularFile(path: string): boolean {
  return lstatSync(path, { throwIfNoEntry: false })?.isFile() === true
}

/** Find the generated Go API and its owning workspace, including calls from its api/ directory. */
export function goStagingProject(path: string): GoStagingProject | undefined {
  const detected = detectGoProject(path)
  if (!detected) return undefined
  const api = realpathSync(detected)
  const parent = dirname(api)
  const manifest = join(parent, 'package.json')
  let frontend = false
  if (basename(api) === 'api' && regularFile(manifest)) {
    try {
      frontend = GoWorkspace.safeParse(JSON.parse(readFileSync(manifest, 'utf8'))).success
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error
    }
  }
  return { root: frontend ? parent : api, api, frontend }
}

export function stagingProjectPath(path: string): string {
  return goStagingProject(path)?.root ?? path
}

function slugPrefix(project: GoStagingProject): string {
  const hash = createHash('sha256').update(project.root).digest('hex').slice(0, 12)
  return `go-${hash}-`
}

export function ownsGoStage(project: GoStagingProject, slug: string): boolean {
  return (
    slug.startsWith(slugPrefix(project)) &&
    /^[a-z0-9]+(?:-[a-z0-9]+)+$/.test(slug) &&
    slug.length <= 63
  )
}

export function goStagingSlug(project: GoStagingProject, branch: string): string {
  if (ownsGoStage(project, branch)) return branch
  const normalized = branch
    .toLowerCase()
    .replace(/^refs\/heads\//, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  const slug = normalized.slice(0, 40).replace(/-$/, '')
  if (!slug) throw new Error('Choose a staging branch with a letter or digit.')
  return slugPrefix(project) + slug
}

const goEnv = {
  GOENV: 'off',
  GOFLAGS: '',
  GOWORK: 'off',
  GOTOOLCHAIN: 'local',
  GOSUMDB: 'sum.golang.org',
  GONOSUMDB: 'none',
  GONOPROXY: 'none',
}

async function projectRuntime(
  project: GoStagingProject,
  module: string,
  minimum: string,
): Promise<string> {
  const result = await execa('go', ['mod', 'edit', '-json'], {
    cwd: project.api,
    env: goEnv,
    reject: false,
    timeout: 30_000,
  })
  if (result.failed)
    throw new Error('Go staging could not read go.mod. Confirm the Go toolchain is on PATH.')
  const manifest = GoMod.parse(JSON.parse(result.stdout))
  const pin = manifest.Require?.find(({ Path: path }) => path === module)?.Version
  if (!pin || !semver.valid(pin) || !/^v[0-9A-Za-z.-]+$/.test(pin) || semver.lt(pin, minimum)) {
    throw new Error(`Go staging requires ${module} ${minimum} or newer in the API go.mod.`)
  }
  if (
    manifest.Replace?.some(
      ({ Old: old }) => old.Path === module && (!old.Version || old.Version === pin),
    )
  ) {
    throw new Error(
      'Go staging requires a published Molecule runtime without a Go module replacement.',
    )
  }
  return pin
}

export async function goStagingDriver(
  project: GoStagingProject,
  driver: string,
  packageName: string,
): Promise<{
  provider: StagingDriver
  checkConfig: (environment: StagingEnvironment, config: StagingDriverConfig) => Promise<string[]>
}> {
  const configuredAPI = getRawRegistry().goApi
  const selected = configuredAPI?.packages[packageName]
  if (!configuredAPI || !selected?.stagingDriver || !selected.minimumRuntime) {
    throw new Error(`The ${driver} staging driver is unavailable for Go projects.`)
  }

  const registry = configuredAPI
  const { offlineEmbeddingsMinimumRuntime } = selected.stagingDriver
  const { module, goVersion } = registry
  const pin = await projectRuntime(project, module, selected.minimumRuntime)
  const state = GoState.parse(
    JSON.parse(await readFile(join(project.api, 'molecule.go.json'), 'utf8')),
  )
  const database =
    state.injected.find((name) => registry.packages[name]?.database) ?? registry.defaultDatabase
  const adapter = registry.packages[database]?.database
  if (adapter?.path !== 'bonds/database/sqlite' && adapter?.path !== 'bonds/database/postgresql') {
    throw new Error('Go Docker Compose staging supports SQLite and PostgreSQL.')
  }
  const environmentOverride =
    adapter.path === 'bonds/database/sqlite'
      ? { [adapter.env]: '/srv/data/go-app.sqlite' }
      : undefined
  const source = (await readFile(join(getTemplatesDir(), 'go-staging', 'main.go.tpl'), 'utf8'))
    .replaceAll('{{MODULE}}', module)
    .replaceAll('{{DRIVER_PATH}}', selected.stagingDriver.path)

  function checkLayout(): void {
    if (!regularFile(join(project.api, 'go.mod')) || !regularFile(join(project.api, 'go.sum'))) {
      throw new Error(
        'Go staging requires regular API go.mod and go.sum files. Run go mod tidy in the API workspace.',
      )
    }
    if (
      project.frontend &&
      (!regularFile(join(project.root, 'app', 'package.json')) ||
        !regularFile(join(project.root, 'package-lock.json')))
    ) {
      throw new Error(
        'Go React staging requires the app manifest and root lockfile. Run npm install in the project root.',
      )
    }
  }

  async function invoke<T>(
    action: string,
    resultSchema: z.ZodType<T>,
    environment?: StagingEnvironment,
    config?: StagingDriverConfig,
    options?: Parameters<StagingDriver['logs']>[2],
  ): Promise<T> {
    if (environment && (!ownsGoStage(project, environment.slug) || environment.driver !== driver)) {
      throw new Error('The Go staging environment belongs to a different project or driver.')
    }
    const overrides = { ...config?.envOverrides }
    const deploying = action === 'up' || action === 'check'
    if (deploying) checkLayout()
    const offlineOverride = deploying
      ? await goOfflineStagingOverride(
          project,
          registry,
          state.injected,
          pin,
          offlineEmbeddingsMinimumRuntime,
          overrides,
        )
      : undefined
    for (const key of GO_OFFLINE_MODEL_SETTINGS) delete overrides[key]
    const request = {
      action,
      environment,
      options,
      config: {
        ...config,
        name: driver,
        projectPath: project.root,
        envOverrides: { ...overrides, ...environmentOverride, ...offlineOverride },
      },
      apiContext: project.frontend ? 'api' : '.',
      frontend: project.frontend,
    }
    const work = await mkdtemp(join(tmpdir(), 'mlcl-go-staging-'))
    try {
      await writeFile(
        join(work, 'go.mod'),
        `module mlcl.local/staging\n\ngo ${goVersion}\n\nrequire ${module} ${pin}\n`,
        { mode: 0o600 },
      )
      await writeFile(join(work, 'main.go'), source, { mode: 0o600 })
      const result = await execa('go', ['run', '-mod=mod', '-buildvcs=false', '.'], {
        cwd: work,
        env: {
          ...goEnv,
          MOL_EMBEDDINGS_LOCAL_MODEL_PATH: undefined,
          MOL_EMBEDDINGS_EMBEDDINGGEMMA_MODEL_PATH: undefined,
        },
        input: JSON.stringify(request),
        reject: false,
        timeout: 17 * 60_000,
      })
      if (result.failed) {
        const native = result.stderr.match(/^mlcl Go staging: [a-zA-Z0-9 .,()/:_-]{1,180}$/m)?.[0]
        throw new Error(
          native ?? `Go staging ${action} ${result.timedOut ? 'timed out' : 'failed'}.`,
        )
      }
      return resultSchema.parse(JSON.parse(result.stdout))
    } finally {
      await rm(work, { recursive: true, force: true })
    }
  }

  const provider: StagingDriver = {
    name: driver,
    async checkPrerequisites() {
      const result = await invoke('prerequisites', Prerequisites)
      return { met: result.met, missing: result.missing ?? [] }
    },
    up: (environment, config) => invoke('up', URLs, environment, config),
    async down(environment, config) {
      await invoke('down', z.null(), environment, config)
    },
    health: (environment, config) => invoke('health', Health, environment, config),
    logs: (environment, config, options) => invoke('logs', Logs, environment, config, options),
    list: (config) => invoke('list', z.array(Environment), undefined, config),
  }
  return {
    provider,
    async checkConfig(environment, config) {
      const checked = await invoke('check', ConfigCheck, environment, config)
      return checked.services
    },
  }
}
