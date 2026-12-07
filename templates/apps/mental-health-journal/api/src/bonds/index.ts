import { resolveAll } from '@molecule/api-secrets'

import { setupEntitlements } from '../tiers.js'
import { setupAiOpenai } from './ai-openai.js'
import { setupConfigEnv } from './config-env.js'
import { setupCronNodeCron } from './cron-node-cron.js'
import { setupDatabasePostgresql } from './database-postgresql.js'
import { setupEmailsMailgun } from './emails-mailgun.js'
import { setupEncryptionAes } from './encryption-aes.js'
import { setupImportExportCsv } from './import-export-csv.js'
import { setupJwtJsonwebtoken } from './jwt-jsonwebtoken.js'
import { setupLocales } from './locales.js'
import { setupMiddlewareBodyParserExpress } from './middleware-body-parser-express.js'
import { setupMiddlewareCookieParserExpress } from './middleware-cookie-parser-express.js'
import { setupMiddlewareCorsExpress } from './middleware-cors-express.js'
import { setupPasswordBcrypt } from './password-bcrypt.js'
import { setupPaymentsStripe } from './payments-stripe.js'
import { setupPushNotificationsWebPush } from './push-notifications-web-push.js'
import { setupRateLimitMemory } from './rate-limit-memory.js'
import { setupReportingDatabase } from './reporting-database.js'
import { setupSecretsEnv } from './secrets-env.js'
import { setupServiceDevice } from './service-device.js'
import { setupServicePayment } from './service-payment.js'
import { setupTwoFactorOtplib } from './two-factor-otplib.js'

/**
 * Initialize all providers and service bonds.
 * Resolves all registered secrets before wiring providers.
 */
export async function setupBonds(): Promise<void> {
  await setupLocales()
  // Bond the rate-limit provider so the user resource's auth routes (login,
  // forgot/reset password, OAuth) are actually throttled — the rateLimitAuth
  // authorizer degrades OPEN without one. Swap to -redis for multi-replica prod.
  await setupRateLimitMemory()
  // Secrets provider must be bonded first so resolveAll can load .env values
  await setupSecretsEnv()

  await resolveAll([
    'OPENAI_API_KEY',
    'DATABASE_URL',
    'VAPID_PUBLIC_KEY',
    'VAPID_PRIVATE_KEY',
    'VAPID_EMAIL',
    'JWT_PRIVATE_KEY',
    'JWT_PUBLIC_KEY',
    'STRIPE_SECRET_KEY',
    'STRIPE_WEBHOOK_SECRET',
    'MAILGUN_API_KEY',
    'MAILGUN_DOMAIN',
  ])
  await setupEntitlements()
  await setupServiceDevice()
  await setupServicePayment()
  // Bond the AI chat provider so the journal-insights reflection actually calls
  // the model (swap to another provider without touching call sites). The key is
  // optional: without one no provider is bonded, and the reflection is the
  // deterministic summary.
  if (process.env.OPENAI_API_KEY || process.env.OPENAI_BASE_URL) await setupAiOpenai()
  await setupConfigEnv()
  await setupCronNodeCron()
  await setupDatabasePostgresql()
  await setupEmailsMailgun()
  await setupEncryptionAes()
  await setupImportExportCsv()
  await setupMiddlewareBodyParserExpress()
  await setupMiddlewareCookieParserExpress()
  await setupMiddlewareCorsExpress()
  await setupPaymentsStripe()
  await setupPushNotificationsWebPush()
  await setupReportingDatabase()
  await setupJwtJsonwebtoken()
  await setupPasswordBcrypt()
  await setupTwoFactorOtplib()
}
