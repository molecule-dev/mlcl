/** Manage the selected providers and Spring properties as a single locked update. */
import { randomUUID } from 'node:crypto'
import { readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import { z } from 'zod'

import { withProjectLock } from './project-lock.js'

const schema = z
  .object({
    name: z.string(),
    revision: z.string().regex(/^[a-f0-9]{40}$/),
    packages: z.array(z.string()),
    injected: z.array(z.string()),
  })
  .strict()

type Manifest = z.infer<typeof schema>
const options: Record<string, [string, string]> = {
  '@molecule/api-ai-alibaba': ['ai', 'alibaba'],
  '@molecule/api-ai-anthropic': ['ai', 'anthropic'],
  '@molecule/api-ai-deepseek': ['ai', 'deepseek'],
  '@molecule/api-ai-minimax': ['ai', 'minimax'],
  '@molecule/api-ai-moonshot': ['ai', 'moonshot'],
  '@molecule/api-ai-openai': ['ai', 'openai'],
  '@molecule/api-ai-xai': ['ai', 'xai'],
  '@molecule/api-ai-zhipu': ['ai', 'zhipu'],
  '@molecule/api-password-bcrypt': ['password', 'bcrypt'],
  '@molecule/api-password-scrypt': ['password', 'scrypt'],
  '@molecule/api-instance-leadership-postgresql': ['leadership', 'postgresql'],
  '@molecule/api-rate-limit-memory': ['rate-limit', 'memory'],
  '@molecule/api-rate-limit-redis': ['rate-limit', 'redis'],
  '@molecule/api-logger-console': ['logger', 'console'],
  '@molecule/api-logger-loglevel': ['logger', 'loglevel'],
  '@molecule/api-cache-memory': ['cache', 'memory'],
  '@molecule/api-cache-memcached': ['cache', 'memcached'],
  '@molecule/api-cache-redis': ['cache', 'redis'],
  '@molecule/api-queue-memory': ['queue', 'memory'],
  '@molecule/api-queue-rabbitmq': ['queue', 'rabbitmq'],
  '@molecule/api-secrets-env': ['secrets', 'env'],
  '@molecule/api-secrets-doppler': ['secrets', 'doppler'],
  '@molecule/api-analytics-mixpanel': ['analytics', 'mixpanel'],
  '@molecule/api-analytics-posthog': ['analytics', 'posthog'],
  '@molecule/api-emails-resend': ['emails', 'resend'],
  '@molecule/api-emails-sendgrid': ['emails', 'sendgrid'],
  '@molecule/api-search-meilisearch': ['search', 'meilisearch'],
  '@molecule/api-search-typesense': ['search', 'typesense'],
  '@molecule/api-bond': ['bond', 'true'],
  '@molecule/api-resource-user': ['users', 'true'],
  '@molecule/api-resource-comment': ['comments', 'true'],
  '@molecule/api-realtime-ws': ['realtime', 'true'],
  '@molecule/api-database-sqlite': ['database', 'sqlite'],
  '@molecule/api-database-postgresql': ['database', 'postgresql'],
}
function binding(pkg: string): [string, string] {
  const entry = options[pkg]
  if (!Object.hasOwn(options, pkg) || !entry) throw new Error(`Unsupported Java package: ${pkg}`)
  return entry
}
function properties(data: Manifest): string {
  const selected = new Map<string, string>()
  for (const pkg of data.injected) {
    const [category, value] = binding(pkg)
    if (!data.packages.includes(pkg) || selected.has(category))
      throw new Error(`Conflicting Java bond: ${category}. Use swap to change providers.`)
    selected.set(category, value)
  }
  return Array.from(selected, ([key, value]) => `molecule.${key}=${value}\n`).join('')
}
const settings = 'spring-boot/src/main/resources/molecule.properties'
const manifest = 'molecule.java.json'
function encode(data: Manifest): string {
  return JSON.stringify(data, null, 2) + '\n'
}

/** Write defaults into a newly staged Maven application. */
export async function initializeJavaBonds(
  dir: string,
  name: string,
  revision: string,
  requested: string[],
): Promise<string[]> {
  const packages = [...new Set(['@molecule/api-bond', '@molecule/api-resource-user', ...requested])]
  if (!packages.some((pkg) => binding(pkg)[0] === 'database'))
    packages.push('@molecule/api-database-sqlite')
  const data = { name, revision, packages, injected: packages }
  await writeFile(join(dir, settings), properties(data), { flag: 'wx' })
  await writeFile(join(dir, manifest), encode(data), { flag: 'wx' })
  return packages
}

async function replace(path: string, text: string): Promise<void> {
  const tmp = path + '.' + randomUUID()
  try {
    await writeFile(tmp, text, { flag: 'wx' })
    await rename(tmp, path)
  } finally {
    await rm(tmp, { force: true })
  }
}

/** Validate provider categories and preserve the previous configuration if a write fails. */
export async function changeJavaBonds(
  dir: string,
  names: string[],
  inject: boolean,
  swap?: { replace?: string },
): Promise<void> {
  await withProjectLock(dir, async () => {
    const file = join(dir, manifest)
    const data = schema.parse(JSON.parse(await readFile(file, 'utf8')))
    const config = join(dir, settings)
    const previous = await readFile(config, 'utf8')
    if (previous !== properties(data))
      throw new Error('Java bond properties were edited outside mlcl.')
    for (const name of names) {
      const [category] = binding(name)
      if (swap) {
        const old = data.injected.find((pkg) => binding(pkg)[0] === category)
        if (!old || old === name || (swap.replace && swap.replace !== old))
          throw new Error(`No matching ${category} provider to replace.`)
        data.packages = data.packages.filter((pkg) => pkg !== old)
        data.injected = data.injected.filter((pkg) => pkg !== old)
      }
      if (!data.packages.includes(name)) data.packages.push(name)
      if (inject && !data.injected.includes(name)) data.injected.push(name)
    }
    await replace(config, properties(data))
    try {
      await replace(file, encode(data))
    } catch (error) {
      await replace(config, previous)
      throw error
    }
  })
}
