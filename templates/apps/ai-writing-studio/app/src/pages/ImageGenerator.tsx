import { useState } from 'react'

import { track } from '@molecule/app-analytics'
import { getClient as getHttpClient } from '@molecule/app-http'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface GeneratedImage {
  url: string
  revisedPrompt: string
}

interface GenerateResponse {
  url: string
  revisedPrompt: string
}

interface ImageGeneratorPageProps {
  documentId?: string
}

interface AxiosLikeError {
  response?: { data?: { error?: string } }
  message?: string
}

export function ImageGeneratorPage({ documentId }: ImageGeneratorPageProps) {
  const { t } = useTranslation()
  const http = getHttpClient()
  const cm = getClassMap()
  const [prompt, setPrompt] = useState('')
  const [images, setImages] = useState<GeneratedImage[]>([])
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleGenerate(): Promise<void> {
    if (!prompt.trim()) return
    setGenerating(true)
    setError(null)
    try {
      const endpoint = documentId ? '/images/generate-and-save' : '/images/generate'
      const response = await http.post(endpoint, {
        prompt: prompt.trim(),
        size: '1024x1024',
        document_id: documentId,
      })
      const data = response.data as GenerateResponse
      setImages((prev) => [{ url: data.url, revisedPrompt: data.revisedPrompt }, ...prev])
      track({
        name: 'image.generated',
        properties: { documentId: documentId ?? undefined, saved: Boolean(documentId) },
      })
      setPrompt('')
    } catch (err) {
      const e = err as AxiosLikeError
      const remote = e?.response?.data?.error
      setError(
        remote ||
          e?.message ||
          t('imageGenerator.failed', {}, { defaultValue: 'Image generation failed.' }),
      )
    } finally {
      setGenerating(false)
    }
  }

  return (
    <div
      data-mol-id="page-image-generator"
      className={cm.cn(cm.sp('p', 8), cm.bgColor('background'), cm.minH('screen'))}
    >
      <div className={cm.cn(cm.maxW('5xl'), cm.mxAuto, cm.stack(8))}>
        <div>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.fontFamily('serif'),
              cm.textColor('on-background'),
            )}
          >
            {t('imageGenerator.title', {}, { defaultValue: 'AI Image Generator' })}
          </h1>
          <p className={cm.cn(cm.sp('mt', 1), cm.textMuted)}>
            {t(
              'imageGenerator.subtitle',
              {},
              { defaultValue: 'Describe a cover image and let AI illustrate it.' },
            )}
          </p>
        </div>

        <div className={cm.cn(cm.stack(3))}>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={t(
              'imageGenerator.placeholder',
              {},
              { defaultValue: 'Describe the image you want to generate...' },
            )}
            aria-label={t('imageGenerator.promptAriaLabel', {}, { defaultValue: 'Image prompt' })}
            rows={3}
            className={cm.cn(
              cm.w('full'),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.cornerRadius('lg'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
              cm.when({ on: 'focus' }).borderColor('primary'),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 20),
              cm.transition('colors'),
            )}
          />
          <div>
            <button
              data-mol-id="button-generating"
              type="button"
              onClick={handleGenerate}
              disabled={generating || !prompt.trim()}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 5),
                cm.sp('py', 3),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.cornerRadius('full'),
                cm.bgColor('primary'),
                cm.textColor('white'),
                cm.when({ on: 'hover' }).bgColor('primary-dark'),
                cm.transition('colors'),
                cm.shadow('sm'),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                auto_awesome
              </span>
              {generating
                ? t('imageGenerator.generating', {}, { defaultValue: 'Generating...' })
                : t('imageGenerator.generate', {}, { defaultValue: 'Generate Image' })}
            </button>
          </div>
          {error ? (
            <div
              role="alert"
              className={cm.cn(
                cm.sp('p', 4),
                cm.textSize('sm'),
                cm.cornerRadius('lg'),
                cm.bgColor('error-container'),
                cm.textColor('on-error-container'),
              )}
            >
              {error}
            </div>
          ) : null}
        </div>

        {images.length > 0 && (
          <div
            className={cm.cn(
              cm.grid({ gap: 'lg' }),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
            )}
          >
            {images.map((img, index) => (
              <figure
                key={index}
                className={cm.cn(
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.overflow('hidden'),
                  cm.shadow('sm'),
                )}
              >
                {img.url ? (
                  <img
                    src={img.url}
                    alt={img.revisedPrompt}
                    className={cm.cn(cm.w('full'), cm.h('auto'))}
                  />
                ) : null}
                <figcaption
                  className={cm.cn(
                    cm.sp('p', 4),
                    cm.textSize('sm'),
                    cm.textMuted,
                    cm.fontFamily('serif'),
                    cm.italic,
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {img.revisedPrompt}
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default ImageGeneratorPage
