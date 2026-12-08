import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { PresentationBuilderLayout } from '../components/PresentationBuilderLayout.js'
import { slideTransitionAnimation } from '../lib/transitions.js'

interface Presentation {
  id: string
  title: string
  description: string | null
  slide_count: number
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
  position: number
  /** Enter animation set per-slide in the Editor (fade / slide / zoom / flip / none). */
  transition?: string | null
}

const PALETTE = ['#a78bfa', '#ec4899', '#06b6d4', '#f59e0b', '#7c3aed', '#10b981']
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
  } catch (_error) {
    // invalid JSON is expected; fall through to return {}
  }
  return {}
}

function fmtSeconds(total: number): string {
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function Present() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const http = useHttpClient()

  const [deck, setDeck] = useState<Presentation | null>(null)
  const [slides, setSlides] = useState<Slide[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const containerRef = useRef<HTMLDivElement | null>(null)

  const reload = useCallback(async () => {
    if (!id) return
    setLoading(true)
    setError(null)
    try {
      const [pRes, sRes] = await Promise.all([
        http.get<Presentation>(`/presentations/${id}`),
        http.get<Slide[]>(`/slides?presentationId=${id}`),
      ])
      setDeck(pRes.data)
      setSlides(sRes.data)
      setActiveIndex(0)
      if (sRes.data.length > 0) {
        track({
          name: 'presentation.presented',
          properties: { deckId: id, slideCount: sRes.data.length },
        })
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load deck')
    } finally {
      setLoading(false)
    }
  }, [http, id])

  useEffect(() => {
    void reload()
  }, [reload])

  useEffect(() => {
    const interval = window.setInterval(() => setElapsed((e) => e + 1), 1000)
    return () => window.clearInterval(interval)
  }, [])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') {
        setActiveIndex((i) => Math.min(slides.length - 1, i + 1))
      } else if (e.key === 'ArrowLeft') {
        setActiveIndex((i) => Math.max(0, i - 1))
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [slides.length])

  useEffect(() => {
    const handler = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', handler)
    return () => document.removeEventListener('fullscreenchange', handler)
  }, [])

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

  const requestFullscreen = useCallback(async () => {
    const el = containerRef.current
    if (!el) return
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen()
      } else {
        await el.requestFullscreen()
      }
    } catch (_error) {
      // fullscreen request denied by the browser — no-op, presentation continues in windowed mode
    }
  }, [])

  if (loading) {
    return (
      <PresentationBuilderLayout variant="fullscreen">
        <div
          data-testid="present-loading"
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.h('screen'),
            cm.textColor('white', 70),
          )}
        >
          {t('present.loading', {}, { defaultValue: 'Loading deck…' })}
        </div>
      </PresentationBuilderLayout>
    )
  }

  if (!deck) {
    return (
      <PresentationBuilderLayout variant="fullscreen">
        <div
          data-testid="present-not-found"
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
            cm.h('screen'),
            cm.textColor('white', 70),
            cm.gap(3),
          )}
        >
          <span>{t('present.notFound', {}, { defaultValue: 'Deck not found.' })}</span>
          <Link
            to="/decks"
            className={cm.cn(
              cm.textColor('primary'),
              cm.fontWeight('bold'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('present.backToDecks', {}, { defaultValue: 'Back to decks' })}
          </Link>
        </div>
      </PresentationBuilderLayout>
    )
  }

  const active = slides[activeIndex]
  const next = slides[activeIndex + 1]

  return (
    <PresentationBuilderLayout variant="fullscreen">
      <div
        ref={containerRef}
        data-testid="present-container"
        className={cm.cn(cm.flex({ direction: 'col' }), cm.minH('screen'), cm.textColor('white'))}
        style={{ backgroundColor: 'var(--color-slide-canvas-deep)' }}
      >
        <header
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
            cm.sp('px', 4),
            cm.when({ from: 'md' }).sp('px', 8),
            cm.when({ from: 'md' }).sp('py', 5),
            cm.sp('py', 3),
            cm.flexWrap('wrap'),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('surface', undefined, 10),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
            <Link
              to={`/decks/${deck.id}/edit`}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 70),
                cm.when({ on: 'hover' }).textColor('white'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>arrow_back</span>
              {t('present.exit', {}, { defaultValue: 'Exit presenter' })}
            </Link>
            <span className={cm.cn(cm.h(5), cm.w('px'), cm.bgColor('surface', 20))}></span>
            <span
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 70),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>co_present</span>
              {t('present.eyebrow', { title: deck.title }, { defaultValue: deck.title })}
            </span>
          </div>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
            <span
              data-testid="elapsed-timer"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.roundedFull,
                cm.fontWeight('bold'),
                cm.textSize('lg'),
                cm.when({ from: 'md' }).textSize('2xl'),
                cm.tabularNumbers,
                cm.letterSpacing('tighter'),
                cm.textColor('white'),
                cm.flexShrink(0),
              )}
              style={{ backgroundColor: 'var(--mol-color-success)' }}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>schedule</span>
              {fmtSeconds(elapsed)}
            </span>
            <button
              type="button"
              data-testid="fullscreen-btn"
              onClick={() => void requestFullscreen()}
              aria-pressed={isFullscreen}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 80),
                cm.when({ on: 'hover' }).bgColor('surface', 10),
                cm.cornerRadius('lg'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>fit_screen</span>
              {isFullscreen
                ? t('present.exitFullscreen', {}, { defaultValue: 'Exit fullscreen' })
                : t('present.fullscreen', {}, { defaultValue: 'Fullscreen' })}
            </button>
          </div>
        </header>

        {error && (
          <div
            role="alert"
            className={cm.cn(
              cm.sp('p', 3),
              cm.bgColor('error', 30),
              cm.textColor('white'),
              cm.textSize('sm'),
            )}
          >
            {error}
          </div>
        )}

        {slides.length === 0 ? (
          <div
            data-testid="present-empty"
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
              cm.flex1,
              cm.stack(3),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize({ px: 40 }),
                cm.textColor('white', 60),
              )}
            >
              slideshow
            </span>
            <span>{t('present.empty', {}, { defaultValue: 'No slides to present yet.' })}</span>
            <Link
              to={`/decks/${deck.id}/edit`}
              className={cm.cn(
                cm.textColor('primary'),
                cm.fontWeight('bold'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('present.addSlides', {}, { defaultValue: 'Add slides' })}
            </Link>
          </div>
        ) : (
          <>
            <div className={cm.cn(cm.grid({ cols: 12, gap: 'md' }), cm.flex1, cm.sp('p', 8))}>
              <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(8), cm.columnSpan(12))}>
                <div
                  data-testid="present-slide"
                  className={cm.cn(
                    cm.position('relative'),
                    cm.w('full'),
                    cm.cornerRadius('2xl'),
                    cm.overflow('hidden'),
                    cm.shadow('2xl'),
                  )}
                  style={{ aspectRatio: '16 / 9', backgroundColor: 'var(--color-slide-canvas)' }}
                >
                  <div
                    key={activeIndex}
                    className={cm.cn(
                      cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
                      cm.h('full'),
                      cm.sp('p', 16),
                      cm.stack(4),
                      cm.textAlign('center'),
                    )}
                    style={{ animation: slideTransitionAnimation(active?.transition) }}
                  >
                    <span
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('white', 60),
                      )}
                    >
                      {t(
                        'present.brandLine',
                        { app: APP_NAME, year: new Date().getFullYear() },
                        { defaultValue: '{{app}} / {{year}}' },
                      )}
                    </span>
                    <h2
                      className={cm.cn(
                        cm.textSize('6xl'),
                        cm.when({ from: 'md' }).textSize('7xl'),
                        cm.fontWeight('extrabold'),
                        cm.letterSpacing('tighter'),
                        cm.lineHeight({ ratio: 0.95 }),
                      )}
                      style={{ color: themeAccent }}
                      data-testid="present-slide-title"
                    >
                      {parseContent(active!.content).title ??
                        t(
                          'editor.slideNumber',
                          { number: active!.position + 1 },
                          { defaultValue: 'Slide {{number}}' },
                        )}
                    </h2>
                    {parseContent(active!.content).body && (
                      <span
                        className={cm.cn(
                          cm.textSize('xl'),
                          cm.fontWeight('medium'),
                          cm.textColor('white', 85),
                        )}
                      >
                        {parseContent(active!.content).body}
                      </span>
                    )}
                  </div>
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.position('absolute'),
                      cm.offset('bottom', 5),
                      cm.offset('right', 5),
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
                    {String(activeIndex + 1).padStart(2, '0')} /{' '}
                    {String(slides.length).padStart(2, '0')}
                  </span>
                </div>
              </div>

              <div
                className={cm.cn(
                  cm.when({ from: 'lg' }).columnSpan(4),
                  cm.columnSpan(12),
                  cm.flex({ direction: 'col' }),
                  cm.stack(4),
                )}
              >
                {next && (
                  <div className={cm.cn(cm.stack(2))}>
                    <span
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('white', 60),
                      )}
                    >
                      {t('status.upNext', {}, { defaultValue: 'Up next' })}
                    </span>
                    <div
                      className={cm.cn(
                        cm.position('relative'),
                        cm.w('full'),
                        cm.cornerRadius('xl'),
                        cm.overflow('hidden'),
                      )}
                      style={{
                        aspectRatio: '16 / 9',
                        backgroundColor: 'var(--color-slide-canvas)',
                      }}
                    >
                      <div
                        className={cm.cn(
                          cm.flex({ direction: 'col', justify: 'center' }),
                          cm.h('full'),
                          cm.sp('p', 5),
                          cm.stack(2),
                          cm.textColor('white'),
                          cm.opacity(80),
                        )}
                      >
                        <h3
                          className={cm.cn(
                            cm.textSize('lg'),
                            cm.fontWeight('bold'),
                            cm.letterSpacing('tight'),
                          )}
                          style={{ color: themeAccent }}
                        >
                          {parseContent(next.content).title ??
                            t(
                              'editor.slideNumber',
                              { number: next.position + 1 },
                              { defaultValue: 'Slide {{number}}' },
                            )}
                        </h3>
                      </div>
                    </div>
                  </div>
                )}

                <div className={cm.cn(cm.stack(2), cm.flex1)}>
                  <span
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('white', 60),
                    )}
                  >
                    {t('present.notes', {}, { defaultValue: 'Speaker notes' })}
                  </span>
                  <div
                    data-testid="present-notes"
                    className={cm.cn(
                      cm.sp('p', 5),
                      cm.stack(3),
                      cm.cornerRadius('xl'),
                      cm.bgColor('surface', 5),
                      cm.borderWidth(),
                      cm.borderColor('surface', undefined, 10),
                      cm.flexFactor(1),
                    )}
                  >
                    <p
                      className={cm.cn(
                        cm.textSize('lg'),
                        cm.fontWeight('medium'),
                        cm.textColor('white', 95),
                        cm.lineHeight('relaxed'),
                      )}
                    >
                      {active!.speaker_notes ||
                        t('present.notes.empty', {}, { defaultValue: 'No notes for this slide.' })}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <footer
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                cm.sp('px', 4),
                cm.when({ from: 'md' }).sp('px', 8),
                cm.when({ from: 'md' }).sp('py', 5),
                cm.sp('py', 3),
                cm.flexWrap('wrap'),
                cm.borderWidth(undefined, 'top'),
                cm.borderColor('surface', undefined, 10),
              )}
            >
              <div
                className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.overflow('auto', 'x'))}
              >
                {slides.map((s, i) => {
                  const isActive = i === activeIndex
                  return (
                    <button
                      key={s.id}
                      type="button"
                      data-testid={`present-rail-${i}`}
                      onClick={() => setActiveIndex(i)}
                      className={cm.cn(
                        cm.flex({ direction: 'col', align: 'start' }),
                        cm.sp('px', 3),
                        cm.sp('py', 2),
                        cm.stack(1),
                        cm.cornerRadius('lg'),
                        cm.textAlign('left'),
                        cm.minW({ px: 160 }),
                        isActive
                          ? cm.cn(cm.bgColor('surface'), cm.textColor('foreground'))
                          : cm.cn(
                              cm.bgColor('surface', 5),
                              cm.textColor('white', 80),
                              cm.when({ on: 'hover' }).bgColor('surface', 10),
                            ),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.fontWeight('bold'),
                          cm.textSize({ px: 10 }),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                        )}
                      >
                        {String(i + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('bold'),
                          cm.textTruncate,
                          cm.w({ px: 140 }),
                        )}
                      >
                        {parseContent(s.content).title ??
                          t(
                            'editor.slideNumber',
                            { number: s.position + 1 },
                            { defaultValue: 'Slide {{number}}' },
                          )}
                      </span>
                    </button>
                  )
                })}
              </div>
              <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexShrink(0))}>
                <button
                  type="button"
                  data-testid="prev-slide"
                  onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(11),
                    cm.h(11),
                    cm.roundedFull,
                    cm.bgColor('surface', 10),
                    cm.when({ on: 'hover' }).bgColor('surface', 20),
                  )}
                  aria-label={t('present.prev', {}, { defaultValue: 'Previous slide' })!}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 24 }))}>
                    arrow_back
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="next-slide"
                  onClick={() => setActiveIndex((i) => Math.min(slides.length - 1, i + 1))}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(14),
                    cm.h(14),
                    cm.roundedFull,
                    cm.bgColor('surface'),
                    cm.textColor('foreground'),
                    cm.shadow('lg'),
                    cm.when({ on: 'hover' }).scale({ ratio: 1.05 }),
                    cm.transition('transform'),
                  )}
                  aria-label={t('present.next', {}, { defaultValue: 'Next slide' })!}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 28 }))}
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    play_arrow
                  </span>
                </button>
              </div>
            </footer>
          </>
        )}
      </div>
    </PresentationBuilderLayout>
  )
}

export default Present
