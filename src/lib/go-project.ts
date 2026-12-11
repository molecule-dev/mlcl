/** Go API project detection, package planning, and generated provider wiring. */

import { randomBytes, randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import {
  chmod,
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  rename,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'

import { CLI_COMMAND } from '#cli-command'
import { execa } from 'execa'
import semver from 'semver'
import { z } from 'zod'

import { goAnalyticsEnvironment, goAnalyticsPackage, goAnalyticsWiring } from './go-analytics.js'
import { goCacheEnvironment, goCachePackage, goCacheWiring } from './go-cache.js'
import { goCaptureWiring } from './go-capture.js'
import { goChatEnvironment, goChatSwapSource, goChatWiring } from './go-chat.js'
import {
  goCodeSandboxEnvironment,
  goCodeSandboxPackage,
  goCodeSandboxWiring,
} from './go-code-sandbox.js'
import {
  goClassifierEnvironment,
  goClassifierPackage,
  goClassifierWiring,
} from './go-content-moderation.js'
import { goCronEnvironment, goCronPackage, goCronWiring, goDefaultCron } from './go-cron.js'
import {
  goDeliveryEnvironment,
  goDeliverySelection,
  goDeliveryWiring,
  goEmailTransportPackage,
} from './go-delivery.js'
import { prepareGoEmbeddingWorker } from './go-embedding-worker.js'
import {
  goEmbeddingsEnvironment,
  goEmbeddingsPackage,
  goEmbeddingsWiring,
} from './go-embeddings.js'
import {
  goErrorTrackingEnvironment,
  goErrorTrackingPackage,
  goErrorTrackingWiring,
} from './go-error-tracking.js'
import { goESignEnvironment, goESignProvider, goESignWiring } from './go-esign.js'
import {
  goExternalAuthEnvironment,
  goExternalAuthProvider,
  goExternalAuthWiring,
} from './go-external-auth.js'
import {
  goGeolocationEnvironment,
  goGeolocationPackage,
  goGeolocationWiring,
} from './go-geolocation.js'
import { goDefaultHTTP, goHTTPEnvironment, goHTTPPackage, goHTTPWiring } from './go-http.js'
import { goImageEnvironment, goImagePackage, goImageWiring } from './go-image.js'
import {
  goImageGenerationEnvironment,
  goImageGenerationPackage,
  goImageGenerationWiring,
} from './go-image-generation.js'
import { goKYCEnvironment, goKYCProvider, goKYCWiring } from './go-kyc.js'
import { goLibraryWiring } from './go-libraries.js'
import {
  goDefaultLogger,
  goLoggerEnvironment,
  goLoggerPackage,
  goLoggerWiring,
} from './go-logger.js'
import {
  goModelHostingEnvironment,
  goModelHostingPackage,
  goModelHostingWiring,
} from './go-model-hosting.js'
import { goOAuthEnvironment, goOAuthSwapSource, goOAuthWiring } from './go-oauth.js'
import { goOCREnvironment, goOCRPackage, goOCRWiring } from './go-ocr.js'
import { goDefaultPassword, goPasswordPackage, goPasswordWiring } from './go-passwords.js'
import { goPaymentEnvironment, goPaymentPackage, goPaymentWiring } from './go-payments.js'
import {
  GO_PGLITE_PACKAGE,
  goPGliteEnvironment,
  goPGliteWiring,
  prepareGoPGliteWorker,
} from './go-pglite.js'
import {
  enableGoProcessLifecycle,
  goDefaultProcessLifecycle,
  goMainSource,
  goProcessLifecyclePackage,
  goProcessLifecycleWiring,
} from './go-process-lifecycle.js'
import {
  goDefaultQueue,
  goQueueEnvironment,
  goQueuePackage,
  goQueueWiring,
  prepareGoQueueWorker,
} from './go-queue.js'
import { goRealtimePackage, goRealtimeWiring } from './go-realtime.js'
import { goShippingEnvironment, goShippingPackage, goShippingWiring } from './go-shipping.js'
import { goSMSEnvironment, goSMSPackage, goSMSWiring } from './go-sms.js'
import { goSpeechEnvironment, goSpeechPackage, goSpeechWiring } from './go-speech.js'
import {
  goStorageSearchEnvironment,
  goStorageSearchSelection,
  goStorageSearchWiring,
} from './go-storage-search.js'
import {
  goSummarizationEnvironment,
  goSummarizationProvider,
  goSummarizationWiring,
} from './go-summarization.js'
import {
  goDefaultTemplating,
  goTemplatingEnvironment,
  goTemplatingPackage,
  goTemplatingWiring,
} from './go-templating.js'
import {
  goTranslationEnvironment,
  goTranslationPackage,
  goTranslationWiring,
} from './go-translation.js'
import {
  goDefaultUptime,
  goUptimeEnvironment,
  goUptimePackage,
  goUptimeWiring,
} from './go-uptime.js'
import {
  goVectorStoreEnvironment,
  goVectorStorePackage,
  goVectorStoreWiring,
} from './go-vector-store.js'
import {
  goVideoGenerationEnvironment,
  goVideoGenerationProvider,
  goVideoGenerationWiring,
} from './go-video-generation.js'
import {
  goVideoRoomsEnvironment,
  goVideoRoomsPackage,
  goVideoRoomsWiring,
} from './go-video-rooms.js'
import {
  goWebContentEnvironment,
  goWebContentPackage,
  goWebContentWiring,
} from './go-web-content.js'
import { goWebSearchEnvironment, goWebSearchPackage, goWebSearchWiring } from './go-web-search.js'
import { goWebhookPackage, goWebhookWiring } from './go-webhook.js'
import { withProjectLock } from './project-lock.js'
import { getRawRegistry } from './registry.js'
import { getTemplatesDir } from './scaffold.js'
import type { GoApiRegistry } from './schema.js'

const STATE_FILE = 'molecule.go.json'
const WIRING_FILE = 'molecule_generated.go'
const GO_MOD = 'go.mod'
const GO_SUM = 'go.sum'
const MAIN_FILE = 'main.go'
const IGNORE_ENTRIES = ['.env', '.mlcl-build/', '.mlcl-go-*/', 'go-app.sqlite*', 'node_modules/']
const SWAP_KINDS = [
  ['database', 'database'],
  ['analytics', 'analytics'],
  ['cache', 'cache'],
  ['chat', 'chat'],
  ['codeSandbox', 'code sandbox'],
  ['cron', 'cron'],
  ['emailTransport', 'email transport'],
  ['smtp', 'email transport'],
  ['embeddings', 'embeddings'],
  ['errorTracking', 'error tracking'],
  ['geolocation', 'geolocation'],
  ['http', 'HTTP client'],
  ['image', 'image'],
  ['imageGeneration', 'image generation'],
  ['logger', 'logger'],
  ['modelHosting', 'model hosting'],
  ['moderationClassifier', 'moderation classifier'],
  ['oauth', 'OAuth'],
  ['ocr', 'OCR'],
  ['passwordHash', 'password'],
  ['paymentProvider', 'payments'],
  ['queue', 'queue'],
  ['rateLimiter', 'rate limiter'],
  ['realtime', 'realtime'],
  ['permissionsProvider', 'permissions'],
  ['search', 'search'],
  ['shipping', 'shipping'],
  ['sms', 'SMS'],
  ['speech', 'speech'],
  ['templating', 'templating'],
  ['translation', 'translation'],
  ['uploads', 'uploads'],
  ['uptime', 'uptime'],
  ['vectorStore', 'vector store'],
  ['videoRooms', 'video rooms'],
  ['webContent', 'web content'],
  ['webSearch', 'web search'],
  ['webhookCapture', 'webhook'],
  ['webhookHTTP', 'webhook'],
  ['webhookQueue', 'webhook'],
] as const
const STATE = z.object({
  version: z.literal(1),
  requested: z.array(z.string()),
  injected: z.array(z.string()),
})
type State = z.infer<typeof STATE>

/** Whether a directory is a generated Go API workspace. */
export function isGoProject(root: string): boolean {
  return existsSync(join(root, STATE_FILE)) && existsSync(join(root, GO_MOD))
}

/** Resolve the Go API from a standalone project or a mixed workspace. */
export function detectGoProject(start: string): string | undefined {
  for (let dir = resolve(start); ; dir = dirname(dir)) {
    if (isGoProject(dir)) return dir
    const api = join(dir, 'api')
    if (isGoProject(api)) return api
    if (dirname(dir) === dir) return undefined
  }
}

function config(): GoApiRegistry {
  const registry = getRawRegistry().goApi
  if (!registry) throw new Error('The active Molecule registry has no Go backend configuration.')
  return registry
}

function resolvePackages(registry: GoApiRegistry, names: string[]): string[] {
  const found = new Set<string>()
  const pending = [...names]
  for (const name of pending) {
    if (found.has(name)) continue
    if (!Object.hasOwn(registry.packages, name)) {
      throw new Error(`${name} is unavailable on the Go backend.`)
    }
    found.add(name)
    pending.push(...(registry.packages[name]?.requires ?? []))
  }
  const packages = [...found].sort()
  const defaults = [
    goDefaultCron(registry, packages),
    goDefaultHTTP(registry, packages),
    goDefaultLogger(registry, packages),
    goDefaultQueue(registry, packages),
    goDefaultTemplating(registry, packages),
    goDefaultUptime(registry, packages),
    goDefaultProcessLifecycle(registry, packages),
  ].filter((name) => name !== undefined)
  return defaults.length ? resolvePackages(registry, [...packages, ...defaults]) : packages
}

function databasePackage(registry: GoApiRegistry, names: string[]): string {
  const databases = names.filter((name) => registry.packages[name]?.database)
  if (databases.length > 1) {
    throw new Error(`Select one Go database provider. Use ${CLI_COMMAND} swap to change providers.`)
  }
  return databases[0] ?? registry.defaultDatabase
}

function rateLimiterPackage(registry: GoApiRegistry, names: string[]): string | undefined {
  const [selected, ...others] = names.filter((name) => registry.packages[name]?.rateLimiter)
  if (others.length) {
    throw new Error(
      `Select one Go rate limiter provider. Use ${CLI_COMMAND} swap to change providers.`,
    )
  }
  return selected
}

function permissionsPackage(registry: GoApiRegistry, names: string[]): string | undefined {
  const [selected, ...others] = names.filter((name) => registry.packages[name]?.permissionsProvider)
  if (others.length) throw new Error('Select one Go permissions provider.')
  return selected
}

function stateText(state: State): string {
  return JSON.stringify(state, null, 2) + '\n'
}

async function template(file: string): Promise<string> {
  return readFile(join(getTemplatesDir(), 'go-api', `${file}.tpl`), 'utf8')
}

async function wiring(registry: GoApiRegistry, packages: string[]): Promise<string> {
  const password = goPasswordWiring(registry, packages)
  const kyc = goKYCProvider(registry, packages)
  const libraries = goLibraryWiring(
    registry,
    kyc
      ? packages.filter((name) => registry.packages[name]?.library?.path !== 'core/kyc')
      : packages,
  )
  const localeCatalogs = packages
    .map((name) => registry.packages[name]?.localeCatalog)
    .filter((catalog) => catalog !== undefined)
    .map((catalog) => `\t\t\t${JSON.stringify(catalog)},\n`)
    .join('')
  const databaseName = databasePackage(registry, packages)
  const database = registry.packages[databaseName]?.database
  if (!database) throw new Error('The Go registry has no default database provider.')
  const env = JSON.stringify(database.env)
  const fallback =
    database.fallback === undefined
      ? `return nil, errors.New(${JSON.stringify(`Configure ${database.env} before starting the API`)})`
      : `connection = ${JSON.stringify(database.fallback)}`
  const openDatabase =
    databaseName === GO_PGLITE_PACKAGE
      ? await goPGliteWiring(template, database.int8AsStringEnv)
      : `\tpool, err := database.${database.env === 'MYSQL_URL' ? 'OpenApplication' : 'Open'}(ctx, connection)\n`
  const resources = packages
    .map((name) => registry.packages[name]?.resource)
    .filter((name) => name !== undefined)
    .map((name) => `\t\t\tapp.${name},\n`)
    .join('')
  const oauth = await goOAuthWiring(registry, packages, template)
  const externalAuth = goExternalAuthProvider(registry, packages)
  const externalAuthWiring = await goExternalAuthWiring(registry.module, externalAuth, template)
  const esign = goESignProvider(registry, packages)
  const esignWiring = await goESignWiring(registry.module, esign, template)
  const kycWiring = await goKYCWiring(registry.module, kyc, template)
  const shipping = registry.packages[goShippingPackage(registry, packages) ?? '']?.shipping
  const shippingWiring = await goShippingWiring(registry.module, shipping, template)
  const classifier =
    registry.packages[goClassifierPackage(registry, packages) ?? '']?.moderationClassifier
  const classifierWiring = await goClassifierWiring(registry.module, classifier, template)
  const chatWiring = await goChatWiring(registry, packages, template)
  const flagProviders = packages
    .map((name) => registry.packages[name]?.featureFlags)
    .filter((provider) => provider !== undefined)
  if (flagProviders.length > 1) throw new Error('Select one Go feature flags provider.')
  const [flags] = flagProviders
  const notificationProviders = packages
    .map((name) => registry.packages[name]?.notificationCenter)
    .filter((provider) => provider !== undefined)
  if (notificationProviders.length > 1)
    throw new Error('Select one Go notification center provider.')
  const [notifications] = notificationProviders
  const rateLimiter = registry.packages[rateLimiterPackage(registry, packages) ?? '']?.rateLimiter
  const redis = rateLimiter?.kind === 'redis'
  const cache = registry.packages[goCachePackage(registry, packages) ?? '']?.cache
  const cacheWiring = await goCacheWiring(registry.module, cache, template)
  const analytics = registry.packages[goAnalyticsPackage(registry, packages) ?? '']?.analytics
  const analyticsWiring = await goAnalyticsWiring(registry.module, analytics, template)
  const embeddings = registry.packages[goEmbeddingsPackage(registry, packages) ?? '']?.embeddings
  const embeddingsWiring = await goEmbeddingsWiring(registry.module, embeddings, template)
  const translation = registry.packages[goTranslationPackage(registry, packages) ?? '']?.translation
  const translationWiring = await goTranslationWiring(registry.module, translation, template)
  const templating = registry.packages[goTemplatingPackage(registry, packages) ?? '']?.templating
  const templatingWiring = await goTemplatingWiring(registry.module, templating, template)
  const image = registry.packages[goImagePackage(registry, packages) ?? '']?.image
  const imageWiring = await goImageWiring(registry.module, image, template)
  const imageGeneration =
    registry.packages[goImageGenerationPackage(registry, packages) ?? '']?.imageGeneration
  const imageGenerationWiring = await goImageGenerationWiring(
    registry.module,
    imageGeneration,
    template,
  )
  const remoteEmbeddings = embeddings !== undefined && !embeddingsWiring.worker
  const vectorStore = registry.packages[goVectorStorePackage(registry, packages) ?? '']?.vectorStore
  const vectorStoreWiring = await goVectorStoreWiring(registry.module, vectorStore, template)
  const remoteVectorStore = vectorStore !== undefined && vectorStore.kind !== 'memory'
  const chroma = vectorStore?.kind === 'chroma'
  const geolocation = registry.packages[goGeolocationPackage(registry, packages) ?? '']?.geolocation
  const geolocationWiring = await goGeolocationWiring(registry.module, geolocation, template)
  const payment = registry.packages[goPaymentPackage(registry, packages) ?? '']?.paymentProvider
  const paymentWiring = await goPaymentWiring(
    registry.module,
    payment,
    template,
    geolocation?.kind === 'mapbox',
  )
  const http = registry.packages[goHTTPPackage(registry, packages) ?? '']?.http
  const httpWiring = await goHTTPWiring(registry.module, http, template)
  const logger = registry.packages[goLoggerPackage(registry, packages) ?? '']?.logger
  const loggerWiring = await goLoggerWiring(registry.module, logger, template)
  const errorTracking =
    registry.packages[goErrorTrackingPackage(registry, packages) ?? '']?.errorTracking
  const errorTrackingWiring = await goErrorTrackingWiring(registry.module, errorTracking, template)
  const sms = registry.packages[goSMSPackage(registry, packages) ?? '']?.sms
  const smsWiring = await goSMSWiring(registry.module, sms, template)
  const queue = registry.packages[goQueuePackage(registry, packages) ?? '']?.queue
  const queueWiring = await goQueueWiring(registry.module, queue, template)
  const cron = registry.packages[goCronPackage(registry, packages) ?? '']?.cron
  const cronWiring = await goCronWiring(registry.module, cron, template)
  const lifecycle =
    registry.packages[goProcessLifecyclePackage(registry, packages) ?? '']?.processLifecycle
  const lifecycleWiring = await goProcessLifecycleWiring(registry.module, lifecycle, template)
  const uptime = registry.packages[goUptimePackage(registry, packages) ?? '']?.uptime
  const uptimeWiring = await goUptimeWiring(registry.module, uptime, template)
  const webContent = registry.packages[goWebContentPackage(registry, packages) ?? '']?.webContent
  const webContentWiring = await goWebContentWiring(registry.module, webContent, template)
  const webSearch = registry.packages[goWebSearchPackage(registry, packages) ?? '']?.webSearch
  const webSearchWiring = await goWebSearchWiring(registry.module, webSearch, template)
  const speech = registry.packages[goSpeechPackage(registry, packages) ?? '']?.speech
  const speechWiring = await goSpeechWiring(registry.module, speech, template)
  const ocr = registry.packages[goOCRPackage(registry, packages) ?? '']?.ocr
  const ocrWiring = await goOCRWiring(registry, packages, ocr, template)
  const summarization = goSummarizationProvider(registry, packages)
  const summarizationWiring = await goSummarizationWiring(registry.module, summarization, template)
  const videoGeneration = goVideoGenerationProvider(registry, packages)
  const videoWiring = await goVideoGenerationWiring(registry.module, videoGeneration, template)
  const videoRooms = registry.packages[goVideoRoomsPackage(registry, packages) ?? '']?.videoRooms
  const roomWiring = await goVideoRoomsWiring(registry.module, videoRooms, template)
  const modelHosting =
    registry.packages[goModelHostingPackage(registry, packages) ?? '']?.modelHosting
  const modelHostingWiring = await goModelHostingWiring(registry.module, modelHosting, template)
  const codeSandbox = registry.packages[goCodeSandboxPackage(registry, packages) ?? '']?.codeSandbox
  const codeSandboxWiring = await goCodeSandboxWiring(registry.module, codeSandbox, template)
  const selectedWebhook = registry.packages[goWebhookPackage(registry, packages) ?? '']
  const realtime = registry.packages[goRealtimePackage(registry, packages) ?? '']?.realtime
  const realtimeWiring = await goRealtimeWiring(registry.module, realtime, template)
  const webhookWiring = await goWebhookWiring(registry.module, selectedWebhook, template)
  const delivery = goDeliverySelection(registry, packages)
  const captureWiring = await goCaptureWiring(
    registry,
    packages,
    template,
    delivery.emailTransport?.kind === 'capture' ? delivery.emailTransport.sinkPath : undefined,
  )
  const storageSearch = goStorageSearchSelection(registry, packages, databaseName)
  const services = await goStorageSearchWiring(registry.module, storageSearch, template)
  const deliveryWiring = await goDeliveryWiring(registry.module, delivery, template)
  const managedAnalytics = analytics?.kind === 'axiom' || analytics?.kind === 'posthog'
  const smtp = delivery.smtp !== undefined
  const emailDelivery = smtp || delivery.emailTransport !== undefined
  const sendmail = delivery.emailTransport?.kind === 'sendmail'
  const managedProviders =
    redis ||
    cache !== undefined ||
    loggerWiring.managed ||
    errorTrackingWiring.managed ||
    queue !== undefined ||
    cron !== undefined ||
    storageSearch.uploads !== undefined ||
    speechWiring.managed ||
    ocr?.kind === 'tesseract' ||
    translationWiring.managed ||
    smtp ||
    webhookWiring.managed ||
    embeddingsWiring.worker ||
    managedAnalytics ||
    realtime !== undefined ||
    vectorStore?.kind === 'pgvector'
  const usesEnvironment =
    redis ||
    cron !== undefined ||
    summarization !== undefined ||
    speech !== undefined ||
    ocr !== undefined ||
    videoGeneration !== undefined ||
    videoRooms !== undefined ||
    modelHosting !== undefined ||
    codeSandbox !== undefined ||
    (cache !== undefined && cache.kind !== 'memory') ||
    http !== undefined ||
    logger !== undefined ||
    errorTracking?.kind === 'sentry' ||
    sms !== undefined ||
    queueWiring.remote ||
    storageSearch.uploads !== undefined ||
    emailDelivery ||
    services.remote ||
    oauth.imports !== '' ||
    externalAuth !== undefined ||
    esign !== undefined ||
    kyc !== undefined ||
    shipping !== undefined ||
    classifier !== undefined ||
    chatWiring.setup !== '' ||
    delivery.webPush !== undefined ||
    webContent?.kind === 'molecule' ||
    webSearch !== undefined ||
    embeddings !== undefined ||
    translation !== undefined ||
    templating?.kind === 'mjml' ||
    image?.kind === 'molecule' ||
    image?.kind === 'sharp' ||
    imageGeneration !== undefined ||
    payment !== undefined ||
    (geolocation !== undefined && 'baseUrlEnv' in geolocation) ||
    (analytics !== undefined && analytics.kind !== 'axiom')
  const permissions =
    registry.packages[permissionsPackage(registry, packages) ?? '']?.permissionsProvider
  const configuresAccess =
    permissions !== undefined ||
    realtime !== undefined ||
    packages.some((name) => registry.packages[name]?.accessConfig)
  return (await template(WIRING_FILE))
    .replaceAll('{{MODULE}}', registry.module)
    .replace('{{LIBRARY_IMPORTS}}\n', libraries.imports)
    .replace('{{LIBRARY_CHECKS}}\n', libraries.checks)
    .replace('{{PASSWORD_IMPORT}}\n', password.imports)
    .replace('{{PASSWORD_CONFIG}}\n', password.config)
    .replace(
      '{{LOCALE_CATALOGS}}\n',
      localeCatalogs ? `\t\tLocaleCatalogs: []string{\n${localeCatalogs}\t\t},\n` : '',
    )
    .replace('{{REALTIME_IMPORTS}}\n', realtimeWiring.imports)
    .replace('{{REALTIME_MOUNT}}\n', realtimeWiring.mount)
    .replace('{{EXTERNAL_AUTH_IMPORTS}}\n', externalAuthWiring.imports)
    .replace('{{EXTERNAL_AUTH_SETUP}}\n', externalAuthWiring.setup)
    .replace('{{ESIGN_IMPORTS}}\n', esignWiring.imports)
    .replace('{{ESIGN_SETUP}}\n', esignWiring.setup)
    .replace('{{KYC_IMPORTS}}\n', kycWiring.imports)
    .replace('{{KYC_SETUP}}\n', kycWiring.setup)
    .replace('{{KYC_BOND}}\n', kycWiring.bond)
    .replace('{{SHIPPING_IMPORTS}}\n', shippingWiring.imports)
    .replace('{{SHIPPING_SETUP}}\n', shippingWiring.setup)
    .replace('{{CLASSIFIER_IMPORTS}}\n', classifierWiring.imports)
    .replace('{{CLASSIFIER_SETUP}}\n', classifierWiring.setup)
    .replace('{{CHAT_IMPORTS}}\n', chatWiring.imports)
    .replace('{{CHAT_SETUP}}\n', chatWiring.setup)
    .replace('{{DRIVER_PATH}}', database.path)
    .replace('{{DATABASE_OPEN}}\n', () => openDatabase)
    .replaceAll('{{DATABASE_ENV}}', env)
    .replace('{{DATABASE_TEST_ENV}}', JSON.stringify(database.testEnv ?? ''))
    .replace('{{DATABASE_FALLBACK}}', `\t\t${fallback}`)
    .replace(
      '{{NET_IMPORT}}\n',
      services.remote ||
        emailDelivery ||
        chroma ||
        lifecycle ||
        remoteEmbeddings ||
        videoRooms?.kind === 'livekit' ||
        payment?.kind === 'capture' ||
        analytics?.kind === 'posthog'
        ? '\t"net"\n'
        : '',
    )
    .replace('{{HTTP_IMPORT}}\n', chroma || lifecycle || realtime ? '\t"net/http"\n' : '')
    .replace(
      '{{HASHING_IMPORTS}}\n',
      embeddingsWiring.worker
        ? '\t"crypto/sha256"\n\t"encoding/hex"\n'
        : vectorStoreWiring.stdImports,
    )
    .replace('{{MAIL_IMPORT}}\n', emailDelivery ? '\t"net/mail"\n' : '')
    .replace(
      '{{SENDMAIL_IMPORTS}}\n',
      sendmail && !embeddingsWiring.worker ? '\t"os/exec"\n\t"path/filepath"\n' : '',
    )
    .replace(
      '{{URL_IMPORT}}\n',
      redis ||
        cache?.kind === 'redis' ||
        (queueWiring.remote && queue?.kind !== 'sqs') ||
        services.remote ||
        emailDelivery ||
        (analytics !== undefined && analytics.kind !== 'mixpanel') ||
        logger?.kind === 'axiom' ||
        errorTracking?.kind === 'sentry' ||
        remoteEmbeddings ||
        payment?.kind === 'capture' ||
        videoRooms?.kind === 'livekit' ||
        chroma
        ? '\t"net/url"\n'
        : '',
    )
    .replace(
      '{{REGEXP_IMPORT}}\n',
      services.remote ||
        queueWiring.remote ||
        uptime?.kind === 'molecule' ||
        ocr?.kind === 'textract' ||
        remoteVectorStore ||
        sms !== undefined
        ? '\t"regexp"\n'
        : '',
    )
    .replace(
      '{{TIME_IMPORT}}\n',
      managedAnalytics ||
        cron !== undefined ||
        embeddings ||
        webhookWiring.usesTime ||
        errorTrackingWiring.managed ||
        logger?.kind === 'axiom'
        ? '\t"time"\n'
        : '',
    )
    .replace('{{PROVIDER_ENV_IMPORT}}\n', usesEnvironment ? '\t"github.com/joho/godotenv"\n\n' : '')
    .replace(
      '{{PROVIDER_ENV_SETUP}}\n',
      usesEnvironment
        ? '\tsetting, err := providerSettings()\n\tif err != nil {\n\t\treturn nil, err\n\t}\n'
        : '',
    )
    .replace(
      '{{PROVIDER_ENV_HELPERS}}\n',
      usesEnvironment ? '\n' + (await template('provider_env.go')) : '',
    )
    .replace('{{OAUTH_IMPORTS}}\n', oauth.imports)
    .replace('{{OAUTH_CORE_IMPORT}}\n', oauth.coreImport)
    .replace(
      '{{FLAG_IMPORT}}\n',
      flags ? `\tfeatureflagsdb "${registry.module}/${flags.path}"\n` : '',
    )
    .replace('{{OAUTH_SETUP}}\n', oauth.setup)
    .replace('{{OAUTH_HELPERS}}\n', oauth.helpers)
    .replace('{{CACHE_IMPORTS}}\n', cacheWiring.imports)
    .replace('{{CACHE_SETUP}}\n', cacheWiring.setup)
    .replace('{{CACHE_BOND}}\n', cacheWiring.bond)
    .replace('{{ANALYTICS_IMPORTS}}\n', analyticsWiring.imports)
    .replace('{{ANALYTICS_SETUP}}\n', () => analyticsWiring.setup)
    .replace('{{ANALYTICS_BOND}}\n', () => analyticsWiring.bond)
    .replace('{{ANALYTICS_HELPERS}}\n', () => analyticsWiring.helpers)
    .replace('{{EMBEDDINGS_IMPORTS}}\n', embeddingsWiring.imports)
    .replace('{{EMBEDDINGS_SETUP}}\n', embeddingsWiring.setup)
    .replace('{{EMBEDDINGS_HELPERS}}\n', embeddingsWiring.helpers)
    .replace('{{TRANSLATION_IMPORTS}}\n', translationWiring.imports)
    .replace('{{TRANSLATION_SETUP}}\n', translationWiring.setup)
    .replace('{{TEMPLATING_IMPORTS}}\n', templatingWiring.imports)
    .replace('{{TEMPLATING_SETUP}}\n', templatingWiring.setup)
    .replace('{{TEMPLATING_BOND}}\n', templatingWiring.bond)
    .replace('{{IMAGE_IMPORTS}}\n', imageWiring.imports)
    .replace('{{IMAGE_SETUP}}\n', () => imageWiring.setup)
    .replace('{{IMAGE_BOND}}\n', imageWiring.bond)
    .replace('{{IMAGE_GENERATION_IMPORTS}}\n', imageGenerationWiring.imports)
    .replace('{{IMAGE_GENERATION_SETUP}}\n', () => imageGenerationWiring.setup)
    .replace('{{PAYMENT_IMPORTS}}\n', paymentWiring.imports)
    .replace('{{PAYMENT_SETUP}}\n', paymentWiring.setup)
    .replace('{{PAYMENT_SECRETS}}\n', paymentWiring.secrets)
    .replace('{{PAYMENT_REGISTER}}\n', paymentWiring.register)
    .replace('{{VECTOR_STORE_IMPORTS}}\n', vectorStoreWiring.imports)
    .replace('{{VECTOR_STORE_SETUP}}\n', () => vectorStoreWiring.setup)
    .replace('{{VECTOR_STORE_BOND}}\n', () => vectorStoreWiring.bond)
    .replace('{{VECTOR_STORE_HELPERS}}\n', () => vectorStoreWiring.helpers)
    .replace('{{GEOLOCATION_IMPORTS}}\n', geolocationWiring.imports)
    .replace('{{GEOLOCATION_SETUP}}\n', () => geolocationWiring.setup)
    .replace('{{GEOLOCATION_SECRETS}}\n', geolocationWiring.secrets)
    .replace('{{GEOLOCATION_BOND}}\n', geolocationWiring.bond)
    .replace('{{GEOLOCATION_HELPERS}}\n', () => geolocationWiring.helpers)
    .replace('{{HTTP_IMPORTS}}\n', httpWiring.imports)
    .replace('{{HTTP_SETUP}}\n', httpWiring.setup)
    .replace('{{HTTP_BOND}}\n', httpWiring.bond)
    .replace('{{LOGGER_IMPORTS}}\n', loggerWiring.imports)
    .replace('{{LOGGER_SETUP}}\n', loggerWiring.setup)
    .replace('{{ERROR_TRACKING_IMPORTS}}\n', errorTrackingWiring.imports)
    .replace('{{ERROR_TRACKING_SETUP}}\n', () => errorTrackingWiring.setup)
    .replace('{{ERROR_TRACKING_HELPERS}}\n', () => errorTrackingWiring.helpers)
    .replace('{{SMS_IMPORTS}}\n', smsWiring.imports)
    .replace('{{SMS_SETUP}}\n', () => smsWiring.setup)
    .replace('{{SMS_HELPERS}}\n', () => smsWiring.helpers)
    .replace('{{QUEUE_IMPORTS}}\n', queueWiring.imports)
    .replace('{{QUEUE_SETUP}}\n', () => queueWiring.setup)
    .replace('{{QUEUE_BOND}}\n', queueWiring.bond)
    .replace('{{CRON_IMPORTS}}\n', cronWiring.imports)
    .replace('{{CRON_SETUP}}\n', () => cronWiring.setup)
    .replace('{{CRON_BOND}}\n', cronWiring.bond)
    .replace('{{PROCESS_LIFECYCLE_IMPORTS}}\n', lifecycleWiring.imports)
    .replace('{{PROCESS_LIFECYCLE_BOND}}\n', () => lifecycleWiring.bond)
    .replace('{{PROCESS_LIFECYCLE_HELPERS}}\n', () => lifecycleWiring.helpers)
    .replace('{{UPTIME_IMPORTS}}\n', uptimeWiring.imports)
    .replace('{{UPTIME_SETUP}}\n', () => uptimeWiring.setup)
    .replace('{{UPTIME_BOND}}\n', uptimeWiring.bond)
    .replace('{{UPTIME_CLOSE}}\n', uptimeWiring.close)
    .replace('{{WEB_CONTENT_IMPORTS}}\n', webContentWiring.imports)
    .replace('{{WEB_CONTENT_SETUP}}\n', () => webContentWiring.setup)
    .replace('{{WEB_CONTENT_BOND}}\n', webContentWiring.bond)
    .replace('{{WEB_SEARCH_IMPORTS}}\n', webSearchWiring.imports)
    .replace('{{WEB_SEARCH_SETUP}}\n', () => webSearchWiring.setup)
    .replace('{{WEB_SEARCH_BOND}}\n', webSearchWiring.bond)
    .replace('{{SPEECH_IMPORTS}}\n', speechWiring.imports)
    .replace('{{SPEECH_SETUP}}\n', () => speechWiring.setup)
    .replace('{{OCR_IMPORTS}}\n', ocrWiring.imports)
    .replace('{{OCR_SETUP}}\n', () => ocrWiring.setup)
    .replace('{{OCR_BOND}}\n', () => ocrWiring.bond)
    .replace('{{SUMMARIZATION_IMPORTS}}\n', summarizationWiring.imports)
    .replace('{{SUMMARIZATION_SETUP}}\n', () => summarizationWiring.setup)
    .replace('{{VIDEO_GENERATION_IMPORTS}}\n', videoWiring.imports)
    .replace('{{VIDEO_GENERATION_SETUP}}\n', () => videoWiring.setup)
    .replace('{{VIDEO_ROOMS_IMPORTS}}\n', roomWiring.imports)
    .replace('{{VIDEO_ROOMS_SETUP}}\n', () => roomWiring.setup)
    .replace('{{MODEL_HOSTING_IMPORTS}}\n', modelHostingWiring.imports)
    .replace('{{MODEL_HOSTING_SETUP}}\n', () => modelHostingWiring.setup)
    .replace('{{MODEL_HOSTING_BOND}}\n', () => modelHostingWiring.bond)
    .replace('{{CODE_SANDBOX_IMPORTS}}\n', codeSandboxWiring.imports)
    .replace('{{CODE_SANDBOX_SETUP}}\n', () => codeSandboxWiring.setup)
    .replace('{{CODE_SANDBOX_BOND}}\n', codeSandboxWiring.bond)
    .replace('{{WEBHOOK_IMPORTS}}\n', webhookWiring.imports)
    .replace('{{WEBHOOK_SETUP}}\n', webhookWiring.setup)
    .replace('{{CAPTURE_IMPORTS}}\n', captureWiring.imports)
    .replace('{{CAPTURE_SETUP}}\n', captureWiring.setup)
    .replace('{{STORAGE_SEARCH_IMPORTS}}\n', services.imports)
    .replace('{{UPLOADS_SETUP}}\n', services.uploadsSetup)
    .replace('{{SEARCH_SETUP}}\n', services.searchSetup)
    .replace('{{SEARCH_HELPERS}}\n', () => services.searchHelpers)
    .replace('{{DELIVERY_IMPORTS}}\n', deliveryWiring.imports)
    .replace('{{SMTP_SETUP}}\n', () => deliveryWiring.smtpSetup)
    .replace('{{EMAIL_SETUP}}\n', () => deliveryWiring.emailSetup)
    .replace('{{EMAIL_HELPERS}}\n', () => deliveryWiring.emailHelpers)
    .replace('{{PUSH_SETUP}}\n', () => deliveryWiring.pushSetup)
    .replace('{{FLAG_SETUP}}\n', flags ? await template('feature_flags.go') : '')
    .replace(
      '{{NOTIFICATION_IMPORT}}\n',
      notifications ? `\tnotificationdb "${registry.module}/${notifications.path}"\n` : '',
    )
    .replace(
      '{{NOTIFICATION_SETUP}}\n',
      notifications ? await template('notification_center.go') : '',
    )
    .replace(
      '{{PERMISSIONS_IMPORT}}\n',
      permissions ? `\tpermissionsbackend "${registry.module}/${permissions.path}"\n` : '',
    )
    .replace(
      '{{PERMISSIONS_SETUP}}\n',
      permissions ? await template(`permissions_${permissions.kind}.go`) : '',
    )
    .replace(
      '{{ACCESS_OPTIONS}}',
      configuresAccess ? ', configureAccess ...func(context.Context, *app.Config) error' : '',
    )
    .replace('{{ACCESS_SETUP}}\n', configuresAccess ? await template('access_config.go') : '')
    .replace(
      '{{RATE_LIMIT_IMPORT}}\n',
      rateLimiter ? `\tratelimitbackend "${registry.module}/${rateLimiter.path}"\n` : '',
    )
    .replace(
      '{{RATE_LIMIT_SETUP}}\n',
      rateLimiter ? await template(`rate_limit_${rateLimiter.kind}.go`) : '',
    )
    .replace(
      '{{APPLICATION_RESULT}}',
      managedProviders ? '(_ *scaffoldApplication, resultErr error)' : '(*app.Application, error)',
    )
    .replace(
      '{{APPLICATION_RETURN}}',
      managedProviders
        ? `&scaffoldApplication{Application: application, closeProviders: closeProviders${realtimeWiring.handler}}`
        : 'application',
    )
    .replace(
      '{{PROVIDER_LIFECYCLE}}\n',
      managedProviders ? await template('provider_lifecycle.go') : '',
    )
    .replace(
      '{{MANAGED_APPLICATION}}\n',
      managedProviders
        ? '\n' +
            (await template('managed_application.go')).replace(
              '{{REALTIME_HANDLER_FIELD}}\n',
              realtime ? '\trealtimeHandler http.Handler\n' : '',
            ) +
            realtimeWiring.helpers
        : '',
    )
    .replace('{{RESOURCES}}\n', resources)
}

function exampleEnvironment(registry: GoApiRegistry, packages: string[]): string {
  const lines = ['PORT=4000', '# JWT_SECRET must be at least 32 bytes.', 'JWT_SECRET=']
  const database = registry.packages[databasePackage(registry, packages)]?.database
  if (database?.env === 'DATABASE_URL' || database?.env === 'MYSQL_URL') {
    const testKey =
      database.env === 'MYSQL_URL' ? 'MOLECULE_TEST_MYSQL_URL' : 'MOLECULE_TEST_POSTGRESQL_URL'
    lines.push(
      '',
      '# Use the private connection URL for the application database.',
      `${database.env}=`,
      '# Use a separate go-prefixed database when running application tests.',
      `${testKey}=`,
    )
  }
  if (packages.includes(GO_PGLITE_PACKAGE)) {
    lines.push(
      ...goPGliteEnvironment(registry.packages[GO_PGLITE_PACKAGE]?.database?.int8AsStringEnv),
    )
  }
  lines.push(...goOAuthEnvironment(registry, packages))
  lines.push(...goExternalAuthEnvironment(goExternalAuthProvider(registry, packages)))
  lines.push(...goESignEnvironment(goESignProvider(registry, packages)))
  lines.push(...goKYCEnvironment(goKYCProvider(registry, packages)))
  lines.push(
    ...goShippingEnvironment(
      registry.packages[goShippingPackage(registry, packages) ?? '']?.shipping,
    ),
  )
  lines.push(...goChatEnvironment(registry, packages))
  lines.push(
    ...goClassifierEnvironment(
      registry.packages[goClassifierPackage(registry, packages) ?? '']?.moderationClassifier,
    ).filter((line) => !line.endsWith('=') || !lines.includes(line)),
  )
  if (
    registry.packages[rateLimiterPackage(registry, packages) ?? '']?.rateLimiter?.kind === 'redis'
  ) {
    lines.push(
      '',
      '# Redis rate limiting requires a URL and a namespace unique to this app.',
      'REDIS_URL=',
      'RATE_LIMIT_REDIS_NAMESPACE=',
    )
  }
  lines.push(
    ...goStorageSearchEnvironment(
      goStorageSearchSelection(registry, packages, databasePackage(registry, packages)),
    ),
  )
  lines.push(
    ...goDeliveryEnvironment(goDeliverySelection(registry, packages)).filter(
      (line) => !line.endsWith('=') || !lines.includes(line),
    ),
  )
  lines.push(
    ...goCacheEnvironment(
      registry.packages[goCachePackage(registry, packages) ?? '']?.cache,
    ).filter((line) => !line.endsWith('=') || !lines.includes(line)),
  )
  lines.push(
    ...goUptimeEnvironment(registry.packages[goUptimePackage(registry, packages) ?? '']?.uptime),
  )
  lines.push(
    ...goSpeechEnvironment(
      registry.packages[goSpeechPackage(registry, packages) ?? '']?.speech,
    ).filter((line) => !line.endsWith('=') || !lines.includes(line)),
  )
  lines.push(
    ...goOCREnvironment(registry.packages[goOCRPackage(registry, packages) ?? '']?.ocr).filter(
      (line) => !line.endsWith('=') || !lines.includes(line),
    ),
  )
  lines.push(
    ...goSummarizationEnvironment(goSummarizationProvider(registry, packages)).filter(
      (line) => !line.endsWith('=') || !lines.includes(line),
    ),
  )
  lines.push(
    ...goVideoGenerationEnvironment(goVideoGenerationProvider(registry, packages)).filter(
      (line) => !line.endsWith('=') || !lines.includes(line),
    ),
  )
  lines.push(
    ...goVideoRoomsEnvironment(
      registry.packages[goVideoRoomsPackage(registry, packages) ?? '']?.videoRooms,
    ),
  )
  lines.push(
    ...goModelHostingEnvironment(
      registry.packages[goModelHostingPackage(registry, packages) ?? '']?.modelHosting,
    ).filter((line) => !line.endsWith('=') || !lines.includes(line)),
  )
  lines.push(
    ...goCodeSandboxEnvironment(
      registry.packages[goCodeSandboxPackage(registry, packages) ?? '']?.codeSandbox,
    ).filter((line) => !line.endsWith('=') || !lines.includes(line)),
  )
  lines.push(
    ...goWebContentEnvironment(
      registry.packages[goWebContentPackage(registry, packages) ?? '']?.webContent,
    ).filter((line) => !line.endsWith('=') || !lines.includes(line)),
  )
  lines.push(
    ...goWebSearchEnvironment(
      registry.packages[goWebSearchPackage(registry, packages) ?? '']?.webSearch,
    ).filter((line) => !line.endsWith('=') || !lines.includes(line)),
  )
  lines.push(
    ...goGeolocationEnvironment(
      registry.packages[goGeolocationPackage(registry, packages) ?? '']?.geolocation,
    ),
  )
  lines.push(
    ...goAnalyticsEnvironment(
      registry.packages[goAnalyticsPackage(registry, packages) ?? '']?.analytics,
    ),
  )
  lines.push(
    ...goEmbeddingsEnvironment(
      registry.packages[goEmbeddingsPackage(registry, packages) ?? '']?.embeddings,
    ).filter((line) => !line.endsWith('=') || !lines.includes(line)),
  )
  lines.push(
    ...goTranslationEnvironment(
      registry.packages[goTranslationPackage(registry, packages) ?? '']?.translation,
    ).filter((line) => !line.endsWith('=') || !lines.includes(line)),
  )
  lines.push(
    ...goCronEnvironment(registry.packages[goCronPackage(registry, packages) ?? '']?.cron).filter(
      (line) => !line.endsWith('=') || !lines.includes(line),
    ),
  )
  lines.push(
    ...goImageEnvironment(
      registry.packages[goImagePackage(registry, packages) ?? '']?.image,
    ).filter((line) => !line.endsWith('=') || !lines.includes(line)),
  )
  lines.push(
    ...goTemplatingEnvironment(
      registry.packages[goTemplatingPackage(registry, packages) ?? '']?.templating,
    ),
  )
  lines.push(
    ...goImageGenerationEnvironment(
      registry.packages[goImageGenerationPackage(registry, packages) ?? '']?.imageGeneration,
    ).filter((line) => !line.endsWith('=') || !lines.includes(line)),
  )
  lines.push(
    ...goPaymentEnvironment(
      registry.packages[goPaymentPackage(registry, packages) ?? '']?.paymentProvider,
    ).filter((line) => !line.endsWith('=') || !lines.includes(line)),
  )
  lines.push(
    ...goVectorStoreEnvironment(
      registry.packages[goVectorStorePackage(registry, packages) ?? '']?.vectorStore,
    ),
  )
  lines.push(...goHTTPEnvironment(registry.packages[goHTTPPackage(registry, packages) ?? '']?.http))
  lines.push(
    ...goLoggerEnvironment(
      registry.packages[goLoggerPackage(registry, packages) ?? '']?.logger,
    ).filter((line) => !line.endsWith('=') || !lines.includes(line)),
  )
  lines.push(
    ...goErrorTrackingEnvironment(
      registry.packages[goErrorTrackingPackage(registry, packages) ?? '']?.errorTracking,
    ),
  )
  lines.push(...goSMSEnvironment(registry.packages[goSMSPackage(registry, packages) ?? '']?.sms))
  lines.push(
    ...goQueueEnvironment(
      registry.packages[goQueuePackage(registry, packages) ?? '']?.queue,
    ).filter((line) => !line.endsWith('=') || !lines.includes(line)),
  )
  return lines.join('\n') + '\n'
}

function runtimeRequirements(registry: GoApiRegistry, packages: string[]): string[] {
  return packages
    .map((name) => registry.packages[name]?.minimumRuntime)
    .filter((version) => version !== undefined)
}

function runtimePin(registry: GoApiRegistry, minimum?: string): string {
  return minimum && semver.gt(minimum, registry.version) ? minimum : registry.version
}

async function moduleFile(
  root: string,
  name: string,
  registry: GoApiRegistry,
  version: string,
): Promise<string> {
  const lines = [
    `module ${name}.local/api`,
    '',
    `go ${registry.goVersion}`,
    '',
    'require (',
    '\tgithub.com/joho/godotenv v1.5.1',
    `\t${registry.module} ${version}`,
    ')',
  ]
  const override = process.env.MLCL_GO_RUNTIME_DIR
  if (override) {
    const local = resolve(override)
    const module = await readFile(join(local, GO_MOD), 'utf8')
    if (module.match(/^module\s+(\S+)/m)?.[1] !== registry.module) {
      throw new Error('MLCL_GO_RUNTIME_DIR must point to the Molecule Go module.')
    }
    let path = relative(root, local).replaceAll('\\', '/')
    if (path !== '.' && !path.startsWith('../') && !isAbsolute(path)) path = `./${path}`
    lines.push('', `replace ${registry.module} => ${JSON.stringify(path)}`)
  }
  return lines.join('\n') + '\n'
}

async function runGo(
  root: string,
  args: string[],
  env: Record<string, string> = {},
): Promise<string> {
  const result = await execa('go', args, {
    cwd: root,
    env: { ...env, GOWORK: 'off' },
    preferLocal: false,
    reject: false,
  })
  if (result.failed) {
    const cause = result.stderr.trim() || result.shortMessage
    throw new Error(`Go ${args.slice(0, 2).join(' ')} failed.\n${cause}`)
  }
  return result.stdout
}

async function requireCurrentRuntime(
  root: string,
  mod: string,
  registry: GoApiRegistry,
  minimum: string,
  install: boolean,
): Promise<void> {
  const env: Record<string, string> = install ? {} : { GOTOOLCHAIN: 'local' }
  const edit = (args: string[]): Promise<string> =>
    runGo(root, ['mod', 'edit', `-modfile=${mod}`, ...args], env)
  const details = JSON.parse(await edit(['-json'])) as {
    Require?: { Path: string; Version: string }[]
    Replace?: { Old: { Path: string; Version?: string } }[]
  }
  const runtime = details.Require?.find((entry) => entry.Path === registry.module)
  const replaced = details.Replace?.some(
    ({ Old: old }) =>
      old.Path === registry.module && (!old.Version || old.Version === runtime?.Version),
  )
  if (replaced) return
  if (!runtime || semver.lt(runtime.Version, minimum)) {
    await edit([`-require=${registry.module}@${runtimePin(registry, minimum)}`])
  }
}

async function readOptional(file: string): Promise<Buffer | undefined> {
  try {
    return await readFile(file)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
    throw error
  }
}

async function replaceFile(path: string, content: Buffer | string, mode?: number): Promise<void> {
  const temp = `${path}.${randomUUID()}.tmp`
  try {
    await writeFile(temp, content, { mode: mode ?? 0o644, flag: 'wx' })
    if (mode !== undefined) await chmod(temp, mode)
    await rename(temp, path)
  } finally {
    await rm(temp, { force: true })
  }
}

async function ignoreEnvironment(root: string): Promise<() => Promise<void>> {
  const path = join(root, '.gitignore')
  const previous = await readOptional(path)
  const mode = previous ? (await stat(path)).mode & 0o777 : undefined
  const existing = previous?.toString() ?? ''
  const suffix = IGNORE_ENTRIES.join('\n') + '\n'
  if (existing.endsWith(suffix)) {
    return async () => {}
  }
  const separator = !existing || existing.endsWith('\n') ? '' : '\n'
  await replaceFile(path, existing + separator + suffix, mode)
  return async () => {
    if (previous) await replaceFile(path, previous, mode)
    else await rm(path, { force: true })
  }
}

/** Scaffold a Go API with an explicit database and compiler-checked provider selection. */
export async function createGoProject(
  root: string,
  name: string,
  requested: string[],
  install: boolean,
): Promise<string[]> {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) {
    throw new Error('Use a lowercase Go project slug that starts with a letter or digit.')
  }
  const registry = config()
  const selected = resolvePackages(registry, [...registry.defaultPackages, ...requested])
  const packages = resolvePackages(registry, [...selected, databasePackage(registry, selected)])
  const [minimum] = runtimeRequirements(registry, packages).sort(semver.rcompare)
  await mkdir(root, { recursive: true })
  return withProjectLock(root, async () => {
    const state: State = { version: 1, requested: packages, injected: packages }
    const files = new Map([
      [GO_MOD, await moduleFile(root, name, registry, runtimePin(registry, minimum))],
      [STATE_FILE, stateText(state)],
      [WIRING_FILE, await wiring(registry, packages)],
      [MAIN_FILE, await goMainSource(template, !!goProcessLifecyclePackage(registry, packages))],
      ['main_test.go', await template('main_test.go')],
      ['.env.example', exampleEnvironment(registry, packages)],
      ['.env', `JWT_SECRET=${randomBytes(32).toString('hex')}\n`],
    ])
    const reserved = [...files.keys(), GO_SUM]
    const collisions = reserved.filter((file) => existsSync(join(root, file)))
    if (collisions.length > 0) {
      throw new Error(`The Go scaffold would overwrite ${collisions.join(', ')}.`)
    }
    const created: string[] = []
    const restoreIgnore = await ignoreEnvironment(root)
    try {
      for (const [file, contents] of files) {
        await writeFile(join(root, file), contents, {
          flag: 'wx',
          mode: file === '.env' ? 0o600 : 0o644,
        })
        created.push(file)
      }
      if (install) {
        await saveWiring(root, registry, state, true)
      } else {
        await prepareGoWorkers(root, registry, packages, false)
      }
      return packages
    } catch (error) {
      await Promise.all(created.map((file) => rm(join(root, file), { force: true })))
      await restoreIgnore()
      throw error
    }
  })
}

async function prepareGoWorkers(
  root: string,
  registry: GoApiRegistry,
  packages: string[],
  install: boolean,
): Promise<() => Promise<void>> {
  const embeddings = goEmbeddingsPackage(registry, packages)
  const restoreEmbeddings = await prepareGoEmbeddingWorker(
    root,
    registry.packages[embeddings ?? '']?.embeddings,
    template,
  )
  let restorePGlite: (() => Promise<void>) | undefined
  try {
    restorePGlite = await prepareGoPGliteWorker(
      root,
      databasePackage(registry, packages),
      install,
      template,
    )
    const queue = goQueuePackage(registry, packages)
    const restoreQueue = await prepareGoQueueWorker(
      root,
      registry.packages[queue ?? '']?.queue,
      template,
    )
    return async () => {
      await Promise.all([restoreEmbeddings(), restorePGlite?.(), restoreQueue()])
    }
  } catch (error) {
    await Promise.all([restoreEmbeddings(), restorePGlite?.()])
    throw error
  }
}

type LifecycleMainChange = { original: Buffer; source: string; mode: number }

async function lifecycleMainChange(root: string): Promise<LifecycleMainChange | undefined> {
  const path = join(root, MAIN_FILE)
  const info = await lstat(path)
  if (!info.isFile()) throw new Error('Enabling Go process lifecycle requires a regular main.go.')
  const original = await readFile(path)
  const source = await enableGoProcessLifecycle(original.toString('utf8'), template)
  if (source === undefined) return undefined
  return { original, source, mode: info.mode & 0o777 }
}

async function saveWiring(
  root: string,
  registry: GoApiRegistry,
  state: State,
  install: boolean,
  minimumRuntime?: string,
  main?: LifecycleMainChange,
): Promise<void> {
  const managed = await wiring(registry, state.injected)
  const updates = new Map<string, Buffer | string>()
  if (install || minimumRuntime) {
    const stage = await mkdtemp(join(root, '.mlcl-go-'))
    try {
      const mod = join(stage, GO_MOD)
      const sum = join(stage, GO_SUM)
      await writeFile(mod, await readFile(join(root, GO_MOD)))
      if (minimumRuntime) await requireCurrentRuntime(root, mod, registry, minimumRuntime, install)
      if (install) {
        // Validate the dependency graph and new source together with the owner's application code.
        const source = join(stage, WIRING_FILE)
        const overlay = join(stage, 'overlay.json')
        await writeFile(source, managed)
        const previousSum = await readOptional(join(root, GO_SUM))
        if (previousSum) await writeFile(sum, previousSum)
        const replacements = { [join(root, WIRING_FILE)]: source }
        if (main) {
          const entry = join(stage, MAIN_FILE)
          await writeFile(entry, main.source)
          replacements[join(root, MAIN_FILE)] = entry
        }
        await writeFile(overlay, JSON.stringify({ Replace: replacements }))
        const flags = [`-modfile=${mod}`, `-overlay=${overlay}`]
        await runGo(root, ['mod', 'tidy', ...flags])
        await runGo(root, ['build', ...flags, '-buildvcs=false', '-o', stage + '/', './...'])
      }
      updates.set(GO_MOD, await readFile(mod))
      const newSum = install ? await readOptional(sum) : undefined
      if (newSum) updates.set(GO_SUM, newSum)
    } finally {
      await rm(stage, { recursive: true, force: true })
    }
  }
  updates.set(WIRING_FILE, managed)
  updates.set(STATE_FILE, stateText(state))
  if (main) updates.set(MAIN_FILE, main.source)
  const backups = new Map<string, { content: Buffer | undefined; mode?: number }>()
  const restoreWorker = await prepareGoWorkers(root, registry, state.injected, install)
  try {
    for (const [file, content] of updates) {
      const path = join(root, file)
      const entry = file === MAIN_FILE ? main : undefined
      const previous = await readOptional(path)
      if (entry) {
        const info = await lstat(path)
        if (
          !info.isFile() ||
          (info.mode & 0o777) !== entry.mode ||
          !previous?.equals(entry.original)
        ) {
          throw new Error(
            'main.go changed while validating process lifecycle. Retry the injection.',
          )
        }
      }
      if (previous?.equals(Buffer.from(content))) continue
      const mode = entry?.mode
      backups.set(path, { content: previous, mode })
      await replaceFile(path, content, mode)
    }
  } catch (error) {
    try {
      for (const [path, { content, mode }] of backups) {
        if (content) await replaceFile(path, content, mode)
        else await rm(path, { force: true })
      }
    } finally {
      await restoreWorker()
    }
    throw error
  }
}

/** Change selected Go resources and providers while preserving user-owned project files. */
export async function changeGoProject(
  root: string,
  names: string[],
  operation: 'add' | 'swap',
  options: { inject?: boolean; install: boolean; replace?: string },
): Promise<void> {
  await withProjectLock(root, async () => {
    const registry = config()
    const state = STATE.parse(JSON.parse(await readFile(join(root, STATE_FILE), 'utf8')))
    let requested = state.requested
    let injected = state.injected
    if (operation === 'swap') {
      const [next] = names
      const replacement = next ? registry.packages[next] : undefined
      const kind = SWAP_KINDS.find(([key]) => replacement?.[key])?.[1]
      if (!next || !kind) {
        throw new Error(
          'Select a supported Go database, analytics, cache, chat, email transport, embeddings, geolocation, HTTP client, image, logger, model hosting, moderation classifier, OAuth, OCR, password, payments, queue, rate limiter, permissions, realtime transport, search, shipping, speech, translation, uploads, uptime, vector store, video room, web search or webhook provider to swap in.',
        )
      }
      const database = databasePackage(registry, injected)
      const storage = goStorageSearchSelection(registry, injected, database)
      const active = {
        database,
        cache: goCachePackage(registry, injected),
        cron: goCronPackage(registry, injected),
        analytics: goAnalyticsPackage(registry, injected),
        'email transport': goEmailTransportPackage(registry, injected),
        embeddings: goEmbeddingsPackage(registry, injected),
        'error tracking': goErrorTrackingPackage(registry, injected),
        'vector store': goVectorStorePackage(registry, injected),
        geolocation: goGeolocationPackage(registry, injected),
        'HTTP client': goHTTPPackage(registry, injected),
        image: goImagePackage(registry, injected),
        'image generation': goImageGenerationPackage(registry, injected),
        logger: goLoggerPackage(registry, injected),
        'model hosting': goModelHostingPackage(registry, injected),
        'code sandbox': goCodeSandboxPackage(registry, injected),
        'moderation classifier': goClassifierPackage(registry, injected),
        OCR: goOCRPackage(registry, injected),
        password: goPasswordPackage(registry, injected) ?? goDefaultPassword,
        payments: goPaymentPackage(registry, injected),
        queue: goQueuePackage(registry, injected),
        'rate limiter': rateLimiterPackage(registry, injected),
        realtime: goRealtimePackage(registry, injected),
        permissions: permissionsPackage(registry, injected),
        search: storage.searchPackage,
        shipping: goShippingPackage(registry, injected),
        SMS: goSMSPackage(registry, injected),
        speech: goSpeechPackage(registry, injected),
        templating: goTemplatingPackage(registry, injected),
        translation: goTranslationPackage(registry, injected),
        uploads: storage.uploadPackage,
        uptime: goUptimePackage(registry, injected),
        'video rooms': goVideoRoomsPackage(registry, injected),
        'web content': goWebContentPackage(registry, injected),
        'web search': goWebSearchPackage(registry, injected),
        webhook: goWebhookPackage(registry, injected),
      }
      const current =
        kind === 'OAuth'
          ? goOAuthSwapSource(registry, injected, next, options.replace)
          : kind === 'chat'
            ? goChatSwapSource(registry, injected, options.replace)
            : active[kind]
      if (!current)
        throw new Error(
          `Select a Go ${kind} provider with ${CLI_COMMAND} add --inject before swapping it.`,
        )
      if (options.replace && options.replace !== current) {
        throw new Error(`The active Go ${kind} is ${current}.`)
      }
      if (kind === 'password' && current !== next && replacement?.passwordHash === 'bcrypt') {
        throw new Error('Migrate existing scrypt credentials before selecting bcrypt.')
      }
      requested = resolvePackages(registry, [...requested.filter((name) => name !== current), next])
      injected = resolvePackages(registry, [...injected.filter((name) => name !== current), next])
    } else {
      requested = resolvePackages(registry, [...requested, ...names])
      rateLimiterPackage(registry, requested)
      permissionsPackage(registry, requested)
      goDeliverySelection(registry, requested)
      if (options.inject) injected = requested
    }
    goCachePackage(registry, requested)
    goCachePackage(registry, injected)
    goCronPackage(registry, requested)
    goCronPackage(registry, injected)
    goAnalyticsPackage(registry, requested)
    goAnalyticsPackage(registry, injected)
    goEmbeddingsPackage(registry, requested)
    goEmbeddingsPackage(registry, injected)
    goErrorTrackingPackage(registry, requested)
    goErrorTrackingPackage(registry, injected)
    goSMSPackage(registry, requested)
    goSMSPackage(registry, injected)
    goTranslationPackage(registry, requested)
    goTranslationPackage(registry, injected)
    goTemplatingPackage(registry, requested)
    goTemplatingPackage(registry, injected)
    goImagePackage(registry, requested)
    goImagePackage(registry, injected)
    goImageGenerationPackage(registry, requested)
    goImageGenerationPackage(registry, injected)
    goPasswordPackage(registry, requested)
    goPasswordPackage(registry, injected)
    goPaymentPackage(registry, requested)
    goPaymentPackage(registry, injected)
    goVectorStorePackage(registry, requested)
    goVectorStorePackage(registry, injected)
    goGeolocationPackage(registry, requested)
    goGeolocationPackage(registry, injected)
    goWebContentPackage(registry, requested)
    goWebContentPackage(registry, injected)
    goWebSearchPackage(registry, requested)
    goWebSearchPackage(registry, injected)
    goSpeechPackage(registry, requested)
    goSpeechPackage(registry, injected)
    goOCRPackage(registry, requested)
    goOCRPackage(registry, injected)
    goSummarizationProvider(registry, requested)
    goSummarizationProvider(registry, injected)
    goVideoGenerationProvider(registry, requested)
    goVideoGenerationProvider(registry, injected)
    goVideoRoomsPackage(registry, requested)
    goVideoRoomsPackage(registry, injected)
    goModelHostingPackage(registry, requested)
    goModelHostingPackage(registry, injected)
    goCodeSandboxPackage(registry, requested)
    goCodeSandboxPackage(registry, injected)
    goClassifierPackage(registry, requested)
    goClassifierPackage(registry, injected)
    goWebhookPackage(registry, requested)
    goWebhookPackage(registry, injected)
    goRealtimePackage(registry, requested)
    goRealtimePackage(registry, injected)
    goExternalAuthProvider(registry, requested)
    goExternalAuthProvider(registry, injected)
    goStorageSearchSelection(registry, requested, databasePackage(registry, requested))
    goStorageSearchSelection(registry, injected, databasePackage(registry, injected))
    if (operation === 'add' && !options.inject) {
      if (stateText(state) !== stateText({ ...state, requested })) {
        await replaceFile(join(root, STATE_FILE), stateText({ ...state, requested }))
      }
      return
    }
    const newOAuth = injected.some(
      (name) => !state.injected.includes(name) && registry.packages[name]?.oauth,
    )
    const required = runtimeRequirements(registry, injected)
    if (newOAuth) required.push(registry.version)
    const minimumRuntime = required.sort(semver.rcompare)[0]
    const enablingLifecycle =
      goProcessLifecyclePackage(registry, injected) &&
      !goProcessLifecyclePackage(registry, state.injected)
    const main = enablingLifecycle ? await lifecycleMainChange(root) : undefined
    await saveWiring(
      root,
      registry,
      { version: 1, requested, injected },
      options.install,
      minimumRuntime,
      main,
    )
  })
}
