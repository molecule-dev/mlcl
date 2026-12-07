import { logger } from '@molecule/api-logger'
import { resolveAll } from '@molecule/api-secrets'

import { setupOrderMerchantAuthorizer } from '../authorizers/order-merchant.js'
import { seedGlobalCatalogIfEmpty } from '../handlers/_seed.js'
import { setupEntitlements } from '../tiers.js'
import { setupConfigEnv } from './config-env.js'
import { setupDatabasePostgresql } from './database-postgresql.js'
import { setupEmailsMailgun } from './emails-mailgun.js'
import { setupImageSharp } from './image-sharp.js'
import { setupJwtJsonwebtoken } from './jwt-jsonwebtoken.js'
import { setupLocales } from './locales.js'
import { setupMediaStreamingHls } from './media-streaming-hls.js'
import { setupMiddlewareBodyParserExpress } from './middleware-body-parser-express.js'
import { setupMiddlewareCookieParserExpress } from './middleware-cookie-parser-express.js'
import { setupMiddlewareCorsExpress } from './middleware-cors-express.js'
import { setupPasswordBcrypt } from './password-bcrypt.js'
import { setupPaymentsStripe } from './payments-stripe.js'
import { setupPdfPdfkit } from './pdf-pdfkit.js'
import { setupRateLimitMemory } from './rate-limit-memory.js'
import { setupReportingDatabase } from './reporting-database.js'
import { setupSearchMeilisearch } from './search-meilisearch.js'
import { setupSecretsEnv } from './secrets-env.js'
import { setupServiceDevice } from './service-device.js'
import { setupServicePayment } from './service-payment.js'
import { setupTwoFactorOtplib } from './two-factor-otplib.js'
import { setupUploadsS3 } from './uploads-s3.js'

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
    'DATABASE_URL',
    'MAILGUN_API_KEY',
    'MAILGUN_DOMAIN',
    'STRIPE_SECRET_KEY',
    'STRIPE_WEBHOOK_SECRET',
    'JWT_PRIVATE_KEY',
    'JWT_PUBLIC_KEY',
    'AWS_ACCESS_KEY_ID',
    'AWS_SECRET_ACCESS_KEY',
    'S3_BUCKET',
  ])
  await setupEntitlements()
  await setupServiceDevice()
  await setupServicePayment()
  await setupConfigEnv()
  await setupDatabasePostgresql()
  await setupEmailsMailgun()
  await setupImageSharp()
  await setupMediaStreamingHls()
  await setupMiddlewareBodyParserExpress()
  await setupMiddlewareCookieParserExpress()
  await setupMiddlewareCorsExpress()
  await setupPaymentsStripe()
  await setupPdfPdfkit()
  await setupReportingDatabase()
  await setupSearchMeilisearch()
  await setupUploadsS3()
  await setupJwtJsonwebtoken()
  await setupPasswordBcrypt()
  await setupTwoFactorOtplib()

  // Register the order resource's merchant authorizer. `@molecule/api-resource-order`
  // fails CLOSED on merchant-only lifecycle ops (refund, merchant-state
  // updateStatus, cancel of a progressed order) until an app supplies who counts
  // as the seller. This marketplace's merchant is the instructor who owns the
  // order's course(s) — see authorizers/order-merchant.ts.
  await setupOrderMerchantAuthorizer()

  // Seed shared catalog rows if empty. Idempotent; safe to re-run on
  // every boot. Listing endpoints need rows to be present for the
  // demo UI and e2e tests.
  try {
    const result = await seedGlobalCatalogIfEmpty()
    logger.info?.(`seed ok: ${JSON.stringify(result)}`)
  } catch (error) {
    logger.warn?.(`seed failed: ${(error as Error).message}`)
  }
}
