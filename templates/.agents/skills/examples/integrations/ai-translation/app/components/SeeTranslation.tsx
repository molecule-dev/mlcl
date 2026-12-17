import { type ReactElement, type ReactNode, useEffect, useRef, useState } from 'react'

import { serverErrorMessage } from '@molecule/app-http'
import { useHttpClient, useLocale, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

const cm = getClassMap()

interface Translation {
  text: string
  targetLang: string
  detectedSourceLang: string | null
}

export interface SeeTranslationProps {
  /** The user-generated text (a post, comment or review body). */
  text: string
  /** Renders in place of the plain original text (for example formatted markup). */
  children?: ReactNode
  className?: string
}

/**
 * "See translation" under a piece of user-generated content: one click translates it into the
 * reader's app language (`useLocale()`), a second click shows the original again. The server
 * caches each paragraph, so a popular post is translated once no matter how many readers ask.
 */
export function SeeTranslation({ text, children, className }: SeeTranslationProps): ReactElement {
  const { t } = useTranslation()
  const locale = useLocale()
  const http = useHttpClient()

  const [translation, setTranslation] = useState<Translation | null>(null)
  const [showTranslation, setShowTranslation] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const requestSeq = useRef(0)

  // A different text or reader language invalidates the translation and any request in flight.
  useEffect(() => {
    requestSeq.current++
    setTranslation(null)
    setShowTranslation(false)
    setLoading(false)
    setError(null)
  }, [text, locale])

  async function toggle(): Promise<void> {
    if (showTranslation) {
      setShowTranslation(false)
      return
    }
    if (translation) {
      setShowTranslation(true)
      return
    }
    const ticket = ++requestSeq.current
    setLoading(true)
    setError(null)
    try {
      const res = await http.post('/api/translate', { text, targetLang: locale })
      if (ticket !== requestSeq.current) return
      const body = res.data as Partial<Translation> | null
      if (typeof body?.text !== 'string' || typeof body.targetLang !== 'string') {
        setError(t('translate.error', undefined, { defaultValue: 'The translation failed.' }))
        return
      }
      setTranslation({
        text: body.text,
        targetLang: body.targetLang,
        detectedSourceLang: body.detectedSourceLang ?? null,
      })
      setShowTranslation(true)
    } catch (err) {
      if (ticket !== requestSeq.current) return
      setError(
        serverErrorMessage(err) ??
          t('translate.error', undefined, { defaultValue: 'The translation failed.' }),
      )
    } finally {
      if (ticket === requestSeq.current) setLoading(false)
    }
  }

  // Text already written in the reader's language comes back unchanged: say so instead of
  // presenting it as a translation.
  const sameLanguage =
    !!translation?.detectedSourceLang &&
    translation.detectedSourceLang.split('-')[0].toUpperCase() ===
      locale.split(/[-_]/)[0].toUpperCase()

  return (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), className)}>
      {showTranslation && translation ? (
        <p lang={translation.targetLang.toLowerCase()} className={cm.whiteSpace('pre-wrap')}>
          {translation.text}
        </p>
      ) : (
        (children ?? <p className={cm.whiteSpace('pre-wrap')}>{text}</p>)
      )}
      <div className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
        <button
          type="button"
          data-mol-id="see-translation"
          onClick={() => void toggle()}
          disabled={loading}
          className={cm.button({ variant: 'link', size: 'sm' })}
        >
          {loading
            ? t('translate.translating', undefined, { defaultValue: 'Translating…' })
            : showTranslation
              ? t('translate.seeOriginal', undefined, { defaultValue: 'See original' })
              : t('translate.seeTranslation', undefined, { defaultValue: 'See translation' })}
        </button>
        {showTranslation && sameLanguage ? (
          <span className={cm.cn(cm.textMuted, cm.textSize('xs'))}>
            {t('translate.alreadyInLanguage', undefined, {
              defaultValue: 'This is already in your language.',
            })}
          </span>
        ) : null}
        {error ? (
          <span role="alert" className={cm.cn(cm.textError, cm.textSize('xs'))}>
            {error}
          </span>
        ) : null}
      </div>
    </div>
  )
}

export default SeeTranslation
