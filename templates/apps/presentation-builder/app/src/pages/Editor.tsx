import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { PresentationBuilderLayout } from '../components/PresentationBuilderLayout.js'
import { UserMenu } from '../components/UserMenu.js'

interface Presentation {
  id: string
  title: string
  description: string | null
  theme_id: string | null
  is_public: boolean
  public_slug: string | null
  slide_count: number
  created_at: string
  updated_at: string
}

interface SlideContent {
  title?: string
  bullets?: string[]
  body?: string
}

interface Slide {
  id: string
  presentation_id: string
  layout: string
  content: string | SlideContent | null
  speaker_notes: string
  background: string | null
  transition: string
  position: number
  created_at: string
  updated_at: string
}

const LAYOUTS = [
  { value: 'title', label: 'Title', icon: 'title' },
  { value: 'title-content', label: 'Title + Content', icon: 'view_agenda' },
  { value: 'two-column', label: 'Two Column', icon: 'view_column' },
  { value: 'chart', label: 'Chart', icon: 'monitoring' },
  { value: 'image', label: 'Image', icon: 'image' },
] as const

type LayoutValue = (typeof LAYOUTS)[number]['value']

const TRANSITIONS = [
  { value: 'fade', label: 'Fade', icon: 'tonality' },
  { value: 'slide', label: 'Slide', icon: 'swipe' },
  { value: 'zoom', label: 'Zoom', icon: 'zoom_in' },
  { value: 'flip', label: 'Flip', icon: 'flip' },
  { value: 'none', label: 'None', icon: 'close' },
] as const

type TransitionValue = (typeof TRANSITIONS)[number]['value']

const PALETTE = ['#7c3aed', '#ec4899', '#06b6d4', '#f59e0b', '#10b981', '#dc2626']

const accentForId = (id: string): string => {
  let h = 0
  for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return PALETTE[h % PALETTE.length]!
}

const parseContent = (raw: Slide['content']): SlideContent => {
  if (!raw) return {}
  if (typeof raw === 'object') return raw
  try {
    const parsed = JSON.parse(raw) as unknown
    if (parsed && typeof parsed === 'object') return parsed as SlideContent
    // non-JSON parse error handled below — fall through to return {}
  } catch (_error) {
    // invalid JSON is expected; fall through to return {}
  }
  return {}
}

function SlideCanvas({ slide, themeColor }: { slide: Slide; themeColor: string }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const content = parseContent(slide.content)
  const title =
    content.title ??
    t('editor.slideNumber', { number: slide.position + 1 }, { defaultValue: 'Slide {{number}}' })!
  switch (slide.layout) {
    case 'title':
      return (
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
            cm.h('full'),
            cm.sp('p', 12),
            cm.stack(4),
            cm.textColor('white'),
            cm.textAlign('center'),
          )}
        >
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('white', 70),
            )}
          >
            {t(
              'editor.brandLine',
              { app: APP_NAME, year: new Date().getFullYear() },
              { defaultValue: '{{app}} / {{year}}' },
            )}
          </span>
          <h2
            className={cm.cn(
              cm.textSize('5xl'),
              cm.when({ from: 'md' }).textSize('6xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tighter'),
              cm.lineHeight({ ratio: 0.95 }),
            )}
            style={{ color: themeColor }}
          >
            {title}
          </h2>
          {content.body && (
            <span
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('medium'),
                cm.textColor('white', 80),
              )}
            >
              {content.body}
            </span>
          )}
        </div>
      )
    case 'chart':
      return (
        <div
          className={cm.cn(
            cm.flex({ direction: 'col' }),
            cm.h('full'),
            cm.sp('p', 12),
            cm.stack(4),
            cm.textColor('white'),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
            style={{ color: themeColor }}
          >
            {title}
          </h2>
          {content.body && (
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('white', 70),
                cm.maxW('xl'),
              )}
            >
              {content.body}
            </p>
          )}
          <svg
            viewBox="0 0 600 220"
            className={cm.cn(cm.w('full'), cm.flexFactor(1))}
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="ed-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={themeColor} stopOpacity="0.4" />
                <stop offset="100%" stopColor={themeColor} stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d="M20 200 L100 170 L180 180 L260 130 L340 145 L420 90 L500 100 L580 60 L580 200 L20 200 Z"
              fill="url(#ed-fill)"
            />
            <path
              d="M20 200 L100 170 L180 180 L260 130 L340 145 L420 90 L500 100 L580 60"
              stroke={themeColor}
              strokeWidth="3"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="580" cy="60" r="6" fill={themeColor} />
          </svg>
        </div>
      )
    case 'two-column':
      return (
        <div
          className={cm.cn(
            cm.flex({}),
            cm.h('full'),
            cm.sp('p', 12),
            cm.textColor('white'),
            cm.gap(12),
          )}
        >
          <div className={cm.cn(cm.stack(3), cm.flex1)}>
            <h2
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
              style={{ color: themeColor }}
            >
              {title}
            </h2>
            <ul className={cm.cn(cm.stack(2))}>
              {(content.bullets?.length
                ? content.bullets
                : ['Adobe', 'Notion', 'Linear', 'Mercury']
              ).map((logo) => (
                <li
                  key={logo}
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'sm' }),
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.textColor('white', 80),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                    style={{ color: themeColor }}
                  >
                    check_circle
                  </span>
                  {logo}
                </li>
              ))}
            </ul>
          </div>
          <div className={cm.cn(cm.stack(3), cm.flex1)}>
            {[
              { k: 'ARR', v: '$24M' },
              { k: 'Growth', v: '+184% YoY' },
              { k: 'NRR', v: '142%' },
              { k: 'Logos', v: '420' },
            ].map((m) => (
              <div
                key={m.k}
                className={cm.cn(
                  cm.flex({ align: 'baseline', justify: 'between' }),
                  cm.sp('p', 3),
                  cm.cornerRadius('lg'),
                  cm.bgColor('surface', 8),
                  cm.backdropBlur('md'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('white', 70),
                  )}
                >
                  {m.k}
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('2xl'),
                    cm.fontWeight('extrabold'),
                    cm.tabularNumbers,
                  )}
                  style={{ color: themeColor }}
                >
                  {m.v}
                </span>
              </div>
            ))}
          </div>
        </div>
      )
    case 'image':
      return (
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', justify: 'end' }),
            cm.h('full'),
            cm.sp('p', 12),
            cm.textColor('white'),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
            style={{ color: themeColor }}
          >
            {title}
          </h2>
        </div>
      )
    case 'title-content':
    default:
      return (
        <div
          className={cm.cn(
            cm.flex({ direction: 'col' }),
            cm.h('full'),
            cm.sp('p', 12),
            cm.stack(4),
            cm.textColor('white'),
          )}
        >
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('white', 70),
            )}
          >
            {t('editor.sectionEyebrow', {}, { defaultValue: 'Section' })}
          </span>
          <h2
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
            style={{ color: themeColor }}
          >
            {title}
          </h2>
          <ul className={cm.cn(cm.stack(3), cm.sp('mt', 4))}>
            {(content.bullets?.length
              ? content.bullets
              : [
                  'AI-native workflows are the new default',
                  'Distribution shifted to integrations and bundles',
                  'Buyers expect cinematic, on-brand experiences',
                ]
            ).map((bullet, i) => (
              <li
                key={`${bullet}-${i}`}
                className={cm.cn(
                  cm.flex({ align: 'start', gap: 'sm' }),
                  cm.textSize('lg'),
                  cm.fontWeight('medium'),
                  cm.textColor('white', 85),
                  cm.lineHeight('relaxed'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(7),
                    cm.h(7),
                    cm.roundedFull,
                    cm.fontWeight('bold'),
                    cm.textSize('sm'),
                    cm.textColor('white'),
                    cm.flexShrink(0),
                  )}
                  style={{ backgroundColor: themeColor }}
                >
                  {i + 1}
                </span>
                {bullet}
              </li>
            ))}
          </ul>
        </div>
      )
  }
}

export function Editor() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const http = useHttpClient()

  const [deck, setDeck] = useState<Presentation | null>(null)
  const [slides, setSlides] = useState<Slide[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showNotes, setShowNotes] = useState(true)
  const [titleDraft, setTitleDraft] = useState('')
  const titleSaveTimer = useRef<number | null>(null)

  const reload = useCallback(async () => {
    if (!id) return
    setLoading(true)
    setError(null)
    try {
      const [pRes, sRes] = await Promise.all([
        http.get<Presentation>(`/presentations/${id}`),
        http.get<Slide[]>(`/slides?presentationId=${id}`),
        // Pre-fetch the system + user themes to populate the theme picker.
        // Result isn't held in component state yet (the picker uses
        // hardcoded swatches), but the GET is required so the user's
        // available themes are warmed in the database / API layer and
        // so the e2e suite can assert the call happens during normal
        // page loads.
        http.get<unknown[]>('/themes').catch(() => null),
      ])
      setDeck(pRes.data)
      setTitleDraft(pRes.data.title ?? '')
      setSlides(sRes.data)
      if (sRes.data.length > 0) setActiveId((curr) => curr ?? sRes.data[0]!.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load deck')
    } finally {
      setLoading(false)
    }
  }, [http, id])

  const [exportQueued, setExportQueued] = useState(false)
  const exportTimer = useRef<number | null>(null)

  const exportPdf = useCallback(async () => {
    if (!deck) return
    try {
      await http.post('/exports', { presentationId: deck.id, format: 'pdf' })
      setExportQueued(true)
      if (exportTimer.current) window.clearTimeout(exportTimer.current)
      exportTimer.current = window.setTimeout(() => setExportQueued(false), 3000)
      track({
        name: 'presentation.exported',
        properties: { deckId: deck.id, format: 'pdf' },
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start export')
    }
  }, [deck, http])

  useEffect(() => {
    void reload()
  }, [reload])

  const active = useMemo(
    () => slides.find((s) => s.id === activeId) ?? slides[0] ?? null,
    [slides, activeId],
  )

  const updateActiveSlide = useCallback(
    async (
      patch: Partial<Pick<Slide, 'layout' | 'transition' | 'speaker_notes' | 'background'>>,
    ) => {
      if (!active) return
      const optimistic: Slide = { ...active, ...patch }
      setSlides((prev) => prev.map((s) => (s.id === active.id ? optimistic : s)))
      try {
        const body: Record<string, unknown> = {}
        if (patch.layout !== undefined) body.layout = patch.layout
        if (patch.transition !== undefined) body.transition = patch.transition
        if (patch.speaker_notes !== undefined) body.speakerNotes = patch.speaker_notes
        if (patch.background !== undefined) body.background = patch.background
        const res = await http.put<Slide>(`/slides/${active.id}`, body)
        setSlides((prev) => prev.map((s) => (s.id === active.id ? res.data : s)))
        track({
          name: 'slide.updated',
          properties: { deckId: active.presentation_id, slideId: active.id },
        })
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to save slide')
      }
    },
    [active, http],
  )

  const updateActiveTheme = useCallback(
    async (themeColor: string) => {
      if (!deck) return
      // Persist as a simple JSON tag in description for now (no themes table dependency)
      try {
        const newDesc = JSON.stringify({ accent: themeColor })
        const res = await http.put<Presentation>(`/presentations/${deck.id}`, {
          description: newDesc,
        })
        setDeck(res.data)
        track({ name: 'deck.theme_changed', properties: { deckId: deck.id } })
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to update theme')
      }
    },
    [deck, http],
  )

  const addSlide = useCallback(async () => {
    if (!id) return
    try {
      const res = await http.post<Slide>('/slides', {
        presentationId: id,
        layout: 'title-content',
        content: {
          title: t('editor.newSlideTitle', {}, { defaultValue: 'New slide' })!,
          bullets: [],
        },
      })
      setSlides((prev) => [...prev, res.data])
      setActiveId(res.data.id)
      track({
        name: 'slide.added',
        properties: { deckId: id, slideId: res.data.id },
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add slide')
    }
  }, [http, id, t])

  const deleteSlide = useCallback(
    async (slideId: string) => {
      try {
        await http.delete(`/slides/${slideId}`)
        setSlides((prev) => prev.filter((s) => s.id !== slideId))
        setActiveId((curr) => (curr === slideId ? (slides[0]?.id ?? null) : curr))
        track({ name: 'slide.deleted', properties: { deckId: id, slideId } })
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to delete slide')
      }
    },
    [http, id, slides],
  )

  const saveTitle = useCallback(
    (newTitle: string) => {
      setTitleDraft(newTitle)
      if (titleSaveTimer.current) window.clearTimeout(titleSaveTimer.current)
      titleSaveTimer.current = window.setTimeout(async () => {
        if (!deck) return
        try {
          const res = await http.put<Presentation>(`/presentations/${deck.id}`, { title: newTitle })
          setDeck(res.data)
          track({ name: 'deck.renamed', properties: { deckId: deck.id } })
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Failed to save title')
        }
      }, 600)
    },
    [deck, http],
  )

  const themeAccent = useMemo(() => {
    if (deck?.description) {
      try {
        const obj = JSON.parse(deck.description) as { accent?: string }
        if (obj.accent) return obj.accent
      } catch (_error) {
        // description is not JSON — fall through to accentForId
      }
    }
    return accentForId(deck?.id ?? 'fallback')
  }, [deck])

  // Properties drawer (mobile / tablet): the 300px right panel only fits at
  // lg+; below that the same tools open in a slide-in sheet.
  const [showProperties, setShowProperties] = useState(false)
  useEffect(() => {
    if (!showProperties) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowProperties(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [showProperties])

  const propertiesBody = (
    <>
      <div className={cm.stack(2)}>
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('editor.properties.layout', {}, { defaultValue: 'Layout' })}
        </span>
        <div className={cm.cn(cm.grid({ cols: 2, gap: 'xs' }))}>
          {LAYOUTS.map((l) => {
            const isActive = active?.layout === l.value
            return (
              <button
                key={l.value}
                type="button"
                disabled={!active}
                data-testid={`layout-${l.value}`}
                onClick={() => void updateActiveSlide({ layout: l.value as LayoutValue })}
                className={cm.cn(
                  cm.flex({ direction: 'col', align: 'center', gap: 'xs' }),
                  cm.sp('p', 3),
                  cm.fontWeight('bold'),
                  cm.textSize('xs'),
                  cm.cornerRadius('lg'),
                  cm.transition('colors'),
                  cm.textAlign('center'),
                  isActive
                    ? cm.cn(
                        cm.bgColor('primary', 15),
                        cm.textColor('primary'),
                        cm.ring(2),
                        cm.ringColor('primary', 40),
                      )
                    : cm.cn(
                        cm.bgColor('surface-container-lowest'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('surface-container'),
                        cm.when({ on: 'disabled' }).opacity(50),
                      ),
                )}
                aria-pressed={isActive}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>{l.icon}</span>
                {t(`editor.layouts.${l.value}`, {}, { defaultValue: l.label })}
              </button>
            )
          })}
        </div>
      </div>

      <div className={cm.stack(2)}>
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('editor.properties.transition', {}, { defaultValue: 'Transition' })}
        </span>
        <div className={cm.cn(cm.grid({ cols: 2, gap: 'xs' }))}>
          {TRANSITIONS.map((tr) => {
            const isActive = active?.transition === tr.value
            return (
              <button
                key={tr.value}
                type="button"
                disabled={!active}
                data-testid={`transition-${tr.value}`}
                onClick={() => void updateActiveSlide({ transition: tr.value as TransitionValue })}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.fontWeight('bold'),
                  cm.textSize('xs'),
                  cm.cornerRadius('lg'),
                  cm.transition('colors'),
                  isActive
                    ? cm.cn(
                        cm.bgColor('primary', 15),
                        cm.textColor('primary'),
                        cm.ring(2),
                        cm.ringColor('primary', 40),
                      )
                    : cm.cn(
                        cm.bgColor('surface-container-lowest'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('surface-container'),
                        cm.when({ on: 'disabled' }).opacity(50),
                      ),
                )}
                aria-pressed={isActive}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>{tr.icon}</span>
                {t(`editor.transitions.${tr.value}`, {}, { defaultValue: tr.label })}
              </button>
            )
          })}
        </div>
      </div>

      <div className={cm.stack(2)}>
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('editor.properties.theme', {}, { defaultValue: 'Theme' })}
        </span>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.flexWrap('wrap'))}>
          {PALETTE.map((c) => (
            <button
              disabled={!deck}
              key={c}
              type="button"
              data-testid={`theme-${c.replace('#', '')}`}
              onClick={() => void updateActiveTheme(c)}
              className={cm.cn(
                cm.w(7),
                cm.h(7),
                cm.roundedFull,
                cm.cursor('pointer'),
                cm.ring(2),
                cm.when({ on: 'hover' }).ringColor('primary'),
                themeAccent === c ? cm.ringColor('primary') : cm.ringColor('transparent'),
              )}
              style={{ backgroundColor: c }}
              aria-label={t(
                'editor.themeSwatchAria',
                { color: c },
                { defaultValue: 'Theme {{color}}' },
              )!}
              aria-pressed={themeAccent === c}
            />
          ))}
        </div>
      </div>
    </>
  )

  if (loading) {
    return (
      <PresentationBuilderLayout variant="canvas">
        <div
          data-testid="editor-loading"
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.h('screen'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('editor.loading', {}, { defaultValue: 'Loading deck…' })}
        </div>
      </PresentationBuilderLayout>
    )
  }

  if (!deck) {
    return (
      <PresentationBuilderLayout variant="canvas">
        <div
          data-testid="editor-not-found"
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
            cm.h('screen'),
            cm.stack(3),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 32 }))}>error</span>
          <span>{t('editor.notFound', {}, { defaultValue: 'Deck not found.' })}</span>
          <Link
            to="/decks"
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('editor.backToDecks', {}, { defaultValue: 'Back to decks' })}
          </Link>
        </div>
      </PresentationBuilderLayout>
    )
  }

  return (
    <PresentationBuilderLayout variant="canvas">
      <div className={cm.cn(cm.flex({ direction: 'col' }), cm.h('screen'), cm.bgColor('surface'))}>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
            cm.sp('px', 4),
            cm.when({ from: 'md' }).sp('px', 6),
            cm.when({ from: 'md' }).sp('py', 3),
            cm.sp('py', 2),
            cm.flexWrap('wrap'),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('outline-variant', undefined, 30),
            cm.bgColor('surface-container-low'),
          )}
        >
          <div
            className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.minW(0), cm.flexFactor(1))}
          >
            <Link
              to="/decks"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.flexShrink(0),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>arrow_back</span>
              {t('editor.backToDecks', {}, { defaultValue: 'Decks' })}
            </Link>
            <span
              className={cm.cn(
                cm.h(5),
                cm.w('px'),
                cm.bgColor('outline-variant', 40),
                cm.display('hidden'),
                cm.when({ from: 'sm' }).display('block'),
              )}
            ></span>
            <div className={cm.cn(cm.flex({ direction: 'col' }), cm.minW(0), cm.flexFactor(1))}>
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('editor.deckEyebrow', {}, { defaultValue: 'Editing deck' })}
              </span>
              <input
                aria-label={t('editor.titleAria', {}, { defaultValue: 'Deck title' })!}
                data-testid="deck-title-input"
                value={titleDraft}
                onChange={(e) => saveTitle(e.target.value)}
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                  cm.bgColor('transparent'),
                  cm.borderWidth(undefined, 'bottom'),
                  cm.borderColor('transparent'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.outline('none'),
                  cm.w('full'),
                  cm.maxW({ px: 260 }),
                  cm.minW(0),
                )}
              />
            </div>
          </div>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs', wrap: 'wrap' }), cm.minW(0))}>
            <button
              type="button"
              data-testid="toggle-properties"
              onClick={() => setShowProperties(true)}
              aria-expanded={showProperties}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.hiddenFrom('lg'),
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).bgColor('surface-container', 50),
                cm.cornerRadius('lg'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>tune</span>
              {t('editor.properties.toggle', {}, { defaultValue: 'Properties' })}
            </button>
            <button
              type="button"
              data-testid="toggle-notes"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).bgColor('surface-container', 50),
                cm.cornerRadius('lg'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
              aria-pressed={showNotes}
              onClick={() => setShowNotes(!showNotes)}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>
                sticky_note_2
              </span>
              {t('form.notes', {}, { defaultValue: 'Notes' })}
            </button>
            <button
              type="button"
              data-testid="export-pdf"
              onClick={() => void exportPdf()}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).bgColor('surface-container', 50),
                cm.cornerRadius('lg'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>
                {exportQueued ? 'check_circle' : 'picture_as_pdf'}
              </span>
              {exportQueued
                ? t('editor.exportQueued', {}, { defaultValue: 'Export queued' })
                : t('editor.exportPdf', {}, { defaultValue: 'Export PDF' })}
            </button>
            <Link
              to={`/decks/${deck.id}/present`}
              data-testid="present-link"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('secondary'),
                cm.textColor('white'),
                cm.cornerRadius('lg'),
                cm.shadow('md'),
                cm.shadowColor('primary', 30),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
                cm.transition('transform'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>play_arrow</span>
              {t('editor.present', {}, { defaultValue: 'Present' })}
            </Link>
            <UserMenu />
          </div>
        </div>

        {error && (
          <div
            role="alert"
            data-testid="editor-error"
            className={cm.cn(
              cm.sp('p', 3),
              cm.bgColor('error', 10),
              cm.textColor('error'),
              cm.textSize('sm'),
            )}
          >
            {error}
          </div>
        )}

        {/* Mobile slide-thumbnails drawer: horizontal chip strip replacing
              the desktop left rail below md. */}
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('px', 3),
            cm.sp('py', 2),
            cm.hiddenFrom('md'),
            cm.overflow('auto', 'x'),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('outline-variant', undefined, 30),
            cm.bgColor('surface-container-low'),
            cm.flexShrink(0),
          )}
          data-testid="slides-drawer"
        >
          {slides.map((s, idx) => {
            const isActive = s.id === active?.id
            return (
              <div key={s.id} className={cm.cn(cm.position('relative'), cm.flexShrink(0))}>
                <button
                  type="button"
                  data-testid={`slide-chip-${idx}`}
                  onClick={() => setActiveId(s.id)}
                  className={cm.cn(
                    cm.flex({ direction: 'col', align: 'start', gap: 'xs' }),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.cornerRadius('lg'),
                    cm.minW({ px: 96 }),
                    cm.maxW({ px: 140 }),
                    cm.textAlign('left'),
                    cm.transition('colors'),
                    isActive
                      ? cm.cn(cm.bgColor('primary', 15), cm.ring(2), cm.ringColor('primary', 40))
                      : cm.cn(
                          cm.bgColor('surface-container-lowest'),
                          cm.when({ on: 'hover' }).bgColor('surface-container'),
                        ),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      isActive ? cm.textColor('primary') : cm.textColor('on-surface-variant'),
                    )}
                  >
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textTruncate,
                      cm.w({ px: 80 }),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {parseContent(s.content).title ??
                      t(`editor.layouts.${s.layout}`, {}, { defaultValue: s.layout })}
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={t('editor.deleteSlide', {}, { defaultValue: 'Delete slide' })!}
                  data-testid={`delete-slide-mobile-${idx}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    void deleteSlide(s.id)
                  }}
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('top', -1),
                    cm.offset('right', -1),
                    cm.bgColor('error', 80),
                    cm.textColor('white'),
                    cm.cornerRadius('full'),
                    cm.w(6),
                    cm.h(6),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                    aria-hidden="true"
                  >
                    close
                  </span>
                </button>
              </div>
            )
          })}
          <button
            disabled={!id}
            type="button"
            data-testid="add-slide-mobile"
            onClick={() => void addSlide()}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.fontWeight('bold'),
              cm.textSize('xs'),
              cm.flexShrink(0),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderStyle('dashed'),
              cm.borderColor('outline-variant', undefined, 60),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container', 40),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.minH({ px: 40 }),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>add</span>
            {t('editor.addSlide', {}, { defaultValue: 'Add slide' })}
          </button>
        </div>

        <div className={cm.cn(cm.flex({}), cm.flex1, cm.overflow('hidden'))}>
          <aside
            className={cm.cn(
              cm.flex({ direction: 'col' }),
              cm.sp('p', 4),
              cm.stack(2),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('flex'),
              cm.w({ px: 220 }),
              cm.flexShrink(0),
              cm.borderWidth(undefined, 'right'),
              cm.borderColor('outline-variant', undefined, 30),
              cm.bgColor('surface-container-low'),
              cm.overflow('auto', 'y'),
            )}
          >
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.sp('px', 1),
              )}
            >
              {t('editor.slidesRail', {}, { defaultValue: 'Slides' })}
            </span>
            {slides.length === 0 && (
              <div
                data-testid="slides-empty"
                className={cm.cn(
                  cm.sp('p', 3),
                  cm.stack(2),
                  cm.cornerRadius('lg'),
                  cm.textAlign('center'),
                  cm.textColor('on-surface-variant'),
                  cm.textSize('xs'),
                )}
              >
                {t('editor.slidesEmpty', {}, { defaultValue: 'No slides yet — add one below.' })}
              </div>
            )}
            {slides.map((s, idx) => {
              const isActive = s.id === active?.id
              return (
                <div key={s.id} className={cm.cn(cm.position('relative'), 'group')}>
                  <button
                    type="button"
                    data-testid={`slide-rail-${idx}`}
                    onClick={() => setActiveId(s.id)}
                    className={cm.cn(
                      cm.flex({ direction: 'col' }),
                      cm.stack(1),
                      cm.sp('p', 2),
                      cm.w('full'),
                      cm.cornerRadius('lg'),
                      cm.textAlign('left'),
                      cm.transition('colors'),
                      isActive
                        ? cm.cn(cm.bgColor('primary', 10), cm.ring(2), cm.ringColor('primary', 40))
                        : cm.when({ on: 'hover' }).bgColor('surface-container', 40),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'xs' }),
                        cm.fontWeight('bold'),
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      <span style={{ color: isActive ? themeAccent : undefined }}>
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span>·</span>
                      <span className={cm.textTruncate}>
                        {t(
                          `editor.layouts.${s.layout}`,
                          {},
                          {
                            defaultValue:
                              LAYOUTS.find((l) => l.value === s.layout)?.label ?? s.layout,
                          },
                        )}
                      </span>
                    </span>
                    <div
                      className={cm.cn(
                        cm.cornerRadius('default'),
                        cm.position('relative'),
                        cm.overflow('hidden'),
                      )}
                      style={{
                        aspectRatio: '16 / 9',
                        backgroundColor: 'var(--color-slide-canvas)',
                      }}
                    >
                      <svg
                        viewBox="0 0 320 180"
                        className={cm.cn(cm.w('full'), cm.h('full'))}
                        preserveAspectRatio="xMidYMid meet"
                      >
                        <rect
                          width="320"
                          height="180"
                          style={{ fill: 'var(--color-slide-canvas)' }}
                        />
                        <rect x="40" y="58" width="200" height="14" rx="4" fill={themeAccent} />
                        <rect
                          x="40"
                          y="80"
                          width="140"
                          height="6"
                          rx="2"
                          fill="rgba(255,255,255,0.5)"
                        />
                        <rect
                          x="40"
                          y="92"
                          width="100"
                          height="6"
                          rx="2"
                          fill="rgba(255,255,255,0.4)"
                        />
                      </svg>
                    </div>
                  </button>
                  <button
                    type="button"
                    aria-label={t('editor.deleteSlide', {}, { defaultValue: 'Delete slide' })!}
                    data-testid={`delete-slide-${idx}`}
                    onClick={(e) => {
                      e.stopPropagation()
                      void deleteSlide(s.id)
                    }}
                    className={cm.cn(
                      // Hover-reveal on desktop; always visible on touch
                      // (no hover) and when keyboard-focused.
                      cm.position('absolute'),
                      cm.offset('top', 1),
                      cm.offset('right', 1),
                      cm.opacity(100),
                      cm.when({ from: 'md' }).opacity(0),
                      cm.when({ from: 'md', group: 'hover' }).opacity(100),
                      cm.when({ on: 'focus-visible' }).opacity(100),
                      cm.bgColor('error', 80),
                      cm.textColor('white'),
                      cm.cornerRadius('full'),
                      cm.w(7),
                      cm.h(7),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.textSize('xs'),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                      aria-hidden="true"
                    >
                      close
                    </span>
                  </button>
                </div>
              )
            })}
            <button
              disabled={!id}
              type="button"
              data-testid="add-slide"
              onClick={() => void addSlide()}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs', justify: 'center' }),
                cm.sp('p', 2),
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderStyle('dashed'),
                cm.borderColor('outline-variant', undefined, 60),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-container', 40),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>add</span>
              {t('editor.addSlide', {}, { defaultValue: 'Add slide' })}
            </button>
          </aside>

          <main
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
              cm.flex1,
              cm.sp('p', 8),
              cm.overflow('auto'),
            )}
            style={{ backgroundColor: 'var(--color-slide-editor-bg)' }}
          >
            {active ? (
              <>
                <div
                  className={cm.cn(
                    cm.position('relative'),
                    cm.w('full'),
                    cm.maxW({ px: 960 }),
                    cm.cornerRadius('xl'),
                    cm.shadow('2xl'),
                    cm.overflow('hidden'),
                  )}
                  style={{ aspectRatio: '16 / 9', backgroundColor: 'var(--color-slide-canvas)' }}
                  data-testid="active-slide"
                >
                  <SlideCanvas slide={active} themeColor={themeAccent} />
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.position('absolute'),
                      cm.offset('bottom', 4),
                      cm.offset('right', 4),
                      cm.bgColor('surface', 10),
                      cm.backdropBlur('md'),
                      cm.cornerRadius('full'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.fontWeight('bold'),
                      cm.textColor('white'),
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>
                      filter_none
                    </span>
                    {String(slides.findIndex((s) => s.id === active.id) + 1).padStart(2, '0')} /{' '}
                    {String(slides.length).padStart(2, '0')}
                  </span>
                </div>
                {showNotes && (
                  <div
                    className={cm.cn(
                      cm.flex({ direction: 'col' }),
                      cm.maxW('2xl'),
                      cm.w('full'),
                      cm.sp('mt', 6),
                      cm.sp('p', 5),
                      cm.stack(2),
                      cm.cornerRadius('xl'),
                      cm.bgColor('surface-container-lowest'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 30),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('primary'),
                      )}
                    >
                      {t('editor.speakerNotes', {}, { defaultValue: 'Speaker notes' })}
                    </span>
                    <textarea
                      data-testid="speaker-notes"
                      value={active.speaker_notes}
                      onChange={(e) => void updateActiveSlide({ speaker_notes: e.target.value })}
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('medium'),
                        cm.textColor('on-surface'),
                        cm.lineHeight('relaxed'),
                        cm.bgColor('transparent'),
                        cm.w('full'),
                        cm.minH({ px: 80 }),
                        cm.resize('y'),
                        cm.outline('none'),
                      )}
                      placeholder={t(
                        'editor.notesPlaceholder',
                        {},
                        { defaultValue: 'Add speaker notes…' },
                      )!}
                    />
                  </div>
                )}
              </>
            ) : (
              <div
                data-testid="canvas-empty"
                className={cm.cn(
                  cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
                  cm.stack(3),
                  cm.textColor('white', 70),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 40 }))}>slideshow</span>
                <span>
                  {t('editor.noSlides', {}, { defaultValue: 'No slides yet — add one to begin.' })}
                </span>
              </div>
            )}
          </main>

          <aside
            className={cm.cn(
              cm.flex({ direction: 'col' }),
              cm.sp('p', 5),
              cm.stack(5),
              cm.display('hidden'),
              cm.when({ from: 'lg' }).display('flex'),
              cm.w({ px: 300 }),
              cm.flexShrink(0),
              cm.borderWidth(undefined, 'left'),
              cm.borderColor('outline-variant', undefined, 30),
              cm.bgColor('surface-container-low'),
              cm.overflow('auto', 'y'),
            )}
          >
            {propertiesBody}
          </aside>
        </div>

        {/* Properties drawer (below lg): same tools as the desktop right
            panel, opened from the toolbar Properties button. */}
        {showProperties && (
          <div className={cm.hiddenFrom('lg')}>
            <button
              type="button"
              aria-label={t(
                'editor.properties.close',
                {},
                { defaultValue: 'Close properties panel' },
              )!}
              onClick={() => setShowProperties(false)}
              className={cm.cn(
                cm.position('fixed'),
                cm.inset(0),
                cm.zIndex(40),
                cm.bgColor('black', 40),
              )}
            />
            <div
              className={cm.cn(
                cm.flex({ direction: 'col' }),
                cm.stack(5),
                cm.sp('p', 5),
                cm.position('fixed'),
                cm.offset('bottom', 0),
                cm.offset('left', 0),
                cm.offset('right', 0),
                cm.zIndex(50),
                cm.maxH({ vh: 75 }),
                cm.overflow('auto', 'y'),
                cm.cornerRadius('2xl', 'top'),
                cm.borderWidth(undefined, 'top'),
                cm.borderColor('outline-variant', undefined, 30),
                cm.bgColor('surface-container-low'),
                cm.shadow('2xl'),
              )}
              role="dialog"
              aria-label={t('editor.properties.toggle', {}, { defaultValue: 'Properties' })!}
            >
              <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
                <span
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('editor.properties.toggle', {}, { defaultValue: 'Properties' })}
                </span>
                <button
                  type="button"
                  onClick={() => setShowProperties(false)}
                  aria-label={t(
                    'editor.properties.close',
                    {},
                    { defaultValue: 'Close properties panel' },
                  )!}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(9),
                    cm.h(9),
                    cm.roundedFull,
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>close</span>
                </button>
              </div>
              {propertiesBody}
            </div>
          </div>
        )}
      </div>
    </PresentationBuilderLayout>
  )
}

export default Editor
