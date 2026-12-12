/** Create a Rails API and change its provider manifest atomically. */
import { randomBytes, randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'

import { execa } from 'execa'
import { z } from 'zod'

import { withProjectLock } from './project-lock.js'
import { getTemplatesDir } from './scaffold.js'

const runtime = '036e8865134fc1fecac18d8d55021cd17ad61d04'
const manifest = 'molecule.ruby.json'
const providers = {
  ai: ['anthropic', 'openai', 'alibaba', 'deepseek', 'minimax', 'moonshot', 'xai', 'zhipu'],
  password: ['bcrypt', 'scrypt'],
  encryption: ['aes', 'webcrypto'],
  uploads: ['filesystem', 's3', 'mirror', 'encrypted'],
  search: ['meilisearch', 'typesense'],
  'ai-vector-store': ['memory', 'chroma', 'pgvector'],
  database: ['sqlite', 'postgresql'],
  'rate-limit': ['memory', 'redis'],
  'error-tracking': ['console'],
  logger: ['console', 'loglevel', 'axiom'],
  notifications: ['slack', 'webhook'],
  activity: ['console', 'http'],
  sms: ['capture', 'twilio', 'vonage'],
  payments: ['capture'],
  http: ['fetch', 'axios'],
  oauth: ['github', 'gitlab', 'discord', 'linkedin', 'slack', 'facebook', 'twitter'],
  'agent-transcript': [
    'autodetect',
    'aider',
    'claude-code',
    'cline',
    'codex',
    'copilot-chat',
    'cursor',
    'gemini-cli',
    'markdown-chat',
    'molecule-ide',
    'opencode',
    'pi',
  ],
  'text-provenance': ['overlap'],
  'import-export': ['csv'],
  sitemap: ['xml'],
  config: ['env'],
  i18n: ['simple'],
  geolocation: ['google', 'mapbox', 'photon', 'nominatim', 'molecule'],
  'web-search': ['brave', 'molecule'],
  'two-factor': ['otplib'],
  'git-provider': ['github', 'gitlab', 'gitea', 'smolforge'],
  push: ['capture', 'notifications-molecule'],
  uptime: ['fetch', 'molecule'],
  'upstream-balancer': ['default'],
  'content-moderation': ['molecule', 'openai'],
  'ai-translation': ['molecule'],
  'ai-summarization': ['molecule'],
  'ai-embeddings': ['molecule', 'openai', 'gemini'],
  'ai-speech': ['molecule', 'openai', 'elevenlabs'],
  'ai-image-generation': ['molecule'],
  'web-content': ['molecule'],
  screenshots: ['molecule'],
  'document-text': ['molecule'],
  ocr: ['molecule'],
  image: ['molecule'],
  channel: ['capture'],
  webhook: ['capture', 'http', 'queue'],
  'ai-decisions': ['jeff', 'jev', 'kev', 'laya', 'intern-decision', 'liquid-d1', 'molecule'],
  permissions: ['custom', 'casbin'],
  'fx-rates': ['ecb', 'openexchange'],
  'crypto-prices': ['coingecko', 'coinmarketcap'],
  'equity-prices': ['alpha-vantage', 'iex', 'polygon'],
  weather: ['open-meteo', 'openweather'],
  cache: ['memory', 'redis', 'memcached'],
  emails: ['capture', 'mailgun', 'sendgrid', 'sendmail', 'resend', 'ses'],
  analytics: ['http', 'mixpanel', 'posthog', 'axiom'],
  secrets: ['env', 'doppler', 'molecule'],
  queue: ['memory', 'redis', 'rabbitmq'],
  realtime: ['ws'],
}
const slots = new Map(
  Object.entries(providers).flatMap(([slot, names]) =>
    names.map((name) => ['@molecule/api-' + slot + '-' + name, slot] as const),
  ),
)
const resources = new Set(
  [
    'user',
    'comment',
    'article',
    'device',
    'follow',
    'reaction',
    'bookmark',
    'tag',
    'task',
    'address',
    'wiki-page',
  ].map((name) => '@molecule/api-resource-' + name),
)
for (const name of ['reputation', 'notifications-preferences', 'streak'])
  resources.add('@molecule/api-' + name)
const schema = z
  .object({
    name: z.string().min(1),
    runtime: z.string().regex(/^[a-f0-9]{40}$/),
    packages: z.array(z.string()),
    injected: z.array(z.string()),
  })
  .strict()
type Project = z.infer<typeof schema>

/** Whether this directory contains the Ruby manifest and its Bundler project. */
export function isRubyProject(dir: string): boolean {
  return existsSync(join(dir, manifest)) && existsSync(join(dir, 'Gemfile'))
}

/** Find the standalone or paired API from a project subdirectory. */
export function detectRubyProject(start: string): string | undefined {
  for (let dir = resolve(start); ; dir = dirname(dir)) {
    if (isRubyProject(dir)) return dir
    if (isRubyProject(join(dir, 'api'))) return join(dir, 'api')
    if (dirname(dir) === dir) return undefined
  }
}

function select(project: Project, requested: string[], inject: boolean, replace?: string): void {
  const packages = new Set(project.packages)
  const active = new Set(project.injected)
  for (const name of requested) {
    const slot = slots.get(name)
    if (!slot && !resources.has(name)) throw new Error(`${name} is unavailable for Ruby.`)
    const current = slot && [...active].find((item) => slots.get(item) === slot)
    if (replace && (!slot || current !== replace))
      throw new Error(`${replace} is not the active ${slot ?? 'provider'} bond.`)
    if (current && current !== name && inject) {
      if (!replace) throw new Error(`Use swap --replace ${current} to change the active bond.`)
      active.delete(current)
      packages.delete(current)
    }
    packages.add(name)
    if (inject) active.add(name)
  }
  project.packages = [...packages].sort()
  project.injected = [...active].sort()
}

/** Serialize changes and leave the previous manifest intact on validation failure. */
export async function changeRubyProject(
  root: string,
  names: string[],
  inject: boolean,
  replace?: string,
): Promise<void> {
  await withProjectLock(root, async () => {
    const file = join(root, manifest)
    const project = schema.parse(JSON.parse(await readFile(file, 'utf8')))
    select(project, names, inject, replace)
    const temp = file + '.' + randomUUID()
    try {
      await writeFile(temp, JSON.stringify(project, null, 2) + '\n', { flag: 'wx' })
      await rename(temp, file)
    } finally {
      await rm(temp, { force: true })
    }
  })
}

/** Write the Rails application and install the immutable runtime revision. */
export async function createRubyProject(
  root: string,
  name: string,
  requested: string[],
  install: boolean,
): Promise<string[]> {
  const project: Project = { name, runtime, packages: [], injected: [] }
  const defaults = [
    'database-sqlite',
    'password-bcrypt',
    'rate-limit-memory',
    'cache-memory',
    'queue-memory',
    'emails-capture',
    'secrets-env',
    'realtime-ws',
    'resource-user',
  ].map((suffix) => '@molecule/api-' + suffix)
  const selected = new Set(requested.map((item) => slots.get(item)).filter(Boolean))
  select(
    project,
    [...defaults.filter((item) => !selected.has(slots.get(item))), ...requested],
    true,
  )
  const files = new Map<string, string>()
  for (const path of [
    'Gemfile',
    'config.ru',
    'config/environment.rb',
    'config/providers.rb',
    'spec/api_spec.rb',
  ]) {
    const content = await readFile(join(getTemplatesDir(), 'ruby', path + '.tpl'), 'utf8')
    files.set(path, content.replace('__MOLECULE_SHA__', runtime))
  }
  files.set(manifest, JSON.stringify(project, null, 2) + '\n')
  files.set('.gitignore', '.development-secret\n*.sqlite3*\nlog/\ntmp/\n.bundle/\nvendor/bundle/\n')
  files.set('.development-secret', randomBytes(64).toString('hex') + '\n')
  files.set(
    '.rubocop.yml',
    "AllCops:\n  TargetRubyVersion: 3.3\n  NewCops: enable\n  Exclude:\n    - 'vendor/**/*'\n",
  )
  for (const path of [...files.keys(), 'Gemfile.lock']) {
    if (existsSync(join(root, path))) throw new Error('Ruby scaffold would overwrite ' + path)
  }
  for (const [path, content] of files) {
    await mkdir(dirname(join(root, path)), { recursive: true })
    await writeFile(join(root, path), content, {
      flag: 'wx',
      mode: path === '.development-secret' ? 0o600 : 0o644,
    })
  }
  if (install) await execa('bundle', ['install'], { cwd: root })
  return project.packages
}
