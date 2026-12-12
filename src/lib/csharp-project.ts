/** Create a managed .NET solution from an immutable Molecule source revision. */
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { cp, mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

import { execa } from 'execa'
import { z } from 'zod'

import { withProjectLock } from './project-lock.js'

const runtime = 'a416555bbeac841798f32b75a91e84f733b0b78e'
const manifest = 'molecule.csharp.json'
const families = [
  ['database-sqlite', 'database-postgresql'],
  ['rate-limit-memory', 'rate-limit-redis'],
  ['cache-memcached', 'cache-redis', 'cache-memory'],
  ['search-meilisearch', 'search-typesense'],
  ['ai-vector-store-chroma', 'ai-vector-store-memory', 'ai-vector-store-pgvector'],
  ['uploads-filesystem', 'uploads-s3'],
  ['encryption-aes', 'encryption-webcrypto'],
  ['jwt-jsonwebtoken', 'jwt-webcrypto'],
  ['i18n-simple'],
  ['config-env'],
  ['permissions-custom'],
  ['middleware-cors-express', 'middleware-cors-hono'],
  ['middleware-cookie-parser-express', 'middleware-cookie-parser-hono'],
  ['middleware-body-parser-express', 'middleware-body-parser-hono'],
  ['payments-capture'],
  [
    'ai-decisions-llm',
    'ai-decisions-jev',
    'ai-decisions-jeff',
    'ai-decisions-kev',
    'ai-decisions-laya',
    'ai-decisions-liquid-d1',
    'ai-decisions-intern-decision',
    'ai-decisions-molecule',
  ],
  [
    'geolocation-molecule',
    'geolocation-photon',
    'geolocation-nominatim',
    'geolocation-google',
    'geolocation-mapbox',
  ],
  [
    'ai-image-generation-molecule',
    'ai-image-generation-openai',
    'ai-image-generation-stability',
    'ai-image-generation-minimax',
  ],
  ['ai-speech-molecule', 'ai-speech-llm'],
  ['web-search-molecule', 'web-search-brave'],
  ['web-content-molecule'],
  ['screenshots-molecule'],
  ['image-molecule'],
  ['document-text-molecule'],
  ['ocr-molecule', 'ocr-llm', 'ocr-tesseract', 'ocr-textract'],
  ['http-fetch', 'http-axios'],
  ['ai-embeddings-molecule', 'ai-embeddings-openai', 'ai-embeddings-gemini'],
  ['ai-summarization-molecule', 'ai-summarization-llm'],
  ['ai-classification-llm'],
  [
    'ai-translation-llm',
    'ai-translation-molecule',
    'ai-translation-google',
    'ai-translation-deepl',
    'ai-translation-amazon',
  ],
  ['ai-rag-llm'],
  ['content-moderation-openai', 'content-moderation-molecule'],
  ['emails-inbound-mailgun'],
  ['monitoring-default'],
  ['notification-center-database'],
  ['uptime-molecule'],
  ['audit-file', 'audit-database'],
  ['feature-flags-database'],
  ['multi-tenancy-schema'],
  ['text-provenance-overlap'],
  [
    'agent-transcript-cursor',
    'agent-transcript-markdown-chat',
    'agent-transcript-molecule-ide',
    'agent-transcript-aider',
    'agent-transcript-codex',
    'agent-transcript-claude-code',
    'agent-transcript-cline',
    'agent-transcript-copilot-chat',
    'agent-transcript-gemini-cli',
    'agent-transcript-opencode',
    'agent-transcript-pi',
    'agent-transcript-autodetect',
  ],
  ['two-factor-otplib'],
  ['oauth-client-generic'],
  ['channel-capture'],
  ['sms-capture', 'sms-twilio', 'sms-vonage'],
  ['push-capture'],
  ['webhook-capture', 'webhook-http', 'webhook-queue'],
  ['sitemap-xml'],
  ['queue-memory', 'queue-rabbitmq', 'queue-redis'],
  ['password-bcrypt', 'password-scrypt'],
  ['emails-mailgun', 'emails-sendgrid', 'emails-capture', 'emails-sendmail', 'emails-ses'],
  ['secrets-env', 'secrets-doppler'],
  ['analytics-posthog', 'analytics-mixpanel', 'analytics-http'],
  ['activity-console', 'activity-http'],
  ['logger-console', 'logger-loglevel'],
  ['error-tracking-console'],
  ['content-markdown'],
  ['upstream-balancer-default'],
  ['process-lifecycle-express'],
  [
    'ai-alibaba',
    'ai-anthropic',
    'ai-deepseek',
    'ai-minimax',
    'ai-moonshot',
    'ai-openai',
    'ai-xai',
    'ai-zhipu',
  ],
].map((items) => items.map((item) => '@molecule/api-' + item))
const family = (name: string): string[] | undefined =>
  families.find((items) => items.includes(name))
const database = families[0]!
const schema = z.object({
  revision: z.string().regex(/^[0-9a-f]{40}$/),
  injected: z.array(z.string()),
  packages: z.array(z.string()),
  DatabaseProvider: z.enum(['sqlite', 'postgresql']),
})
type State = z.infer<typeof schema>

export function detectCSharpProject(start: string): string | undefined {
  for (let dir = resolve(start); ; dir = dirname(dir)) {
    for (const candidate of [dir, join(dir, 'api')]) {
      if (existsSync(join(candidate, manifest)) && existsSync(join(candidate, 'Api.slnx')))
        return candidate
    }
    if (dirname(dir) === dir) return undefined
  }
}

const defaults = [
  '@molecule/api-bond',
  '@molecule/api-resource-user',
  '@molecule/api-database-sqlite',
]
const inventory = z.object({
  packages: z.record(z.string(), z.object({ group: z.string(), status: z.string() })),
})
const librariesFile = 'molecule.csharp.libraries.json'
const librariesSchema = z.object({
  providers: z.array(z.string()).optional(),
  revision: schema.shape.revision,
  packages: z.array(z.string().regex(/^@molecule\/api-[a-z0-9-]+$/)),
})
function select(
  state: State,
  names: string[],
  inject: boolean,
  libraries: string[],
  replace?: string,
): State {
  const next = structuredClone(state)
  if (replace) {
    if (
      !family(replace) ||
      !next.injected.includes(replace) ||
      names.length !== 1 ||
      !family(replace)?.includes(names[0]!)
    )
      throw new Error('Replace the active C# provider with one from the same category.')
    next.packages = next.packages.filter((n) => n !== replace)
    next.injected = next.injected.filter((n) => n !== replace)
  }
  for (const name of names) {
    if (
      !defaults.includes(name) &&
      !libraries.includes(name) &&
      ![
        '@molecule/api-resource-comment',
        '@molecule/api-resource-project',
        '@molecule/api-resource-task',
        '@molecule/api-resource-course',
        '@molecule/api-resource-device',
        '@molecule/api-resource-notification',
        '@molecule/api-notifications-preferences',
        '@molecule/api-resource-bookmark',
        '@molecule/api-resource-follow',
        '@molecule/api-resource-reaction',
        '@molecule/api-git-provider-github',
        '@molecule/api-git-provider-gitlab',
        '@molecule/api-git-provider-gitea',
        '@molecule/api-git-provider-smolforge',
        '@molecule/api-oauth-discord',
        '@molecule/api-oauth-google',
        '@molecule/api-oauth-facebook',
        '@molecule/api-oauth-github',
        '@molecule/api-oauth-gitlab',
        '@molecule/api-oauth-slack',
        '@molecule/api-oauth-twitter',
        '@molecule/api-oauth-linkedin',
        '@molecule/api-notifications-slack',
        '@molecule/api-notifications-webhook',
        '@molecule/api-realtime-ws',
        '@molecule/api-middleware-analytics',
        '@molecule/api-middleware-request-logging',
        '@molecule/api-middleware-cors',
      ].includes(name) &&
      !family(name)
    )
      throw new Error(`${name} is unavailable on the C# backend.`)
    if (!next.packages.includes(name)) next.packages.push(name)
    if (!inject || next.injected.includes(name)) continue
    const providers = family(name)
    if (providers && next.injected.some((n) => providers.includes(n)))
      throw new Error('Use swap --replace to change the active provider.')
    if (database.includes(name)) {
      next.DatabaseProvider = name === '@molecule/api-database-sqlite' ? 'sqlite' : 'postgresql'
    }
    next.injected.push(name)
  }
  return next
}

export async function changeCSharpProject(
  root: string,
  names: string[],
  inject: boolean,
  replace?: string,
): Promise<void> {
  await withProjectLock(root, async () => {
    const path = join(root, manifest)
    const state = schema.parse(JSON.parse(await readFile(path, 'utf8')))
    const catalog = join(root, librariesFile)
    const libraries = existsSync(catalog)
      ? librariesSchema.parse(JSON.parse(await readFile(catalog, 'utf8')))
      : { revision: state.revision, packages: [] }
    if (libraries.revision !== state.revision)
      throw new Error('The C# package catalog does not match the project revision.')
    for (const name of names) {
      if (family(name) && libraries.providers && !libraries.providers.includes(name))
        throw new Error(`${name} is unavailable in this C# runtime revision.`)
    }
    const next = select(state, names, inject, libraries.packages, replace)
    const temp = path + '.' + randomUUID() + '.tmp'
    try {
      await writeFile(temp, JSON.stringify(next, null, 2) + '\n', { flag: 'wx' })
      await rename(temp, path)
    } finally {
      await rm(temp, { force: true })
    }
  })
}

async function materialize(root: string, names: string[]): Promise<State> {
  const temp = await mkdtemp(join(tmpdir(), 'mlcl-csharp-'))
  try {
    const git = async (...args: string[]): Promise<void> => {
      await execa('git', args, { cwd: temp })
    }
    await git('init', '-q')
    await git('remote', 'add', 'origin', 'https://github.com/molecule-dev/molecule.git')
    await git('fetch', '--no-tags', '--depth=1', '--filter=blob:none', 'origin', runtime)
    await git(
      'sparse-checkout',
      'set',
      '--no-cone',
      '/.editorconfig',
      '/csharp/parity.json',
      '/csharp/Molecule.Api',
      '/csharp/Molecule.Core',
      '/csharp/Molecule.Tests/Molecule.Tests.csproj',
      '/csharp/Molecule.Tests/UserTests.cs',
      '/csharp/Molecule.Utilities',
      '/csharp/Molecule.slnx',
      '/csharp/.gitignore',
      '/rust/crates/catalogs/data',
      '/rust/crates/i18n/src/number_symbols.json',
      '/rust/crates/ci-github-actions/data/workflows.json',
      '/rust/crates/molecule-api/src/model_translation_languages.json',
    )
    await git('checkout', '--detach', runtime)
    const parity = join(temp, 'csharp/parity.json')
    const { packages } = inventory.parse(JSON.parse(await readFile(parity, 'utf8')))
    const providers = families.flat().sort()
    for (const name of providers) {
      const entry = packages[name]
      if (!entry || !['partial', 'verified'].includes(entry.status))
        throw new Error(`${name} is unavailable in the pinned C# runtime.`)
    }
    // These libraries ship in the runtime and need no provider-specific configuration.
    const libraries = librariesSchema.parse({
      revision: runtime,
      providers,
      packages: Object.entries(packages)
        .filter(
          ([, entry]) =>
            entry.status === 'verified' &&
            ['core', 'locales', 'utilities', 'ai', 'middleware'].includes(entry.group),
        )
        .map(([name]) => name)
        .sort(),
    })
    const base = names.some((n) => database.includes(n)) ? defaults.slice(0, 2) : defaults
    const throttle = names.some((n) => family(n)?.includes('@molecule/api-rate-limit-memory'))
      ? []
      : ['@molecule/api-rate-limit-memory']
    const state = select(
      { revision: runtime, injected: [], packages: [], DatabaseProvider: 'sqlite' },
      [...base, ...throttle, ...names],
      true,
      libraries.packages,
    )
    await rm(parity)
    await cp(join(temp, 'csharp'), root, { recursive: true })
    await writeFile(join(root, librariesFile), JSON.stringify(libraries, null, 2) + '\n', {
      flag: 'wx',
    })
    const apiProject = join(root, 'Molecule.Api/Molecule.Api.csproj')
    const project = await readFile(apiProject, 'utf8')
    if (!project.includes('Molecule.Utilities.csproj'))
      await writeFile(
        apiProject,
        project.replace(
          '</Project>',
          '  <ItemGroup>\n    <ProjectReference Include="../Molecule.Utilities/Molecule.Utilities.csproj" />\n  </ItemGroup>\n</Project>',
        ),
      )
    await cp(join(temp, '.editorconfig'), join(root, '.editorconfig'))
    await cp(join(temp, 'rust/crates'), join(root, 'catalogs'), { recursive: true })
    await rename(join(root, 'Molecule.slnx'), join(root, 'Api.slnx'))
    const core = join(root, 'Molecule.Core/Molecule.Core.csproj')
    await writeFile(
      core,
      (await readFile(core, 'utf8')).replaceAll('../../rust/crates/', '../catalogs/'),
    )
    const program = join(root, 'Molecule.Api/Program.cs')
    const source = await readFile(program, 'utf8')
    const marker = 'var builder = WebApplication.CreateBuilder(args);'
    if (!source.includes(marker)) throw new Error('The C# host configuration entry point changed.')
    await writeFile(
      program,
      source.replace(
        marker,
        marker +
          '\nbuilder.Configuration.AddJsonFile(Path.GetFullPath("../molecule.csharp.json", builder.Environment.ContentRootPath), optional: false);',
      ),
    )
    return state
  } finally {
    await rm(temp, { force: true, recursive: true })
  }
}

export async function createCSharpProject(
  root: string,
  _name: string,
  names: string[],
  install: boolean,
): Promise<string[]> {
  await mkdir(root, { recursive: true })
  if ((await readdir(root)).length) throw new Error('The C# API directory must be empty.')
  const state = await materialize(root, names)
  await writeFile(join(root, manifest), JSON.stringify(state, null, 2) + '\n', { flag: 'wx' })
  await mkdir(join(root, 'Molecule.Api/Properties'), { recursive: true })
  await writeFile(
    join(root, 'Molecule.Api/Properties/launchSettings.json'),
    JSON.stringify(
      {
        profiles: {
          Api: {
            commandName: 'Project',
            environmentVariables: { ASPNETCORE_ENVIRONMENT: 'Development' },
          },
        },
      },
      null,
      2,
    ) + '\n',
  )
  if (install) await execa('dotnet', ['restore', 'Api.slnx'], { cwd: root })
  return state.packages
}
