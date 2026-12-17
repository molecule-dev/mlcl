/**
 * AI image generation: `POST /images` generates from a prompt, `GET /images` lists the caller's
 * gallery, `GET /images/:id/file` streams one image, `DELETE /images/:id` removes it. Mount at
 * `/images` in `api/src/handlers/index.ts` so the app reaches `/api/images`.
 *
 * The model is reached only through the bonded `@molecule/api-ai-image-generation` provider (never
 * a vendor SDK), generation is per-user rate-limited (every image is billed), and every result is
 * stored in the uploads bond before the client sees it: provider URLs expire and a base64 body
 * held only in a response is gone on reload.
 */
import { type Request, type RequestHandler, type Response, Router } from 'express'
import { z } from 'zod'

import {
  type ImageGenerationResult,
  requireProvider as requireImageProvider,
} from '@molecule/api-ai-image-generation'
import { getLogger } from '@molecule/api-bond'
import { create, deleteById, findById, findMany } from '@molecule/api-database'
import { t } from '@molecule/api-i18n'
import { consume, refund } from '@molecule/api-rate-limit'
import { getProvider as getUploadProvider, sendUpload } from '@molecule/api-uploads'

import { type StoredImage, storeGeneratedImage } from '../lib/store-image.js'

const logger = getLogger()

const HOUR_MS = 60 * 60 * 1000
/** Images one user may generate per hour. Each request costs `n` (the number of images). */
const IMAGES_PER_HOUR = 20

// gpt-image-1's sizes and qualities (the OpenAI dialect of the core's `ImageGenerateParams`).
// A provider with the other dialect (Stability: width/height, steps) silently ignores these, so
// change this schema together with the bond. DALL-E 3 takes 'standard' | 'hd' instead.
const SIZES = ['1024x1024', '1024x1536', '1536x1024'] as const
const QUALITIES = ['low', 'medium', 'high', 'auto'] as const

const generateSchema = z.object({
  prompt: z.string().trim().min(3).max(1000),
  size: z.enum(SIZES).default('1024x1024'),
  quality: z.enum(QUALITIES).optional(),
  n: z.number().int().min(1).max(4).default(1),
})

/** A row of the `generated_images` table (see the README migration). */
interface ImageRow {
  id: string
  user_id: string
  file_id: string
  mime_type: string
  prompt: string
  revised_prompt: string | null
  size: string
  quality: string | null
  model: string
  created_at: string
}

/** What the client sees: a same-origin serve URL, never the storage id or a provider URL. */
const toClient = (row: ImageRow) => ({
  id: row.id,
  url: `/api/images/${encodeURIComponent(row.id)}/file`,
  prompt: row.prompt,
  revisedPrompt: row.revised_prompt,
  size: row.size,
  quality: row.quality,
  createdAt: row.created_at,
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

/**
 * Load an image row only when the caller owns it. Every read and delete goes through this, so one
 * user can never stream or remove another user's image by guessing its id.
 *
 * @param req - The request carrying `:id`.
 * @param res - The response carrying the session.
 * @returns The owned row, or `null` (answer 404, not 403, so ids cannot be probed).
 */
async function ownedImage(req: Request, res: Response): Promise<ImageRow | null> {
  const row = await findById<ImageRow>('generated_images', String(req.params.id))
  return row && row.user_id === res.locals.session.userId ? row : null
}

/**
 * Best-effort removal of blobs and rows written before a failure, so a failed request keeps
 * nothing half-saved.
 *
 * @param files - Blobs already stored.
 * @param rows - Rows already inserted.
 */
async function discard(files: StoredImage[], rows: ImageRow[]): Promise<void> {
  for (const row of rows) {
    await deleteById('generated_images', row.id).catch((error: unknown) =>
      logger.warn('images: removing a half-saved row failed', { id: row.id, error }),
    )
  }
  for (const file of files) {
    await getUploadProvider()
      .deleteFile(file.fileId)
      .catch((error: unknown) =>
        logger.warn('images: removing a half-saved file failed', { fileId: file.fileId, error }),
      )
  }
}

const router = Router()

router.post('/', requireUser, async (req, res) => {
  const parsed = generateSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({
      error: t('images.invalidRequest', undefined, {
        defaultValue: 'Describe the image in 3 to 1,000 characters.',
      }),
    })
    return
  }
  const userId = res.locals.session.userId as string
  const { prompt, size, quality, n } = parsed.data

  // Charge the quota BEFORE the metered call: `n` images cost `n`. Refunded below when the
  // user ends up with nothing.
  const bucket = `image-generation:${userId}`
  const limit = await consume(bucket, n, { windowMs: HOUR_MS, max: IMAGES_PER_HOUR })
  if (!limit.allowed) {
    res.status(429).json({
      error: t('images.rateLimited', undefined, {
        defaultValue: 'You have reached the hourly image limit. Try again later.',
      }),
      errorKey: 'images.rateLimited',
      retryAfter: limit.retryAfter,
    })
    return
  }
  const giveBack = (): Promise<void> =>
    refund(bucket, n).catch((error: unknown) =>
      logger.warn('images: quota refund failed', { userId, error }),
    )

  let result: ImageGenerationResult
  try {
    result = await requireImageProvider().generate({
      prompt,
      size,
      n,
      // Omitted unless the user picked one, so the bond's defaultQuality applies.
      ...(quality ? { quality } : {}),
    })
  } catch (error) {
    // Provider failures include content-policy refusals; the message stays generic because the
    // upstream text can carry request details.
    logger.error('images: generation failed', { userId, error })
    await giveBack()
    res.status(502).json({
      error: t('images.generationFailed', undefined, {
        defaultValue: 'Image generation failed. Try a different prompt, or try again later.',
      }),
      errorKey: 'images.generationFailed',
    })
    return
  }
  if (result.images.length === 0) {
    await giveBack()
    res.status(502).json({
      error: t('images.noImages', undefined, {
        defaultValue: 'The image service returned no images. Try again.',
      }),
      errorKey: 'images.generationFailed',
    })
    return
  }

  const files: StoredImage[] = []
  const rows: ImageRow[] = []
  try {
    for (const image of result.images) {
      const file = await storeGeneratedImage(image)
      files.push(file)
      const created = await create<ImageRow>('generated_images', {
        user_id: userId,
        file_id: file.fileId,
        mime_type: file.mimeType,
        prompt,
        revised_prompt: image.revisedPrompt ?? null,
        size,
        quality: quality ?? null,
        model: result.model,
        created_at: new Date().toISOString(),
      })
      if (!created.data) throw new Error('The generated_images insert returned no row')
      rows.push(created.data)
    }
  } catch (error) {
    logger.error('images: storing a generated image failed', { userId, error })
    await discard(files, rows)
    await giveBack()
    res.status(500).json({
      error: t('images.saveFailed', undefined, {
        defaultValue: 'The image was generated but could not be saved. Try again.',
      }),
      errorKey: 'images.saveFailed',
    })
    return
  }

  res.status(201).json({ images: rows.map(toClient) })
})

router.get('/', requireUser, async (_req, res) => {
  const rows = await findMany<ImageRow>('generated_images', {
    where: [{ field: 'user_id', operator: '=', value: res.locals.session.userId }],
    orderBy: [{ field: 'created_at', direction: 'desc' }],
    limit: 60,
  })
  res.json({ images: rows.map(toClient) })
})

router.get('/:id/file', requireUser, async (req, res) => {
  const row = await ownedImage(req, res)
  if (!row) {
    res.status(404).json({ error: t('images.notFound', undefined, { defaultValue: 'Not found' }) })
    return
  }
  const stream = await getUploadProvider().getFile?.(row.file_id)
  if (!stream) {
    res.status(404).json({ error: t('images.notFound', undefined, { defaultValue: 'Not found' }) })
    return
  }
  res.setHeader('Cache-Control', 'private, max-age=86400')
  // sendUpload sets the type, nosniff and inline disposition. The type was sniffed from the bytes
  // when the image was stored, so the browser can only ever render it as an image.
  await sendUpload(res, stream, { inline: true, type: row.mime_type })
})

router.delete('/:id', requireUser, async (req, res) => {
  const row = await ownedImage(req, res)
  if (!row) {
    res.status(404).json({ error: t('images.notFound', undefined, { defaultValue: 'Not found' }) })
    return
  }
  // Row first, blob second: a storage hiccup must never leave a row pointing at a deleted file.
  await deleteById('generated_images', row.id)
  try {
    await getUploadProvider().deleteFile(row.file_id)
  } catch (error) {
    logger.warn('images: deleting the stored file failed', { fileId: row.file_id, error })
  }
  res.status(204).end()
})

export default router
