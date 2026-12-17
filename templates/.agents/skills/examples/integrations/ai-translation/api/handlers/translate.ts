/**
 * Content translation: `GET /translate/languages` returns the bonded provider's language lists for
 * the pickers, and `POST /translate` translates user-generated text or a plain-text document.
 * Mount at `/translate` in `api/src/handlers/index.ts` so the app reaches `/api/translate`.
 *
 * This translates CONTENT (posts, comments, uploaded notes). The app's own labels stay on the
 * i18n system (`t()` + locale bonds); never run UI strings through a paid translator at runtime.
 */
import { type RequestHandler, Router } from 'express'
import { z } from 'zod'

import { getLogger } from '@molecule/api-bond'
import { t } from '@molecule/api-i18n'
import { consume, refund } from '@molecule/api-rate-limit'

import {
  getLanguages,
  type LanguageLists,
  resolveLanguage,
  translateDocument,
} from '../lib/translate.js'

const logger = getLogger()

/** The longest text one request may translate (about 8 pages of prose). */
const MAX_CHARACTERS = 20_000
const HOUR_MS = 60 * 60 * 1000
/** Characters one user may send to the provider per hour. Cached paragraphs are free. */
const CHARACTERS_PER_HOUR = 100_000

const translateSchema = z.object({
  text: z.string().max(MAX_CHARACTERS),
  targetLang: z.string().trim().min(2).max(16),
  sourceLang: z.string().trim().min(2).max(16).optional(),
  formality: z.enum(['default', 'more', 'less', 'prefer_more', 'prefer_less']).optional(),
})

const requireUser: RequestHandler = (_req, res, next) => {
  if (!res.locals.session?.userId) {
    res
      .status(401)
      .json({ error: t('auth.required', undefined, { defaultValue: 'Authentication required' }) })
    return
  }
  next()
}

/** The HTTP status a provider error carries (the core's bonds attach `status`), if any. */
function providerStatus(error: unknown): number | undefined {
  const status = (error as { status?: unknown } | null)?.status
  return typeof status === 'number' ? status : undefined
}

const router = Router()

router.get('/languages', requireUser, async (_req, res) => {
  try {
    const { source, target } = await getLanguages()
    res.json({ source, target })
  } catch (error) {
    logger.error('translate: loading languages failed', { error })
    res.status(502).json({
      error: t('translate.unavailable', undefined, {
        defaultValue: 'Translation is unavailable right now. Try again later.',
      }),
      errorKey: 'translate.unavailable',
    })
  }
})

router.post('/', requireUser, async (req, res) => {
  const parsed = translateSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({
      error: t('translate.invalidRequest', undefined, {
        defaultValue: 'Enter up to 20,000 characters and pick a language.',
      }),
    })
    return
  }
  const { text, targetLang, sourceLang, formality } = parsed.data
  if (!text.trim()) {
    res.status(400).json({
      error: t('translate.emptyText', undefined, { defaultValue: 'Enter some text to translate.' }),
      errorKey: 'translate.emptyText',
    })
    return
  }

  let languages: LanguageLists
  try {
    languages = await getLanguages()
  } catch (error) {
    logger.error('translate: loading languages failed', { error })
    res.status(502).json({
      error: t('translate.unavailable', undefined, {
        defaultValue: 'Translation is unavailable right now. Try again later.',
      }),
      errorKey: 'translate.unavailable',
    })
    return
  }

  // Resolve every code against the provider's own lists: app locales ('en', 'pt-BR') map to the
  // provider's codes ('EN-US', 'PT-BR'), and an unknown code is a clear 400 before any billing.
  const target = resolveLanguage(targetLang, languages.target)
  const source = sourceLang ? resolveLanguage(sourceLang, languages.source) : null
  if (!target || (sourceLang && !source)) {
    res.status(400).json({
      error: t('translate.unsupportedLanguage', undefined, {
        defaultValue: 'That language is not supported.',
      }),
      errorKey: 'translate.unsupportedLanguage',
    })
    return
  }

  const userId = res.locals.session.userId as string
  const bucket = `translate:${userId}`
  let retryAfter: number | undefined
  try {
    const result = await translateDocument(
      {
        text,
        targetLang: target.language,
        ...(source ? { sourceLang: source.language } : {}),
        // DeepL rejects `formality` for targets without it; send it only where it is supported.
        ...(formality && target.supportsFormality ? { formality } : {}),
      },
      {
        charge: async (characters) => {
          const limit = await consume(bucket, characters, {
            windowMs: HOUR_MS,
            max: CHARACTERS_PER_HOUR,
          })
          retryAfter = limit.retryAfter
          return limit.allowed
        },
        refund: (characters) =>
          refund(bucket, characters).catch((error: unknown) =>
            logger.warn('translate: quota refund failed', { userId, error }),
          ),
      },
    )
    if (result === 'rate-limited') {
      res.status(429).json({
        error: t('translate.rateLimited', undefined, {
          defaultValue: 'You have reached the hourly translation limit. Try again later.',
        }),
        errorKey: 'translate.rateLimited',
        retryAfter,
      })
      return
    }
    res.json({ ...result, targetLang: target.language })
  } catch (error) {
    const status = providerStatus(error)
    logger.error('translate: provider call failed', { userId, status, error })
    if (status === 456) {
      // DeepL 456: the account's character quota for the billing period is used up.
      res.status(503).json({
        error: t('translate.quotaExhausted', undefined, {
          defaultValue: 'Translation is paused: the monthly quota is used up.',
        }),
        errorKey: 'translate.quotaExhausted',
      })
      return
    }
    res.status(502).json({
      error: t('translate.failed', undefined, {
        defaultValue: 'The translation failed. Try again in a moment.',
      }),
      errorKey: 'translate.failed',
    })
  }
})

export default router
