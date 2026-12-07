import { bond, get } from '@molecule/api-bond'
import { resolveAll } from '@molecule/api-secrets'

import { captureOutboundEmail, isE2ECaptureEnabled } from '../lib/dev-email-capture.js'
import { registerRealtimeJoinGuard } from '../lib/realtime-guard.js'
import { setupEntitlements } from '../tiers.js'
import { setupConfigEnv } from './config-env.js'
import { setupDatabasePostgresql } from './database-postgresql.js'
import { setupEmailsMailgun } from './emails-mailgun.js'
import { setupImageSharp } from './image-sharp.js'
import { setupJwtJsonwebtoken } from './jwt-jsonwebtoken.js'
import { setupLocales } from './locales.js'
import { setupMiddlewareBodyParserExpress } from './middleware-body-parser-express.js'
import { setupMiddlewareCookieParserExpress } from './middleware-cookie-parser-express.js'
import { setupMiddlewareCorsExpress } from './middleware-cors-express.js'
import { setupPasswordBcrypt } from './password-bcrypt.js'
import { setupPaymentsStripe } from './payments-stripe.js'
import { setupRateLimitMemory } from './rate-limit-memory.js'
import { setupRealtimeSocketio } from './realtime-socketio.js'
import { setupResourceOrder } from './resource-order.js'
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
  await setupServiceDevice()
  await setupServicePayment()
  await setupConfigEnv()
  await setupDatabasePostgresql()
  await setupEmailsMailgun()
  wrapEmailsForE2ECapture()
  await setupImageSharp()
  await setupMiddlewareBodyParserExpress()
  await setupMiddlewareCookieParserExpress()
  await setupMiddlewareCorsExpress()
  await setupPaymentsStripe()
  await setupRealtimeSocketio()
  // Guard the realtime rooms: without an onJoinRequest guard the realtime core lets
  // any client join any room by name — an unauthenticated diner could join the
  // staff 'kitchen' room (every order) or another tenant's `table:<id>` room (a
  // realtime IDOR). Registered after the realtime bond, but onJoinRequest buffers
  // so order is not load-bearing.
  registerRealtimeJoinGuard()
  await setupUploadsS3()
  await setupJwtJsonwebtoken()
  await setupPasswordBcrypt()
  await setupTwoFactorOtplib()
  // @molecule/api-resource-order fails closed on merchant lifecycle ops until an
  // authorizer is registered — wire this app's operator-ownership merchant gate.
  await setupResourceOrder()
  await setupEntitlements()
}

/**
 * Mirror outgoing password-reset emails into the e2e capture (see
 * `lib/dev-email-capture.ts`) so `GET /users/reset-token` can serve the RAW
 * token — the same handoff a real user gets by reading their inbox. The
 * user resource persists only sha256(token), so the secrets table can never
 * hand back a usable token. Fail-closed: with `ENABLE_E2E_TEST_ENDPOINTS`
 * unset the email bond passes through untouched and nothing is retained.
 */
function wrapEmailsForE2ECapture(): void {
  if (!isE2ECaptureEnabled()) return
  const email = get<{ sendMail(opts: Record<string, unknown>): Promise<unknown> }>('email')
  if (!email) return
  bond('email', {
    sendMail: async (opts: Record<string, unknown>) => {
      captureOutboundEmail(opts)
      return email.sendMail(opts)
    },
  })
}
