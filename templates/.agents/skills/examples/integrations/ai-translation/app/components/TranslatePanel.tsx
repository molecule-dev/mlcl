import { type FormEvent, type ReactElement, useEffect, useId, useRef, useState } from 'react'

import { serverErrorMessage } from '@molecule/app-http'
import { useHttpClient, useLocale, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

const cm = getClassMap()

/** A language as `GET /api/translate/languages` returns it, in the provider's own code. */
interface Language {
  language: string
  name: string
  supportsFormality?: boolean
}

interface Languages {
  source: Language[]
  target: Language[]
}

/** `POST /api/translate`'s answer. */
interface Translation {
  text: string
  targetLang: string
  detectedSourceLang: string | null
  billedCharacters: number
  cachedParagraphs: number
}

type Formality = 'default' | 'more' | 'less'

const MAX_CHARACTERS = 20_000

function isLanguage(value: unknown): value is Language {
  const item = value as Partial<Language> | null
  return typeof item?.language === 'string' && typeof item.name === 'string'
}

function readLanguages(body: unknown): Languages | null {
  const lists = body as Partial<Record<keyof Languages, unknown>> | null
  if (!Array.isArray(lists?.source) || !Array.isArray(lists?.target)) return null
  if (!lists.source.every(isLanguage) || !lists.target.every(isLanguage)) return null
  return { source: lists.source, target: lists.target }
}

function readTranslation(body: unknown): Translation | null {
  const result = body as Partial<Translation> | null
  return typeof result?.text === 'string' && typeof result.targetLang === 'string'
    ? (result as Translation)
    : null
}

/**
 * The target that matches the reader's app locale: exact (`pt-BR` → `PT-BR`), then the bare
 * language, then its first regional variant (`en` → `EN-GB` or `EN-US`). The server resolves codes
 * the same way, so this only picks a sensible default for the picker.
 */
function defaultTarget(locale: string, targets: Language[]): string {
  const wanted = locale.replace('_', '-').toUpperCase()
  const base = wanted.split('-')[0]
  const match =
    targets.find((l) => l.language.toUpperCase() === wanted) ??
    targets.find((l) => l.language.toUpperCase() === base) ??
    targets.find((l) => l.language.toUpperCase().startsWith(`${base}-`))
  return match?.language ?? targets[0]?.language ?? ''
}

/**
 * Translate any text or plain-text document into another language. Pickers are filled from the
 * provider's own language lists (`GET /api/translate/languages`); the translation itself runs on
 * the server (`POST /api/translate`), so the provider key never reaches the browser.
 */
export function TranslatePanel({ className }: { className?: string }): ReactElement {
  const { t } = useTranslation()
  const locale = useLocale()
  const http = useHttpClient()
  const ids = useId()

  const [languages, setLanguages] = useState<Languages | null>(null)
  const [languagesFailed, setLanguagesFailed] = useState(false)
  const [text, setText] = useState('')
  const [sourceLang, setSourceLang] = useState('')
  const [targetLang, setTargetLang] = useState('')
  const [formality, setFormality] = useState<Formality>('default')
  const [result, setResult] = useState<Translation | null>(null)
  const [translating, setTranslating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Only the newest request may write the result: editing and re-submitting while a slow
  // translation is in flight must not let the older answer land last.
  const requestSeq = useRef(0)

  useEffect(() => {
    let cancelled = false
    const load = async (): Promise<void> => {
      try {
        const res = await http.get('/api/translate/languages')
        if (cancelled) return
        const lists = readLanguages(res.data)
        if (!lists) {
          setLanguagesFailed(true)
          return
        }
        setLanguages(lists)
        setTargetLang((current) => current || defaultTarget(locale, lists.target))
      } catch (_error) {
        if (!cancelled) setLanguagesFailed(true)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [http, locale])

  const target = languages?.target.find((l) => l.language === targetLang)
  const detectedName = result?.detectedSourceLang
    ? (languages?.source.find(
        (l) => l.language.toUpperCase() === result.detectedSourceLang?.toUpperCase(),
      )?.name ?? result.detectedSourceLang)
    : null

  async function translate(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (!text.trim() || !targetLang) return
    const ticket = ++requestSeq.current
    setTranslating(true)
    setError(null)
    try {
      const res = await http.post('/api/translate', {
        text,
        targetLang,
        ...(sourceLang ? { sourceLang } : {}),
        ...(target?.supportsFormality && formality !== 'default' ? { formality } : {}),
      })
      if (ticket !== requestSeq.current) return
      const translation = readTranslation(res.data)
      if (translation) setResult(translation)
      else setError(t('translate.error', undefined, { defaultValue: 'The translation failed.' }))
    } catch (err) {
      if (ticket !== requestSeq.current) return
      // The server's translated message covers the rate limit, the quota and an unsupported pair.
      setError(
        serverErrorMessage(err) ??
          t('translate.error', undefined, { defaultValue: 'The translation failed.' }),
      )
    } finally {
      if (ticket === requestSeq.current) setTranslating(false)
    }
  }

  if (languagesFailed) {
    return (
      <div role="alert" className={cm.cn(cm.alert({ variant: 'error' }), className)}>
        {t('translate.unavailable', undefined, {
          defaultValue: 'Translation is unavailable right now. Try again later.',
        })}
      </div>
    )
  }

  return (
    <form
      onSubmit={(event) => void translate(event)}
      className={cm.cn(
        cm.card({}),
        cm.cardContent,
        cm.flex({ direction: 'col', gap: 'md' }),
        className,
      )}
    >
      <div className={cm.formField}>
        <label htmlFor={`${ids}-text`} className={cm.label({ required: true })}>
          {t('translate.textLabel', undefined, { defaultValue: 'Text to translate' })}
        </label>
        <textarea
          id={`${ids}-text`}
          data-mol-id="translate-input"
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={MAX_CHARACTERS}
          rows={8}
          className={cm.textarea({})}
        />
        <p className={cm.formHint}>
          {t(
            'translate.characterCount',
            { count: text.length, max: MAX_CHARACTERS },
            { defaultValue: '{{count}} / {{max}} characters' },
          )}
        </p>
      </div>

      <div className={cm.grid({ cols: 3, gap: 'md', responsive: true })}>
        <div className={cm.formField}>
          <label htmlFor={`${ids}-source`} className={cm.label({})}>
            {t('translate.sourceLabel', undefined, { defaultValue: 'From' })}
          </label>
          <select
            id={`${ids}-source`}
            value={sourceLang}
            onChange={(event) => setSourceLang(event.target.value)}
            disabled={!languages}
            className={cm.select({})}
          >
            <option value="">
              {t('translate.detect', undefined, { defaultValue: 'Detect automatically' })}
            </option>
            {languages?.source.map((l) => (
              <option key={l.language} value={l.language}>
                {l.name}
              </option>
            ))}
          </select>
        </div>
        <div className={cm.formField}>
          <label htmlFor={`${ids}-target`} className={cm.label({ required: true })}>
            {t('translate.targetLabel', undefined, { defaultValue: 'To' })}
          </label>
          <select
            id={`${ids}-target`}
            data-mol-id="translate-target"
            value={targetLang}
            onChange={(event) => setTargetLang(event.target.value)}
            disabled={!languages}
            className={cm.select({})}
          >
            {languages?.target.map((l) => (
              <option key={l.language} value={l.language}>
                {l.name}
              </option>
            ))}
          </select>
        </div>
        {target?.supportsFormality ? (
          <div className={cm.formField}>
            <label htmlFor={`${ids}-formality`} className={cm.label({})}>
              {t('translate.formalityLabel', undefined, { defaultValue: 'Tone' })}
            </label>
            <select
              id={`${ids}-formality`}
              value={formality}
              onChange={(event) => setFormality(event.target.value as Formality)}
              className={cm.select({})}
            >
              <option value="default">
                {t('translate.formality.default', undefined, { defaultValue: 'Default' })}
              </option>
              <option value="more">
                {t('translate.formality.more', undefined, { defaultValue: 'Formal' })}
              </option>
              <option value="less">
                {t('translate.formality.less', undefined, { defaultValue: 'Informal' })}
              </option>
            </select>
          </div>
        ) : null}
      </div>

      <div>
        <button
          type="submit"
          data-mol-id="translate-submit"
          disabled={translating || !languages || !text.trim() || !targetLang}
          className={cm.button({ variant: 'solid' })}
        >
          {translating
            ? t('translate.translating', undefined, { defaultValue: 'Translating…' })
            : t('translate.submit', undefined, { defaultValue: 'Translate' })}
        </button>
      </div>

      {error ? (
        <div role="alert" className={cm.alert({ variant: 'error' })}>
          {error}
        </div>
      ) : null}

      {result ? (
        <section
          data-mol-id="translate-result"
          className={cm.cn(cm.card({ variant: 'outline' }), cm.cardContent)}
        >
          {detectedName ? (
            <p className={cm.cn(cm.textMuted, cm.textSize('sm'))}>
              {t(
                'translate.detected',
                { language: detectedName },
                { defaultValue: 'Translated from {{language}}' },
              )}
            </p>
          ) : null}
          <p lang={result.targetLang.toLowerCase()} className={cm.whiteSpace('pre-wrap')}>
            {result.text}
          </p>
        </section>
      ) : null}
    </form>
  )
}

export default TranslatePanel
