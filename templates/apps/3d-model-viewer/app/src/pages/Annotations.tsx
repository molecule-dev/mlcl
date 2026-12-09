import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { copyTextWithFallback } from '@molecule/app-clipboard'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
// ConfirmButton: shared two-step destructive-action button — first click arms
// ("Confirm?"), second commits, 4s auto-disarm, Escape disarms, aria-live
// (replaces the window.confirm dialog).
import { ConfirmButton } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { UserMenu } from '../components/UserMenu.js'

interface Annotation {
  id: string
  user_id: string
  model_id: string
  title: string
  description: string | null
  x: number | string
  y: number | string
  z: number | string
  position: number
  resolved: boolean
  created_at: string
  updated_at: string | null
}

interface ModelRow {
  id: string
  name?: string
  user_id: string
  visibility: string
}

function relativeTime(
  iso: string,
  t: (
    k: string,
    v?: Record<string, string | number | boolean | Date>,
    o?: { defaultValue: string },
  ) => string,
): string {
  const ms = Date.now() - new Date(iso).getTime()
  if (Number.isNaN(ms)) return ''
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 1) return t('common.justNow', {}, { defaultValue: 'just now' })
  if (minutes < 60) return t('common.minutesAgo', { minutes }, { defaultValue: '{{minutes}}m ago' })
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return t('common.hoursAgo', { hours }, { defaultValue: '{{hours}}h ago' })
  const days = Math.floor(hours / 24)
  return t('common.daysAgo', { days }, { defaultValue: '{{days}}d ago' })
}

function Annotations() {
  const cm = getClassMap()
  const { id } = useParams<{ id: string }>()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [model, setModel] = useState<ModelRow | null>(null)
  const [annotations, setAnnotations] = useState<Annotation[]>([])
  const [activePin, setActivePin] = useState<number | null>(null)
  const [activeTool, setActiveTool] = useState('360')
  const [playing, setPlaying] = useState(false)
  const [copied, setCopied] = useState(false)
  const [replyDraft, setReplyDraft] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Resolve a model — accept either a uuid in :id or fall back to the first
  // owned model (so visiting /annotations bare also has something to render).
  const resolveModel = useCallback(async (): Promise<ModelRow | null> => {
    const list: ModelRow[] = await http
      .get('/api/models')
      .then((res: unknown) =>
        Array.isArray(res)
          ? res
          : Array.isArray((res as { data?: unknown[] })?.data)
            ? (res as { data: ModelRow[] }).data
            : [],
      )
    if (id) {
      const exact = list.find((m) => String(m.id) === String(id))
      if (exact) return exact
    }
    return list[0] ?? null
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const fetchAnnotations = useCallback(
    async (modelId: string) => {
      const rows: Annotation[] = await http
        .get(`/api/annotations?model_id=${modelId}`)
        .then((res: unknown) =>
          Array.isArray(res)
            ? res
            : Array.isArray((res as { data?: unknown[] })?.data)
              ? (res as { data: Annotation[] }).data
              : [],
        )
      setAnnotations(rows)
      if (rows.length > 0 && activePin === null) setActivePin(rows[0].position ?? 0)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activePin],
  )

  useEffect(() => {
    let cancelled = false
    setError(null)
    resolveModel()
      .then((m) => {
        if (cancelled) return
        setModel(m)
        if (m) return fetchAnnotations(m.id)
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err))
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const refresh = useCallback(async () => {
    if (!model) return
    await fetchAnnotations(model.id)
  }, [model, fetchAnnotations])

  async function createAnnotation() {
    if (!model || busy === 'create') return
    setBusy('create')
    setError(null)
    try {
      const nextPosition =
        annotations.length > 0 ? Math.max(...annotations.map((a) => a.position ?? 0)) + 1 : 1
      await http.post('/api/annotations', {
        model_id: model.id,
        title: t(
          'annotations.defaultTitle',
          { n: nextPosition },
          { defaultValue: 'Annotation #{{n}}' },
        ),
        description: '',
        x: 0,
        y: 0,
        z: 0,
        position: nextPosition,
      })
      // Domain event: annotation created.
      void track({
        name: 'annotation.created',
        properties: { modelId: model.id, position: nextPosition },
      })
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(null)
    }
  }

  async function toggleResolved(annotation: Annotation) {
    if (busy) return
    setBusy(`resolve-${annotation.id}`)
    setError(null)
    try {
      await http.put(`/api/annotations/${annotation.id}`, { resolved: !annotation.resolved })
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(null)
    }
  }

  async function postReply(annotation: Annotation) {
    const reply = (replyDraft[annotation.id] ?? '').trim()
    if (!reply || busy) return
    setBusy(`reply-${annotation.id}`)
    setError(null)
    try {
      const stamp = new Date().toISOString().slice(11, 16)
      const next = [annotation.description ?? '', `↳ [${stamp}] ${reply}`]
        .filter(Boolean)
        .join('\n')
      await http.put(`/api/annotations/${annotation.id}`, { description: next })
      setReplyDraft((d) => ({ ...d, [annotation.id]: '' }))
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(null)
    }
  }

  async function deleteAnnotation(annotation: Annotation) {
    if (busy) return
    // Confirmation is handled by the shared ConfirmButton (arm → confirm)
    // that wraps this handler — no window.confirm here.
    setBusy(`delete-${annotation.id}`)
    setError(null)
    try {
      await http.delete(`/api/annotations/${annotation.id}`)
      // Domain event: annotation deleted.
      if (model) {
        void track({
          name: 'annotation.deleted',
          properties: { modelId: model.id, annotationId: annotation.id },
        })
      }
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(null)
    }
  }

  const headerLabel =
    model?.name ?? t('annotations.noModelHeading', {}, { defaultValue: 'No model selected' })
  const pinPositions = useMemo(
    () =>
      annotations.slice(0, 8).map((a, idx) => ({
        id: a.id,
        label: a.position ?? idx + 1,
        top: `${20 + ((idx * 11) % 60)}%`,
        left: `${30 + ((idx * 7) % 50)}%`,
      })),
    [annotations],
  )

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.bgColor('surface-container-low'),
        cm.textColor('on-surface'),
        cm.fontFamily('body'),
        cm.h('screen'),
        cm.w('screen'),
        cm.overflow('hidden'),
        cm.antialiased,
      )}
    >
      <header
        className={cm.cn(
          cm.flex({ justify: 'between', align: 'center' }),
          cm.sp('px', 6),
          cm.sp('py', 3),
          cm.position('fixed'),
          cm.offset('top', 0),
          cm.w('full'),
          cm.zIndex(50),
          cm.bgColor('surface-container-highest', 60),
          cm.backdropBlur('xl'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 15),
          cm.shadow('2xl'),
          cm.shadowColor('black', 40),
          cm.h({ px: 48 }),
        )}
      >
        <div className={cm.flex({ align: 'center', gap: 6 })}>
          <Link
            to="/dashboard"
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('bold'),
              cm.letterSpacing('tighter'),
              cm.textColor('primary'),
              cm.fontFamily('headline'),
            )}
          >
            {t('common.brand', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
          </Link>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 2 }),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <Link
              to="/models"
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.transition('colors'),
                cm.cursor('pointer'),
              )}
            >
              {t('nav.models', {}, { defaultValue: 'Models' })}
            </Link>
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }), cm.textColor('outline'))}
            >
              chevron_right
            </span>
            <span className={cm.textColor('on-surface')} data-mol-id="annotations-model-name">
              {headerLabel}
            </span>
          </div>
        </div>
        <div className={cm.flex({ align: 'center', gap: 4 })}>
          <div
            className={cm.cn(
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('flex'),
              cm.gap(1),
            )}
          >
            <button
              onClick={() => {
                void copyTextWithFallback(window.location.href).then((copied) => {
                  if (!copied) return
                  setCopied(true)
                  setTimeout(() => setCopied(false), 2000)
                })
              }}
              className={cm.cn(
                cm.sp('px', 4),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.roundedFull,
                cm.sp('py', 1.5),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.when({ on: 'hover' }).bgColor('surface', 5),
                cm.transition('all'),
                cm.duration(300),
              )}
            >
              {copied
                ? t('common.copiedBang', {}, { defaultValue: 'Copied!' })
                : t('common.share', {}, { defaultValue: 'Share' })}
            </button>
          </div>
          <div
            className={cm.cn(
              cm.flex({ gap: 2 }),
              cm.sp('pl', 4),
              cm.borderWidth(undefined, 'left'),
              cm.borderColor('outline-variant', undefined, 20),
            )}
          >
            <Link
              to="/settings"
              aria-label={t('nav.settings', {}, { defaultValue: 'Settings' })}
              className={cm.cn(
                cm.roundedFull,
                cm.sp('p', 1.5),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.when({ on: 'hover' }).bgColor('surface', 5),
                cm.transition('all'),
                cm.duration(300),
              )}
            >
              <span className="material-symbols-outlined">settings</span>
            </Link>
            {/* Styled host for the shared control — bare, it reads as an
                unstyled browser widget bolted onto the styled bar. */}
            <div
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.when({ on: 'hover' }).bgColor('surface', 5),
                cm.cornerRadius('lg'),
                cm.transition('colors'),
              )}
            >
              <UserMenu />
            </div>
          </div>
        </div>
      </header>

      <main
        className={cm.cn(
          cm.flex1,
          cm.position('relative'),
          cm.w('full'),
          cm.h('full'),
          cm.sp('pt', { px: 48 }),
        )}
      >
        <div
          className={cm.cn(
            cm.w('full'),
            cm.h('full'),
            cm.position('absolute'),
            cm.inset(0),
            cm.bgColor('surface-container-low'),
          )}
          style={{
            backgroundImage:
              'radial-gradient(circle at 50% 50%, rgba(40,40,61,0.5) 0%, rgba(26,26,46,1) 100%)',
          }}
        ></div>

        {pinPositions.map((pin) => (
          <button
            key={pin.id}
            type="button"
            aria-pressed={activePin === pin.label}
            aria-label={t(
              'annotations.pinLabel',
              { number: pin.label },
              { defaultValue: 'Annotation pin {{number}}' },
            )}
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center' }),
              cm.cursorPointer,
              cm.position('absolute'),
              'group',
            )}
            style={{ top: pin.top, left: pin.left }}
            onClick={() => setActivePin(pin.label)}
            data-mol-id={`annotation-pin-${pin.id}`}
          >
            <div
              className={cm.cn(
                cm.w(7),
                cm.h(7),
                cm.roundedFull,
                cm.flex({ align: 'center', justify: 'center' }),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.bgColor('tertiary'),
                cm.borderWidth(2),
                cm.borderColor('surface'),
                cm.textColor('on-tertiary'),
                cm.fontFamily('label'),
                cm.shadow({ x: 0, y: 0, blur: 15, color: { rgb: [245, 158, 11], alpha: 0.5 } }),
                cm.zIndex(10),
                cm.when({ group: 'hover' }).scale(110),
                cm.transition('transform'),
              )}
            >
              {pin.label}
            </div>
          </button>
        ))}

        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 4 }),
            cm.position('absolute'),
            cm.offset('bottom', 8),
            cm.offset('left', 6),
            cm.zIndex(30),
          )}
        >
          <div
            className={cm.cn(
              cm.sp('p', 2),
              cm.flex({ align: 'center', gap: 2 }),
              cm.bgColor('surface-container-highest', 70),
              cm.backdropBlur('lg'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 20),
              cm.cornerRadius('xl'),
              cm.shadow('2xl'),
              cm.shadowColor('black', 50),
            )}
          >
            <button
              onClick={() => setPlaying((v) => !v)}
              aria-label={
                playing
                  ? t('common.pause', {}, { defaultValue: 'Pause' })
                  : t('common.play', {}, { defaultValue: 'Play' })
              }
              className={cm.cn(
                cm.sp('p', 2),
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).textColor('on-primary'),
                cm.when({ on: 'hover' }).bgColor('primary', 80),
                cm.cornerRadius('lg'),
                cm.transition('colors'),
              )}
            >
              <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}>
                {playing ? 'pause' : 'play_arrow'}
              </span>
            </button>
            <div
              className={cm.cn(
                cm.w(48),
                cm.h(1),
                cm.roundedFull,
                cm.sp('mx', 2),
                cm.bgColor('surface-container-lowest'),
                cm.position('relative'),
                cm.overflow('hidden'),
              )}
            >
              <div
                className={cm.cn(
                  cm.h('full'),
                  cm.roundedFull,
                  cm.position('absolute'),
                  cm.offset('top', 0),
                  cm.offset('left', 0),
                  cm.bgColor('primary'),
                  cm.w({ percent: 35 }),
                )}
              ></div>
            </div>
            <span
              className={cm.cn(
                cm.textCenter,
                cm.w(12),
                cm.fontFamily('label'),
                cm.textSize({ px: 10 }),
                cm.textColor('on-surface-variant'),
                cm.tabularNumbers,
              )}
            >
              00:14:02
            </span>
          </div>
        </div>

        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('bottom', 8),
            cm.offset('left', '1/2'),
            cm.translateX('-1/2'),
            cm.zIndex(30),
          )}
        >
          <div
            className={cm.cn(
              cm.roundedFull,
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.flex({ align: 'center', gap: 2 }),
              cm.bgColor('surface-container-highest', 60),
              cm.backdropBlur('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 15),
              cm.shadow({ x: 0, y: 8, blur: 32, color: { rgb: [0, 0, 0], alpha: 0.5 } }),
            )}
          >
            {(['360', 'pan_tool', 'zoom_in'] as const).map((tool) => (
              <button
                key={tool}
                onClick={() => setActiveTool(tool)}
                aria-pressed={activeTool === tool}
                className={[
                  cm.sp('p', 2.5),
                  cm.cornerRadius('full'),
                  cm.transition('all'),
                  activeTool === tool
                    ? cm.cn(cm.textColor('primary'), cm.bgColor('primary', 10))
                    : cm.cn(
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).textColor('on-surface'),
                        cm.when({ on: 'hover' }).bgColor('white', 5),
                      ),
                ].join(' ')}
              >
                <span className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}>
                  {tool}
                </span>
              </button>
            ))}
          </div>
        </div>

        <aside
          className={cm.cn(
            cm.flex({ direction: 'col' }),
            cm.position('fixed'),
            cm.offset('right', 0),
            cm.offset('top', { px: 48 }),
            cm.h('[calc(100vh-48px)]'),
            cm.w({ px: 360 }),
            cm.bgColor('surface'),
            cm.textColor('foreground'),
            cm.borderWidth(undefined, 'left'),
            cm.borderColor('border'),
            cm.zIndex(40),
            cm.shadow({ x: -8, y: 0, blur: 32, color: { rgb: [0, 0, 0], alpha: 0.25 } }),
          )}
        >
          <div
            className={cm.cn(
              cm.sp('p', 5),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('border'),
            )}
          >
            <div className={cm.flex({ align: 'center', justify: 'between' })}>
              <h2
                className={cm.cn(
                  cm.textSize('base'),
                  cm.fontWeight('semibold'),
                  cm.textColor('foreground'),
                )}
              >
                {t('annotations.panelTitle', {}, { defaultValue: 'Annotations' })}
              </h2>
              <span
                data-mol-id="annotations-count"
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.sp('px', 2),
                  cm.sp('py', 1),
                  cm.roundedFull,
                  cm.bgColor('warning-light'),
                  cm.textColor('warning'),
                  cm.fontFamily('label'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                )}
              >
                {t(
                  'annotations.threadCount',
                  { count: annotations.length },
                  { defaultValue: '{{count}} threads' },
                )}
              </span>
            </div>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mt', 1),
                cm.textColor('foreground-secondary'),
              )}
            >
              {t(
                'annotations.panelSubtitle',
                {},
                { defaultValue: 'Review feedback from your collaborators' },
              )}
            </p>
          </div>

          <div
            className={cm.cn(
              cm.flex1,
              cm.sp('p', 4),
              cm.overflow('auto', 'y'),
              cm.spaceBetween(4, 'vertical'),
            )}
          >
            {error ? (
              <div
                data-mol-id="annotations-error"
                role="alert"
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.sp('p', 3),
                  cm.cornerRadius('md'),
                  cm.bgColor('error-container', 20),
                  cm.textColor('error'),
                  cm.borderWidth(),
                  cm.borderColor('error', undefined, 30),
                )}
              >
                {error}
              </div>
            ) : null}
            {annotations.length === 0 ? (
              <p
                data-mol-id="annotations-empty"
                className={cm.cn(cm.textSize('sm'), cm.textColor('foreground-secondary'))}
              >
                {t(
                  'annotations.empty',
                  {},
                  { defaultValue: 'No annotations yet — add your first one to start a thread.' },
                )}
              </p>
            ) : null}
            {annotations.map((annotation) => {
              const isActive = activePin === annotation.position
              const isResolved = !!annotation.resolved
              return (
                <div
                  key={annotation.id}
                  role="button"
                  tabIndex={0}
                  aria-label={t(
                    'annotations.showPin',
                    { number: annotation.position },
                    { defaultValue: 'Show annotation pin {{number}}' },
                  )}
                  data-mol-id={`annotation-thread-${annotation.id}`}
                  className={cm.cn(
                    cm.sp('p', 4),
                    cm.cursorPointer,
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.transition('colors'),
                    isActive
                      ? cm.cn(
                          cm.borderColor('tertiary'),
                          cm.bgColor('tertiary', 10),
                          cm.shadow('sm'),
                        )
                      : cm.cn(
                          cm.borderColor('border'),
                          cm.bgColor('surface'),
                          cm.when({ on: 'hover' }).borderColor('border-secondary'),
                        ),
                  )}
                  onClick={() => setActivePin(annotation.position)}
                  onKeyDown={(e) => {
                    // Only react to keys on the card itself — the inline reply
                    // input/button inside have their own key handling.
                    if (e.target !== e.currentTarget) return
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      setActivePin(annotation.position)
                    }
                  }}
                >
                  <header className={cm.cn(cm.flex({ align: 'start', gap: 3 }), cm.sp('mb', 3))}>
                    <div
                      className={cm.cn(
                        cm.w(7),
                        cm.h(7),
                        cm.roundedFull,
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.bgColor('tertiary'),
                        cm.textColor('on-tertiary'),
                        cm.fontFamily('label'),
                        cm.flexShrink(0),
                      )}
                    >
                      #{annotation.position}
                    </div>
                    <div className={cm.cn(cm.flex1, cm.flex({ direction: 'col' }))}>
                      <span
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('semibold'),
                          cm.textColor('foreground'),
                        )}
                        data-mol-id={`annotation-title-${annotation.id}`}
                      >
                        {annotation.title}
                      </span>
                      <span
                        className={cm.cn(cm.textSize('xs'), cm.textColor('foreground-secondary'))}
                      >
                        {relativeTime(annotation.created_at, t)}
                      </span>
                    </div>
                    <span
                      data-mol-id={`annotation-status-${annotation.id}`}
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.sp('px', 2),
                        cm.sp('py', 1),
                        cm.roundedFull,
                        cm.fontWeight('medium'),
                        cm.fontFamily('label'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('wider'),
                        isResolved
                          ? cm.cn(cm.bgColor('success-light'), cm.textColor('success'))
                          : cm.cn(
                              cm.bgColor('surface-secondary'),
                              cm.textColor('foreground-secondary'),
                            ),
                      )}
                    >
                      {isResolved
                        ? t('status.resolved', {}, { defaultValue: 'Resolved' })
                        : t('common.open', {}, { defaultValue: 'Open' })}
                    </span>
                  </header>
                  {annotation.description ? (
                    <pre
                      data-mol-id={`annotation-body-${annotation.id}`}
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.sp('mb', 3),
                        cm.textColor('foreground'),
                        cm.lineHeight('relaxed'),
                        cm.whiteSpace('pre-wrap'),
                        cm.fontFamily('body'),
                      )}
                    >
                      {annotation.description}
                    </pre>
                  ) : (
                    <p
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.sp('mb', 3),
                        cm.textColor('foreground-tertiary'),
                        cm.italic,
                      )}
                    >
                      {t('annotations.noDescription', {}, { defaultValue: 'No description yet.' })}
                    </p>
                  )}
                  <div className={cm.flex({ align: 'center', gap: 2 })}>
                    <input
                      type="text"
                      data-mol-id={`annotation-reply-input-${annotation.id}`}
                      aria-label={t(
                        'annotations.replyLabel',
                        {},
                        { defaultValue: 'Write a reply' },
                      )}
                      value={replyDraft[annotation.id] ?? ''}
                      onChange={(e) =>
                        setReplyDraft((d) => ({ ...d, [annotation.id]: e.target.value }))
                      }
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          void postReply(annotation)
                        }
                      }}
                      className={cm.cn(
                        cm.flex1,
                        cm.sp('px', 3),
                        cm.sp('py', 2),
                        cm.textSize('xs'),
                        cm.cornerRadius('md'),
                        cm.borderWidth(),
                        cm.borderColor('border'),
                        cm.bgColor('surface-secondary'),
                        cm.textColor('foreground'),
                        cm.when({ part: 'placeholder' }).textColor('foreground-tertiary'),
                        cm.when({ on: 'focus' }).outline('none'),
                        cm.when({ on: 'focus' }).borderColor('tertiary'),
                        cm.when({ on: 'focus' }).ring(1),
                        cm.when({ on: 'focus' }).ringColor('tertiary'),
                      )}
                    />
                    <button
                      type="button"
                      data-mol-id={`annotation-reply-${annotation.id}`}
                      onClick={(e) => {
                        e.stopPropagation()
                        void postReply(annotation)
                      }}
                      disabled={
                        busy === `reply-${annotation.id}` ||
                        !(replyDraft[annotation.id] ?? '').trim()
                      }
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 2),
                        cm.textSize('xs'),
                        cm.fontWeight('medium'),
                        cm.cornerRadius('md'),
                        cm.bgColor('tertiary'),
                        cm.textColor('on-tertiary'),
                        cm.when({ on: 'hover' }).bgColor('tertiary', 90),
                        cm.when({ on: 'disabled' }).opacity(40),
                        cm.when({ on: 'disabled' }).cursor('not-allowed'),
                        cm.transition('colors'),
                      )}
                    >
                      {t('common.reply', {}, { defaultValue: 'Reply' })}
                    </button>
                    <button
                      type="button"
                      data-mol-id={`annotation-resolve-${annotation.id}`}
                      onClick={(e) => {
                        e.stopPropagation()
                        void toggleResolved(annotation)
                      }}
                      disabled={busy === `resolve-${annotation.id}` || !!busy}
                      className={cm.cn(
                        cm.sp('p', 2),
                        cm.roundedFull,
                        cm.textColor('foreground-tertiary'),
                        cm.when({ on: 'hover' }).textColor('success'),
                        cm.when({ on: 'hover' }).bgColor('success-light'),
                        cm.transition('colors'),
                        cm.when({ on: 'disabled' }).opacity(40),
                      )}
                      aria-label={
                        isResolved
                          ? t('annotations.markUnresolved', {}, { defaultValue: 'Mark unresolved' })
                          : t('annotations.markResolved', {}, { defaultValue: 'Mark resolved' })
                      }
                    >
                      <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>
                        {isResolved ? 'check_circle' : 'check'}
                      </span>
                    </button>
                    {/* stopPropagation wrapper: ConfirmButton owns its own
                        click handling (arm → confirm), so the arm click must
                        not bubble to the card's "show pin" button. This span
                        is a pure event barrier, not a control — everything
                        interactive inside it is the native <button> below. */}
                    {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events -- event barrier only; the native button inside carries keyboard support */}
                    <span onClick={(e) => e.stopPropagation()}>
                      <ConfirmButton
                        label={
                          <span
                            className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                            aria-hidden="true"
                          >
                            delete_outline
                          </span>
                        }
                        confirmLabel={t(
                          'annotations.deleteConfirm',
                          {},
                          { defaultValue: 'Delete this annotation?' },
                        )}
                        aria-label={t('common.delete', {}, { defaultValue: 'Delete' })}
                        onConfirm={() => deleteAnnotation(annotation)}
                        testId={`annotation-delete-${annotation.id}`}
                        data-mol-id={`annotation-delete-${annotation.id}`}
                        disabled={busy === `delete-${annotation.id}` || !!busy}
                        size="sm"
                        color="error"
                        variant="ghost"
                        className={cm.roundedFull}
                      />
                    </span>
                  </div>
                </div>
              )
            })}
          </div>

          <div
            className={cm.cn(
              cm.sp('p', 4),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('border'),
              cm.bgColor('surface-secondary'),
            )}
          >
            <button
              type="button"
              data-mol-id="annotation-new"
              disabled={!model?.id || busy === 'create'}
              className={cm.cn(
                cm.w('full'),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.flex({ align: 'center', justify: 'center', gap: 2 }),
                cm.sp('py', 2.5),
                cm.bgColor('tertiary'),
                cm.textColor('on-tertiary'),
                cm.when({ on: 'hover' }).bgColor('tertiary', 90),
                cm.when({ on: 'disabled' }).opacity(50),
                cm.when({ on: 'disabled' }).cursor('not-allowed'),
                cm.cornerRadius('lg'),
                cm.transition('all'),
                cm.duration(300),
              )}
              onClick={createAnnotation}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>add</span>
              {busy === 'create'
                ? t('common.creatingEllipsis', {}, { defaultValue: 'Creating…' })
                : t('annotations.newAnnotation', {}, { defaultValue: 'New Annotation' })}
            </button>
          </div>
        </aside>
      </main>
    </div>
  )
}

export default Annotations
export { Annotations, Annotations as AnnotationsPage }
