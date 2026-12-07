import { resolveAll } from '@molecule/api-secrets'

import { registerRealtimeJoinGuard } from '../lib/realtime-guard.js'
import { setupEntitlements } from '../tiers.js'
import { setupConfigEnv } from './config-env.js'
import { setupDatabasePglite } from './database-pglite.js'
import { setupDatabasePostgresql } from './database-postgresql.js'
import { setupEmailsCapture } from './emails-capture.js'
import { setupEmailsMailgun } from './emails-mailgun.js'
import { setupJwtJsonwebtoken } from './jwt-jsonwebtoken.js'
import { setupLocales } from './locales.js'
import { setupMiddlewareBodyParserExpress } from './middleware-body-parser-express.js'
import { setupMiddlewareCookieParserExpress } from './middleware-cookie-parser-express.js'
import { setupMiddlewareCorsExpress } from './middleware-cors-express.js'
import { setupPasswordBcrypt } from './password-bcrypt.js'
import { setupPaymentsCapture } from './payments-capture.js'
import { setupPaymentsStripe } from './payments-stripe.js'
import { setupRateLimitMemory } from './rate-limit-memory.js'
import { setupRealtimeSocketio } from './realtime-socketio.js'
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
    'DATABASE_URL',
    'JWT_PRIVATE_KEY',
    'JWT_PUBLIC_KEY',
    'MAILGUN_API_KEY',
    'MAILGUN_DOMAIN',
    'STRIPE_SECRET_KEY',
    'STRIPE_WEBHOOK_SECRET',
  ])

  // Bond the per-app tier registry so enforceLimit() middleware on
  // board / card / list routes can resolve the user's plan + limits.
  // Without this, every route guarded by enforceLimit throws
  // 'Entitlements provider not configured' at first request.
  await setupEntitlements()

  await setupServiceDevice()
  await setupServicePayment()
  await setupConfigEnv()
  if (process.env.MOL_BOND_PROFILE === 'browser') {
    // Zero-server profile (no Postgres, no network credentials): in-process
    // Postgres (PGlite), captured emails, and simulated payments answering to
    // 'stripe'. Same app code; scripts/migrate.ts switches its migrator too.
    await setupDatabasePglite()
    await setupEmailsCapture()
    await setupPaymentsCapture()
  } else {
    await setupDatabasePostgresql()
    await setupEmailsMailgun()
    await setupPaymentsStripe()
  }
  await setupMiddlewareBodyParserExpress()
  await setupMiddlewareCookieParserExpress()
  await setupMiddlewareCorsExpress()
  await setupRealtimeSocketio()
  // Guard per-board realtime rooms: without an onJoinRequest guard the realtime
  // core lets any client join any `board:<id>` room by name (a realtime IDOR).
  // Registered after the realtime bond, but onJoinRequest buffers so order is not
  // load-bearing. Allows the board owner OR a board_members member to join.
  registerRealtimeJoinGuard()
  await setupJwtJsonwebtoken()
  await setupPasswordBcrypt()
  await setupTwoFactorOtplib()
}
