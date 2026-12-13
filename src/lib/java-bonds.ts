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
  '@molecule/api-two-factor-otplib': ['two-factor', 'otplib'],
  '@molecule/api-ocr-molecule': ['ocr', 'molecule'],
  '@molecule/api-pdf-molecule': ['pdf', 'molecule'],
  '@molecule/api-image-molecule': ['image', 'molecule'],
  '@molecule/api-document-text-molecule': ['document-text', 'molecule'],
  '@molecule/api-screenshots-molecule': ['screenshots', 'molecule'],
  '@molecule/api-uptime-molecule': ['uptime', 'molecule'],
  '@molecule/api-activity-capture': ['activity-capture', 'true'],
  '@molecule/api-push-capture': ['push-notifications', 'capture'],
  '@molecule/api-channel-discord': ['channel', 'discord'],
  '@molecule/api-channel-slack': ['channel', 'slack'],
  '@molecule/api-channel-telegram': ['channel', 'telegram'],
  '@molecule/api-channel-messenger': ['channel', 'messenger'],
  '@molecule/api-channel-whatsapp': ['channel', 'whatsapp'],
  '@molecule/api-text-provenance-overlap': ['text-provenance', 'overlap'],
  '@molecule/api-link-preview': ['link-preview', 'true'],
  '@molecule/api-oembed': ['oembed', 'true'],
  '@molecule/api-channel-capture': ['channel', 'capture'],
  '@molecule/api-webhook-capture': ['webhook', 'capture'],
  '@molecule/api-ai-embeddings-molecule': ['ai-embeddings', 'molecule'],
  '@molecule/api-ai-image-generation-molecule': ['ai-image-generation', 'molecule'],
  '@molecule/api-ai-speech-molecule': ['ai-speech', 'molecule'],
  '@molecule/api-ai-translation-llm': ['ai-translation', 'llm'],
  '@molecule/api-ocr-llm': ['ocr', 'llm'],
  '@molecule/api-ai-summarization-llm': ['ai-summarization.llm', 'true'],
  '@molecule/api-ai-classification-llm': ['ai-classification.llm', 'true'],
  '@molecule/api-ai-rag-llm': ['ai-rag.llm', 'true'],
  '@molecule/api-ai-decisions-llm': ['ai-decisions.llm', 'true'],
  '@molecule/api-ai-translation-google': ['ai-translation', 'google'],
  '@molecule/api-ai-translation-deepl': ['ai-translation', 'deepl'],
  '@molecule/api-geolocation-google': ['geolocation', 'google'],
  '@molecule/api-geolocation-mapbox': ['geolocation', 'mapbox'],
  '@molecule/api-geolocation-photon': ['geolocation', 'photon'],
  '@molecule/api-geolocation-nominatim': ['geolocation', 'nominatim'],
  '@molecule/api-payments-paypal': ['payments', 'paypal'],
  '@molecule/api-payments-stripe': ['payments', 'stripe'],
  '@molecule/api-ai-translation-molecule': ['ai-translation', 'molecule'],
  '@molecule/api-analytics-http': ['analytics', 'http'],
  '@molecule/api-analytics-axiom': ['analytics', 'axiom'],
  '@molecule/api-logger-axiom': ['logger', 'axiom'],
  '@molecule/api-flights-amadeus': ['flights', 'amadeus'],
  '@molecule/api-hotels-amadeus': ['hotels', 'amadeus'],
  '@molecule/api-travel-amadeus': ['travel', 'amadeus'],
  '@molecule/api-search-sqlite': ['search', 'sqlite'],
  '@molecule/api-search-postgres': ['search', 'postgres'],
  '@molecule/api-geolocation-molecule': ['geolocation', 'molecule'],
  '@molecule/api-web-content-molecule': ['web-content', 'molecule'],
  '@molecule/api-web-search-molecule': ['web-search', 'molecule'],
  '@molecule/api-push-notifications-molecule': ['push-notifications', 'molecule'],
  '@molecule/api-ai-summarization-molecule': ['ai-summarization.molecule', 'true'],
  '@molecule/api-ai-decisions-molecule': ['ai-decisions.molecule', 'true'],
  '@molecule/api-audit-file': ['audit', 'file'],
  '@molecule/api-permissions-custom': ['permissions', 'custom'],
  '@molecule/api-error-tracking-console': ['error-tracking', 'console'],
  '@molecule/api-encryption-webcrypto': ['encryption', 'webcrypto'],
  '@molecule/api-encryption-aes': ['encryption', 'aes'],
  '@molecule/api-sitemap-xml': ['sitemap', 'xml'],
  '@molecule/api-content-markdown': ['content', 'markdown'],
  '@molecule/api-deploy-rollout-default': ['deploy-rollout', 'default'],
  '@molecule/api-monitoring-default': ['monitoring', 'default'],
  '@molecule/api-process-lifecycle-express': ['process-lifecycle', 'express'],
  '@molecule/api-upstream-balancer-default': ['upstream-balancer', 'default'],
  '@molecule/api-activity-http': ['activity', 'http'],
  '@molecule/api-activity-console': ['activity', 'console'],
  '@molecule/api-notifications-webhook': ['notifications.webhook', 'true'],
  '@molecule/api-notifications-slack': ['notifications.slack', 'true'],
  '@molecule/api-i18n-simple': ['i18n', 'simple'],
  '@molecule/api-uptime-fetch': ['uptime', 'fetch'],
  '@molecule/api-agent-transcript-aider': ['agent-transcript', 'aider'],
  '@molecule/api-agent-transcript-pi': ['agent-transcript', 'pi'],
  '@molecule/api-agent-transcript-opencode': ['agent-transcript', 'opencode'],
  '@molecule/api-agent-transcript-gemini-cli': ['agent-transcript', 'gemini-cli'],
  '@molecule/api-agent-transcript-copilot-chat': ['agent-transcript', 'copilot-chat'],
  '@molecule/api-agent-transcript-molecule-ide': ['agent-transcript', 'molecule-ide'],
  '@molecule/api-agent-transcript-markdown-chat': ['agent-transcript', 'markdown-chat'],
  '@molecule/api-agent-transcript-claude-code': ['agent-transcript', 'claude-code'],
  '@molecule/api-agent-transcript-cline': ['agent-transcript', 'cline'],
  '@molecule/api-agent-transcript-cursor': ['agent-transcript', 'cursor'],
  '@molecule/api-agent-transcript-codex': ['agent-transcript', 'codex'],
  '@molecule/api-agent-transcript-autodetect': ['agent-transcript', 'autodetect'],
  '@molecule/api-ai-decisions-jeff': ['ai-decisions.jeff', 'true'],
  '@molecule/api-ai-decisions-kev': ['ai-decisions.kev', 'true'],
  '@molecule/api-ai-decisions-laya': ['ai-decisions.laya', 'true'],
  '@molecule/api-ai-decisions-jev': ['ai-decisions.jev', 'true'],
  '@molecule/api-ai-decisions-intern-decision': ['ai-decisions.intern-decision', 'true'],
  '@molecule/api-ai-decisions-liquid-d1': ['ai-decisions.liquid-d1', 'true'],
  '@molecule/api-oauth-apple': ['oauth.apple', 'true'],
  '@molecule/api-oauth-discord': ['oauth.discord', 'true'],
  '@molecule/api-oauth-facebook': ['oauth.facebook', 'true'],
  '@molecule/api-oauth-github': ['oauth.github', 'true'],
  '@molecule/api-oauth-gitlab': ['oauth.gitlab', 'true'],
  '@molecule/api-oauth-google': ['oauth.google', 'true'],
  '@molecule/api-oauth-linkedin': ['oauth.linkedin', 'true'],
  '@molecule/api-oauth-microsoft': ['oauth.microsoft', 'true'],
  '@molecule/api-oauth-slack': ['oauth.slack', 'true'],
  '@molecule/api-oauth-twitter': ['oauth.twitter', 'true'],
  '@molecule/api-uploads-filesystem': ['uploads', 'filesystem'],
  '@molecule/api-uploads-s3': ['uploads', 's3'],
  '@molecule/api-jwt-jsonwebtoken': ['jwt', 'jsonwebtoken'],
  '@molecule/api-jwt-webcrypto': ['jwt', 'webcrypto'],
  '@molecule/api-ai-vector-store-memory': ['ai-vector-store', 'memory'],
  '@molecule/api-ai-vector-store-pgvector': ['ai-vector-store', 'pgvector'],
  '@molecule/api-ai-vector-store-chroma': ['ai-vector-store', 'chroma'],
  '@molecule/api-ai-embeddings-openai': ['ai-embeddings', 'openai'],
  '@molecule/api-ai-alibaba': ['ai', 'alibaba'],
  '@molecule/api-ai-anthropic': ['ai', 'anthropic'],
  '@molecule/api-ai-deepseek': ['ai', 'deepseek'],
  '@molecule/api-ai-google': ['ai', 'google'],
  '@molecule/api-ai-local': ['ai', 'local'],
  '@molecule/api-ai-minimax': ['ai', 'minimax'],
  '@molecule/api-ai-moonshot': ['ai', 'moonshot'],
  '@molecule/api-ai-openai': ['ai', 'openai'],
  '@molecule/api-ai-xai': ['ai', 'xai'],
  '@molecule/api-ai-zhipu': ['ai', 'zhipu'],
  '@molecule/api-audit-database': ['audit', 'database'],
  '@molecule/api-content-classifier-molecule': ['content-classifier', 'molecule'],
  '@molecule/api-content-classifier-openai': ['content-classifier', 'openai'],
  '@molecule/api-emails-mailgun': ['emails', 'mailgun'],
  '@molecule/api-emails-sendmail': ['emails', 'sendmail'],
  '@molecule/api-emails-ses': ['emails', 'ses'],
  '@molecule/api-notification-center-database': ['notification-center', 'database'],
  '@molecule/api-queue-sqs': ['queue', 'sqs'],
  '@molecule/api-web-search-brave': ['web-search', 'brave'],
  '@molecule/api-webhook-http': ['webhook', 'http'],
  '@molecule/api-webhook-queue': ['webhook', 'queue'],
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
  '@molecule/api-emails-capture': ['emails', 'capture'],
  '@molecule/api-sms-capture': ['sms', 'capture'],
  '@molecule/api-sms-twilio': ['sms', 'twilio'],
  '@molecule/api-sms-vonage': ['sms', 'vonage'],
  '@molecule/api-feature-flags-database': ['feature-flags', 'database'],
  '@molecule/api-emails-resend': ['emails', 'resend'],
  '@molecule/api-emails-sendgrid': ['emails', 'sendgrid'],
  '@molecule/api-search-meilisearch': ['search', 'meilisearch'],
  '@molecule/api-search-typesense': ['search', 'typesense'],
  '@molecule/api-bond': ['bond', 'true'],
  '@molecule/api-resource-user': ['users', 'true'],
  '@molecule/api-resource-comment': ['comments', 'true'],
  '@molecule/api-realtime-ws': ['realtime', 'true'],
  '@molecule/api-database-mysql': ['database', 'mysql'],
  '@molecule/api-notifications-preferences': ['notifications-preferences', 'true'],
  '@molecule/api-streak': ['streak', 'true'],
  '@molecule/api-reputation': ['reputation', 'true'],
  '@molecule/api-resource-address': ['addresses', 'true'],
  '@molecule/api-resource-task': ['tasks', 'true'],
  '@molecule/api-resource-journal-entry': ['journal', 'true'],
  '@molecule/api-resource-follow': ['follows', 'true'],
  '@molecule/api-resource-bookmark': ['bookmarks', 'true'],
  '@molecule/api-resource-reaction': ['reactions', 'true'],
  '@molecule/api-crypto-prices-coingecko': ['crypto-prices', 'coingecko'],
  '@molecule/api-crypto-prices-coinmarketcap': ['crypto-prices', 'coinmarketcap'],
  '@molecule/api-equity-prices-alpha-vantage': ['equity-prices', 'alpha-vantage'],
  '@molecule/api-equity-prices-iex': ['equity-prices', 'iex'],
  '@molecule/api-equity-prices-polygon': ['equity-prices', 'polygon'],
  '@molecule/api-payments-apple': ['payments', 'apple'],
  '@molecule/api-payments-revenuecat': ['payments', 'revenuecat'],
  '@molecule/api-payments-google': ['payments', 'google'],
  '@molecule/api-payments-capture': ['payments', 'capture'],
  '@molecule/api-weather-open-meteo': ['weather', 'open-meteo'],
  '@molecule/api-weather-openweather': ['weather', 'openweather'],
  '@molecule/api-fx-rates-ecb': ['fx-rates', 'ecb'],
  '@molecule/api-fx-rates-openexchange': ['fx-rates', 'openexchange'],
  '@molecule/api-database-sqlite': ['database', 'sqlite'],
  '@molecule/api-database-postgresql': ['database', 'postgresql'],
}
async function moduleCatalog(dir: string): Promise<Set<string>> {
  const path = join(dir, 'spring-boot/src/main/resources/dev/molecule/modules.json')
  try {
    const raw = JSON.parse(await readFile(path, 'utf8'))
    return new Set(z.array(z.string().regex(/^@molecule\/api-[a-z0-9-]+$/)).parse(raw))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return new Set()
    throw error
  }
}
function binding(pkg: string, catalog: Set<string>): [string, string] {
  if (catalog.has(pkg)) return ['module', pkg]
  const entry = options[pkg]
  if (!Object.hasOwn(options, pkg) || !entry) throw new Error(`Unsupported Java package: ${pkg}`)
  return entry
}
function properties(data: Manifest, catalog: Set<string>): string {
  const modules = new Set<string>()
  const selected = new Map<string, string>()
  for (const pkg of data.injected) {
    const [category, value] = binding(pkg, catalog)
    if (category === 'module') {
      if (!data.packages.includes(pkg) || modules.has(pkg))
        throw new Error(`Invalid Java module: ${pkg}`)
      modules.add(pkg)
      continue
    }
    if (!data.packages.includes(pkg) || selected.has(category))
      throw new Error(`Conflicting Java bond: ${category}. Use swap to change providers.`)
    if (category.startsWith('oauth.')) selected.set('oauth.enabled', 'true')
    selected.set(category, value)
  }
  if (modules.size) selected.set('modules', [...modules].join(','))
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
  const catalog = await moduleCatalog(dir)
  const packages = [...new Set(['@molecule/api-bond', '@molecule/api-resource-user', ...requested])]
  if (!packages.some((pkg) => binding(pkg, catalog)[0] === 'database'))
    packages.push('@molecule/api-database-sqlite')
  const data = { name, revision, packages, injected: packages }
  await writeFile(join(dir, settings), properties(data, catalog), { flag: 'wx' })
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
    const catalog = await moduleCatalog(dir)
    const file = join(dir, manifest)
    const data = schema.parse(JSON.parse(await readFile(file, 'utf8')))
    const config = join(dir, settings)
    const previous = await readFile(config, 'utf8')
    if (previous !== properties(data, catalog))
      throw new Error('Java bond properties were edited outside mlcl.')
    for (const name of names) {
      const [category] = binding(name, catalog)
      if (swap) {
        if (category === 'module')
          throw new Error('Java core modules cannot replace provider bonds.')
        const old = data.injected.find((pkg) => binding(pkg, catalog)[0] === category)
        if (!old || old === name || (swap.replace && swap.replace !== old))
          throw new Error(`No matching ${category} provider to replace.`)
        data.packages = data.packages.filter((pkg) => pkg !== old)
        data.injected = data.injected.filter((pkg) => pkg !== old)
      }
      if (!data.packages.includes(name)) data.packages.push(name)
      if (inject && !data.injected.includes(name)) data.injected.push(name)
    }
    await replace(config, properties(data, catalog))
    try {
      await replace(file, encode(data))
    } catch (error) {
      await replace(config, previous)
      throw error
    }
  })
}
