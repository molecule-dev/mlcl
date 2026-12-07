import { resolveAll } from '@molecule/api-secrets'

import { setupEntitlements } from '../tiers.js'
import { setupAiEmbeddingsOpenai } from './ai-embeddings-openai.js'
import { setupAiOpenai } from './ai-openai.js'
import { setupAiVectorStorePgvector } from './ai-vector-store-pgvector.js'
import { setupConfigEnv } from './config-env.js'
import { setupDatabasePostgresql } from './database-postgresql.js'
import { setupEmailsMailgun } from './emails-mailgun.js'
import { setupJwtJsonwebtoken } from './jwt-jsonwebtoken.js'
import { setupLocales } from './locales.js'
import { setupMiddlewareBodyParserExpress } from './middleware-body-parser-express.js'
import { setupMiddlewareCookieParserExpress } from './middleware-cookie-parser-express.js'
import { setupMiddlewareCorsExpress } from './middleware-cors-express.js'
import { setupPasswordBcrypt } from './password-bcrypt.js'
import { setupPaymentsStripe } from './payments-stripe.js'
import { setupRateLimitMemory } from './rate-limit-memory.js'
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
    'OPENAI_API_KEY',
    'DATABASE_URL',
    'MAILGUN_API_KEY',
    'MAILGUN_DOMAIN',
    'JWT_PRIVATE_KEY',
    'JWT_PUBLIC_KEY',
    'STRIPE_SECRET_KEY',
    'STRIPE_WEBHOOK_SECRET',
    'MEILISEARCH_URL',
    'MEILISEARCH_API_KEY',
    'AWS_ACCESS_KEY_ID',
    'AWS_SECRET_ACCESS_KEY',
    'AWS_S3_BUCKET',
    'AWS_S3_REGION',
  ])
  await setupEntitlements()
  await setupServiceDevice()
  await setupServicePayment()
  await setupAiOpenai()
  await setupAiEmbeddingsOpenai()
  await setupAiVectorStorePgvector()
  await setupConfigEnv()
  await setupDatabasePostgresql()
  await setupEmailsMailgun()
  await setupJwtJsonwebtoken()
  await setupMiddlewareBodyParserExpress()
  await setupMiddlewareCookieParserExpress()
  await setupMiddlewareCorsExpress()
  await setupPasswordBcrypt()
  await setupPaymentsStripe()
  await setupSearchMeilisearch()
  await setupTwoFactorOtplib()
  await setupUploadsS3()
}
