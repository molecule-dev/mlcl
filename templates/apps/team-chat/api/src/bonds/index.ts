import { resolveAll } from '@molecule/api-secrets'

import { registerRealtimeJoinGuard } from '../lib/realtime-guard.js'
import { setupEntitlements } from '../tiers.js'
import { setupApiAnalyticsDefault } from './analytics-default.js'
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
import { setupPermissionsCustom } from './permissions-custom.js'
import { setupPushNotificationsWebPush } from './push-notifications-web-push.js'
import { setupRateLimitMemory } from './rate-limit-memory.js'
import { setupRealtimeSocketio } from './realtime-socketio.js'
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
  await setupApiAnalyticsDefault()
  // Secrets provider must be bonded first so resolveAll can load .env values
  await setupSecretsEnv()

  await resolveAll([
    'DATABASE_URL',
    'MAILGUN_API_KEY',
    'MAILGUN_DOMAIN',
    'VAPID_PUBLIC_KEY',
    'VAPID_PRIVATE_KEY',
    'VAPID_EMAIL',
    'JWT_PRIVATE_KEY',
    'JWT_PUBLIC_KEY',
    'AWS_ACCESS_KEY_ID',
    'AWS_SECRET_ACCESS_KEY',
    'S3_BUCKET',
    'STRIPE_SECRET_KEY',
    'STRIPE_WEBHOOK_SECRET',
  ])

  // Bond the per-app tier registry so enforceLimit() middleware on
  // channel / message / member routes can resolve the user's plan + limits.
  // Without this, every route guarded by enforceLimit throws
  // 'Entitlements provider not configured' at first request.
  await setupEntitlements()

  await setupServiceDevice()
  await setupServicePayment()
  await setupConfigEnv()
  await setupDatabasePostgresql()
  await setupEmailsMailgun()
  await setupMiddlewareBodyParserExpress()
  await setupMiddlewareCookieParserExpress()
  await setupMiddlewareCorsExpress()
  await setupPaymentsStripe()
  await setupPermissionsCustom()
  await setupPushNotificationsWebPush()
  await setupRealtimeSocketio()
  // Realtime join guard — the authorization boundary for live subscriptions.
  // Channels are membership-scoped, so socket clients may only join a
  // `channel:<id>` room after proving (bearer JWT + channel_members row) they
  // belong to that channel; with no guard registered ALL joins would be
  // allowed. Safe here: the realtime core buffers guards registered before
  // the bond is wired.
  registerRealtimeJoinGuard()
  await setupSearchMeilisearch()
  await setupUploadsS3()
  await setupJwtJsonwebtoken()
  await setupPasswordBcrypt()
  await setupTwoFactorOtplib()
}
