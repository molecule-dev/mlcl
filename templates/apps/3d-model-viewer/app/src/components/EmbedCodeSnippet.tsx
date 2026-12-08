import { useState } from 'react'

import { copyTextWithFallback } from '@molecule/app-clipboard'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface EmbedCodeSnippetProps {
  modelId: string
  embedId: string | null
  width: number
  height: number
}

function EmbedCodeSnippet({ modelId, embedId, width, height }: EmbedCodeSnippetProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  // Use the saved embed token (id) when available; otherwise fall back to the
  // model id with an inline note that the user must save first to get a real
  // shareable URL.
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://example.com'
  const tokenPath = embedId ? `embed/${embedId}` : `embed/preview/${modelId}`
  const embedCode = `<iframe src="${origin}/${tokenPath}" width="${width}" height="${height}" frameborder="0" allow="autoplay; fullscreen; xr-spatial-tracking" web-share></iframe>`
  const handleCopy = () => {
    void copyTextWithFallback(embedCode).then((copied) => {
      if (!copied) return
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  return (
    <div className={cm.sp('mt', 'auto')}>
      <div
        className={cm.cn(
          cm.bgColor('surface-container-low'),
          cm.cornerRadius('xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 15),
          cm.overflow('hidden'),
          cm.shadow({ x: 0, y: 4, blur: 24, color: { rgb: [0, 0, 0], alpha: 0.2 } }),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ justify: 'between', align: 'center' }),
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('outline-variant', undefined, 10),
            cm.bgColor('surface-container-highest', 50),
          )}
        >
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontFamily('mono'),
              cm.textColor('on-surface-variant'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
            )}
          >
            {embedId
              ? t('embedCodeSnippet.title', {}, { defaultValue: 'Embed Code' })
              : t(
                  'embedCodeSnippet.previewTitle',
                  {},
                  { defaultValue: 'Preview snippet (publish to lock the URL)' },
                )}
          </span>
          <button
            data-mol-id="embed-copy"
            onClick={handleCopy}
            className={cm.cn(
              cm.flex({ align: 'center' }),
              cm.sp('px', 3),
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.gap(1.5),
              cm.sp('py', 1.5),
              cm.cornerRadius('lg'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 20),
              cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
              data-icon={copied ? 'check' : 'content_copy'}
            >
              {copied ? 'check' : 'content_copy'}
            </span>
            {copied
              ? t('common.copiedBang', {}, { defaultValue: 'Copied!' })
              : t('common.copy', {}, { defaultValue: 'Copy' })}
          </button>
        </div>
        <div className={cm.cn(cm.sp('p', 4), cm.overflow('auto', 'x'))}>
          <pre
            data-mol-id="embed-snippet"
            className={cm.cn(cm.textSize('sm'), cm.fontFamily('mono'), cm.lineHeight('relaxed'))}
          >
            <code className={cm.textColor('foreground-tertiary')}>{embedCode}</code>
          </pre>
        </div>
      </div>
    </div>
  )
}

export default EmbedCodeSnippet
export { EmbedCodeSnippet }
