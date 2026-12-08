/** Loaded form fields use the bonded form controller: edit setters mark dirty; fill setters preserve edits. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'

import { error as logError } from '@molecule/app-logger'
import { useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import type { DocumentRow } from '../lib/types.js'

const AUTOSAVE_DEBOUNCE_MS = 800

/**
 * Focus mode — distraction-free writing surface.
 *
 * Same data model as the Editor (loads + autosaves the same row), but
 * strips chrome to a single textarea + word-count footer that fades on
 * idle. Body changes flow back to /api/documents/:id (PATCH).
 */
export function FocusMode() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()
  const docId = id ?? ''

  const [doc, setDoc] = useState<DocumentRow | null>(null)
  const [body, setBody, fillBody] = useForm({
    defaultValues: { body: '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify([id]),
  }).asState('body')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [chromeVisible, setChromeVisible] = useState(true)
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!docId) return
    let cancelled = false
    setLoading(true)
    http
      .get<DocumentRow>(`/documents/${docId}`)
      .then((res) => {
        if (cancelled) return
        const row = res.data
        if (!row) {
          setError(t('focus.notFound', {}, { defaultValue: 'Document not found.' }))
        } else {
          setDoc(row)
          fillBody(row.body_md ?? '')
          setError(null)
        }
      })
      .catch(() => {
        if (cancelled) return
        setError(t('focus.loadError', {}, { defaultValue: 'Could not load document.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [docId, http, t, fillBody])

  const persist = useCallback(
    async (next: string) => {
      if (!doc) return
      setSaveState('saving')
      try {
        const res = await http.patch<DocumentRow>(`/documents/${doc.id}`, { body_md: next })
        if (res.data) setDoc(res.data)
        setSaveState('saved')
      } catch (error) {
        logError('focus.persist', error)
        setSaveState('error')
      }
    },
    [doc, http],
  )

  useEffect(() => {
    if (!doc) return
    if (body === doc.body_md) return
    const handle = window.setTimeout(() => {
      void persist(body)
    }, AUTOSAVE_DEBOUNCE_MS)
    return () => window.clearTimeout(handle)
  }, [body, doc, persist])

  useEffect(() => {
    const reveal = () => {
      setChromeVisible(true)
      if (hideTimer.current) clearTimeout(hideTimer.current)
      hideTimer.current = setTimeout(() => setChromeVisible(false), 3000)
    }
    reveal()
    window.addEventListener('mousemove', reveal)
    window.addEventListener('keydown', reveal)
    return () => {
      window.removeEventListener('mousemove', reveal)
      window.removeEventListener('keydown', reveal)
      if (hideTimer.current) clearTimeout(hideTimer.current)
    }
  }, [])

  const wordCount = useMemo(() => body.trim().split(/\s+/).filter(Boolean).length, [body])

  if (loading) {
    return (
      <div
        className={cm.cn(
          cm.sp('p', 12),
          cm.textAlign('center'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
      </div>
    )
  }

  if (error || !doc) {
    return (
      <div className={cm.cn(cm.sp('p', 12), cm.textAlign('center'))}>
        <p className={cm.cn(cm.textColor('on-surface'), cm.sp('mb', 4))}>{error}</p>
        <Link to="/library" className={cm.cn(cm.textColor('primary'), cm.fontWeight('bold'))}>
          {t('focus.backToLibrary', {}, { defaultValue: 'Back to library' })}
        </Link>
      </div>
    )
  }

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.w('full'),
        cm.display('flex'),
        cm.flexDirection('col'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.position('relative'),
      )}
    >
      <header
        className={cm.cn(
          cm.position('fixed'),
          cm.offset('top', 0),
          cm.offset('left', 0),
          cm.offset('right', 0),
          cm.zIndex(10),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.justifyContent('between'),
          cm.sp('px', 6),
          cm.sp('py', 3),
          cm.bgColor('background', 80),
          cm.backdropBlur(),
          cm.transition('opacity'),
          chromeVisible ? cm.opacity(100) : cm.cn(cm.opacity(0), cm.pointerEvents('none')),
        )}
      >
        <Link
          to={`/editor/${doc.id}`}
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.textSize({ px: 11 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.32 }),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('primary'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
            arrow_back
          </span>
          {t('focus.exit', {}, { defaultValue: 'Exit focus mode' })}
        </Link>
        <div
          data-testid="focus-save-state"
          className={cm.cn(
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.textSize({ px: 11 }),
            cm.fontWeight('bold'),
            saveState === 'error'
              ? cm.textColor('error')
              : saveState === 'saving'
                ? cm.textColor('on-surface-variant')
                : saveState === 'saved'
                  ? cm.textColor('success')
                  : cm.textColor('on-surface-variant', 70),
          )}
        >
          <span
            className={cm.cn(
              cm.w(1.5),
              cm.h(1.5),
              cm.cornerRadius('full'),
              saveState === 'error'
                ? cm.bgColor('error')
                : saveState === 'saving'
                  ? cm.cn(cm.bgColor('on-surface-variant', 40), cm.animation('pulse'))
                  : saveState === 'saved'
                    ? cm.bgColor('emerald-500')
                    : cm.bgColor('on-surface-variant', 40),
            )}
            aria-hidden="true"
          />
          {saveState === 'saving'
            ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
            : saveState === 'error'
              ? t('focus.saveError', {}, { defaultValue: 'Save failed' })
              : saveState === 'saved'
                ? t('common.saved', {}, { defaultValue: 'Saved' })
                : t('focus.autosaveOn', {}, { defaultValue: 'Autosave on' })}
        </div>
      </header>

      <main
        className={cm.cn(
          cm.flexFactor(1),
          cm.display('flex'),
          cm.alignItems('stretch'),
          cm.w('full'),
          cm.maxW({ px: 680 }),
          cm.sp('mx', 'auto'),
          cm.sp('px', 6),
          cm.sp('pt', 24),
          cm.sp('pb', 32),
        )}
      >
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          data-testid="focus-body"
          placeholder={t(
            'focus.bodyPlaceholder',
            {},
            { defaultValue: 'A line at a time. Nobody else is here.' },
          )}
          className={cm.cn(
            cm.w('full'),
            cm.bgColor('transparent'),
            cm.textColor('on-surface'),
            cm.textSize({ px: 20 }),
            cm.resize('none'),
            cm.when({ on: 'focus' }).outline('none'),
            cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 40),
          )}
          style={{
            fontFamily:
              'Charter, Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
            lineHeight: 1.9,
            minHeight: '60vh',
          }}
        />
      </main>

      <footer
        className={cm.cn(
          cm.position('fixed'),
          cm.offset('bottom', 0),
          cm.offset('left', 0),
          cm.offset('right', 0),
          cm.zIndex(10),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.justifyContent('center'),
          cm.sp('px', 6),
          cm.sp('py', 3),
          cm.transition('opacity'),
          chromeVisible ? cm.opacity(100) : cm.opacity(30),
        )}
      >
        <span
          className={cm.cn(
            cm.textSize({ px: 11 }),
            cm.fontWeight('bold'),
            cm.tabularNumbers,
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.32 }),
            cm.textColor('on-surface-variant'),
          )}
          data-testid="focus-word-count"
        >
          {t('common.countWords', { count: wordCount }, { defaultValue: '{{count}} words' })}
        </span>
      </footer>
    </div>
  )
}

export default FocusMode
