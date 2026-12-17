import { type FormEvent, type ReactElement, useEffect, useId, useRef, useState } from 'react'

import { serverErrorMessage } from '@molecule/app-http'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

const cm = getClassMap()

// Must match the API schema in `api/handlers/images.ts` (gpt-image-1 values).
const SIZES = ['1024x1024', '1024x1536', '1536x1024'] as const
const QUALITIES = ['low', 'medium', 'high', 'auto'] as const
const COUNTS = [1, 2, 3, 4] as const

type Size = (typeof SIZES)[number]
type Quality = (typeof QUALITIES)[number]

/** One stored image, as `GET /api/images` and `POST /api/images` return it. */
interface GalleryImage {
  id: string
  /** Same-origin serve URL (`/api/images/:id/file`), never a provider URL. */
  url: string
  prompt: string
  revisedPrompt: string | null
  size: string
  quality: string | null
  createdAt: string
}

function isGalleryImage(value: unknown): value is GalleryImage {
  if (!value || typeof value !== 'object') return false
  const image = value as Record<string, unknown>
  return (
    typeof image.id === 'string' &&
    typeof image.url === 'string' &&
    typeof image.prompt === 'string'
  )
}

/** Read `{ images: GalleryImage[] }`, or `null` when the body is not that shape. */
function readImages(body: unknown): GalleryImage[] | null {
  const list = (body as { images?: unknown } | null)?.images
  return Array.isArray(list) && list.every(isGalleryImage) ? list : null
}

/**
 * Prompt form + gallery for AI image generation. Every call goes to the app's own API
 * (`/api/images`): the provider key stays on the server, generation is rate-limited there, and
 * each image is rendered from `/api/images/:id/file`, so it still loads after a reload.
 */
export function ImageGeneratorPage(): ReactElement {
  const { t } = useTranslation()
  const http = useHttpClient()
  const ids = useId()

  const [prompt, setPrompt] = useState('')
  const [size, setSize] = useState<Size>('1024x1024')
  const [quality, setQuality] = useState<Quality | ''>('')
  const [count, setCount] = useState<number>(1)

  const [images, setImages] = useState<GalleryImage[]>([])
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Rows with a DELETE in flight, so a double click cannot send a second DELETE that 404s.
  const deleting = useRef<Set<string>>(new Set())

  useEffect(() => {
    let cancelled = false
    const load = async (): Promise<void> => {
      try {
        const res = await http.get('/api/images')
        if (cancelled) return
        const list = readImages(res.data)
        // A body that is not the list is a failed load, never an empty gallery.
        if (list) setImages(list)
        else setLoadFailed(true)
      } catch (_error) {
        if (!cancelled) setLoadFailed(true)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [http])

  async function generate(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    const text = prompt.trim()
    if (text.length < 3 || generating) return
    setGenerating(true)
    setError(null)
    try {
      const res = await http.post('/api/images', {
        prompt: text,
        size,
        n: count,
        ...(quality ? { quality } : {}),
      })
      const created = readImages(res.data)
      if (!created) {
        setError(
          t('images.error', undefined, { defaultValue: 'Image generation failed. Try again.' }),
        )
        return
      }
      setImages((current) => [...created, ...current])
    } catch (err) {
      // The server's translated message covers the rate limit (429), a refused prompt and a
      // provider outage (502).
      setError(
        serverErrorMessage(err) ??
          t('images.error', undefined, { defaultValue: 'Image generation failed. Try again.' }),
      )
    } finally {
      setGenerating(false)
    }
  }

  async function remove(id: string): Promise<void> {
    if (deleting.current.has(id)) return
    deleting.current.add(id)
    setError(null)
    try {
      await http.delete(`/api/images/${encodeURIComponent(id)}`)
      setImages((current) => current.filter((image) => image.id !== id))
    } catch (err) {
      setError(
        serverErrorMessage(err) ??
          t('images.deleteFailed', undefined, { defaultValue: 'Could not delete the image.' }),
      )
    } finally {
      deleting.current.delete(id)
    }
  }

  const sizeLabels: Record<Size, string> = {
    '1024x1024': t('images.size.square', undefined, { defaultValue: 'Square' }),
    '1024x1536': t('images.size.portrait', undefined, { defaultValue: 'Portrait' }),
    '1536x1024': t('images.size.landscape', undefined, { defaultValue: 'Landscape' }),
  }
  const qualityLabels: Record<Quality, string> = {
    low: t('images.quality.low', undefined, { defaultValue: 'Draft' }),
    medium: t('images.quality.medium', undefined, { defaultValue: 'Standard' }),
    high: t('images.quality.high', undefined, { defaultValue: 'High' }),
    auto: t('images.quality.auto', undefined, { defaultValue: 'Automatic' }),
  }

  return (
    <div className={cm.cn(cm.container({ size: 'xl' }), cm.flex({ direction: 'col', gap: 'lg' }))}>
      <header className={cm.pageHeader}>
        <h1 className={cm.pageHeaderTitle}>
          {t('images.title', undefined, { defaultValue: 'Image generator' })}
        </h1>
        <p className={cm.pageHeaderDescription}>
          {t('images.description', undefined, {
            defaultValue: 'Describe a picture and the AI draws it. Your images are saved here.',
          })}
        </p>
      </header>

      <form
        onSubmit={(event) => void generate(event)}
        className={cm.cn(cm.card({}), cm.cardContent, cm.flex({ direction: 'col', gap: 'md' }))}
      >
        <div className={cm.formField}>
          <label htmlFor={`${ids}-prompt`} className={cm.label({ required: true })}>
            {t('images.promptLabel', undefined, { defaultValue: 'Prompt' })}
          </label>
          <textarea
            id={`${ids}-prompt`}
            data-mol-id="image-prompt"
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            maxLength={1000}
            rows={3}
            placeholder={t('images.promptPlaceholder', undefined, {
              defaultValue: 'A watercolor fox reading a book under a tree',
            })}
            className={cm.textarea({})}
          />
        </div>

        <div className={cm.grid({ cols: 3, gap: 'md', responsive: true })}>
          <div className={cm.formField}>
            <label htmlFor={`${ids}-size`} className={cm.label({})}>
              {t('images.sizeLabel', undefined, { defaultValue: 'Shape' })}
            </label>
            <select
              id={`${ids}-size`}
              value={size}
              onChange={(event) => setSize(event.target.value as Size)}
              className={cm.select({})}
            >
              {SIZES.map((value) => (
                <option key={value} value={value}>
                  {sizeLabels[value]}
                </option>
              ))}
            </select>
          </div>
          <div className={cm.formField}>
            <label htmlFor={`${ids}-quality`} className={cm.label({})}>
              {t('images.qualityLabel', undefined, { defaultValue: 'Quality' })}
            </label>
            <select
              id={`${ids}-quality`}
              value={quality}
              onChange={(event) => setQuality(event.target.value as Quality | '')}
              className={cm.select({})}
            >
              <option value="">
                {t('images.quality.default', undefined, { defaultValue: 'Default' })}
              </option>
              {QUALITIES.map((value) => (
                <option key={value} value={value}>
                  {qualityLabels[value]}
                </option>
              ))}
            </select>
          </div>
          <div className={cm.formField}>
            <label htmlFor={`${ids}-count`} className={cm.label({})}>
              {t('images.countLabel', undefined, { defaultValue: 'Images' })}
            </label>
            <select
              id={`${ids}-count`}
              value={count}
              onChange={(event) => setCount(Number(event.target.value))}
              className={cm.select({})}
            >
              {COUNTS.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className={cm.flex({ align: 'center', gap: 'sm' })}>
          <button
            type="submit"
            data-mol-id="image-generate"
            disabled={generating || prompt.trim().length < 3}
            className={cm.button({ variant: 'solid' })}
          >
            {generating ? <span className={cm.buttonSpinner} aria-hidden /> : null}
            {generating
              ? t('images.generating', undefined, { defaultValue: 'Generating…' })
              : t('images.generate', undefined, { defaultValue: 'Generate' })}
          </button>
          {generating ? (
            <span className={cm.textMuted}>
              {t('images.generatingHint', undefined, {
                defaultValue: 'This usually takes 10 to 30 seconds.',
              })}
            </span>
          ) : null}
        </div>

        {error ? (
          <div role="alert" className={cm.alert({ variant: 'error' })}>
            {error}
          </div>
        ) : null}
      </form>

      <section className={cm.flex({ direction: 'col', gap: 'md' })}>
        <h2 className={cm.sectionHeading}>
          {t('images.galleryTitle', undefined, { defaultValue: 'Your images' })}
        </h2>
        {loading ? (
          <p className={cm.textMuted}>
            {t('common.loading', undefined, { defaultValue: 'Loading…' })}
          </p>
        ) : loadFailed && images.length === 0 ? (
          <div role="alert" className={cm.alert({ variant: 'error' })}>
            {t('images.loadFailed', undefined, {
              defaultValue: 'Your images could not be loaded. Reload the page to try again.',
            })}
          </div>
        ) : images.length === 0 ? (
          <div className={cm.emptyState}>
            <p className={cm.emptyStateTitle}>
              {t('images.emptyTitle', undefined, { defaultValue: 'No images yet' })}
            </p>
            <p className={cm.emptyStateDescription}>
              {t('images.emptyDescription', undefined, {
                defaultValue: 'Write a prompt above to generate your first image.',
              })}
            </p>
          </div>
        ) : (
          <ul className={cm.grid({ cols: 3, gap: 'md', responsive: true })}>
            {images.map((image) => (
              <li key={image.id} data-mol-id="image-card" className={cm.card({})}>
                <img
                  src={image.url}
                  alt={image.revisedPrompt ?? image.prompt}
                  loading="lazy"
                  className={cm.cn(cm.w('full'), cm.aspectRatio('square'), cm.objectFit('cover'))}
                />
                <div className={cm.cn(cm.cardContent, cm.flex({ direction: 'col', gap: 'xs' }))}>
                  <p className={cm.cn(cm.textSize('sm'), cm.lineClamp(2))}>{image.prompt}</p>
                  <div className={cm.flex({ justify: 'between', align: 'center' })}>
                    <a href={image.url} download className={cm.link}>
                      {t('images.download', undefined, { defaultValue: 'Download' })}
                    </a>
                    <button
                      type="button"
                      onClick={() => void remove(image.id)}
                      className={cm.button({ variant: 'ghost', size: 'sm', color: 'error' })}
                    >
                      {t('images.delete', undefined, { defaultValue: 'Delete' })}
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

export default ImageGeneratorPage
