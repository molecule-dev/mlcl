import { Readable } from 'node:stream'

import type { GeneratedImage } from '@molecule/api-ai-image-generation'
import { getProvider as getUploadProvider, type UploadedFile } from '@molecule/api-uploads'

/** The largest generated image accepted (gpt-image-1 PNGs at 1536px are about 3-4 MB). */
const MAX_IMAGE_BYTES = 20 * 1024 * 1024
const DOWNLOAD_TIMEOUT_MS = 30_000

/** A generated image saved in the uploads bond. */
export interface StoredImage {
  /** The uploads-bond file id. Persist this, never a provider URL. */
  fileId: string
  /** The type read from the bytes themselves. */
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp'
  /** Size in bytes. */
  size: number
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

/**
 * Read the image type from the first bytes. The browser renders these files on the app's own
 * origin, so the stored type comes from the content, never from a provider or a download header.
 *
 * @param bytes - The image bytes.
 * @returns The sniffed type, or `null` when the bytes are not a PNG, JPEG or WebP image.
 */
function sniffImageType(bytes: Buffer): StoredImage['mimeType'] | null {
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(PNG_SIGNATURE)) return 'image/png'
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg'
  }
  if (
    bytes.length >= 12 &&
    bytes.toString('ascii', 0, 4) === 'RIFF' &&
    bytes.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp'
  }
  return null
}

const EXTENSIONS: Record<StoredImage['mimeType'], string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
}

/**
 * Download a provider-hosted result (DALL-E 3 returns short-lived URLs). The URL comes from the
 * provider's response, not from the client, but the download is still bounded in time and size.
 *
 * @param url - The provider's image URL.
 * @returns The image bytes.
 */
async function download(url: string): Promise<Buffer> {
  if (new URL(url).protocol !== 'https:') {
    throw new Error('The image provider returned a non-HTTPS image URL')
  }
  const res = await fetch(url, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) })
  if (!res.ok) throw new Error(`Downloading the generated image failed: HTTP ${res.status}`)
  if (Number(res.headers.get('content-length') ?? 0) > MAX_IMAGE_BYTES) {
    throw new Error('The generated image is too large to store')
  }
  return Buffer.from(await res.arrayBuffer())
}

/**
 * A `GeneratedImage` carries `data`, `base64` or `url`, depending on the bonded provider and
 * model (gpt-image-1 always returns base64; DALL-E 3 returns a URL). Handle every shape.
 *
 * @param image - One image from `generate()`.
 * @returns The image bytes.
 */
async function imageBytes(image: GeneratedImage): Promise<Buffer> {
  if (image.data) return image.data
  if (image.base64) return Buffer.from(image.base64, 'base64')
  if (image.url) return download(image.url)
  throw new Error('The image provider returned no image data')
}

/**
 * Save one generated image in the bonded uploads provider (filesystem locally, S3 in
 * production) and return its file id. Provider URLs expire and base64 held only in a response is
 * gone on reload, so every image the app shows is stored first and served from the app's origin
 * by `GET /api/images/:id/file`.
 *
 * @param image - One image from `requireProvider().generate()`.
 * @returns The stored file's id, type and size.
 */
export async function storeGeneratedImage(image: GeneratedImage): Promise<StoredImage> {
  const bytes = await imageBytes(image)
  if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) {
    throw new Error(`The generated image has an unexpected size (${bytes.length} bytes)`)
  }
  const mimeType = sniffImageType(bytes)
  if (!mimeType) {
    throw new Error('The image provider returned bytes that are not a PNG, JPEG or WebP image')
  }

  const uploads = getUploadProvider()
  const file = await new Promise<UploadedFile>((resolve, reject) => {
    // `upload()` takes a stream. A non-object-mode stream of one Buffer chunk is what every
    // bundled provider (filesystem, S3) pipes to storage.
    const pending = uploads.upload(
      'image',
      Readable.from([bytes], { objectMode: false }),
      { filename: `generated.${EXTENSIONS[mimeType]}`, encoding: 'binary', mimeType },
      reject,
    )
    if (pending.uploadPromise) {
      pending.uploadPromise.then(() => resolve(pending), reject)
    } else if (pending.uploaded) {
      resolve(pending)
    } else {
      // A refusal has already called `reject` through onError; this covers a provider that
      // neither stored the file nor reported why, so the request can never hang.
      reject(new Error('The uploads provider did not store the generated image'))
    }
  })
  return { fileId: file.id, mimeType, size: bytes.length }
}
