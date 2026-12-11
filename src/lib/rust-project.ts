/** Scaffold and update a Cargo backend with typed runtime configuration. */

import { randomBytes, randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'

import { CLI_COMMAND } from '#cli-command'
import { execa } from 'execa'
import { z } from 'zod'

import { withProjectLock } from './project-lock.js'
import {
  ANALYTICS_AXIOM,
  ANALYTICS_MIXPANEL,
  ANALYTICS_POSTHOG,
  analyticsProviders,
  analyticsWiring,
} from './rust-analytics.js'
import { ocrCrates, ocrProviders, ocrWiring } from './rust-ocr.js'
import {
  SEARCH_MEILISEARCH,
  SEARCH_POSTGRES,
  SEARCH_SQLITE,
  SEARCH_TYPESENSE,
  searchProviders,
  searchWiring,
} from './rust-search.js'
import { secretsCrates, secretsProviders, secretsWiring } from './rust-secrets.js'
import { uptimeCrates, uptimeProviders, uptimeWiring } from './rust-uptime.js'
import { VECTOR_PGVECTOR, vectorCrates, vectorProviders, vectorWiring } from './rust-vector.js'
import { webhookCrates, webhookProviders, webhookWiring } from './rust-webhook.js'

const MANIFEST = 'molecule.rust.json'
const PREVIEW_RUNTIME = '7f5876065a683be45f1e6b3a4f3f035962300f8f'
const SQLITE = '@molecule/api-database-sqlite'
const POSTGRES = '@molecule/api-database-postgresql'
const CORS = '@molecule/api-middleware-cors-express'
const OAUTH_DISCORD = '@molecule/api-oauth-discord'
const OAUTH_FACEBOOK = '@molecule/api-oauth-facebook'
const OAUTH_LINKEDIN = '@molecule/api-oauth-linkedin'
const OAUTH_GITHUB = '@molecule/api-oauth-github'
const OAUTH_GITLAB = '@molecule/api-oauth-gitlab'
const OAUTH_GOOGLE = '@molecule/api-oauth-google'
const OAUTH_MICROSOFT = '@molecule/api-oauth-microsoft'
const OAUTH_SLACK = '@molecule/api-oauth-slack'
const OAUTH_TWITTER = '@molecule/api-oauth-twitter'
const AI_ALIBABA = '@molecule/api-ai-alibaba'
const AI_ANTHROPIC = '@molecule/api-ai-anthropic'
const AI_DEEPSEEK = '@molecule/api-ai-deepseek'
const AI_GOOGLE = '@molecule/api-ai-google'
const AI_LOCAL = '@molecule/api-ai-local'
const AI_MINIMAX = '@molecule/api-ai-minimax'
const AI_MOONSHOT = '@molecule/api-ai-moonshot'
const AI_OPENAI = '@molecule/api-ai-openai'
const AI_XAI = '@molecule/api-ai-xai'
const AI_ZHIPU = '@molecule/api-ai-zhipu'
const AI_CONVERSATION = '@molecule/api-resource-ai-conversation'
const AI_MODELS = '@molecule/api-resource-ai-models'
const BILLING = '@molecule/api-billing-routes'
const PAYMENT = '@molecule/api-resource-payment'
const PAYMENT_METHOD = '@molecule/api-resource-payment-method'
const PAYMENTS_APPLE = '@molecule/api-payments-apple'
const PAYMENTS_GOOGLE = '@molecule/api-payments-google'
const STRIPE = '@molecule/api-payments-stripe'
const ACTIVITY_FEED = '@molecule/api-resource-activity-feed'
const ADDRESS = '@molecule/api-resource-address'
const ARTICLE = '@molecule/api-resource-article'
const BOOKING = '@molecule/api-resource-booking'
const BOOKMARK = '@molecule/api-resource-bookmark'
const CACHE_MEMORY = '@molecule/api-cache-memory'
const CACHE_REDIS = '@molecule/api-cache-redis'
const CACHE_MEMCACHED = '@molecule/api-cache-memcached'
const QUEUE_MEMORY = '@molecule/api-queue-memory'
const QUEUE_REDIS = '@molecule/api-queue-redis'
const QUEUE_RABBITMQ = '@molecule/api-queue-rabbitmq'
const QUEUE_SQS = '@molecule/api-queue-sqs'
const CRON_NODE = '@molecule/api-cron-node-cron'
const CART = '@molecule/api-resource-cart'
const COMMENT = '@molecule/api-resource-comment'
const COURSE = '@molecule/api-resource-course'
const DEVICE_AUTH_TOKEN = '@molecule/api-resource-device-auth-token'
const EMAIL_MAILGUN = '@molecule/api-emails-mailgun'
const EMAIL_SENDGRID = '@molecule/api-emails-sendgrid'
const EVENT_TYPE = '@molecule/api-resource-event-type'
const RATE_LIMIT_MEMORY = '@molecule/api-rate-limit-memory'
const RATE_LIMIT_REDIS = '@molecule/api-rate-limit-redis'
const REALTIME_WS = '@molecule/api-realtime-ws'
const UPLOADS_FILESYSTEM = '@molecule/api-uploads-filesystem'
const AUDIT_DATABASE = '@molecule/api-audit-database'
const AUDIT_FILE = '@molecule/api-audit-file'
const FX_RATES_ECB = '@molecule/api-fx-rates-ecb'
const FX_RATES_OPENEXCHANGE = '@molecule/api-fx-rates-openexchange'
const SMS_TWILIO = '@molecule/api-sms-twilio'
const SMS_VONAGE = '@molecule/api-sms-vonage'
const FEATURE_FLAG = '@molecule/api-resource-feature-flag'
const FIRMWARE = '@molecule/api-resource-firmware'
const FOLLOW = '@molecule/api-resource-follow'
const FORUM_THREAD = '@molecule/api-resource-forum-thread'
const GRADE = '@molecule/api-resource-grade'
const INVENTORY = '@molecule/api-resource-inventory'
const INVOICE = '@molecule/api-resource-invoice'
const JOURNAL_ENTRY = '@molecule/api-resource-journal-entry'
const MEDICATION = '@molecule/api-resource-medication'
const MEETING = '@molecule/api-resource-meeting'
const MESSAGE = '@molecule/api-resource-message'
const ORDER = '@molecule/api-resource-order'
const PRODUCT = '@molecule/api-resource-product'
const PROJECT = '@molecule/api-resource-project'
const PROPERTY = '@molecule/api-resource-property'
const QR_CODE = '@molecule/api-qr-code'
const REACTION = '@molecule/api-resource-reaction'
const READINGS = '@molecule/api-resource-readings'
const REPUTATION = '@molecule/api-reputation'
const REVIEW = '@molecule/api-resource-review'
const ROOM_TYPE = '@molecule/api-resource-room-type'
const SHARE = '@molecule/api-resource-share'
const STATUS_PAGE = '@molecule/api-resource-status-page'
const STREAK = '@molecule/api-streak'
const SUBSCRIBER = '@molecule/api-resource-subscriber'
const TAG = '@molecule/api-resource-tag'
const TASK = '@molecule/api-resource-task'
const TEMPLATE = '@molecule/api-resource-template'
const THREAD = '@molecule/api-resource-thread'
const TRASH = '@molecule/api-trash'
const VERSION_HISTORY = '@molecule/api-resource-version-history'
const AUDIO_RENDER = '@molecule/api-audio-render'
const VIDEO_RENDER = '@molecule/api-video-render'
const WIKI_PAGE = '@molecule/api-resource-wiki-page'
const WORKSPACE = '@molecule/api-resource-workspace'
const NOTIFICATION = '@molecule/api-resource-notification'
const NOTIFICATION_DATABASE = '@molecule/api-notification-center-database'
const NOTIFICATION_PREFERENCES = '@molecule/api-notifications-preferences'
const RATE_LIMITED_RESOURCES = [
  CART,
  COMMENT,
  FIRMWARE,
  PAYMENT_METHOD,
  SHARE,
  SUBSCRIBER,
  WORKSPACE,
] as const
const providers = z.enum([SQLITE, POSTGRES])
const auditProviders = z.enum([AUDIT_DATABASE, AUDIT_FILE])
const cacheProviders = z.enum([CACHE_MEMORY, CACHE_REDIS, CACHE_MEMCACHED])
const emailProviders = z.enum([EMAIL_MAILGUN, EMAIL_SENDGRID])
const fxRateProviders = z.enum([FX_RATES_ECB, FX_RATES_OPENEXCHANGE])
const queueProviders = z.enum([QUEUE_MEMORY, QUEUE_REDIS, QUEUE_RABBITMQ, QUEUE_SQS])
const rateLimitProviders = z.enum([RATE_LIMIT_REDIS, RATE_LIMIT_MEMORY])
const databaseSearch = { [SQLITE]: SEARCH_SQLITE, [POSTGRES]: SEARCH_POSTGRES } as const
const smsProviders = z.enum([SMS_TWILIO, SMS_VONAGE])
const AUTH = [
  '@molecule/api-resource-user',
  '@molecule/api-resource-device',
  '@molecule/api-resource-api-key',
  '@molecule/api-two-factor-otplib',
] as const
const LOCALE_PACKAGES = [
  '@molecule/api-locales-ai',
  '@molecule/api-locales-ai-anthropic',
  '@molecule/api-locales-ai-conversation',
  '@molecule/api-locales-analytics',
  '@molecule/api-locales-body-parser',
  '@molecule/api-locales-cache',
  '@molecule/api-locales-code-sandbox',
  '@molecule/api-locales-code-sandbox-docker',
  '@molecule/api-locales-config',
  '@molecule/api-locales-database',
  '@molecule/api-locales-device',
  '@molecule/api-locales-emails',
  '@molecule/api-locales-monitoring',
  '@molecule/api-locales-notifications',
  '@molecule/api-locales-payment',
  '@molecule/api-locales-payments-google',
  '@molecule/api-locales-payments-stripe',
  '@molecule/api-locales-product',
  '@molecule/api-locales-project',
  '@molecule/api-locales-property',
  '@molecule/api-locales-queue',
  '@molecule/api-locales-queue-rabbitmq',
  '@molecule/api-locales-resource',
  '@molecule/api-locales-resource-api-key',
  '@molecule/api-locales-resource-course',
  '@molecule/api-locales-resource-grade',
  '@molecule/api-locales-resource-message',
  '@molecule/api-locales-resource-version-history',
  '@molecule/api-locales-scheduler',
  '@molecule/api-locales-secrets',
  '@molecule/api-locales-secrets-doppler',
  '@molecule/api-locales-status-page',
  '@molecule/api-locales-tag',
  '@molecule/api-locales-trash',
  '@molecule/api-locales-uploads',
  '@molecule/api-locales-user',
  '@molecule/api-locales-user-payments',
] as const
const packages = z.enum([
  SQLITE,
  POSTGRES,
  CORS,
  OAUTH_DISCORD,
  OAUTH_FACEBOOK,
  OAUTH_GITHUB,
  OAUTH_GITLAB,
  OAUTH_LINKEDIN,
  OAUTH_GOOGLE,
  OAUTH_MICROSOFT,
  OAUTH_SLACK,
  OAUTH_TWITTER,
  AI_ALIBABA,
  AI_ANTHROPIC,
  AI_DEEPSEEK,
  AI_GOOGLE,
  AI_LOCAL,
  AI_MINIMAX,
  AI_MOONSHOT,
  AI_OPENAI,
  AI_XAI,
  AI_ZHIPU,
  AI_CONVERSATION,
  AI_MODELS,
  ...analyticsProviders.options,
  BILLING,
  PAYMENT,
  PAYMENT_METHOD,
  PAYMENTS_APPLE,
  PAYMENTS_GOOGLE,
  STRIPE,
  ACTIVITY_FEED,
  ADDRESS,
  ARTICLE,
  BOOKING,
  BOOKMARK,
  ...cacheProviders.options,
  ...queueProviders.options,
  CRON_NODE,
  CART,
  COMMENT,
  COURSE,
  DEVICE_AUTH_TOKEN,
  ...emailProviders.options,
  EVENT_TYPE,
  ...rateLimitProviders.options,
  REALTIME_WS,
  ...secretsProviders.options,
  ...uptimeProviders.options,
  ...webhookProviders.options,
  UPLOADS_FILESYSTEM,
  ...auditProviders.options,
  ...fxRateProviders.options,
  ...ocrProviders.options,
  ...searchProviders.options,
  ...smsProviders.options,
  ...vectorProviders.options,
  FEATURE_FLAG,
  FIRMWARE,
  FOLLOW,
  FORUM_THREAD,
  GRADE,
  INVENTORY,
  INVOICE,
  JOURNAL_ENTRY,
  MEDICATION,
  MEETING,
  MESSAGE,
  ORDER,
  PRODUCT,
  PROJECT,
  PROPERTY,
  QR_CODE,
  REACTION,
  READINGS,
  REPUTATION,
  REVIEW,
  ROOM_TYPE,
  SHARE,
  STATUS_PAGE,
  STREAK,
  SUBSCRIBER,
  TAG,
  TASK,
  TEMPLATE,
  THREAD,
  TRASH,
  VERSION_HISTORY,
  AUDIO_RENDER,
  VIDEO_RENDER,
  WIKI_PAGE,
  WORKSPACE,
  NOTIFICATION,
  NOTIFICATION_DATABASE,
  NOTIFICATION_PREFERENCES,
  ...AUTH,
  ...LOCALE_PACKAGES,
])
type Package = z.infer<typeof packages>

const stateSchema = z.object({
  version: z.literal(1),
  database: providers,
  declared: z.array(packages),
  injected: z.array(packages),
})
type State = z.infer<typeof stateSchema>

/** Identify a Rust API workspace by its managed configuration and Cargo manifest. */
export function isRustProject(dir: string): boolean {
  return existsSync(join(dir, MANIFEST)) && existsSync(join(dir, 'Cargo.toml'))
}

/** Resolve a Rust API from inside a backend or from its full-stack workspace. */
export function detectRustProject(start: string): string | undefined {
  for (let dir = resolve(start); ; dir = dirname(dir)) {
    if (isRustProject(dir)) return dir
    if (isRustProject(join(dir, 'api'))) return join(dir, 'api')
    if (dirname(dir) === dir) return undefined
  }
}

function normalizePackage(input: string): Package {
  const name = input.startsWith('@') ? input : `@molecule/${input}`
  const result = packages.safeParse(name)
  if (!result.success) throw new Error(`${name} is unavailable on the Rust backend.`)
  return result.data
}

function stateFor(selected: readonly string[]): State {
  const normalized = withDependencies(selected.map(normalizePackage))
  const databases = normalized.filter((name) => providers.safeParse(name).success)
  if (databases.length > 1) throw new Error('Select one Rust database provider.')
  activeAnalyticsProvider(normalized)
  activeAuditProvider(normalized)
  activeCacheProvider(normalized)
  activeEmailProvider(normalized)
  activeFxRateProvider(normalized)
  activeQueueProvider(normalized)
  checkRateLimitSelection(normalized)
  const search = activeSearchProvider(normalized)
  activeSecretsProvider(normalized)
  activeSmsProvider(normalized)
  activeUptimeProvider(normalized)
  activeWebhookProvider(normalized)
  const database = providers.parse(databases[0] ?? searchDatabase(search) ?? SQLITE)
  checkSearchDatabase(search, database)
  const injected = [...new Set([database, ...AUTH, ...normalized])].sort()
  return { version: 1, database, declared: injected, injected }
}

function activeAuditProvider(
  names: readonly Package[],
): z.infer<typeof auditProviders> | undefined {
  const selected = auditProviders.options.filter((name) => names.includes(name))
  if (selected.length > 1) throw new Error('Select one Rust audit provider.')
  return selected[0]
}

function activeSecretsProvider(
  names: readonly Package[],
): z.infer<typeof secretsProviders> | undefined {
  const selected = secretsProviders.options.filter((name) => names.includes(name))
  if (selected.length > 1) throw new Error('Select one Rust secrets provider.')
  return selected[0]
}

function activeAnalyticsProvider(
  names: readonly Package[],
): z.infer<typeof analyticsProviders> | undefined {
  const selected = analyticsProviders.options.filter((name) => names.includes(name))
  if (selected.length > 1) throw new Error('Select one Rust analytics provider.')
  return selected[0]
}

function activeUptimeProvider(
  names: readonly Package[],
): z.infer<typeof uptimeProviders> | undefined {
  const selected = uptimeProviders.options.filter((name) => names.includes(name))
  if (selected.length > 1) throw new Error('Select one Rust uptime provider.')
  return selected[0]
}

function activeWebhookProvider(
  names: readonly Package[],
): z.infer<typeof webhookProviders> | undefined {
  const selected = webhookProviders.options.filter((name) => names.includes(name))
  if (selected.length > 1) throw new Error('Select one Rust webhook provider.')
  return selected[0]
}

function activeCacheProvider(
  names: readonly Package[],
): z.infer<typeof cacheProviders> | undefined {
  const selected = cacheProviders.options.filter((name) => names.includes(name))
  if (selected.length > 1) throw new Error('Select one Rust cache provider.')
  return selected[0]
}

function activeQueueProvider(
  names: readonly Package[],
): z.infer<typeof queueProviders> | undefined {
  const selected = queueProviders.options.filter((name) => names.includes(name))
  if (selected.length > 1) throw new Error('Select one Rust queue provider.')
  return selected[0]
}

function activeFxRateProvider(
  names: readonly Package[],
): z.infer<typeof fxRateProviders> | undefined {
  const selected = fxRateProviders.options.filter((name) => names.includes(name))
  if (selected.length > 1) throw new Error('Select one Rust exchange-rate provider.')
  return selected[0]
}

function activeEmailProvider(
  names: readonly Package[],
): z.infer<typeof emailProviders> | undefined {
  const selected = emailProviders.options.filter((name) => names.includes(name))
  if (selected.length > 1) throw new Error('Select one Rust email provider.')
  return selected[0]
}

function activeRateLimitProvider(
  names: readonly Package[],
): z.infer<typeof rateLimitProviders> | undefined {
  // Older scaffolds gave Redis priority when both providers were injected.
  return rateLimitProviders.options.find((name) => names.includes(name))
}

function checkRateLimitSelection(names: readonly Package[]): void {
  if (rateLimitProviders.options.every((name) => names.includes(name))) {
    throw new Error('Select one Rust rate limit provider.')
  }
}

function activeOcrProvider(names: readonly Package[]): z.infer<typeof ocrProviders> | undefined {
  const selected = ocrProviders.options.filter((name) => names.includes(name))
  if (selected.length > 1) throw new Error('Select one Rust OCR provider.')
  return selected[0]
}

function activeVectorProvider(
  names: readonly Package[],
): z.infer<typeof vectorProviders> | undefined {
  const selected = vectorProviders.options.filter((name) => names.includes(name))
  if (selected.length > 1) throw new Error('Select one Rust vector store provider.')
  return selected[0]
}

function checkVectorDatabase(name: Package | undefined, database: z.infer<typeof providers>): void {
  if (name === VECTOR_PGVECTOR && database !== POSTGRES) {
    throw new Error(`${VECTOR_PGVECTOR} requires ${POSTGRES} on this Rust backend.`)
  }
}

function activeSearchProvider(
  names: readonly Package[],
): z.infer<typeof searchProviders> | undefined {
  const selected = searchProviders.options.filter((name) => names.includes(name))
  if (selected.length > 1) throw new Error('Select one Rust search provider.')
  return selected[0]
}

function searchDatabase(name: Package | undefined): z.infer<typeof providers> | undefined {
  if (name === SEARCH_SQLITE) return SQLITE
  if (name === SEARCH_POSTGRES) return POSTGRES
}

function checkSearchDatabase(name: Package | undefined, database: z.infer<typeof providers>): void {
  const required = searchDatabase(name)
  if (required && required !== database) {
    throw new Error(`${name} requires ${required} on this Rust backend.`)
  }
}

function activeSmsProvider(names: readonly Package[]): z.infer<typeof smsProviders> | undefined {
  const selected = smsProviders.options.filter((name) => names.includes(name))
  if (selected.length > 1) throw new Error('Select one Rust SMS provider.')
  return selected[0]
}

function withDependencies(
  selected: readonly Package[],
  existing: readonly Package[] = [],
): Package[] {
  const resolved = new Set(selected)
  if (resolved.has(NOTIFICATION)) resolved.add(NOTIFICATION_DATABASE)
  if (resolved.has(AI_CONVERSATION)) resolved.add(PROJECT)
  // Orders use the product catalog as the authority for item prices.
  if (resolved.has(ORDER)) resolved.add(PRODUCT)
  if (
    RATE_LIMITED_RESOURCES.some((name) => resolved.has(name)) &&
    !rateLimitProviders.options.some((name) => resolved.has(name)) &&
    !activeRateLimitProvider(existing)
  ) {
    resolved.add(RATE_LIMIT_MEMORY)
  }
  if (
    ([BILLING, PAYMENTS_APPLE, PAYMENTS_GOOGLE, STRIPE] as const).some((name) => resolved.has(name))
  ) {
    resolved.add(PAYMENT)
  }
  return [...resolved]
}

function manifest(state: State): string {
  return JSON.stringify(state, null, 2) + '\n'
}

function cargoManifest(name: string): string {
  const runtime = `git = "https://github.com/molecule-dev/molecule.git", rev = "${PREVIEW_RUNTIME}"`
  return `[package]
name = "${name}"
version = "0.1.0"
edition = "2024"
rust-version = "1.95"
publish = false

[dependencies]
async-trait = "=0.1.92"
axum = "=0.8.8"
dotenvy = "=0.15.7"
molecule-api = { ${runtime} }
molecule-api-activity-feed = { ${runtime} }
molecule-api-address = { ${runtime} }
molecule-api-ai-anthropic = { ${runtime} }
molecule-api-ai-conversation = { ${runtime} }
molecule-api-ai-google = { ${runtime} }
molecule-api-ai-models-resource = { ${runtime} }
molecule-api-ai-openai = { ${runtime} }
molecule-api-ai-text = { ${runtime} }
molecule-api-analytics-axiom = { ${runtime} }
molecule-api-analytics-mixpanel = { ${runtime} }
molecule-api-analytics-posthog = { ${runtime} }
molecule-api-article = { ${runtime} }
molecule-api-audit-providers = { ${runtime} }
molecule-api-auth = { ${runtime} }
molecule-api-aws-services = { ${runtime} }
molecule-api-billing-routes = { ${runtime} }
molecule-api-booking = { ${runtime} }
molecule-api-bookmark = { ${runtime} }
molecule-api-cache = { ${runtime} }
molecule-api-cart = { ${runtime} }
molecule-api-comment = { ${runtime} }
molecule-api-config-env = { ${runtime} }
molecule-api-course = { ${runtime} }
molecule-api-cron-tokio = { ${runtime} }
molecule-api-device-auth-token = { ${runtime} }
molecule-api-email = { ${runtime} }
molecule-api-event-type = { ${runtime} }
molecule-api-feature-flag-resource = { ${runtime} }
molecule-api-firmware = { ${runtime} }
molecule-api-follow = { ${runtime} }
molecule-api-forum-thread = { ${runtime} }
molecule-api-fx-rates-providers = { ${runtime} }
molecule-api-grade = { ${runtime} }
molecule-api-hosted-ai = { ${runtime} }
molecule-api-i18n-simple = { ${runtime} }
molecule-api-inventory = { ${runtime} }
molecule-api-invoice = { ${runtime} }
molecule-api-journal-entry = { ${runtime} }
molecule-api-jwt-jsonwebtoken = { ${runtime} }
molecule-api-medication = { ${runtime} }
molecule-api-meeting = { ${runtime} }
molecule-api-message = { ${runtime} }
molecule-api-notification-center-database = { ${runtime} }
molecule-api-notification-preferences = { ${runtime} }
molecule-api-notification-resource = { ${runtime} }
molecule-api-oauth-external = { ${runtime} }
molecule-api-oauth-gitlab = { ${runtime} }
molecule-api-ocr-tesseract = { ${runtime} }
molecule-api-order = { ${runtime} }
molecule-api-password-bcrypt = { ${runtime} }
molecule-api-payment-method = { ${runtime} }
molecule-api-payment-resource = { ${runtime} }
molecule-api-payments-apple = { ${runtime} }
molecule-api-payments-google = { ${runtime} }
molecule-api-payments-stripe = { ${runtime} }
molecule-api-permissions-custom = { ${runtime} }
molecule-api-process-lifecycle-axum = { ${runtime} }
molecule-api-product = { ${runtime} }
molecule-api-project = { ${runtime} }
molecule-api-property = { ${runtime} }
molecule-api-queue = { ${runtime} }
molecule-api-rate-limit = { ${runtime} }
molecule-api-realtime = { ${runtime} }
molecule-api-reaction = { ${runtime} }
molecule-api-readings = { ${runtime} }
molecule-api-reputation = { ${runtime} }
molecule-api-resource-share = { ${runtime} }
molecule-api-resource-template = { ${runtime} }
molecule-api-review = { ${runtime} }
molecule-api-room-type = { ${runtime} }
molecule-api-search = { ${runtime} }
${secretsCrates.map(([, crate]) => `${crate} = { ${runtime} }`).join('\n')}
molecule-api-sms-twilio = { ${runtime} }
molecule-api-sms-vonage = { ${runtime} }
molecule-api-sqlx = { ${runtime} }
molecule-api-sqs = { ${runtime} }
molecule-api-status-page = { ${runtime} }
molecule-api-streak = { ${runtime} }
molecule-api-subscriber = { ${runtime} }
molecule-api-tag = { ${runtime} }
molecule-api-qr-code = { ${runtime} }
molecule-api-audio-render = { ${runtime} }
molecule-api-video-render = { ${runtime} }
molecule-api-task = { ${runtime} }
molecule-api-thread = { ${runtime} }
molecule-api-trash = { ${runtime} }
molecule-api-two-factor = { ${runtime} }
molecule-api-uploads-filesystem = { ${runtime} }
molecule-api-uptime-providers = { ${runtime} }
molecule-api-vector = { ${runtime} }
molecule-api-version-history = { ${runtime} }
molecule-api-webhook-dispatch = { ${runtime} }
molecule-api-wiki-page = { ${runtime} }
molecule-api-workspace = { ${runtime} }
serde = { version = "=1.0.230", features = ["derive"] }
serde_json = "=1.0.149"
tokio = { version = "=1.49.0", features = ["fs", "macros", "net", "rt-multi-thread", "signal"] }
url = "=2.5.8"
uuid = "=1.26.1"

[lints.rust]
unsafe_code = "forbid"
`
}

const MAIN = `mod molecule;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    molecule::run().await
}
`

const wiring = (
  listenAddress: string,
): string => `// Molecule wiring reads provider selections from molecule.rust.json.

use std::future::Future;
use std::io;
use std::num::{NonZeroU16, NonZeroU64};
use std::path::Path;
use std::pin::Pin;
use std::sync::Arc;
use std::time::Duration;

use axum::{Extension, Router, http::HeaderMap};
use molecule_api::ai::AI;
use molecule_api::analytics::{ANALYTICS, Analytics, AnalyticsError};
use molecule_api::audit::{AUDIT, AuditProvider};
use molecule_api::bond::{AlreadyBonded, Registry};
use molecule_api::cache::{CACHE, Cache};
use molecule_api::config::{CONFIG, ConfigProvider};
use molecule_api::cron::{CRON, CronProvider};
use molecule_api::database::{DATABASE, Database};
use molecule_api::database::migration::{MIGRATOR, MigrationPlan, MigrationWarningKind, Migrator};
use molecule_api::email::{EMAILS, EmailError};
use molecule_api::fx_rates::{FX_RATES, FxError};
use molecule_api::i18n::I18N;
use molecule_api::jwt::{Algorithm, JWT, configured_expiry};
use molecule_api::logger::{Console, LOGGER};
use molecule_api::middleware::cors::Cors;
use molecule_api::middleware::upload::{AxumUploadParser, DEFAULT_MAX_FILE_BYTES, UPLOAD_PARSER_FACTORY};
use molecule_api::notification_center::{NOTIFICATION_CENTER, NotificationCenter};
use molecule_api::oauth::OAUTH;
use molecule_api::password::PASSWORD;
use molecule_api::payments::{AppOrigin, PAYMENT_RECORDS, PAYMENTS, PLANS, PaymentAccountLookup};
use molecule_api::permissions::{CreateRole, PERMISSIONS, Permission, PermissionsProvider};
use molecule_api::process_lifecycle::{Check, Hook, LifecycleClient, PROCESS_LIFECYCLE, ProcessLifecycle};
use molecule_api::queue::{QUEUE, QueueProvider};
use molecule_api::rate_limit::RATE_LIMIT;
use molecule_api::secrets::{SECRETS, SecretError, SecretValue, SecretsProvider};
use molecule_api::server::{self, Readiness};
use molecule_api::sms::{SMS, SmsProvider};
use molecule_api::two_factor::TWO_FACTOR;
use molecule_api::uploads::UPLOADS;
use molecule_api_activity_feed::{ActivityFeeds, ActivityStore, Dialect as ActivityDialect};
use molecule_api_address::Addresses;
use molecule_api_ai_anthropic::Anthropic;
use molecule_api_ai_conversation::{ConversationRoutes, Conversations};
use molecule_api_ai_google::Google;
use molecule_api_ai_openai::{Alibaba, DeepSeek, Local, MiniMax, Moonshot, OpenAi, Xai, Zhipu};
use molecule_api_analytics_axiom::{Axiom, Options as AxiomOptions};
use molecule_api_analytics_mixpanel::{Mixpanel, Options as MixpanelOptions};
use molecule_api_analytics_posthog::{BufferOptions as PostHogBuffer, Options as PostHogOptions, PostHog};
use molecule_api_secrets_doppler::{Config as DopplerSecretsConfig, Doppler as DopplerSecrets};
use molecule_api_secrets_env::Env as EnvSecrets;
use molecule_api_secrets_molecule::{Options as MoleculeVaultOptions, Vault as MoleculeVault};
use molecule_api_article::{ArticleRoutes, Articles, ArticlesStore, Dialect as ArticleDialect};
use molecule_api_audit_providers::{DatabaseAudit, FileAudit, FileOptions};
use molecule_api_auth::{Auth, AuthConfig};
use molecule_api_billing_routes::{Options as BillingOptions, Tiers};
use molecule_api_booking::{BookingStore, Bookings, Dialect as BookingDialect};
use molecule_api_bookmark::Bookmarks;
use molecule_api_cache::{Memcached, MemcachedOptions, Memory as MemoryCache, Redis as RedisCache, RedisOptions as RedisCacheOptions};
use molecule_api_cart::{CartStore, Carts};
use molecule_api_comment::{CommentParents, CommentResource, parent_cleanup_migrations};
use molecule_api_course::Courses;
use molecule_api_cron_tokio::TokioCron;
use molecule_api_device_auth_token::{DeviceTokens, Dialect as DeviceTokenDialect};
use molecule_api_email::{Mailgun, SendGrid};
use molecule_api_event_type::{Dialect as EventTypeDialect, EventTypeStore, EventTypes};
use molecule_api_feature_flag_resource::FeatureFlagResource;
use molecule_api_firmware::{DeviceAuthorization, DeviceIdentity, Firmware, FirmwareRoutes};
use molecule_api_follow::FollowResource;
use molecule_api_forum_thread::{Forum, ForumRoutes};
use molecule_api_fx_rates_providers::{Ecb, EcbConfig, OpenExchange, OpenExchangeConfig};
use molecule_api_grade::{GradeRoutes, Grades};
use molecule_api_i18n_simple::Simple;
use molecule_api_inventory::{Inventory, InventoryRoutes};
use molecule_api_invoice::{Dialect as InvoiceDialect, InvoiceStore, Invoices};
use molecule_api_journal_entry::{JournalEntries, JournalStore};
use molecule_api_jwt_jsonwebtoken::JsonWebToken;
use molecule_api_medication::{MedicationStore, Medications};
use molecule_api_meeting::{Dialect as MeetingDialect, MeetingStore, Meetings};
use molecule_api_message::{MessageRoutes, MessageStore};
use molecule_api_notification_center_database::DatabaseNotificationCenter;
use molecule_api_notification_preferences::NotificationPreferences;
use molecule_api_oauth_external::{ExternalOAuth, Kind as OAuthKind};
use molecule_api_oauth_gitlab::GitLab;
use molecule_api_order::{Dialect as OrderDialect, OrderRoutes, OrderStore};
use molecule_api_password_bcrypt::Bcrypt;
use molecule_api_payment_method::{
    Dialect as PaymentMethodDialect, PaymentMethodStore, PaymentMethods,
};
use molecule_api_payment_resource::{PaymentRecords, Plans, verification_router};
use molecule_api_payments_apple::{AppleStore, Config as AppleConfig};
use molecule_api_payments_google::{Config as GooglePlayConfig, GooglePlay};
use molecule_api_payments_stripe::Stripe;
use molecule_api_permissions_custom::CustomPermissions;
use molecule_api_process_lifecycle_axum::Lifecycle;
use molecule_api_product::{Dialect as ProductDialect, ProductStore, Products};
use molecule_api_project::{Dialect as ProjectDialect, ProjectStore, Projects};
use molecule_api_property::{Dialect as PropertyDialect, PropertyResource, PropertyStore};
use molecule_api_rate_limit::{Memory as MemoryRateLimit, Redis as RedisRateLimit, RedisOptions};
use molecule_api_queue::{Memory as MemoryQueue, MemoryOptions as MemoryQueueOptions, RabbitMq, RabbitMqOptions, RedisQueue};
use molecule_api_realtime::{Realtime, ws::{Options as WsOptions, Ws}};
use molecule_api_reaction::ReactionResource;
use molecule_api_readings::{AggregationDialect, ReadingStore, Readings};
use molecule_api_reputation::Reputation;
use molecule_api_resource_share::{ShareRoutes, ShareStore};
use molecule_api_resource_template::{Dialect as TemplateDialect, TemplateRoutes, TemplateStore};
use molecule_api_review::{ReviewRoutes, Reviews};
use molecule_api_room_type::{Dialect as RoomTypeDialect, RoomTypeResource, RoomTypeStore};
use molecule_api_sms_twilio::Twilio;
use molecule_api_sms_vonage::Vonage;
use molecule_api_sqlx::{FailureReporter, Postgres, PostgresSettings, Sqlite};
use molecule_api_sqs::{Sqs, SqsOptions};
use molecule_api_status_page::{StatusPage, StatusStore};
use molecule_api_streak::{StreakResource, Streaks};
use molecule_api_subscriber::{Dialect as SubscriberDialect, SubscriberStore, Subscribers};
use molecule_api_tag::{Dialect as TagDialect, TagResource, TagStore};
use molecule_api_task::{TaskStore, Tasks};
use molecule_api_thread::{ThreadRoutes, ThreadStore};
use molecule_api_trash::{Trash, TrashRoutes};
use molecule_api_uploads_filesystem::Filesystem;
use molecule_api_version_history::{VersionHistoryRoutes, Versions};
use molecule_api_wiki_page::{WikiPages, WikiRoutes};
use molecule_api_workspace::{Dialect as WorkspaceDialect, WorkspaceStore, Workspaces};
use serde::Deserialize;
use tokio::net::TcpListener;
use uuid::Uuid;

#[derive(Deserialize)]
enum DatabaseProvider {
    #[serde(rename = "@molecule/api-database-sqlite")]
    Sqlite,
    #[serde(rename = "@molecule/api-database-postgresql")]
    PostgreSql,
}

enum CacheProvider {
    Memory,
    Redis,
    Memcached,
}

enum QueueProviderChoice {
    Memory,
    Redis,
    RabbitMq,
    Sqs,
}

enum SmsProviderChoice {
    Twilio,
    Vonage,
}

#[derive(Deserialize)]
struct Config {
    database: DatabaseProvider,
    injected: Vec<String>,
}

impl Config {
    fn includes(&self, name: &str) -> bool {
        self.injected.iter().any(|entry| entry == name)
    }

    fn expect_bonds(&self, bonds: &Registry) {
        const RATE_LIMITED: &[&str] = &[
            ${RATE_LIMITED_RESOURCES.map((name) => JSON.stringify(name)).join(',\n            ')},
        ];
        bonds.expect_bond(DATABASE);
        bonds.expect_bond(MIGRATOR);
        if self.analytics_providers().next().is_some() {
            bonds.expect_bond(ANALYTICS);
        }
        if self.secret_providers().next().is_some() {
            bonds.expect_bond(SECRETS);
        }
        if self.uptime_providers().next().is_some() {
            bonds.expect_bond(UPTIME);
        }
        if self.webhook_providers().next().is_some() {
            bonds.expect_bond(WEBHOOK);
        }
        if self.ocr_providers().next().is_some() {
            bonds.expect_bond(OCR);
        }
        if RATE_LIMITED.iter().any(|name| self.includes(name))
            || self.includes("${RATE_LIMIT_REDIS}") || self.includes("${RATE_LIMIT_MEMORY}")
        {
            bonds.expect_bond(RATE_LIMIT);
        }
        if self.cache_providers().next().is_some() {
            bonds.expect_bond(CACHE);
        }
        if self.queue_providers().next().is_some() {
            bonds.expect_bond(QUEUE);
        }
        if self.includes("${CRON_NODE}") {
            bonds.expect_bond(CRON);
        }
        if self.includes("${UPLOADS_FILESYSTEM}") {
            bonds.expect_bond(UPLOADS);
            bonds.expect_bond(UPLOAD_PARSER_FACTORY);
        }
        if self.includes("${AUDIT_DATABASE}") || self.includes("${AUDIT_FILE}") {
            bonds.expect_bond(AUDIT);
        }
        if self.locale_packages().next().is_some() {
            bonds.expect_bond(I18N);
        }
        if self.includes("${FX_RATES_ECB}") || self.includes("${FX_RATES_OPENEXCHANGE}") {
            bonds.expect_bond(FX_RATES);
        }
        if self.search_providers().next().is_some() {
            bonds.expect_bond(SEARCH);
        }
        if self.vector_providers().next().is_some() {
            bonds.expect_bond(VECTOR_STORE);
        }
        if self.sms_providers().next().is_some() {
            bonds.expect_bond(SMS);
        }
        if self.includes("${EMAIL_MAILGUN}") || self.includes("${EMAIL_SENDGRID}") {
            bonds.expect_bond(EMAILS);
        }
    }

    async fn bond_email(&self, bonds: &Registry) -> Result<(), EmailError> {
        match (self.includes("${EMAIL_MAILGUN}"), self.includes("${EMAIL_SENDGRID}")) {
            (false, false) => Ok(()),
            (true, false) => Mailgun::application_provider(bonds).await.map(|_| ()),
            (false, true) => SendGrid::application_provider(bonds).await.map(|_| ()),
            (true, true) => Err(EmailError::InvalidConfig),
        }
    }

    fn sms_providers(&self) -> impl Iterator<Item = SmsProviderChoice> + '_ {
        self.injected.iter().filter_map(|name| match name.as_str() {
            "${SMS_TWILIO}" => Some(SmsProviderChoice::Twilio),
            "${SMS_VONAGE}" => Some(SmsProviderChoice::Vonage),
            _ => None,
        })
    }

    fn bond_sms(&self, bonds: &Registry) -> Result<(), Box<dyn std::error::Error>> {
        let mut providers = self.sms_providers();
        let Some(provider) = providers.next() else { return Ok(()); };
        if providers.next().is_some() {
            return Err(io::Error::other("Select one Rust SMS provider").into());
        }
        let provider: Arc<dyn SmsProvider> = match provider {
            SmsProviderChoice::Twilio => Arc::new(Twilio::from_env()?),
            SmsProviderChoice::Vonage => Arc::new(Vonage::from_env()?),
        };
        bonds.bond(SMS, provider);
        Ok(())
    }

    fn locale_packages(&self) -> impl Iterator<Item = &str> {
        self.injected
            .iter()
            .map(String::as_str)
            .filter(|name| name.starts_with("@molecule/api-locales-"))
    }

    fn bond_locales(&self, bonds: &Registry, locale: Option<&str>) -> io::Result<()> {
        let mut packages = self.locale_packages().peekable();
        if packages.peek().is_none() || bonds.is_bonded(I18N) {
            return Ok(());
        }
        let provider = Simple::default();
        for package in packages {
            if !provider.add_bundle(package) {
                return Err(io::Error::new(io::ErrorKind::InvalidInput, "Unknown Rust locale package"));
            }
        }
        if let Some(locale) = locale {
            provider.set_locale(locale).map_err(|_| {
                io::Error::new(io::ErrorKind::InvalidInput, "MOLECULE_API_LOCALE needs a language from an injected locale package")
            })?;
        }
        bonds.get_or_bond(I18N, Arc::new(provider));
        Ok(())
    }

    fn bond_fx_rates(&self, bonds: &Arc<Registry>, settings: &dyn ConfigProvider) -> Result<(), FxError> {
        match (self.includes("${FX_RATES_ECB}"), self.includes("${FX_RATES_OPENEXCHANGE}")) {
            (false, false) => {}
            (true, true) => return Err(FxError::Configuration),
            (true, false) => {
                let mut config = EcbConfig::default();
                if let Some(endpoint) = settings.get("ECB_FX_BASE_URL").filter(|value| !value.expose().is_empty()) {
                    config.endpoint = endpoint.expose().to_owned();
                }
                Ecb::application_provider_with(bonds, config)?;
            }
            (false, true) => {
                let app_id = settings.get("OPENEXCHANGE_APP_ID").ok_or(FxError::MissingApiKey)?;
                let mut config = OpenExchangeConfig {
                    app_id: Some(app_id.expose().to_owned()),
                    ..OpenExchangeConfig::default()
                };
                if let Some(endpoint) = settings.get("OPENEXCHANGE_FX_BASE_URL").filter(|value| !value.expose().is_empty()) {
                    config.endpoint = endpoint.expose().to_owned();
                }
                OpenExchange::application_provider(bonds, config)?;
            }
        }
        Ok(())
    }

    async fn bond_audit(&self, bonds: &Registry, settings: &dyn ConfigProvider) -> Result<(), Box<dyn std::error::Error>> {
        let provider: Arc<dyn AuditProvider> = match (self.includes("${AUDIT_DATABASE}"), self.includes("${AUDIT_FILE}")) {
            (false, false) => return Ok(()),
            (true, true) => return Err(io::Error::other("Select one Rust audit provider").into()),
            (true, false) => Arc::new(DatabaseAudit::open(bonds.require(DATABASE)?).await?),
            (false, true) => {
                let mut options = FileOptions::default();
                if let Some(directory) = settings.get("MOLECULE_AUDIT_FILE_DIR") {
                    if directory.expose().trim().is_empty() {
                        return Err(io::Error::other("MOLECULE_AUDIT_FILE_DIR must be nonempty").into());
                    }
                    options.directory = Path::new(directory.expose()).to_path_buf();
                }
                std::fs::create_dir_all(&options.directory)
                    .map_err(|_| io::Error::other("Could not prepare the audit file directory"))?;
                Arc::new(FileAudit::new(options)?)
            }
        };
        bonds.bond(AUDIT, provider);
        Ok(())
    }

    fn cache_providers(&self) -> impl Iterator<Item = CacheProvider> + '_ {
        self.injected.iter().filter_map(|name| match name.as_str() {
            "${CACHE_MEMORY}" => Some(CacheProvider::Memory),
            "${CACHE_REDIS}" => Some(CacheProvider::Redis),
            "${CACHE_MEMCACHED}" => Some(CacheProvider::Memcached),
            _ => None,
        })
    }

    fn bond_cache(&self, bonds: &Registry, settings: &dyn ConfigProvider) -> Result<(), Box<dyn std::error::Error>> {
        let mut selected = self.cache_providers();
        let Some(selected_provider) = selected.next() else { return Ok(()); };
        if selected.next().is_some() {
            return Err(io::Error::other("Select one Rust cache provider").into());
        }
        let provider: Arc<dyn Cache> = match selected_provider {
            CacheProvider::Memory => {
                let cache = Arc::new(MemoryCache::default());
                register_memory_cache_lifecycle(&cache, bonds);
                cache
            }
            CacheProvider::Redis => {
                let (prefix, typescript) = cache_namespace(settings)?;
                let options = redis_cache_options(settings)?;
                let cache = Arc::new(if typescript {
                    RedisCache::lazy_typescript(options, &format!("{prefix}:cache:"))?
                } else {
                    RedisCache::lazy(options, &prefix)?
                });
                let _registrations = cache.register_lifecycle_deferred(bonds);
                cache
            }
            CacheProvider::Memcached => {
                let (prefix, typescript) = cache_namespace(settings)?;
                let options = MemcachedOptions::default();
                let cache = Arc::new(if typescript {
                    Memcached::lazy_typescript(options, &format!("{prefix}:cache:"), bonds)?
                } else {
                    Memcached::lazy_in_registry(options, &prefix, bonds)?
                });
                let _registrations = cache.register_lifecycle_deferred(bonds);
                cache
            }
        };
        bonds.bond(CACHE, provider);
        Ok(())
    }

    fn queue_providers(&self) -> impl Iterator<Item = QueueProviderChoice> + '_ {
        self.injected.iter().filter_map(|name| match name.as_str() {
            "${QUEUE_MEMORY}" => Some(QueueProviderChoice::Memory),
            "${QUEUE_REDIS}" => Some(QueueProviderChoice::Redis),
            "${QUEUE_RABBITMQ}" => Some(QueueProviderChoice::RabbitMq),
            "${QUEUE_SQS}" => Some(QueueProviderChoice::Sqs),
            _ => None,
        })
    }

    async fn bond_queue(
        &self,
        bonds: &Registry,
        settings: &dyn ConfigProvider,
    ) -> Result<(), Box<dyn std::error::Error>> {
        let mut providers = self.queue_providers();
        let Some(selected) = providers.next() else {
            return Ok(());
        };
        if providers.next().is_some() {
            return Err(io::Error::other("Select one Rust queue provider").into());
        }
        let queue: Arc<dyn QueueProvider> = match selected {
            QueueProviderChoice::Memory => Arc::new(MemoryQueue::new(MemoryQueueOptions::default())),
            QueueProviderChoice::Redis => {
                let url = redis_queue_url(settings)?;
                let prefix = settings
                    .get("MOLECULE_QUEUE_PREFIX")
                    .unwrap_or_else(|| SecretValue::new(env!("CARGO_PKG_NAME")));
                Arc::new(RedisQueue::open(url.expose(), prefix.expose()).await?)
            }
            QueueProviderChoice::RabbitMq => {
                Arc::new(RabbitMq::lazy(RabbitMqOptions::default(), bonds)?)
            }
            QueueProviderChoice::Sqs => Arc::new(Sqs::from_environment(SqsOptions {
                queue_prefix: settings
                    .get("MOLECULE_SQS_QUEUE_PREFIX")
                    .filter(|value| !value.expose().is_empty())
                    .map(|value| value.expose().to_owned()),
                ..SqsOptions::default()
            })?),
        };
        register_queue_lifecycle(&queue, bonds);
        bonds.bond(QUEUE, queue);
        Ok(())
    }

    fn bond_cron(
        &self,
        bonds: &Registry,
        settings: &dyn ConfigProvider,
    ) -> Result<(), Box<dyn std::error::Error>> {
        if !self.includes("${CRON_NODE}") {
            return Ok(());
        }
        let cron: Arc<dyn CronProvider> = Arc::new(match settings.get("MOLECULE_CRON_TIMEZONE") {
            Some(zone) => {
                let logger = bonds.get(LOGGER).unwrap_or_else(|| Arc::new(Console));
                TokioCron::new(zone.expose(), logger)?
            }
            None => TokioCron::default(),
        });
        let shutdown_cron = Arc::downgrade(&cron);
        let _shutdown = LifecycleClient::new(bonds).register_shutdown_hook(Hook {
            name: "cron".into(),
            timeout: Some(Duration::from_secs(5)),
            order: 20,
            run: Arc::new(move |_| {
                let cron = shutdown_cron.upgrade();
                Box::pin(async move {
                    if let Some(cron) = cron {
                        cron.close().await;
                    }
                    Ok(())
                })
            }),
        });
        bonds.bond(CRON, cron);
        Ok(())
    }
}

struct DenyUnverifiedDevices;

${analyticsWiring}
${uptimeWiring}
${webhookWiring}
${ocrWiring}

${secretsWiring}
${searchWiring}
${vectorWiring}

#[async_trait::async_trait]
impl DeviceAuthorization for DenyUnverifiedDevices {
    async fn authenticate(&self, _headers: &HeaderMap) -> Option<DeviceIdentity> {
        None
    }
}

struct DatabaseReady(Arc<dyn Database>);

impl Readiness for DatabaseReady {
    fn is_ready(&self) -> Pin<Box<dyn Future<Output = bool> + Send + '_>> {
        Box::pin(async { self.0.query("SELECT 1", &[]).await.is_ok() })
    }
}

fn cache_namespace(settings: &dyn ConfigProvider) -> io::Result<(String, bool)> {
    let prefix = settings.get("MOLECULE_CACHE_PREFIX")
        .map_or_else(|| env!("CARGO_PKG_NAME").to_owned(), |value| value.expose().to_owned());
    if !(1..=64).contains(&prefix.len()) || !prefix.bytes().all(|byte| {
        byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_' | b'.')
    }) {
        return Err(io::Error::other("MOLECULE_CACHE_PREFIX must contain 1–64 ASCII letters, digits, dashes, underscores, or dots"));
    }
    let layout = settings.get("MOLECULE_CACHE_LAYOUT");
    let typescript = match layout.as_ref().map(|value| value.expose()) {
        None | Some("native") => false,
        Some("typescript") => true,
        Some(_) => return Err(io::Error::other("MOLECULE_CACHE_LAYOUT must be native or typescript")),
    };
    Ok((prefix, typescript))
}

fn redis_cache_options(settings: &dyn ConfigProvider) -> io::Result<RedisCacheOptions> {
    if let Some(url) = settings.get("REDIS_URL").filter(|url| !url.expose().is_empty()) {
        return Ok(RedisCacheOptions { url: Some(url), ..RedisCacheOptions::default() });
    }
    let port = settings.get("REDIS_PORT")
        .map(|port| port.expose().parse::<NonZeroU16>())
        .transpose()
        .map_err(|_| io::Error::other("REDIS_PORT must be a positive 16-bit port number"))?
        .unwrap_or_else(|| NonZeroU16::new(6379).expect("positive Redis port"));
    let host = settings.get("REDIS_HOST")
        .map_or_else(|| "localhost".to_owned(), |value| value.expose().to_owned());
    // Fill every endpoint field so the native Redis options cannot read process settings outside this registry.
    Ok(RedisCacheOptions {
        host: Some(host),
        port: Some(port),
        password: Some(settings.get("REDIS_PASSWORD").unwrap_or_else(|| SecretValue::new(""))),
        ..RedisCacheOptions::default()
    })
}

fn redis_queue_url(settings: &dyn ConfigProvider) -> io::Result<SecretValue> {
    let config = redis_cache_options(settings)?;
    if let Some(url) = config.url {
        return Ok(url);
    }
    let mut url = url::Url::parse("redis://localhost").expect("fixed Redis URL");
    url.set_host(config.host.as_deref())
        .map_err(|_| io::Error::other("Invalid REDIS_HOST"))?;
    url.set_port(config.port.map(NonZeroU16::get))
        .map_err(|_| io::Error::other("Invalid REDIS_PORT"))?;
    let password = config.password.as_ref().map(SecretValue::expose)
        .filter(|value| !value.is_empty());
    url.set_password(password)
        .map_err(|_| io::Error::other("Invalid Redis queue authentication"))?;
    Ok(SecretValue::new(url.to_string()))
}

fn register_queue_lifecycle(queue: &Arc<dyn QueueProvider>, bonds: &Registry) {
    let lifecycle = LifecycleClient::new(bonds);
    let check_queue = Arc::downgrade(queue);
    let shutdown_queue = check_queue.clone();
    let _readiness = lifecycle.register_readiness_check(Check {
        name: "queue".into(),
        timeout: Some(Duration::from_secs(5)),
        critical: false,
        run: Arc::new(move || {
            let queue = check_queue.upgrade();
            Box::pin(async move {
                match queue {
                    Some(queue) => queue.ping().await.is_ok(),
                    None => true,
                }
                .into()
            })
        }),
    });
    let _shutdown = lifecycle.register_shutdown_hook(Hook {
        name: "queue".into(),
        timeout: Some(Duration::from_secs(5)),
        order: 20,
        run: Arc::new(move |_| {
            let queue = shutdown_queue.upgrade();
            Box::pin(async move {
                if let Some(queue) = queue {
                    queue.close().await.map_err(|error| error.to_string())?;
                }
                Ok(())
            })
        }),
    });
}

fn register_memory_cache_lifecycle(cache: &Arc<MemoryCache>, bonds: &Registry) {
    let lifecycle = LifecycleClient::new(bonds);
    let check_cache = Arc::downgrade(cache);
    let shutdown_cache = check_cache.clone();
    let _readiness = lifecycle.register_readiness_check(Check {
        name: "cache".into(),
        timeout: Some(Duration::from_secs(1)),
        critical: false,
        run: Arc::new(move || {
            let cache = check_cache.upgrade();
            Box::pin(async move {
                match cache { Some(cache) => cache.ping().await.is_ok(), None => true }.into()
            })
        }),
    });
    let _shutdown = lifecycle.register_shutdown_hook(Hook {
        name: "cache".into(),
        timeout: Some(Duration::from_secs(5)),
        order: 20,
        run: Arc::new(move |_| {
            let cache = shutdown_cache.upgrade();
            Box::pin(async move {
                if let Some(cache) = cache { cache.close().await.map_err(|error| error.to_string())?; }
                Ok(())
            })
        }),
    });
}

fn application_lifecycle(bonds: &Registry, database: Arc<dyn Database>) -> Result<Option<Arc<dyn ProcessLifecycle>>, AlreadyBonded> {
    if !(bonds.is_bonded(CACHE) || bonds.is_bonded(QUEUE) || bonds.is_bonded(CRON) || bonds.is_bonded(OCR)) {
        return Ok(None);
    }
    let lifecycle = match bonds.get(PROCESS_LIFECYCLE) {
        Some(lifecycle) => lifecycle,
        None => {
            let lifecycle = Arc::new(Lifecycle::default());
            LifecycleClient::new(bonds).set_provider(lifecycle.clone())?;
            lifecycle
        }
    };
    let readiness = Arc::new(DatabaseReady(database));
    let _readiness = lifecycle.register_readiness_check(Check {
        name: "database".into(),
        timeout: Some(Duration::from_secs(2)),
        critical: true,
        run: Arc::new(move || {
            let readiness = Arc::clone(&readiness);
            Box::pin(async move { readiness.is_ready().await.into() })
        }),
    });
    Ok(Some(lifecycle))
}

async fn shutdown_signal() {
    #[cfg(unix)]
    {
        use tokio::signal::unix::{SignalKind, signal};
        if let Ok(mut terminate) = signal(SignalKind::terminate()) {
            tokio::select! {
                _ = terminate.recv() => {},
                result = tokio::signal::ctrl_c() => {
                    if let Err(error) = result {
                        eprintln!("could not install shutdown handler: {error}");
                    }
                },
            }
            return;
        }
    }
    if let Err(error) = tokio::signal::ctrl_c().await {
        eprintln!("could not install shutdown handler: {error}");
    }
}

fn receipt_setting(name: &str) -> io::Result<Option<String>> {
    match std::env::var(name) {
        Ok(value) if !value.trim().is_empty() => Ok(Some(value)),
        Ok(_) | Err(std::env::VarError::NotPresent) => Ok(None),
        Err(std::env::VarError::NotUnicode(_)) => {
            Err(io::Error::other(format!("{name} must contain valid text")))
        }
    }
}

fn configure_receipt_payments(config: &Config, bonds: &Registry) -> io::Result<()> {
    if config.includes("${PAYMENTS_APPLE}") {
        let secret = receipt_setting("APPLE_SHARED_SECRET")?;
        let bundle_id = receipt_setting("APPLE_IAP_BUNDLE_ID")?;
        let legacy_bundle = receipt_setting("APPLE_BUNDLE_ID")?;
        if bundle_id.as_ref().zip(legacy_bundle.as_ref()).is_some_and(|(new, old)| new != old) {
            return Err(io::Error::other("APPLE_IAP_BUNDLE_ID and APPLE_BUNDLE_ID must agree"));
        }
        let bundle_id = bundle_id.or(legacy_bundle);
        let allow_sandbox = match receipt_setting("APPLE_ALLOW_SANDBOX_RECEIPTS")?.as_deref() {
            None | Some("false") => false,
            Some("true") => true,
            Some(_) => {
                return Err(io::Error::other("APPLE_ALLOW_SANDBOX_RECEIPTS must be true or false"));
            }
        };
        if let Some(secret) = secret {
            let mut options = AppleConfig::new(secret);
            options.bundle_id = bundle_id;
            options.allow_sandbox = allow_sandbox;
            let apple = AppleStore::new(options).map_err(|_| {
                io::Error::other("invalid APPLE_SHARED_SECRET or APPLE_IAP_BUNDLE_ID configuration")
            })?;
            bonds.bond_named(PAYMENTS, "apple", Arc::new(apple));
        } else if bundle_id.is_some() || allow_sandbox {
            return Err(io::Error::other("set APPLE_SHARED_SECRET to configure App Store receipts"));
        }
    }
    if config.includes("${PAYMENTS_GOOGLE}") {
        let key = receipt_setting("GOOGLE_API_SERVICE_KEY_OBJECT")?;
        let package = receipt_setting("GOOGLE_PLAY_PACKAGE_NAME")?;
        match (key, package) {
            (None, None) => {}
            (Some(key), Some(package)) => {
                let google = GooglePlay::new(GooglePlayConfig::new(key, package)).map_err(|_| {
                    io::Error::other("invalid GOOGLE_API_SERVICE_KEY_OBJECT or GOOGLE_PLAY_PACKAGE_NAME configuration")
                })?;
                bonds.bond_named(PAYMENTS, "google", Arc::new(google));
            }
            _ => {
                return Err(io::Error::other(
                    "set both GOOGLE_API_SERVICE_KEY_OBJECT and GOOGLE_PLAY_PACKAGE_NAME to configure Play receipts",
                ));
            }
        }
    }
    Ok(())
}

async fn billing_routes(
    mut api: Router,
    config: &Config,
    auth: &Auth,
    bonds: &Arc<Registry>,
) -> Result<Router, Box<dyn std::error::Error>> {
    if !config.includes("${PAYMENT}") {
        return Ok(api);
    }
    let production = std::env::var("NODE_ENV").as_deref() == Ok("production");
    bonds.bond(PLANS, Arc::new(Plans::defaults(production)));
    let records = Arc::new(PaymentRecords::open(bonds.require(DATABASE)?).await?);
    let lookup = Arc::clone(&records) as Arc<dyn PaymentAccountLookup>;
    bonds.bond(PAYMENT_RECORDS, Arc::clone(&lookup));
    configure_receipt_payments(config, bonds)?;
    if config.includes("${STRIPE}") {
        let updated = std::env::var("PAYMENTS_PLAN_UPDATED_PATH").ok();
        let canceled = std::env::var("PAYMENTS_CHECKOUT_CANCEL_PATH").ok();
        let stripe = Stripe::from_env()?.with_payment_records(
            lookup,
            AppOrigin::from_environment()?,
            updated.as_deref(),
            canceled.as_deref(),
        )?;
        bonds.bond_named(PAYMENTS, "stripe", Arc::new(stripe));
    }
    api = api.merge(verification_router(auth.clone(), Arc::clone(bonds), records).await?);
    if config.includes("${BILLING}") {
        let definitions = std::env::var("MOLECULE_BILLING_TIERS_JSON").unwrap_or_else(|_| {
            r#"[{"id":"free","name":"Free","features":[]}]"#.to_owned()
        });
        let tiers = serde_json::from_str(&definitions)
            .map_err(|_| io::Error::other("invalid MOLECULE_BILLING_TIERS_JSON"))?;
        let tiers = Tiers::<serde_json::Map<String, serde_json::Value>>::new(tiers)
            .map_err(|_| io::Error::other("invalid billing tier identifiers"))?;
        let billing = BillingOptions::new(tiers, AppOrigin::from_environment()?);
        api = api.nest("/billing", molecule_api_billing_routes::router(auth.clone(), Arc::clone(bonds), billing));
    }
    Ok(api)
}

async fn render_directory(
    settings: &dyn ConfigProvider,
    key: &str,
    default: &str,
) -> io::Result<std::path::PathBuf> {
    if let Some(path) = settings.get(key).filter(|value| !value.expose().is_empty()) {
        return Ok(std::path::PathBuf::from(path.expose()));
    }
    let path = std::path::PathBuf::from(default);
    tokio::fs::create_dir_all(&path).await?;
    Ok(path)
}

fn ffmpeg_executable(settings: &dyn ConfigProvider) -> std::path::PathBuf {
    settings.get("FFMPEG_PATH")
        .filter(|value| !value.expose().is_empty())
        .map(|value| std::path::PathBuf::from(value.expose()))
        .unwrap_or_else(|| std::path::PathBuf::from("/usr/bin/ffmpeg"))
}

async fn video_render(
    settings: &dyn ConfigProvider,
) -> Result<(molecule_api_video_render::web::RenderHttp, molecule_api::queue::Subscription), Box<dyn std::error::Error>> {
    use molecule_api_video_render::{
        LocalRenderer, jobs::{MemoryStore, start_worker}, web::RenderHttp,
    };

    let media = render_directory(settings, "MOLECULE_VIDEO_MEDIA_ROOT", "video-media").await?;
    let output = render_directory(settings, "MOLECULE_VIDEO_OUTPUT_DIR", "video-output").await?;
    let renderer = Arc::new(LocalRenderer::new(
        ffmpeg_executable(settings),
        &media,
        &output,
        Duration::from_secs(300),
    ).await?);
    let jobs = Arc::new(MemoryStore::default());
    let queue = Arc::new(MemoryQueue::new(MemoryQueueOptions::default()));
    let worker = start_worker(queue.as_ref(), jobs.clone(), renderer).await?;
    let routes = RenderHttp::new(queue, jobs, &media, &output).await?;
    Ok((routes, worker))
}

async fn audio_render(
    settings: &dyn ConfigProvider,
) -> Result<(molecule_api_audio_render::routes::AudioRenderRoutes, molecule_api::queue::Subscription), Box<dyn std::error::Error>> {
    use molecule_api::queue::{QueueName, ReceiveOptions};
    use molecule_api_audio_render::{
        Mixdown, jobs::{AudioJobs, DEFAULT_QUEUE_NAME, MemoryStore}, routes::AudioRenderRoutes,
    };

    let media = render_directory(settings, "MOLECULE_AUDIO_MEDIA_ROOT", "audio-media").await?;
    let output = render_directory(settings, "MOLECULE_AUDIO_OUTPUT_DIR", "audio-output").await?;
    let renderer = Arc::new(Mixdown::new(
        ffmpeg_executable(settings),
        &media,
        &output,
        Duration::from_secs(300),
    ).await?);
    let queue = Arc::new(MemoryQueue::new(MemoryQueueOptions::default()));
    let jobs = Arc::new(AudioJobs::new(
        queue,
        Arc::new(MemoryStore::default()),
        renderer,
        QueueName::new(DEFAULT_QUEUE_NAME)?,
    ));
    let worker = jobs.start_worker(ReceiveOptions::default()).await?;
    Ok((AudioRenderRoutes::new(jobs), worker))
}

async fn configure_operator_permissions(
    config: &Config,
    bonds: &Registry,
) -> Result<(), Box<dyn std::error::Error>> {
    let permissions = Arc::new(CustomPermissions::new(false));
    let mut configured = false;
    for (package, variable, resource) in [
        ("${GRADE}", "MOLECULE_GRADE_ADMIN_USER_IDS", "grade"),
        ("${INVENTORY}", "MOLECULE_INVENTORY_ADMIN_USER_IDS", "inventory"),
        ("${PRODUCT}", "MOLECULE_PRODUCT_ADMIN_USER_IDS", "product"),
        ("${ROOM_TYPE}", "MOLECULE_ROOM_TYPE_ADMIN_USER_IDS", "roomType"),
        ("${STATUS_PAGE}", "MOLECULE_STATUS_ADMIN_USER_IDS", "status"),
        ("${SUBSCRIBER}", "MOLECULE_SUBSCRIBER_ADMIN_USER_IDS", "subscriber"),
        ("${TAG}", "MOLECULE_TAG_ADMIN_USER_IDS", "tag"),
    ] {
        if !config.includes(package) {
            continue;
        }
        let invalid_admin_ids = || {
            io::Error::other(format!("{variable} must be a comma-separated list of UUIDs"))
        };
        let ids = match std::env::var(variable) {
            Ok(ids) if !ids.trim().is_empty() => ids,
            Ok(_) | Err(std::env::VarError::NotPresent) => continue,
            Err(std::env::VarError::NotUnicode(_)) => return Err(invalid_admin_ids().into()),
        };
        let role = permissions
            .create_role(CreateRole {
                name: format!("{resource}-operator"),
                description: None,
                permissions: vec![Permission {
                    action: "manage".to_owned(),
                    resource: resource.to_owned(),
                    ..Permission::default()
                }],
            })
            .await?;
        for entry in ids.split(',') {
            let user = entry
                .trim()
                .parse::<Uuid>()
                .map_err(|_| invalid_admin_ids())?;
            permissions
                .assign(&format!("user:{user}"), &role.name, None)
                .await?;
        }
        configured = true;
    }
    if configured {
        bonds.bond(PERMISSIONS, permissions);
    }
    Ok(())
}

pub async fn run() -> Result<(), Box<dyn std::error::Error>> {
    if let Err(error) = dotenvy::from_path(".env")
        && !matches!(&error, dotenvy::Error::Io(error) if error.kind() == io::ErrorKind::NotFound)
    {
        return Err(io::Error::other("could not read the API environment file").into());
    }

    let config: Config = serde_json::from_str(include_str!("../molecule.rust.json"))?;
    let reporter = FailureReporter::default();
    let bonds = Arc::new(Registry::default());
    let environment = Arc::new(molecule_api_config_env::Env::default().with_registry(&bonds));
    let (database, migrator, readings_dialect, subscriber_dialect, tag_dialect): (Arc<dyn Database>, Arc<dyn Migrator>, _, _, _) =
        match config.database {
            DatabaseProvider::Sqlite => {
                let url = std::env::var("DATABASE_URL")
                    .unwrap_or_else(|_| "sqlite://rust-molecule.sqlite3".to_owned());
                let pool = Arc::new(Sqlite::open(&url, reporter).await?);
                (
                    pool.clone(),
                    pool,
                    AggregationDialect::Sqlite,
                    SubscriberDialect::Sqlite,
                    TagDialect::Sqlite,
                )
            }
            DatabaseProvider::PostgreSql => {
                let url = std::env::var("DATABASE_URL")
                    .map_err(|_| io::Error::other("set DATABASE_URL for PostgreSQL"))?;
                let settings = PostgresSettings::from_config(environment.as_ref())?;
                let pool = Arc::new(Postgres::open_for_migrations_with_settings(&url, settings, reporter).await?);
                (
                    pool.clone(),
                    pool,
                    AggregationDialect::Postgres,
                    SubscriberDialect::Postgres,
                    TagDialect::Postgres,
                )
            }
        };
    config.expect_bonds(&bonds);
    let settings = bonds.get_or_bond(CONFIG, environment);
    config.bond_secrets(&bonds, settings.clone())?;
    config.bond_cache(&bonds, settings.as_ref())?;
    config.bond_queue(&bonds, settings.as_ref()).await?;
    config.bond_cron(&bonds, settings.as_ref())?;
    config.bond_analytics(&bonds, settings.as_ref())?;
    config.bond_uptime(&bonds, settings.as_ref())?;
    config.bond_webhook(&bonds)?;
    config.bond_sms(&bonds)?;
    config.bond_email(&bonds).await?;
    let locale = settings.get("MOLECULE_API_LOCALE");
    config.bond_locales(&bonds, locale.as_ref().map(|value| value.expose()))?;
    if !bonds.is_bonded(JWT) {
        let signer = match JsonWebToken::configured_asymmetric(settings.as_ref())? {
            Some(signer) => signer,
            None => {
                let signing_key = settings.get("MOLECULE_SESSION_KEY")
                    .ok_or_else(|| io::Error::other("set MOLECULE_SESSION_KEY for the API"))?;
                JsonWebToken::hmac(Algorithm::HS256, signing_key.expose().as_bytes())?
                    .with_expiry(configured_expiry(settings.as_ref())?)?
            }
        };
        bonds.get_or_bond(JWT, Arc::new(signer));
    }
    let passwords = bonds.get_or_bond(PASSWORD, Arc::new(Bcrypt::from_environment()));
    let two_factor = bonds.get_or_bond(TWO_FACTOR, Arc::new(molecule_api_two_factor::Totp));
    bonds.bond(DATABASE, Arc::clone(&database));
    bonds.bond(MIGRATOR, migrator);
    configure_operator_permissions(&config, &bonds).await?;
    for (name, kind) in [
        ("${OAUTH_DISCORD}", OAuthKind::Discord),
        ("${OAUTH_FACEBOOK}", OAuthKind::Facebook),
        ("${OAUTH_GITHUB}", OAuthKind::Github),
        ("${OAUTH_LINKEDIN}", OAuthKind::LinkedIn),
        ("${OAUTH_GOOGLE}", OAuthKind::Google),
        ("${OAUTH_MICROSOFT}", OAuthKind::Microsoft),
        ("${OAUTH_SLACK}", OAuthKind::Slack),
        ("${OAUTH_TWITTER}", OAuthKind::Twitter),
    ] {
        if config.includes(name) {
            let provider = ExternalOAuth::from_environment(kind)?
                .with_failure_tracking(Arc::new(
                    molecule_api::analytics::BondFailures::attached(&bonds),
                ));
            bonds.bond_named(OAUTH, kind.name(), Arc::new(provider));
        }
    }
    if config.includes("${OAUTH_GITLAB}") {
        let provider = GitLab::from_environment()?
            .with_failure_tracking(Arc::new(
                molecule_api::analytics::BondFailures::attached(&bonds),
            ));
        bonds.bond_named(OAUTH, "gitlab", Arc::new(provider));
    }
    if config.includes("${AI_ALIBABA}") {
        bonds.bond_named(AI, "alibaba", Arc::new(Alibaba::from_env()?));
    }
    if config.injected.iter().any(|name| name == "${AI_ANTHROPIC}") {
        bonds.bond_named(AI, "anthropic", Arc::new(Anthropic::from_env()?));
    }
    if config.injected.iter().any(|name| name == "${AI_DEEPSEEK}") {
        bonds.bond_named(AI, "deepseek", Arc::new(DeepSeek::from_env()?));
    }
    if config.includes("${AI_GOOGLE}") {
        bonds.bond_named(AI, "google", Arc::new(Google::from_env()?));
    }
    if config.injected.iter().any(|name| name == "${AI_LOCAL}") {
        bonds.bond_named(AI, "local", Arc::new(Local::from_env()?));
    }
    if config.includes("${AI_MINIMAX}") {
        bonds.bond_named(AI, "minimax", Arc::new(MiniMax::from_env()?));
    }
    if config.includes("${AI_MOONSHOT}") {
        bonds.bond_named(AI, "moonshot", Arc::new(Moonshot::from_env()?));
    }
    if config.injected.iter().any(|name| name == "${AI_OPENAI}") {
        bonds.bond_named(AI, "openai", Arc::new(OpenAi::from_env()?));
    }
    if config.injected.iter().any(|name| name == "${AI_XAI}") {
        bonds.bond_named(AI, "xai", Arc::new(Xai::from_optional_env()?));
    }
    if config.includes("${AI_ZHIPU}") {
        bonds.bond_named(AI, "zhipu", Arc::new(Zhipu::from_env()?));
    }
    config.bond_ocr(&bonds, settings.as_ref())?;
    let redis_rate_limit = config.includes("${RATE_LIMIT_REDIS}");
    let memory_rate_limit = config.includes("${RATE_LIMIT_MEMORY}");
    if redis_rate_limit && memory_rate_limit {
        return Err(io::Error::other("Select one Rust rate limit provider").into());
    }
    if redis_rate_limit {
        let url = settings.get("REDIS_URL")
            .filter(|value| !value.expose().trim().is_empty())
            .ok_or_else(|| io::Error::other("set REDIS_URL for the Redis rate limiter"))?;
        let prefix = settings.get("MOLECULE_RATE_LIMIT_PREFIX")
            .map(|prefix| prefix.expose().to_owned())
            .unwrap_or_else(|| concat!(env!("CARGO_PKG_NAME"), ":rate-limit:").to_owned());
        if prefix.trim().is_empty() {
            return Err(io::Error::other("MOLECULE_RATE_LIMIT_PREFIX must be nonempty").into());
        }
        let limiter = RedisRateLimit::lazy_with_settings(
            RedisOptions { url: Some(url), key_prefix: Some(prefix), ..RedisOptions::default() },
            Default::default(),
            |key| settings.get(key),
        )?;
        bonds.bond(RATE_LIMIT, Arc::new(limiter));
    } else if memory_rate_limit {
        bonds.bond(RATE_LIMIT, Arc::new(MemoryRateLimit::default()));
    }
    if config.includes("${UPLOADS_FILESYSTEM}") {
        let max_bytes = NonZeroU64::new(DEFAULT_MAX_FILE_BYTES).expect("positive default upload limit");
        let storage = Filesystem::from_env(max_bytes).await?;
        bonds.bond(UPLOADS, Arc::new(storage));
        bonds.bond(UPLOAD_PARSER_FACTORY, Arc::new(AxumUploadParser));
    }
    config.bond_audit(&bonds, settings.as_ref()).await?;
    config.bond_fx_rates(&bonds, settings.as_ref())?;
    config.bond_search(&bonds)?;
    config.bond_vector(&bonds, settings.as_ref()).await?;
    bonds.validate_bonds()?;
    let migrations = Path::new("migrations");
    if migrations.try_exists()? {
        let plan = MigrationPlan::load(migrations, None)?;
        let summary = bonds.require(MIGRATOR)?.migrate(&plan).await?;
        for warning in summary.warnings {
            let reason = match warning.reason {
                MigrationWarningKind::OwnedBy { file } => format!("column already owned by {file:?}"),
                MigrationWarningKind::RequiresExplicitAlter => "requires an explicit column migration".to_owned(),
            };
            eprintln!(
                "migration warning: file={:?} table={:?} column={:?} reason={reason}",
                warning.file, warning.table, warning.column,
            );
        }
    }
    let cors = if config.injected.iter().any(|name| name == "${CORS}") {
        Cors::from_environment()
    } else {
        Cors::default()
    };
    let address = std::env::var("MOLECULE_LISTEN_ADDR")
        .unwrap_or_else(|_| "${listenAddress}".to_owned());
    let listener = TcpListener::bind(address).await?;
    let auth = Auth::with_jwt_registry(
        Arc::clone(&database),
        Arc::clone(&bonds),
        AuthConfig {
            secure_cookies: !listener.local_addr()?.ip().is_loopback()
                || std::env::var("NODE_ENV").is_ok_and(|environment| environment == "production"),
            ..AuthConfig::default()
        },
        passwords,
        two_factor,
    )
    .await?;
    auth.bond_device_service(&bonds);
    let mut api = billing_routes(auth.router(), &config, &auth, &bonds).await?;
    let mut render_workers = Vec::with_capacity(2);
    let audio = if config.includes("${AUDIO_RENDER}") {
        let (routes, worker) = audio_render(settings.as_ref()).await?;
        render_workers.push(worker);
        Some(routes)
    } else {
        None
    };
    if config.includes("${VIDEO_RENDER}") {
        let (mut routes, worker) = video_render(settings.as_ref()).await?;
        if let Some(audio) = audio {
            routes = routes.with_audio(audio);
        }
        api = api.merge(routes.router(auth.clone()));
        render_workers.push(worker);
    } else if let Some(audio) = audio {
        api = api.merge(audio.authenticated_router(auth.clone()));
    }
    if config.includes("${REALTIME_WS}") {
        let provider = Arc::new(Ws::new(WsOptions {
            allow_public_rooms: settings.get("MOLECULE_REALTIME_PUBLIC_ROOMS")
                .is_some_and(|value| value.expose() == "1"),
            ..WsOptions::default()
        }));
        Realtime::new(Arc::clone(&bonds)).set_provider(provider.clone());
        api = api.merge(provider.router("/realtime"));
    }
    if config.includes("${INVOICE}") {
        let dialect = match &config.database {
            DatabaseProvider::Sqlite => InvoiceDialect::Sqlite,
            DatabaseProvider::PostgreSql => InvoiceDialect::Postgres,
        };
        let store = InvoiceStore::open(Arc::clone(&database), dialect).await?;
        api = api.merge(Invoices::new(store, auth.clone(), Arc::clone(&bonds)).router());
    }
    if config.includes("${PAYMENT_METHOD}") {
        let dialect = match &config.database {
            DatabaseProvider::Sqlite => PaymentMethodDialect::Sqlite,
            DatabaseProvider::PostgreSql => PaymentMethodDialect::Postgres,
        };
        let store = PaymentMethodStore::open(Arc::clone(&database), dialect).await?;
        api = api.merge(PaymentMethods::new(store, auth.clone(), Arc::clone(&bonds)).router());
    }
    if !bonds.named_in_order(OAUTH).is_empty() {
        let origin = std::env::var("APP_ORIGIN").ok();
        api = api.merge(auth.oauth_router(Arc::clone(&bonds), origin.as_deref())?);
    }
    if config.injected.iter().any(|name| name == "${AI_MODELS}") {
        api = api.merge(molecule_api_ai_models_resource::router(auth.clone(), Arc::clone(&bonds)));
    }
    if config.includes("${ACTIVITY_FEED}") {
        let dialect = match &config.database {
            DatabaseProvider::Sqlite => ActivityDialect::Sqlite,
            DatabaseProvider::PostgreSql => ActivityDialect::Postgres,
        };
        let store = ActivityStore::open(Arc::clone(&database), dialect).await?;
        api = api.merge(ActivityFeeds::new(store, auth.clone(), Arc::clone(&bonds)).router());
    }
    if config.injected.iter().any(|name| name == "${ADDRESS}") {
        let addresses = Addresses::with_registry(Arc::clone(&database), auth.clone(), Arc::clone(&bonds)).await?;
        api = api.merge(addresses.router());
    }
    if config.includes("${ARTICLE}") {
        let dialect = match &config.database {
            DatabaseProvider::Sqlite => ArticleDialect::Sqlite,
            DatabaseProvider::PostgreSql => ArticleDialect::Postgres,
        };
        let store = ArticlesStore::open(Arc::clone(&database), dialect).await?;
        let options = ArticleRoutes {
            follows: config.includes("${FOLLOW}"),
            reactions: config.includes("${REACTION}"),
        };
        api = api.merge(Articles::new(store, auth.clone(), Arc::clone(&bonds), options).scaffold_router());
    }
    if config.includes("${BOOKING}") {
        let dialect = match &config.database {
            DatabaseProvider::Sqlite => BookingDialect::Sqlite,
            DatabaseProvider::PostgreSql => BookingDialect::Postgres,
        };
        let store = BookingStore::open(Arc::clone(&database), dialect).await?;
        api = api.merge(Bookings::new(store, auth.clone(), Arc::clone(&bonds)).router());
    }
    if config.injected.iter().any(|name| name == "${BOOKMARK}") {
        let bookmarks = Bookmarks::new(Arc::clone(&database), auth.clone()).await?;
        api = api.merge(bookmarks.router());
    }
    if config.includes("${CART}") {
        let store = CartStore::open(Arc::clone(&database)).await?;
        api = api.merge(Carts::new(store, auth.clone(), Arc::clone(&bonds)).router());
    }
    if config.injected.iter().any(|name| name == "${COMMENT}") {
        let comments = CommentResource::new(Arc::clone(&database), auth.clone(), Arc::clone(&bonds)).await?;
        let parents = if config.includes("${ARTICLE}") {
            CommentParents::UsersAndArticles
        } else {
            CommentParents::Users
        };
        let cleanup = parent_cleanup_migrations(database.sql_dialect(), parents)?;
        bonds.require(MIGRATOR)?.migrate(&cleanup).await?;
        api = api.merge(comments.scaffold_router());
    }
    if config.includes("${EVENT_TYPE}") {
        let dialect = match &config.database {
            DatabaseProvider::Sqlite => EventTypeDialect::Sqlite,
            DatabaseProvider::PostgreSql => EventTypeDialect::Postgres,
        };
        let store = EventTypeStore::open(Arc::clone(&database), dialect).await?;
        api = api.merge(EventTypes::new(store, auth.clone(), Arc::clone(&bonds)).router());
    }
    if config.injected.iter().any(|name| name == "${FEATURE_FLAG}") {
        let flags = FeatureFlagResource::with_registry(Arc::clone(&database), auth.clone(), Arc::clone(&bonds)).await?;
        api = api.nest("/flags", flags.router());
    }
    if config.includes("${FIRMWARE}") {
        let store = Firmware::open(Arc::clone(&database), Arc::clone(&bonds)).await?;
        // Supply your own DeviceAuthorization after verifying credentials and device ownership.
        let device_auth = Arc::new(DenyUnverifiedDevices);
        api = api.merge(FirmwareRoutes::new(store, auth.clone(), Arc::clone(&bonds), device_auth).router());
    }
    if config.injected.iter().any(|name| name == "${FOLLOW}") {
        let follows = FollowResource::new(Arc::clone(&database), auth.clone()).await?;
        api = api.merge(follows.router());
    }
    if config.includes("${FORUM_THREAD}") {
        let store = Forum::open(Arc::clone(&database)).await?;
        let routes = ForumRoutes::new(store, auth.clone(), Arc::clone(&bonds));
        api = api.merge(routes.router_at("/forum-threads"));
    }
    if config.includes("${GRADE}") {
        let store = Grades::open(Arc::clone(&database)).await?;
        api = api.merge(GradeRoutes::new(store, auth.clone(), Arc::clone(&bonds)).router());
    }
    if config.includes("${INVENTORY}") {
        let store = Inventory::open(Arc::clone(&database)).await?;
        api = api.merge(InventoryRoutes::new(store, auth.clone(), Arc::clone(&bonds)).router());
    }
    if config.includes("${JOURNAL_ENTRY}") {
        let store = JournalStore::open(Arc::clone(&database), Arc::clone(&bonds)).await?;
        api = api.nest("/journal", JournalEntries::new(store, auth.clone()).router());
    }
    if config.includes("${MEDICATION}") {
        let store = MedicationStore::open(Arc::clone(&database)).await?;
        api = api.merge(Medications::new(store, auth.clone(), Arc::clone(&bonds)).router());
    }
    if config.includes("${MEETING}") {
        let dialect = match &config.database {
            DatabaseProvider::Sqlite => MeetingDialect::Sqlite,
            DatabaseProvider::PostgreSql => MeetingDialect::Postgres,
        };
        let store = MeetingStore::open(Arc::clone(&database), dialect).await?;
        api = api.merge(Meetings::new(store, auth.clone(), Arc::clone(&bonds)).router());
    }
    if config.includes("${MESSAGE}") {
        let store = MessageStore::open(Arc::clone(&database), Arc::clone(&bonds)).await?;
        api = api.merge(MessageRoutes::new(store, auth.clone(), Arc::clone(&bonds)).router());
    }
    if config.includes("${PRODUCT}") || config.includes("${ORDER}") {
        let dialect = match &config.database {
            DatabaseProvider::Sqlite => ProductDialect::Sqlite,
            DatabaseProvider::PostgreSql => ProductDialect::Postgres,
        };
        let store = ProductStore::open(Arc::clone(&database), dialect).await?;
        api = api.merge(Products::new(store, auth.clone(), Arc::clone(&bonds)).router());
    }
    if config.includes("${ORDER}") {
        let dialect = match &config.database {
            DatabaseProvider::Sqlite => OrderDialect::Sqlite,
            DatabaseProvider::PostgreSql => OrderDialect::Postgres,
        };
        let store = OrderStore::open(Arc::clone(&database), dialect).await?;
        api = api.merge(OrderRoutes::new(store, auth.clone(), Arc::clone(&bonds)).router());
    }
    if config.includes("${PROJECT}") || config.includes("${AI_CONVERSATION}") {
        let dialect = match &config.database {
            DatabaseProvider::Sqlite => ProjectDialect::Sqlite,
            DatabaseProvider::PostgreSql => ProjectDialect::Postgres,
        };
        let store = ProjectStore::open(Arc::clone(&database), dialect).await?;
        api = api.merge(Projects::new(store, auth.clone(), Arc::clone(&bonds)).router());
    }
    if config.includes("${AI_CONVERSATION}") {
        let invalid_provider = || io::Error::other(
            "MOLECULE_AI_CONVERSATION_PROVIDER must name an injected AI provider",
        );
        let provider = match std::env::var("MOLECULE_AI_CONVERSATION_PROVIDER") {
            Ok(name) if !name.trim().is_empty() => Some(
                bonds.get_named(AI, name.trim()).ok_or_else(invalid_provider)?,
            ),
            Ok(_) | Err(std::env::VarError::NotPresent) => None,
            Err(_) => return Err(invalid_provider().into()),
        };
        if let Some(provider) = provider {
            bonds.bond(AI, provider);
        }
        let store = Conversations::open(Arc::clone(&database)).await?;
        let routes = ConversationRoutes::new(store, auth.clone(), Arc::clone(&bonds));
        api = api.merge(routes.router()).merge(routes.context_router());
    }
    if config.includes("${PROPERTY}") {
        let dialect = match &config.database {
            DatabaseProvider::Sqlite => PropertyDialect::Sqlite,
            DatabaseProvider::PostgreSql => PropertyDialect::Postgres,
        };
        let store = PropertyStore::open(Arc::clone(&database), dialect).await?;
        api = api.merge(PropertyResource::new(store, auth.clone(), Arc::clone(&bonds)).router());
    }
    if config.injected.iter().any(|name| name == "${REACTION}") {
        let reactions = ReactionResource::new(Arc::clone(&database), auth.clone(), Arc::clone(&bonds)).await?;
        api = api.merge(reactions.router());
    }
    if config.includes("${QR_CODE}") {
        api = api.merge(molecule_api_qr_code::router(
            molecule_api_qr_code::HandlerOptions::default(),
        ));
    }
    if config.includes("${READINGS}") {
        let readings = ReadingStore::open(Arc::clone(&database), readings_dialect).await?;
        api = api.merge(Readings::new(readings, auth.clone()).router());
    }
    if config.includes("${REPUTATION}") {
        let reputation = Reputation::open(Arc::clone(&database)).await?;
        api = api.merge(reputation.router());
    }
    if config.includes("${REVIEW}") {
        let store = Reviews::open(Arc::clone(&database)).await?;
        api = api.merge(ReviewRoutes::new(store, auth.clone(), Arc::clone(&bonds)).router());
    }
    if config.includes("${ROOM_TYPE}") {
        let dialect = match &config.database {
            DatabaseProvider::Sqlite => RoomTypeDialect::Sqlite,
            DatabaseProvider::PostgreSql => RoomTypeDialect::Postgres,
        };
        let store = RoomTypeStore::open(Arc::clone(&database), dialect).await?;
        api = api.merge(RoomTypeResource::new(store, auth.clone(), Arc::clone(&bonds)).router());
    }
    if config.includes("${SHARE}") {
        let store = ShareStore::open(Arc::clone(&database)).await?;
        api = api.merge(ShareRoutes::new(store, auth.clone(), Arc::clone(&bonds)).router());
    }
    if config.includes("${STATUS_PAGE}") {
        let store = StatusStore::open(Arc::clone(&database)).await?;
        api = api.merge(StatusPage::new(store, auth.clone(), Arc::clone(&bonds)).router());
    }
    if config.includes("${STREAK}") {
        let streaks = Streaks::open(Arc::clone(&database)).await?;
        api = api.merge(StreakResource::new(streaks, auth.clone()).router());
    }
    if config.includes("${SUBSCRIBER}") {
        let store = SubscriberStore::open(Arc::clone(&database), subscriber_dialect).await?;
        api = api.merge(Subscribers::new(store, auth.clone(), Arc::clone(&bonds)).router());
    }
    if config.includes("${TAG}") {
        let store = TagStore::open(Arc::clone(&database), tag_dialect).await?;
        api = api.merge(TagResource::new(store, auth.clone(), Arc::clone(&bonds)).router());
    }
    if config.includes("${TASK}") {
        let store = TaskStore::open(Arc::clone(&database)).await?;
        api = api.merge(Tasks::new(store, auth.clone(), Arc::clone(&bonds)).router());
    }
    if config.includes("${TEMPLATE}") {
        let dialect = match &config.database {
            DatabaseProvider::Sqlite => TemplateDialect::Sqlite,
            DatabaseProvider::PostgreSql => TemplateDialect::Postgres,
        };
        let store = TemplateStore::open(Arc::clone(&database), dialect).await?;
        api = api.merge(TemplateRoutes::new(store, auth.clone(), Arc::clone(&bonds)).router());
    }
    if config.includes("${THREAD}") {
        let store = ThreadStore::open(Arc::clone(&database)).await?;
        api = api.merge(ThreadRoutes::new(store, auth.clone(), Arc::clone(&bonds)).router());
    }
    if config.includes("${TRASH}") {
        let store = Trash::open(Arc::clone(&database)).await?;
        api = api.merge(TrashRoutes::new(store, auth.clone(), Arc::clone(&bonds)).router());
    }
    if config.includes("${VERSION_HISTORY}") {
        let store = Versions::open(Arc::clone(&database)).await?;
        api = api.merge(VersionHistoryRoutes::new(store, auth.clone(), Arc::clone(&bonds)).router());
    }
    if config.includes("${WIKI_PAGE}") {
        let store = WikiPages::open(Arc::clone(&database), Arc::clone(&bonds)).await?;
        api = api.merge(WikiRoutes::new(store, auth.clone(), Arc::clone(&bonds)).router());
    }
    if config.includes("${WORKSPACE}") {
        let dialect = match &config.database {
            DatabaseProvider::Sqlite => WorkspaceDialect::Sqlite,
            DatabaseProvider::PostgreSql => WorkspaceDialect::Postgres,
        };
        let store = WorkspaceStore::open(Arc::clone(&database), dialect).await?;
        api = api.merge(Workspaces::new(store, auth.clone(), Arc::clone(&bonds)).router());
    }
    if config.injected.iter().any(|name| name == "${NOTIFICATION_PREFERENCES}") {
        let preferences = NotificationPreferences::new(Arc::clone(&database), auth.clone()).await?;
        api = api.merge(preferences.router());
    }
    if config.injected.iter().any(|name| name == "${NOTIFICATION_DATABASE}") {
        let center: Arc<dyn NotificationCenter> =
            Arc::new(DatabaseNotificationCenter::open(Arc::clone(&database)).await?);
        bonds.bond(NOTIFICATION_CENTER, center);
    }
    if config.injected.iter().any(|name| name == "${NOTIFICATION}") {
        let center = bonds.require(NOTIFICATION_CENTER)?;
        api = api.merge(molecule_api_notification_resource::router(auth, center));
    }
    // Application routes merged above can extract these services with axum::Extension.
    if config.includes("${COURSE}") {
        let courses = Arc::new(Courses::open(Arc::clone(&database)).await?);
        api = api.layer(Extension(courses));
    }
    if config.includes("${DEVICE_AUTH_TOKEN}") {
        let dialect = match &config.database {
            DatabaseProvider::Sqlite => DeviceTokenDialect::Sqlite,
            DatabaseProvider::PostgreSql => DeviceTokenDialect::Postgres,
        };
        api = api.layer(Extension(DeviceTokens::open(Arc::clone(&database), dialect).await?));
    }
    let lifecycle = application_lifecycle(&bonds, Arc::clone(&database))?;
    if let Some(lifecycle) = &lifecycle {
        lifecycle.run_warmup().await;
    }
    let app = server::router(
        api,
        bonds,
        Arc::new(DatabaseReady(Arc::clone(&database))),
        cors,
    );
    let result = if let Some(lifecycle) = lifecycle {
        molecule_api_process_lifecycle_axum::serve(listener, app, lifecycle, async {
            shutdown_signal().await;
            None
        }, Duration::ZERO).await.map(|_| ())
    } else {
        server::serve(listener, app, async {
            if let Err(error) = tokio::signal::ctrl_c().await {
                eprintln!("could not install shutdown handler: {error}");
            }
        }).await
    };
    for worker in render_workers {
        worker.unsubscribe().await;
    }
    database.close().await;
    result?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn injected_file_audit_persists_and_exports_records() {
        use molecule_api::audit::{AuditEntry, AuditQuery, ExportFormat};

        let config: Config = serde_json::from_str(include_str!("../molecule.rust.json")).unwrap();
        if !config.includes("${AUDIT_FILE}") {
            return;
        }
        let directory = std::env::temp_dir().join(format!("rust-audit-{}", Uuid::new_v4().simple()));
        let settings = molecule_api_config_env::Env::default();
        settings.set("MOLECULE_AUDIT_FILE_DIR", &serde_json::json!(directory)).unwrap();
        let bonds = Registry::default();
        config.expect_bonds(&bonds);
        assert!(bonds.validate_bonds().unwrap_err().missing.contains(&AUDIT.name()));
        config.bond_audit(&bonds, &settings).await.unwrap();
        let audit = bonds.require(AUDIT).unwrap();
        let entry = AuditEntry {
            actor: "rust-audit-actor".to_owned(),
            action: "create".to_owned(),
            resource: "rust-fixture".to_owned(),
            ..AuditEntry::default()
        };
        let result = async {
            audit.log(entry.clone()).await?;
            let query = AuditQuery { actor: Some(entry.actor.clone()), ..AuditQuery::default() };
            let found = audit.query(query.clone()).await?;
            let exported = audit.export(query, ExportFormat::Json).await?;
            Ok::<_, molecule_api::audit::AuditError>((found, exported))
        }.await;
        std::fs::remove_dir_all(directory).unwrap();
        let (found, exported) = result.unwrap();
        assert_eq!(found.total, 1);
        assert_eq!(found.data[0].entry, entry);
        assert!(exported.windows(entry.actor.len()).any(|field| field == entry.actor.as_bytes()));
    }

    #[test]
    fn sms_bonds_one_selected_provider() {
        for provider in ["${SMS_TWILIO}", "${SMS_VONAGE}"] {
            let config = Config { database: DatabaseProvider::Sqlite, injected: vec![provider.to_owned()] };
            let bonds = Registry::default();
            config.expect_bonds(&bonds);
            config.bond_sms(&bonds).unwrap();
            assert!(bonds.is_bonded(SMS));
        }
        let config = Config {
            database: DatabaseProvider::Sqlite,
            injected: vec!["${SMS_TWILIO}".to_owned(), "${SMS_VONAGE}".to_owned()],
        };
        let bonds = Registry::default();
        assert!(config.bond_sms(&bonds).is_err());
        assert!(!bonds.is_bonded(SMS));
    }

    #[tokio::test]
    async fn email_bonds_only_one_provider_from_scoped_secrets() {
        use molecule_api::secrets::{self, SecretError, SecretValues, SecretsProvider};

        struct FixtureSecrets(bool);

        #[async_trait::async_trait]
        impl SecretsProvider for FixtureSecrets {
            fn name(&self) -> &'static str {
                "rust-email-fixture"
            }

            async fn get_many(&self, keys: &[String]) -> Result<SecretValues, SecretError> {
                Ok(keys.iter().map(|key| {
                    let value = self.0.then(|| match key.as_str() {
                        "MAILGUN_DOMAIN" => "rust-mailgun.example.test",
                        "MAILGUN_API_KEY" | "SENDGRID_API_KEY" => "rust-email-fixture-key",
                        _ => panic!("Unexpected email credential key"),
                    });
                    (key.clone(), value.map(SecretValue::new))
                }).collect())
            }

            async fn is_available(&self) -> bool {
                true
            }
        }

        for provider in ["${EMAIL_MAILGUN}", "${EMAIL_SENDGRID}"] {
            let config = Config { database: DatabaseProvider::Sqlite, injected: vec![provider.to_owned()] };
            let bonds = Registry::default();
            config.expect_bonds(&bonds);
            assert!(bonds.validate_bonds().unwrap_err().missing.contains(&EMAILS.name()));
            secrets::set_provider(&bonds, Arc::new(FixtureSecrets(false))).unwrap();
            assert!(matches!(config.bond_email(&bonds).await, Err(EmailError::ConfigNotConfigured(_))));
            assert!(!bonds.is_bonded(EMAILS));
            secrets::replace_provider(&bonds, Arc::new(FixtureSecrets(true)));
            config.bond_email(&bonds).await.unwrap();
            let provider = bonds.require(EMAILS).unwrap();
            config.bond_email(&bonds).await.unwrap();
            assert!(Arc::ptr_eq(&provider, &bonds.require(EMAILS).unwrap()));
        }
        let config = Config {
            database: DatabaseProvider::Sqlite,
            injected: vec!["${EMAIL_MAILGUN}".to_owned(), "${EMAIL_SENDGRID}".to_owned()],
        };
        let bonds = Registry::default();
        assert_eq!(config.bond_email(&bonds).await, Err(EmailError::InvalidConfig));
        assert!(!bonds.is_bonded(EMAILS));
    }

    #[test]
    fn injected_resources_require_their_singleton_providers() {
        let config = Config {
            database: DatabaseProvider::Sqlite,
            injected: vec!["${COMMENT}".to_owned()],
        };
        let bonds = Registry::default();
        config.expect_bonds(&bonds);
        let issues = bonds.validate_bonds().unwrap_err();
        assert_eq!(issues.missing, [DATABASE.name(), MIGRATOR.name(), RATE_LIMIT.name()]);

        bonds.bond(RATE_LIMIT, Arc::new(MemoryRateLimit::default()));
        assert_eq!(bonds.validate_bonds().unwrap_err().missing, [DATABASE.name(), MIGRATOR.name()]);
    }

    #[test]
    fn injected_locale_packages_match_the_runtime_catalog() {
        use molecule_api::i18n::{TranslateOptions, translate};

        let config = Config {
            database: DatabaseProvider::Sqlite,
            injected: vec![
                ${LOCALE_PACKAGES.map((name) => `${JSON.stringify(name)}.to_owned()`).join(',\n                ')},
            ],
        };
        let bonds = Registry::default();
        config.expect_bonds(&bonds);
        assert!(bonds.validate_bonds().unwrap_err().missing.contains(&I18N.name()));
        assert!(config.bond_locales(&bonds, Some("rust-unsupported")).is_err());
        assert!(!bonds.is_bonded(I18N));
        config.bond_locales(&bonds, Some("fr")).unwrap();
        assert_eq!(
            translate(&bonds, "resource.error.unauthorized", None, TranslateOptions::default()),
            "Non autorisé.",
        );
    }

    #[tokio::test]
    async fn injected_reference_rates_use_the_application_bond() {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let endpoint = format!("http://{}", listener.local_addr().unwrap());
        let feed = Router::new().route("/eurofxref-daily.xml", axum::routing::get(|| async {
            r#"<Envelope><Cube><Cube time="2026-01-02"><Cube currency="USD" rate="1.17"/></Cube></Cube></Envelope>"#
        }));
        let server = tokio::spawn(async move { axum::serve(listener, feed).await.unwrap() });
        let config = Config {
            database: DatabaseProvider::Sqlite,
            injected: vec!["${FX_RATES_ECB}".to_owned()],
        };
        let bonds = Arc::new(Registry::default());
        config.expect_bonds(&bonds);
        assert!(bonds.validate_bonds().unwrap_err().missing.contains(&FX_RATES.name()));
        let settings = molecule_api_config_env::Env::from_values([
            ("ECB_FX_BASE_URL".to_owned(), SecretValue::new(endpoint)),
        ].into()).unwrap();
        config.bond_fx_rates(&bonds, &settings).unwrap();
        let rates = bonds.require(FX_RATES).unwrap().daily_rates(Default::default()).await.unwrap();
        server.abort();
        assert_eq!(rates.pivot, "EUR");
        assert_eq!(rates.rates.get("USD"), Some(&1.17));
    }

    #[tokio::test]
    async fn injected_open_exchange_rates_use_scoped_configuration() {
        use axum::{Json, extract::Query};
        use std::collections::BTreeMap;

        let config = Config {
            database: DatabaseProvider::Sqlite,
            injected: vec!["${FX_RATES_OPENEXCHANGE}".to_owned()],
        };
        let bonds = Arc::new(Registry::default());
        config.expect_bonds(&bonds);
        let empty = molecule_api_config_env::Env::from_values(Default::default()).unwrap();
        assert!(matches!(config.bond_fx_rates(&bonds, &empty), Err(FxError::MissingApiKey)));
        assert!(!bonds.is_bonded(FX_RATES));

        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let endpoint = format!("http://{}", listener.local_addr().unwrap());
        let feed = Router::new().route("/latest.json", axum::routing::get(|Query(params): Query<BTreeMap<String, String>>| async move {
            assert_eq!(params["app_id"], "rust-fixture-openexchange-key");
            assert_eq!(params["base"], "USD");
            Json(serde_json::json!({"timestamp": 1767312000, "base": "USD", "rates": {"EUR": 0.85}}))
        }));
        let server = tokio::spawn(async move { axum::serve(listener, feed).await.unwrap() });
        let settings = molecule_api_config_env::Env::from_values([
            ("OPENEXCHANGE_APP_ID".to_owned(), SecretValue::new("rust-fixture-openexchange-key")),
            ("OPENEXCHANGE_FX_BASE_URL".to_owned(), SecretValue::new(endpoint)),
        ].into()).unwrap();
        config.bond_fx_rates(&bonds, &settings).unwrap();
        let rates = bonds.require(FX_RATES).unwrap().daily_rates(Default::default()).await.unwrap();
        server.abort();
        assert_eq!(rates.pivot, "USD");
        assert_eq!(rates.rates.get("EUR"), Some(&0.85));
    }

    #[tokio::test]
    async fn injected_search_provider_reads_live_index_documents() {
        use molecule_api::search::{Document, FieldType, IndexSchema};

        if std::env::var("MOLECULE_RUST_TEST_SEARCH").as_deref() != Ok("1") {
            return;
        }
        let config: Config = serde_json::from_str(include_str!("../molecule.rust.json")).unwrap();
        let bonds = Arc::new(Registry::default());
        config.expect_bonds(&bonds);
        assert!(bonds.validate_bonds().unwrap_err().missing.contains(&SEARCH.name()));
        config.bond_search(&bonds).unwrap();
        let provider = bonds.require(SEARCH).unwrap();
        let name = format!("rust-scaffold-{}", Uuid::new_v4().simple());
        let schema = IndexSchema {
            fields: [("title".to_owned(), FieldType::Text)].into(),
            searchable_fields: Some(vec!["title".to_owned()]),
            ..IndexSchema::default()
        };
        provider.create_index(&name, Some(&schema)).await.unwrap();
        let result = async {
            let document = Document::from_iter([("title".to_owned(), serde_json::json!("Rust search fixture"))]);
            provider.index(&name, "rust-document", &document).await?;
            provider.get_document(&name, "rust-document").await
        }.await;
        provider.delete_index(&name).await.unwrap();
        assert_eq!(result.unwrap().unwrap()["title"], "Rust search fixture");
    }

    #[tokio::test]
    async fn injected_cache_provider_reads_writes_and_invalidates_tags() {
        use molecule_api::cache::Options;

        if std::env::var("MOLECULE_RUST_TEST_CACHE").as_deref() != Ok("1") {
            return;
        }
        let config: Config = serde_json::from_str(include_str!("../molecule.rust.json")).unwrap();
        let bonds = Arc::new(Registry::default());
        let settings = bonds.get_or_bond(CONFIG, Arc::new(molecule_api_config_env::Env::default().with_registry(&bonds)));
        config.expect_bonds(&bonds);
        assert!(bonds.validate_bonds().unwrap_err().missing.contains(&CACHE.name()));
        config.bond_cache(&bonds, settings.as_ref()).unwrap();
        let cache = bonds.require(CACHE).unwrap();
        cache.ping().await.unwrap();
        let key = format!("rust-scaffold-cache-{}", Uuid::new_v4().simple());
        let tag = format!("{key}-tag");
        let value = serde_json::json!({"sample": "rust-scaffold"});
        let round_trip = async {
            cache.set(&key, value.clone(), Options {
                ttl: Some(Duration::from_secs(30)),
                tags: vec![tag.clone()],
            }).await?;
            let found = cache.get(&key).await?;
            cache.invalidate_tag(&tag).await?;
            let invalidated = cache.get(&key).await?;
            Ok::<_, molecule_api::cache::CacheError>((found, invalidated))
        }.await;
        let _ = cache.invalidate_tag(&tag).await;
        cache.delete(&key).await.unwrap();
        cache.close().await.unwrap();
        assert_eq!(round_trip.unwrap(), (Some(value), None));
    }

    #[tokio::test]
    async fn injected_queue_provider_delivers_and_acknowledges_a_message() {
        use molecule_api::queue::{CreateOptions, Message, QueueClient, QueueError, QueueName, ReceiveOptions};

        if std::env::var("MOLECULE_RUST_TEST_QUEUE").as_deref() != Ok("1") {
            return;
        }
        let config: Config = serde_json::from_str(include_str!("../molecule.rust.json")).unwrap();
        let bonds = Arc::new(Registry::default());
        let settings = bonds.get_or_bond(CONFIG, Arc::new(molecule_api_config_env::Env::default().with_registry(&bonds)));
        config.expect_bonds(&bonds);
        assert!(bonds.validate_bonds().unwrap_err().missing.contains(&QUEUE.name()));
        let sqs = config.queue_providers().any(|provider| matches!(provider, QueueProviderChoice::Sqs));
        let prefix = if sqs {
            let prefix = settings.get("MOLECULE_SQS_QUEUE_PREFIX").unwrap();
            assert!(prefix.expose().starts_with("codex-test-rust-"));
            prefix
        } else {
            SecretValue::new("rust-scaffold-queue-")
        };
        config.bond_queue(&bonds, settings.as_ref()).await.unwrap();
        let provider = bonds.require(QUEUE).unwrap();
        if !sqs {
            provider.ping().await.unwrap();
        }
        let name = QueueName::new(format!("{}{}", prefix.expose(), Uuid::new_v4().simple())).unwrap();
        if sqs {
            println!("SQS test queue: {}", name.as_str());
        }
        let client = QueueClient::new(&bonds);
        let queue = client.create_queue(name.clone(), CreateOptions::default()).await.unwrap();
        let message = serde_json::json!({"fixture": "rust-scaffold-queue"});
        let round_trip = async {
            let id = queue.send(Message::new(message.clone())).await?;
            let delivery = queue.receive(ReceiveOptions {
                max_messages: 1,
                wait: Duration::from_secs(3),
                ..ReceiveOptions::default()
            }).await?.into_iter().next().ok_or(QueueError::Unavailable)?;
            let matched = delivery.id == id && delivery.body == message;
            delivery.ack().await?;
            Ok::<_, QueueError>(matched)
        }.await;
        provider.delete_queue(name).await.unwrap();
        provider.close().await.unwrap();
        assert!(round_trip.unwrap());
    }

    #[tokio::test]
    async fn injected_cron_runs_jobs_and_closes_with_the_application() {
        use std::sync::atomic::{AtomicUsize, Ordering};
        use molecule_api::cron::{CronClient, Handler, Options, Status};

        let config: Config = serde_json::from_str(include_str!("../molecule.rust.json")).unwrap();
        let bonds = Registry::default();
        let settings = molecule_api_config_env::Env::from_values([
            ("MOLECULE_CRON_TIMEZONE".to_owned(), SecretValue::new("UTC")),
        ].into()).unwrap();
        config.bond_cron(&bonds, &settings).unwrap();
        if !config.includes("${CRON_NODE}") {
            assert!(!bonds.is_bonded(CRON));
            return;
        }

        let calls = Arc::new(AtomicUsize::new(0));
        let observed = Arc::clone(&calls);
        let scheduler = CronClient::new(&bonds);
        let handler: Handler = Arc::new(move || {
            let observed = Arc::clone(&observed);
            Box::pin(async move {
                observed.fetch_add(1, Ordering::Relaxed);
                Ok(())
            })
        });
        let id = scheduler.schedule("rust-scaffold-cron", "0 0 1 1 *", handler, Options {
                run_on_init: true,
                max_runs: NonZeroU64::new(2),
                ..Options::default()
            })
            .await
            .unwrap();
        scheduler.run_now(id).await.unwrap();
        let jobs = scheduler.list().await.unwrap();
        assert_eq!(jobs[0].status, Status::Completed);
        assert_eq!(jobs[0].run_count, 2);
        assert_eq!(calls.load(Ordering::Relaxed), 2);

        let database = Arc::new(
            Sqlite::open("sqlite::memory:", FailureReporter::default())
                .await
                .unwrap(),
        );
        let lifecycle = application_lifecycle(&bonds, database).unwrap().unwrap();
        lifecycle.run_shutdown_hooks(None).await;
        assert!(scheduler.list().await.unwrap().is_empty());
    }

    #[tokio::test]
    async fn database_readiness_uses_the_bonded_provider() {
        let database = Arc::new(
            Sqlite::open("sqlite::memory:", FailureReporter::default())
                .await
                .unwrap(),
        );
        let readiness = DatabaseReady(database.clone());
        assert!(readiness.is_ready().await);
        database.close().await;
        assert!(!readiness.is_ready().await);
    }
}
`

async function runCargo(root: string, args: string[]): Promise<void> {
  const result = await execa('cargo', args, { cwd: root, reject: false })
  if (result.failed) throw new Error(`cargo ${args[0]} failed while preparing the Rust project.`)
}

/** Write project files once and optionally resolve and check its pinned Cargo dependencies. */
export async function createRustProject(
  root: string,
  name: string,
  selected: readonly string[],
  install: boolean,
  listenAddress: '127.0.0.1:3000' | '127.0.0.1:4000' = '127.0.0.1:3000',
): Promise<string[]> {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) throw new Error('Use a lowercase Rust project slug.')
  const crateName = /^\d/.test(name) ? `molecule-${name}` : name
  const state = stateFor(selected)
  await mkdir(root, { recursive: true })
  return withProjectLock(root, async () => {
    const files = {
      'Cargo.toml': cargoManifest(crateName),
      [MANIFEST]: manifest(state),
      '.env': `MOLECULE_SESSION_KEY=${randomBytes(32).toString('hex')}\n`,
      '.gitignore':
        '/target/\n/.env*\n!/.env.example\n/rust-molecule.sqlite3*\n/audit-logs/\n/video-media/\n/video-output/\n',
      '.env.example':
        '# Set DATABASE_URL when running PostgreSQL.\n' +
        '# MOLECULE_SESSION_KEY is generated in .env.\n' +
        '# For asymmetric signing, set JWT_PRIVATE_KEY and JWT_PUBLIC_KEY or mount PEM files under JWT_KEYS_DIR/NODE_ENV.\n' +
        '# RSA can derive the public key. ES256, ES384, and ES512 require both keys.\n' +
        '# JWT_ALGORITHM=RS256\n' +
        '# JWT_EXPIRES_TIME=604800\n' +
        '# JWT_REFRESH_TIME=1800000\n' +
        `# MOLECULE_LISTEN_ADDR=${listenAddress}\n` +
        '# Set MOLECULE_AI_CONVERSATION_PROVIDER to the name of an injected AI provider for chat generation.\n' +
        '# Set APP_ORIGIN, OAUTH_*_CLIENT_ID, and OAUTH_*_CLIENT_SECRET for the selected OAuth provider.\n' +
        '# Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM_NUMBER when using Twilio SMS.\n' +
        '# Set VONAGE_API_KEY, VONAGE_API_SECRET, and VONAGE_FROM_NUMBER when using Vonage SMS.\n' +
        '# APPLE_SHARED_SECRET=\n' +
        '# APPLE_IAP_BUNDLE_ID=\n' +
        '# APPLE_ALLOW_SANDBOX_RECEIPTS=false\n' +
        '# GOOGLE_API_SERVICE_KEY_OBJECT=\n' +
        '# GOOGLE_PLAY_PACKAGE_NAME=\n' +
        '# MOLECULE_VIDEO_MEDIA_ROOT=video-media\n' +
        '# MOLECULE_VIDEO_OUTPUT_DIR=video-output\n' +
        '# FFMPEG_PATH=/usr/bin/ffmpeg\n' +
        '# STRIPE_WEBHOOK_SECRET=\n' +
        '# PAYMENT_NOTIFICATION_SECRET=\n' +
        '# Set REDIS_URL when using the Redis rate limiter, cache, or queue.\n' +
        '# Set MOLECULE_QUEUE_PREFIX to isolate the Redis queue namespace.\n' +
        '# Set RABBITMQ_URL when using a managed RabbitMQ queue.\n' +
        '# SQS uses standard AWS credentials and AWS_REGION. Set MOLECULE_SQS_QUEUE_PREFIX to scope queue access.\n' +
        '# Set MOLECULE_CRON_TIMEZONE for an explicit default scheduler time zone.\n' +
        '# OPENEXCHANGE_APP_ID is required for the Open Exchange Rates provider.\n' +
        '# Set MOLECULE_RATE_LIMIT_PREFIX to give Redis keys a unique application prefix.\n' +
        '# REDIS_RATE_LIMIT_FAIL_MODE=closed\n' +
        '# MOLECULE_AUDIT_FILE_DIR=./audit-logs\n' +
        '# MEMCACHED_SERVERS=localhost:11211\n' +
        '# Set MOLECULE_CACHE_PREFIX to give shared cache keys a unique application prefix.\n' +
        '# MOLECULE_CACHE_LAYOUT=native\n' +
        '# MOLECULE_REALTIME_PUBLIC_ROOMS=0\n' +
        '# FILE_UPLOAD_PATH=uploads\n' +
        '# Set MOLECULE_GRADE_ADMIN_USER_IDS to a comma-separated list of grade admin user UUIDs.\n' +
        '# Set MOLECULE_INVENTORY_ADMIN_USER_IDS to a comma-separated list of inventory admin user UUIDs.\n' +
        '# Set MOLECULE_PRODUCT_ADMIN_USER_IDS to a comma-separated list of product admin user UUIDs.\n' +
        '# Set MOLECULE_ROOM_TYPE_ADMIN_USER_IDS to a comma-separated list of room-type admin user UUIDs.\n' +
        '# Set MOLECULE_STATUS_ADMIN_USER_IDS to a comma-separated list of status admin user UUIDs.\n' +
        '# Set MOLECULE_SUBSCRIBER_ADMIN_USER_IDS to a comma-separated list of subscriber admin user UUIDs.\n' +
        '# Set MOLECULE_TAG_ADMIN_USER_IDS to a comma-separated list of tag admin user UUIDs.\n',
    }
    for (const reserved of [...Object.keys(files), 'src', 'Cargo.lock', 'target']) {
      if (existsSync(join(root, reserved)))
        throw new Error(`The Rust scaffold would overwrite ${reserved}.`)
    }
    const written: string[] = []
    try {
      for (const [filename, body] of Object.entries(files)) {
        const path = join(root, filename)
        await writeFile(path, body, { flag: 'wx', ...(filename === '.env' ? { mode: 0o600 } : {}) })
        written.push(path)
      }
      const src = join(root, 'src')
      await mkdir(src)
      written.push(src)
      await writeFile(join(src, 'main.rs'), MAIN)
      await writeFile(join(src, 'molecule.rs'), wiring(listenAddress))
      if (install) {
        written.push(join(root, 'Cargo.lock'), join(root, 'target'))
        await runCargo(root, ['check'])
      }
      return state.injected
    } catch (error) {
      await Promise.all(written.map((path) => rm(path, { force: true, recursive: true })))
      throw error
    }
  })
}

async function checkRustPackageSupport(
  root: string,
  names: readonly Package[],
  inject: boolean,
): Promise<void> {
  const needsAuth = names.some((name) => AUTH.some((supported) => name === supported))
  const resources = [
    ...ocrCrates,
    ...secretsCrates,
    ...uptimeCrates,
    ...vectorCrates,
    ...webhookCrates,
    [OAUTH_DISCORD, 'molecule-api-oauth-external', 'Discord OAuth'],
    [OAUTH_FACEBOOK, 'molecule-api-oauth-external', 'Facebook OAuth'],
    [OAUTH_GITHUB, 'molecule-api-oauth-external', 'GitHub OAuth'],
    [OAUTH_GITLAB, 'molecule-api-oauth-gitlab', 'GitLab OAuth'],
    [OAUTH_LINKEDIN, 'molecule-api-oauth-external', 'LinkedIn OAuth'],
    [OAUTH_GOOGLE, 'molecule-api-oauth-external', 'Google OAuth'],
    [OAUTH_MICROSOFT, 'molecule-api-oauth-external', 'Microsoft OAuth'],
    [OAUTH_SLACK, 'molecule-api-oauth-external', 'Slack OAuth'],
    [OAUTH_TWITTER, 'molecule-api-oauth-external', 'X OAuth'],
    [AI_ALIBABA, 'molecule-api-ai-openai', 'Alibaba'],
    [AI_ANTHROPIC, 'molecule-api-ai-anthropic', 'Anthropic'],
    [AI_DEEPSEEK, 'molecule-api-ai-openai', 'DeepSeek'],
    [AI_GOOGLE, 'molecule-api-ai-google', 'Google Gemini'],
    [AI_LOCAL, 'molecule-api-ai-openai', 'local AI'],
    [AI_MINIMAX, 'molecule-api-ai-openai', 'MiniMax'],
    [AI_MOONSHOT, 'molecule-api-ai-openai', 'Moonshot'],
    [AI_OPENAI, 'molecule-api-ai-openai', 'OpenAI'],
    [AI_XAI, 'molecule-api-ai-openai', 'xAI'],
    [AI_ZHIPU, 'molecule-api-ai-openai', 'Zhipu'],
    [AI_CONVERSATION, 'molecule-api-ai-conversation', 'AI conversation'],
    [AI_MODELS, 'molecule-api-ai-models-resource', 'AI model catalog'],
    [ANALYTICS_AXIOM, 'molecule-api-analytics-axiom', 'Axiom analytics'],
    [ANALYTICS_MIXPANEL, 'molecule-api-analytics-mixpanel', 'Mixpanel analytics'],
    [ANALYTICS_POSTHOG, 'molecule-api-analytics-posthog', 'PostHog analytics'],
    [BILLING, 'molecule-api-billing-routes', 'billing routes'],
    [PAYMENT, 'molecule-api-payment-resource', 'payment resource'],
    [PAYMENT_METHOD, 'molecule-api-payment-method', 'payment method'],
    [PAYMENTS_APPLE, 'molecule-api-payments-apple', 'App Store receipt payments'],
    [PAYMENTS_GOOGLE, 'molecule-api-payments-google', 'Google Play receipt payments'],
    [STRIPE, 'molecule-api-payments-stripe', 'Stripe'],
    [ACTIVITY_FEED, 'molecule-api-activity-feed', 'activity feed'],
    [ADDRESS, 'molecule-api-address', 'saved-address'],
    [ARTICLE, 'molecule-api-article', 'article'],
    [BOOKING, 'molecule-api-booking', 'booking'],
    [BOOKMARK, 'molecule-api-bookmark', 'bookmark'],
    [CACHE_MEMORY, 'molecule-api-cache', 'memory cache'],
    [CACHE_REDIS, 'molecule-api-cache', 'Redis cache'],
    [CACHE_MEMCACHED, 'molecule-api-cache', 'Memcached cache'],
    [QUEUE_MEMORY, 'molecule-api-queue', 'memory queue'],
    [QUEUE_REDIS, 'molecule-api-queue', 'Redis queue'],
    [QUEUE_RABBITMQ, 'molecule-api-queue', 'RabbitMQ queue'],
    [QUEUE_SQS, 'molecule-api-sqs', 'SQS queue'],
    [CRON_NODE, 'molecule-api-cron-tokio', 'in-process cron scheduler'],
    [CART, 'molecule-api-cart', 'cart'],
    [COMMENT, 'molecule-api-comment', 'comment'],
    [COURSE, 'molecule-api-course', 'course service'],
    [DEVICE_AUTH_TOKEN, 'molecule-api-device-auth-token', 'device auth token service'],
    [EVENT_TYPE, 'molecule-api-event-type', 'event type'],
    [RATE_LIMIT_MEMORY, 'molecule-api-rate-limit', 'rate limit'],
    [RATE_LIMIT_REDIS, 'molecule-api-rate-limit', 'Redis rate limit'],
    [REALTIME_WS, 'molecule-api-realtime', 'WebSocket realtime'],
    [UPLOADS_FILESYSTEM, 'molecule-api-uploads-filesystem', 'filesystem uploads'],
    [AUDIT_DATABASE, 'molecule-api-audit-providers', 'database audit'],
    [AUDIT_FILE, 'molecule-api-audit-providers', 'file audit'],
    [FX_RATES_ECB, 'molecule-api-fx-rates-providers', 'ECB reference rates'],
    [FX_RATES_OPENEXCHANGE, 'molecule-api-fx-rates-providers', 'Open Exchange Rates'],
    [SEARCH_MEILISEARCH, 'molecule-api-search', 'Meilisearch'],
    [SEARCH_TYPESENSE, 'molecule-api-search', 'Typesense'],
    [SEARCH_SQLITE, 'molecule-api-search', 'SQLite search'],
    [SEARCH_POSTGRES, 'molecule-api-search', 'PostgreSQL search'],
    [SMS_TWILIO, 'molecule-api-sms-twilio', 'Twilio SMS'],
    [SMS_VONAGE, 'molecule-api-sms-vonage', 'Vonage SMS'],
    [EMAIL_MAILGUN, 'molecule-api-email', 'Mailgun email'],
    [EMAIL_SENDGRID, 'molecule-api-email', 'SendGrid email'],
    [FEATURE_FLAG, 'molecule-api-feature-flag-resource', 'feature flag'],
    [FIRMWARE, 'molecule-api-firmware', 'firmware'],
    [FOLLOW, 'molecule-api-follow', 'follow'],
    [FORUM_THREAD, 'molecule-api-forum-thread', 'forum thread'],
    [GRADE, 'molecule-api-grade', 'grade'],
    [INVENTORY, 'molecule-api-inventory', 'inventory'],
    [INVOICE, 'molecule-api-invoice', 'invoice'],
    [JOURNAL_ENTRY, 'molecule-api-journal-entry', 'journal entry'],
    [MEDICATION, 'molecule-api-medication', 'medication'],
    [MEETING, 'molecule-api-meeting', 'meeting'],
    [MESSAGE, 'molecule-api-message', 'message'],
    [ORDER, 'molecule-api-order', 'order'],
    [PRODUCT, 'molecule-api-product', 'product'],
    [PROJECT, 'molecule-api-project', 'project'],
    [PROPERTY, 'molecule-api-property', 'property'],
    [QR_CODE, 'molecule-api-qr-code', 'QR code'],
    [REACTION, 'molecule-api-reaction', 'reaction'],
    [READINGS, 'molecule-api-readings', 'readings'],
    [REPUTATION, 'molecule-api-reputation', 'reputation'],
    [REVIEW, 'molecule-api-review', 'review'],
    [ROOM_TYPE, 'molecule-api-room-type', 'room type'],
    [SHARE, 'molecule-api-resource-share', 'resource share'],
    [STATUS_PAGE, 'molecule-api-status-page', 'status page'],
    [STREAK, 'molecule-api-streak', 'streak'],
    [SUBSCRIBER, 'molecule-api-subscriber', 'subscriber'],
    [TAG, 'molecule-api-tag', 'tag'],
    [TASK, 'molecule-api-task', 'task'],
    [TEMPLATE, 'molecule-api-resource-template', 'resource template'],
    [THREAD, 'molecule-api-thread', 'thread'],
    [TRASH, 'molecule-api-trash', 'trash'],
    [VERSION_HISTORY, 'molecule-api-version-history', 'version history'],
    [AUDIO_RENDER, 'molecule-api-audio-render', 'audio rendering'],
    [VIDEO_RENDER, 'molecule-api-video-render', 'video rendering'],
    [WIKI_PAGE, 'molecule-api-wiki-page', 'wiki page'],
    [WORKSPACE, 'molecule-api-workspace', 'workspace'],
    [NOTIFICATION, 'molecule-api-notification-resource', 'notification resource'],
    [NOTIFICATION_DATABASE, 'molecule-api-notification-center-database', 'notification center'],
    [NOTIFICATION_PREFERENCES, 'molecule-api-notification-preferences', 'notification preferences'],
  ] as const
  const selectedResources = resources.filter(([name]) => names.includes(name))
  const additionalProviders = selectedResources.filter(([name]) =>
    [
      AI_ALIBABA,
      AI_DEEPSEEK,
      AI_GOOGLE,
      AI_LOCAL,
      AI_MINIMAX,
      AI_MOONSHOT,
      AI_XAI,
      SEARCH_SQLITE,
      SEARCH_POSTGRES,
      AI_ZHIPU,
      AI_CONVERSATION,
      ...analyticsProviders.options,
      ...secretsProviders.options,
      ...uptimeProviders.options,
      ...webhookProviders.options,
      ...ocrProviders.options,
      ACTIVITY_FEED,
      ARTICLE,
      BOOKING,
      ...cacheProviders.options,
      ...queueProviders.options,
      CRON_NODE,
      CART,
      COURSE,
      DEVICE_AUTH_TOKEN,
      ...emailProviders.options,
      EVENT_TYPE,
      FIRMWARE,
      FORUM_THREAD,
      GRADE,
      INVENTORY,
      INVOICE,
      JOURNAL_ENTRY,
      MEDICATION,
      MEETING,
      MESSAGE,
      OAUTH_DISCORD,
      OAUTH_FACEBOOK,
      OAUTH_GITHUB,
      OAUTH_GITLAB,
      OAUTH_LINKEDIN,
      OAUTH_GOOGLE,
      OAUTH_MICROSOFT,
      OAUTH_SLACK,
      OAUTH_TWITTER,
      ORDER,
      PAYMENT_METHOD,
      PAYMENTS_APPLE,
      PAYMENTS_GOOGLE,
      PRODUCT,
      PROJECT,
      PROPERTY,
      QR_CODE,
      ...rateLimitProviders.options,
      REALTIME_WS,
      UPLOADS_FILESYSTEM,
      ...auditProviders.options,
      ...fxRateProviders.options,
      ...searchProviders.options,
      ...smsProviders.options,
      ...vectorProviders.options,
      READINGS,
      REPUTATION,
      REVIEW,
      ROOM_TYPE,
      SHARE,
      STATUS_PAGE,
      STREAK,
      SUBSCRIBER,
      TAG,
      TASK,
      TEMPLATE,
      THREAD,
      TRASH,
      VERSION_HISTORY,
      AUDIO_RENDER,
      VIDEO_RENDER,
      WIKI_PAGE,
      WORKSPACE,
    ].includes(name),
  )
  if (inject && additionalProviders.length > 0) {
    const wiring = await readFile(join(root, 'src', 'molecule.rs'), 'utf8')
    for (const [name, , label] of additionalProviders) {
      if (!wiring.includes(`"${name}"`)) {
        throw new Error(`This scaffold predates the Rust ${label} wiring.`)
      }
    }
  }
  if (needsAuth || selectedResources.length > 0) {
    const cargo = await readFile(join(root, 'Cargo.toml'), 'utf8')
    if (needsAuth && !/^molecule-api-auth\s*=/m.test(cargo)) {
      throw new Error('This scaffold predates the Rust authentication runtime.')
    }
    for (const [, crate, name] of selectedResources) {
      if (!new RegExp(`^${crate}\\s*=`, 'm').test(cargo)) {
        throw new Error(`This scaffold predates the Rust ${name} runtime.`)
      }
    }
  }
}

/** Add supported package declarations and activate explicitly injected components. */
export async function addRustPackages(
  root: string,
  selected: readonly string[],
  inject: boolean,
): Promise<void> {
  const requested = selected.map(normalizePackage)
  await updateState(root, async (state) => {
    const names = withDependencies(requested, inject ? state.injected : state.declared)
    if (names.some((name) => providers.safeParse(name).success && name !== state.database)) {
      throw new Error(`Use ${CLI_COMMAND} swap to change the Rust database provider.`)
    }
    if (inject) {
      const activeAnalytics = activeAnalyticsProvider(state.injected)
      const nextAnalytics = activeAnalyticsProvider(names)
      if (activeAnalytics && nextAnalytics && nextAnalytics !== activeAnalytics) {
        throw new Error(`Use ${CLI_COMMAND} swap to change the Rust analytics provider.`)
      }
      const activeSecrets = activeSecretsProvider(state.injected)
      const nextSecrets = activeSecretsProvider(names)
      if (activeSecrets && nextSecrets && nextSecrets !== activeSecrets) {
        throw new Error(`Use ${CLI_COMMAND} swap to change the Rust secrets provider.`)
      }
      const activeUptime = activeUptimeProvider(state.injected)
      const nextUptime = activeUptimeProvider(names)
      if (activeUptime && nextUptime && nextUptime !== activeUptime) {
        throw new Error(`Use ${CLI_COMMAND} swap to change the Rust uptime provider.`)
      }
      const activeWebhook = activeWebhookProvider(state.injected)
      const nextWebhook = activeWebhookProvider(names)
      if (activeWebhook && nextWebhook && nextWebhook !== activeWebhook) {
        throw new Error(`Use ${CLI_COMMAND} swap to change the Rust webhook provider.`)
      }
      const activeOcr = activeOcrProvider(state.injected)
      const nextOcr = activeOcrProvider(names)
      if (activeOcr && nextOcr && nextOcr !== activeOcr) {
        throw new Error(`Use ${CLI_COMMAND} swap to change the Rust OCR provider.`)
      }
      const activeAudit = activeAuditProvider(state.injected)
      const nextAudit = activeAuditProvider(names)
      if (activeAudit && nextAudit && nextAudit !== activeAudit) {
        throw new Error(`Use ${CLI_COMMAND} swap to change the Rust audit provider.`)
      }
      const activeCache = activeCacheProvider(state.injected)
      const nextCache = activeCacheProvider(names)
      if (activeCache && nextCache && nextCache !== activeCache) {
        throw new Error(`Use ${CLI_COMMAND} swap to change the Rust cache provider.`)
      }
      const activeQueue = activeQueueProvider(state.injected)
      const nextQueue = activeQueueProvider(names)
      if (activeQueue && nextQueue && nextQueue !== activeQueue) {
        throw new Error(`Use ${CLI_COMMAND} swap to change the Rust queue provider.`)
      }
      const activeRates = activeFxRateProvider(state.injected)
      const nextRates = activeFxRateProvider(names)
      if (activeRates && nextRates && nextRates !== activeRates) {
        throw new Error(`Use ${CLI_COMMAND} swap to change the Rust exchange-rate provider.`)
      }
      checkRateLimitSelection(names)
      const activeRateLimit = activeRateLimitProvider(state.injected)
      const nextRateLimit = activeRateLimitProvider(names)
      if (activeRateLimit && nextRateLimit && nextRateLimit !== activeRateLimit) {
        throw new Error(`Use ${CLI_COMMAND} swap to change the Rust rate limit provider.`)
      }
      const active = activeSearchProvider(state.injected)
      const next = activeSearchProvider(names)
      checkSearchDatabase(next, state.database)
      if (active && next && next !== active) {
        throw new Error(`Use ${CLI_COMMAND} swap to change the Rust search provider.`)
      }
      const activeVector = activeVectorProvider(state.injected)
      const nextVector = activeVectorProvider(names)
      checkVectorDatabase(nextVector, state.database)
      if (activeVector && nextVector && nextVector !== activeVector) {
        throw new Error(`Use ${CLI_COMMAND} swap to change the Rust vector store provider.`)
      }
      const activeSms = activeSmsProvider(state.injected)
      const nextSms = activeSmsProvider(names)
      if (activeSms && nextSms && nextSms !== activeSms) {
        throw new Error(`Use ${CLI_COMMAND} swap to change the Rust SMS provider.`)
      }
      const activeEmail = activeEmailProvider(state.injected)
      const nextEmail = activeEmailProvider(names)
      if (activeEmail && nextEmail && nextEmail !== activeEmail) {
        throw new Error(`Use ${CLI_COMMAND} swap to change the Rust email provider.`)
      }
    }
    await checkRustPackageSupport(root, names, inject)
    return {
      ...state,
      declared: [...new Set([...state.declared, ...names])].sort(),
      injected: inject ? [...new Set([...state.injected, ...names])].sort() : state.injected,
    }
  })
}

/** Select a supported provider in the Rust manifest. */
export async function swapRustProvider(
  root: string,
  target: string,
  replace?: string,
): Promise<void> {
  const selected = normalizePackage(target)
  const database = providers.safeParse(selected)
  const analytics = analyticsProviders.safeParse(selected)
  const audit = auditProviders.safeParse(selected)
  const cache = cacheProviders.safeParse(selected)
  const queue = queueProviders.safeParse(selected)
  const fxRates = fxRateProviders.safeParse(selected)
  const rateLimit = rateLimitProviders.safeParse(selected)
  const search = searchProviders.safeParse(selected)
  const secrets = secretsProviders.safeParse(selected)
  const uptime = uptimeProviders.safeParse(selected)
  const webhook = webhookProviders.safeParse(selected)
  const ocr = ocrProviders.safeParse(selected)
  const vector = vectorProviders.safeParse(selected)
  const sms = smsProviders.safeParse(selected)
  const email = emailProviders.safeParse(selected)
  if (
    !database.success &&
    !analytics.success &&
    !audit.success &&
    !cache.success &&
    !queue.success &&
    !fxRates.success &&
    !rateLimit.success &&
    !search.success &&
    !secrets.success &&
    !uptime.success &&
    !webhook.success &&
    !ocr.success &&
    !vector.success &&
    !sms.success &&
    !email.success
  ) {
    throw new Error(
      'Select a Rust database, analytics, audit, cache, queue, exchange-rate, rate limit, search, secrets, SMS, email, uptime, webhook, OCR, or vector store provider to swap.',
    )
  }
  await updateState(root, async (state) => {
    let active: Package | undefined
    if (database.success) active = state.database
    else if (analytics.success) active = activeAnalyticsProvider(state.injected)
    else if (audit.success) active = activeAuditProvider(state.injected)
    else if (cache.success) active = activeCacheProvider(state.injected)
    else if (queue.success) active = activeQueueProvider(state.injected)
    else if (fxRates.success) active = activeFxRateProvider(state.injected)
    else if (rateLimit.success) active = activeRateLimitProvider(state.injected)
    else if (search.success) active = activeSearchProvider(state.injected)
    else if (secrets.success) active = activeSecretsProvider(state.injected)
    else if (uptime.success) active = activeUptimeProvider(state.injected)
    else if (webhook.success) active = activeWebhookProvider(state.injected)
    else if (ocr.success) active = activeOcrProvider(state.injected)
    else if (vector.success) active = activeVectorProvider(state.injected)
    else if (email.success) active = activeEmailProvider(state.injected)
    else active = activeSmsProvider(state.injected)
    if (replace && normalizePackage(replace) !== active) {
      throw new Error('The requested provider to replace is not active on this Rust backend.')
    }
    if (search.success) checkSearchDatabase(search.data, state.database)
    if (vector.success) checkVectorDatabase(vector.data, state.database)
    if (database.success) checkVectorDatabase(activeVectorProvider(state.injected), database.data)
    if (!database.success) await checkRustPackageSupport(root, [selected], true)
    const activeSearch = database.success ? activeSearchProvider(state.injected) : undefined
    const nextSearch =
      database.success && searchDatabase(activeSearch) ? databaseSearch[database.data] : undefined
    if (nextSearch && nextSearch !== activeSearch) {
      await checkRustPackageSupport(root, [nextSearch], true)
    }
    const keep = (name: Package): boolean =>
      name !== active &&
      !(nextSearch && name === activeSearch) &&
      !(rateLimit.success && rateLimitProviders.safeParse(name).success)
    const select = (current: Package[]): Package[] =>
      [...new Set([selected, ...current.filter(keep), ...(nextSearch ? [nextSearch] : [])])].sort()
    return {
      ...state,
      database: database.success ? database.data : state.database,
      declared: select(state.declared),
      injected: select(state.injected),
    }
  })
}

async function updateState(
  root: string,
  change: (state: State) => State | Promise<State>,
): Promise<void> {
  await withProjectLock(root, async () => {
    const file = join(root, MANIFEST)
    const next = join(root, `${MANIFEST}.${randomUUID()}.tmp`)
    const state = stateSchema.parse(JSON.parse(await readFile(file, 'utf8')))
    const content = manifest(await change(state))
    try {
      await writeFile(next, content, { flag: 'wx' })
      await rename(next, file)
    } finally {
      await rm(next, { force: true })
    }
  })
}
