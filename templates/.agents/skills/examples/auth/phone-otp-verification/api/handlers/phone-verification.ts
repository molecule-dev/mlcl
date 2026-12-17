/**
 * Phone verification routes. Mount this router at `/api/phone-verification`, after the
 * session middleware:
 *
 *   GET  /api/phone-verification/status   → the signed-in user's state, number MASKED
 *   POST /api/phone-verification/request  → { phone, currentPassword?, twoFactorCode? } texts a code
 *   POST /api/phone-verification/confirm  → { code, phone? } checks it
 *
 * `request` and `confirm` are the exact paths `<PhoneVerification>` /
 * `<PhoneVerificationModal>` from `@molecule/app-phone-verification-react` post to by
 * default, and every failure answers `{ error }`, the field the component shows.
 *
 * All code generation, hashing, expiry, attempt counting, resend cooldowns and the
 * per-user / per-number / global SMS caps live in the bonded provider (see
 * `api/bonds/phone-verification-sms.ts`). This file adds only what the provider cannot
 * know: who is signed in, and a per-user cap on attempts the provider does not count
 * (a wrong password on a number change, a number already in use, wrong codes across
 * several freshly requested codes).
 */
import type { NextFunction, Request, Response } from 'express'
import { Router } from 'express'
import { z } from 'zod'

import { t } from '@molecule/api-i18n'
import {
  confirmPhoneCode,
  getPhoneVerificationStatus,
  isPhoneVerificationError,
  maskPhoneNumber,
  requestPhoneCode,
} from '@molecule/api-phone-verification'
import { consume } from '@molecule/api-rate-limit'

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000

const requireAuth = (_req: Request, res: Response, next: NextFunction): void => {
  if (!res.locals.session?.userId) {
    res
      .status(401)
      .json({ error: t('auth.required', undefined, { defaultValue: 'Authentication required' }) })
    return
  }
  next()
}

/**
 * Throttle by the signed-in USER, never by `req.ip`: behind a proxy without `TRUST_PROXY`,
 * every request carries the proxy's address and one IP bucket would throttle the whole app.
 * Answers 429 itself and returns `true` when the caller is over the limit.
 */
async function overLimit(res: Response, key: string, max: number): Promise<boolean> {
  const rl = await consume(key, 1, { windowMs: FIFTEEN_MINUTES_MS, max })
  if (rl.allowed) return false
  const retryAfterSeconds = rl.retryAfter ?? FIFTEEN_MINUTES_MS / 1000
  res.setHeader('Retry-After', String(retryAfterSeconds))
  res.status(429).json({
    error: t('phoneVerification.error.tooManyRequests', undefined, {
      defaultValue: 'Too many attempts. Try again in a few minutes.',
    }),
    code: 'rate_limited',
    retryAfterSeconds,
  })
  return true
}

/**
 * Answers a `PhoneVerificationError` with the status the provider chose (400 bad/expired
 * code, 403 re-auth, 409 number in use, 429 limits, 502 SMS delivery) and a translated
 * message. Returns `false` for any other error so the caller rethrows it (a 500).
 */
function sendVerificationError(res: Response, error: unknown): boolean {
  if (!isPhoneVerificationError(error)) return false
  const values: Record<string, number> = {}
  if (error.retryAfterSeconds !== undefined) {
    values.retryAfterSeconds = error.retryAfterSeconds
    res.setHeader('Retry-After', String(error.retryAfterSeconds))
  }
  if (error.remainingAttempts !== undefined) values.remainingAttempts = error.remainingAttempts
  res.status(error.httpStatus).json({
    // The provider's English message is the fallback; translate per code
    // (phoneVerification.error.invalid_code, ...rate_limited, ...).
    error: t(`phoneVerification.error.${error.code}`, values, { defaultValue: error.message }),
    code: error.code,
    retryAfterSeconds: error.retryAfterSeconds,
    remainingAttempts: error.remainingAttempts,
  })
  return true
}

const requestSchema = z.object({
  phone: z.string().trim().min(1).max(32),
  currentPassword: z.string().max(1024).optional(),
  twoFactorCode: z.string().max(16).optional(),
})

const confirmSchema = z.object({
  code: z.string().trim().min(1).max(16),
  phone: z.string().trim().min(1).max(32).optional(),
})

const router = Router()

router.get('/status', requireAuth, async (_req, res) => {
  const userId = res.locals.session.userId as string
  const status = await getPhoneVerificationStatus(userId)
  // Mask on the server: the full number never needs to reach the page again, and a
  // screenshot or shoulder-surf of the settings screen shows only the last 4 digits.
  res.json({
    verified: status.verified,
    maskedPhone: status.phone ? maskPhoneNumber(status.phone) : null,
    verifiedAt: status.verifiedAt ? status.verifiedAt.toISOString() : null,
    pendingMaskedPhone: status.pendingPhone ? maskPhoneNumber(status.pendingPhone) : null,
    cooldownEndsAt: status.cooldownEndsAt ? status.cooldownEndsAt.toISOString() : null,
  })
})

router.post('/request', requireAuth, async (req, res) => {
  const userId = res.locals.session.userId as string
  const parsed = requestSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({
      error: t('phoneVerification.error.invalid_phone', undefined, {
        defaultValue:
          'Enter a valid phone number including country code (for example +14155552671).',
      }),
      code: 'invalid_phone',
    })
    return
  }
  // The provider counts only SENT messages. A wrong currentPassword (re-auth on a number
  // change) sends nothing, so without this cap /request would be an unlimited password oracle.
  if (await overLimit(res, `phone-verification:request:${userId}`, 10)) return
  try {
    const result = await requestPhoneCode({
      subjectId: userId,
      phone: parsed.data.phone,
      currentPassword: parsed.data.currentPassword,
      twoFactorCode: parsed.data.twoFactorCode,
      ipAddress: req.ip,
    })
    // The result never carries the code: it exists only in the SMS. `phone` is the number
    // this user just typed, normalized to E.164; the modal confirms against it.
    res.json({
      phone: result.phone,
      maskedPhone: result.maskedPhone,
      expiresInSeconds: result.expiresInSeconds,
      resendAfterSeconds: result.resendAfterSeconds,
    })
  } catch (error) {
    if (sendVerificationError(res, error)) return
    throw error
  }
})

router.post('/confirm', requireAuth, async (req, res) => {
  const userId = res.locals.session.userId as string
  const parsed = confirmSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({
      error: t('phoneVerification.error.invalid_code', undefined, {
        defaultValue: 'Enter the code from the text message.',
      }),
      code: 'invalid_code',
    })
    return
  }
  // The provider kills one code after 5 wrong guesses, but a user can request a fresh code
  // and keep guessing. This caps total guesses per user across codes.
  if (await overLimit(res, `phone-verification:confirm:${userId}`, 10)) return
  try {
    const result = await confirmPhoneCode({
      subjectId: userId,
      code: parsed.data.code,
      phone: parsed.data.phone,
    })
    res.json({
      verified: true,
      phone: result.phone,
      maskedPhone: maskPhoneNumber(result.phone),
      verifiedAt: result.verifiedAt.toISOString(),
    })
  } catch (error) {
    if (sendVerificationError(res, error)) return
    throw error
  }
})

export default router
