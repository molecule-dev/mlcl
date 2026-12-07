import { provider as llmAgentsProvider } from '@molecule/api-ai-agents-llm'
import { bond } from '@molecule/api-bond'
import { logger } from '@molecule/api-logger'
import { resolveAll } from '@molecule/api-secrets'

import { seedGlobalPmsIfEmpty } from '../handlers/_seed.js'
import { setupEntitlements } from '../tiers.js'
import { setupAiOpenai } from './ai-openai.js'
import { setupAiSpeechOpenai } from './ai-speech-openai.js'
import { setupConfigEnv } from './config-env.js'
import { setupDatabasePostgresql } from './database-postgresql.js'
import { setupEmailsMailgun } from './emails-mailgun.js'
import { setupJwtJsonwebtoken } from './jwt-jsonwebtoken.js'
import { setupLocales } from './locales.js'
import { setupMiddlewareBodyParserExpress } from './middleware-body-parser-express.js'
import { setupMiddlewareCookieParserExpress } from './middleware-cookie-parser-express.js'
import { setupMiddlewareCorsExpress } from './middleware-cors-express.js'
import { setupPasswordBcrypt } from './password-bcrypt.js'
import { setupRateLimitMemory } from './rate-limit-memory.js'
import { setupSecretsEnv } from './secrets-env.js'
import { setupServiceDevice } from './service-device.js'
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
    'MAILGUN_API_KEY',
    'MAILGUN_DOMAIN',
    'JWT_PRIVATE_KEY',
    'JWT_PUBLIC_KEY',
  ])
  await setupEntitlements()
  await setupServiceDevice()
  // The key is optional here, so the chat provider is bonded only when there
  // is one to build it with. The voice receptionist's tool-calling loop runs
  // on the agents bond, which composes that chat provider: without it the
  // run() call fails per turn and calls.ts falls back to the scripted engine,
  // so the agents bond itself stays unconditional.
  if (process.env.OPENAI_API_KEY || process.env.OPENAI_BASE_URL) await setupAiOpenai()
  bond('ai-agents', llmAgentsProvider)
  await setupAiSpeechOpenai()
  await setupConfigEnv()
  await setupDatabasePostgresql()
  await setupEmailsMailgun()
  await setupMiddlewareBodyParserExpress()
  await setupMiddlewareCookieParserExpress()
  await setupMiddlewareCorsExpress()
  await setupJwtJsonwebtoken()
  await setupPasswordBcrypt()
  await setupTwoFactorOtplib()

  // Seed the demo property (room types, rooms, rate plans, guests, voice
  // agents, sample reservations + calls) if empty. Idempotent; safe to
  // re-run on every boot. Listing endpoints need rows to be present for the
  // demo UI and e2e tests.
  try {
    const result = await seedGlobalPmsIfEmpty()
    logger.info?.(`seed ok: ${JSON.stringify(result)}`)
  } catch (error) {
    logger.warn?.(`seed failed: ${(error as Error).message}`)
  }
}
