import { useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { LanguagePairBadge } from '../components/LanguagePairBadge.js'
import { PageHeading } from '../components/PageHeading.js'
import { unwrapList } from '../lib/unwrap.js'

interface ReviewItem {
  id: string
  project: string
  source_lang: string
  target_lang: string
  segment_number: number
  source: string
  target: string
  proposed: string
  reviewer: string
  reason: 'tone' | 'glossary' | 'grammar' | 'low_confidence'
  comments: number
  age: string
}

interface ApiSegmentRow {
  id?: unknown
  source_lang?: unknown
  target_lang?: unknown
  source_text?: unknown
  target_text?: unknown
  machine_translation?: unknown
  position?: unknown
  reviewer_id?: unknown
  status?: unknown
  updated_at?: unknown
}

function reasonForStatus(status: string): ReviewItem['reason'] {
  if (status === 'needs_review') return 'low_confidence'
  if (status === 'in_review') return 'tone'
  return 'grammar'
}

function adaptSegment(s: ApiSegmentRow, idx: number): ReviewItem {
  return {
    id: String(s.id ?? `r_${idx}`),
    project: '',
    source_lang: String(s.source_lang ?? 'EN').toLowerCase(),
    target_lang: String(s.target_lang ?? 'ES').toLowerCase(),
    segment_number: typeof s.position === 'number' ? s.position + 1 : idx + 1,
    source: String(s.source_text ?? ''),
    target: String(s.target_text ?? ''),
    proposed: String(s.machine_translation ?? s.target_text ?? ''),
    reviewer: '',
    reason: reasonForStatus(String(s.status ?? '')),
    comments: 0,
    age: '',
  }
}

const REASON_TONE: Record<ReviewItem['reason'], string> = {
  get tone() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-light'),
      getClassMap().textColor('warning'),
    )
  },
  get glossary() {
    return getClassMap().cn(
      getClassMap().bgColor('tertiary-container', 15),
      getClassMap().textColor('tertiary'),
    )
  },
  get grammar() {
    return getClassMap().cn(
      getClassMap().bgColor('secondary-container'),
      getClassMap().textColor('on-secondary-container'),
    )
  },
  get low_confidence() {
    return getClassMap().cn(
      getClassMap().bgColor('error-container'),
      getClassMap().textColor('on-error-container'),
    )
  },
}

const REASON_LABEL: Record<ReviewItem['reason'], string> = {
  tone: 'Tone',
  glossary: 'Glossary',
  grammar: 'Grammar',
  low_confidence: 'Low confidence',
}

export function Review() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [queue, setQueue] = useState<ReadonlyArray<ReviewItem>>([])
  const [activeId, setActiveId] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [decision, setDecision] = useState<{ id: string; kind: 'approved' | 'rejected' } | null>(
    null,
  )

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    http
      .get('/reports/review_queue')
      .then((res) => {
        if (cancelled) return
        const list = unwrapList<ApiSegmentRow>(res)
        const adapted = list.map((s, i) => adaptSegment(s, i))
        setQueue(adapted)
        if (adapted.length > 0) setActiveId(adapted[0].id)
      })
      .catch(() => {
        if (!cancelled)
          setError(t('review.loadError', {}, { defaultValue: 'Failed to load review queue.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const active = queue.find((r) => r.id === activeId)
  const persistDecision = async (id: string, kind: 'approved' | 'rejected') => {
    const dbStatus = kind === 'approved' ? 'approved' : 'draft'
    try {
      await http.put(`/segments/${encodeURIComponent(id)}`, { status: dbStatus })
      // Domain event: a reviewer decision was committed (success point).
      void track({
        name: kind === 'approved' ? 'review.approved' : 'review.rejected',
        properties: { segment_id: id },
      })
      setDecision({ id, kind })
      setQueue((prev) => prev.filter((r) => r.id !== id))
      const next = queue.find((r) => r.id !== id)
      setActiveId(next?.id ?? '')
    } catch (_error) {
      // Persist decision failed — surface the error message to the user.
      setError(
        t(
          'review.persistError',
          {},
          { defaultValue: 'Could not save the decision. Please try again.' },
        ),
      )
    }
  }
  const handleApprove = () => {
    if (!active) return
    void persistDecision(active.id, 'approved')
  }
  const handleReject = () => {
    if (!active) return
    void persistDecision(active.id, 'rejected')
  }

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', gap: 'lg' }),
        cm.sp('p', 8),
        cm.maxW('7xl'),
        cm.mxAuto,
        cm.minH('screen'),
        cm.w('full'),
      )}
    >
      <PageHeading
        eyebrow={t('review.eyebrow', {}, { defaultValue: 'Review queue' })}
        title={t('review.title', {}, { defaultValue: 'Segments awaiting review' })}
        subtitle={t(
          'review.subtitle',
          {},
          { defaultValue: 'Segments awaiting reviewer attention.' },
        )}
      />

      {loading && (
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('review.loading', {}, { defaultValue: 'Loading review queue\u2026' })}
        </p>
      )}

      {error && (
        <div
          role="alert"
          className={cm.cn(
            cm.sp('p', 4),
            cm.cornerRadius('xl'),
            cm.bgColor('error-container'),
            cm.textColor('on-error-container'),
            cm.textSize('sm'),
          )}
        >
          {error}
        </div>
      )}

      {decision && (
        <div
          role="status"
          className={cm.cn(
            cm.sp('p', 3),
            cm.cornerRadius('xl'),
            cm.bgColor('primary-fixed', 40),
            cm.textColor('on-primary-fixed'),
            cm.textSize('sm'),
          )}
        >
          {decision.kind === 'approved'
            ? t('review.decisionApproved', {}, { defaultValue: 'Translation approved.' })
            : t('review.decisionRejected', {}, { defaultValue: 'Translation rejected.' })}
        </div>
      )}

      {!loading && queue.length === 0 && !error && (
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.textCenter,
            cm.sp('py', 12),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('review.empty', {}, { defaultValue: 'No segments need review right now. Nice work.' })}
        </p>
      )}

      {queue.length > 0 && (
        <div
          className={cm.cn(
            cm.grid({ gap: 'lg' }),
            cm.gridColumns(1),
            cm.when({ from: 'lg' }).gridColumns(12),
            cm.alignItems('start'),
          )}
        >
          {/* Queue list */}
          <ul
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'sm' }),
              cm.when({ from: 'lg' }).columnSpan(4),
            )}
          >
            {queue.map((item) => {
              const isActive = item.id === activeId
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setActiveId(item.id)}
                    className={cm.cn(
                      cm.w('full'),
                      cm.sp('p', 4),
                      cm.textAlign('left'),
                      cm.cornerRadius('xl'),
                      cm.borderWidth(),
                      cm.transition('colors'),
                      isActive
                        ? cm.cn(cm.borderColor('primary'), cm.bgColor('primary-fixed', 40))
                        : cm.cn(
                            cm.borderColor('surface-container', undefined, 50),
                            cm.bgColor('surface-container-lowest'),
                            cm.when({ on: 'hover' }).borderColor('primary', undefined, 30),
                            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                          ),
                    )}
                  >
                    <div
                      className={cm.cn(cm.flex({ align: 'center', justify: 'between', gap: 'sm' }))}
                    >
                      <span
                        className={cm.cn(
                          cm.fontWeight('bold'),
                          cm.textSize('sm'),
                          cm.textColor('on-background'),
                          cm.lineClamp(1),
                        )}
                      >
                        {item.project}
                      </span>
                      <span
                        className={cm.cn(
                          cm.fontWeight('bold'),
                          cm.display('inline-flex'),
                          cm.alignItems('center'),
                          cm.sp('px', 2),
                          cm.sp('py', 0.5),
                          cm.cornerRadius('full'),
                          cm.textSize({ px: 10 }),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          REASON_TONE[item.reason],
                        )}
                      >
                        {t(
                          `review.reason.${item.reason}`,
                          {},
                          { defaultValue: REASON_LABEL[item.reason] },
                        )}
                      </span>
                    </div>
                    <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mt', 2))}>
                      <LanguagePairBadge
                        source={item.source_lang}
                        target={item.target_lang}
                        size="sm"
                      />
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontFamily('mono'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {t(
                          'review.segmentRef',
                          { number: item.segment_number },
                          { defaultValue: 'Seg {{number}}' },
                        )}
                      </span>
                    </div>
                    <p
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.sp('mt', 2),
                        cm.textColor('on-surface-variant'),
                        cm.lineClamp(2),
                        cm.lineHeight('relaxed'),
                      )}
                    >
                      {item.source}
                    </p>
                    <div
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'between' }),
                        cm.sp('mt', 3),
                        cm.textSize('xs'),
                        cm.textColor('on-surface-variant'),
                        cm.fontFamily('mono'),
                      )}
                    >
                      <span>{item.reviewer}</span>
                      <span>{item.age}</span>
                    </div>
                  </button>
                </li>
              )
            })}
          </ul>

          {/* Diff pane */}
          {active && (
            <section
              className={cm.cn(
                cm.sp('p', 6),
                cm.flex({ direction: 'col', gap: 'lg' }),
                cm.when({ from: 'lg' }).columnSpan(8),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('surface-container', undefined, 50),
                cm.shadow('sm'),
              )}
            >
              <header
                className={cm.cn(
                  cm.flex({ align: 'start', justify: 'between', wrap: 'wrap', gap: 'md' }),
                )}
              >
                <div>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('primary'),
                    )}
                  >
                    {t(
                      'review.activeEyebrow',
                      { number: active.segment_number },
                      { defaultValue: 'Segment {{number}}' },
                    )}
                  </p>
                  <h2
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tight'),
                      cm.sp('mt', 1),
                    )}
                  >
                    {active.project}
                  </h2>
                </div>
                <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                  <span
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.sp('px', 2.5),
                      cm.sp('py', 1),
                      cm.cornerRadius('full'),
                      cm.textSize({ px: 11 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      REASON_TONE[active.reason],
                    )}
                  >
                    {t(
                      `review.reason.${active.reason}`,
                      {},
                      { defaultValue: REASON_LABEL[active.reason] },
                    )}
                  </span>
                </div>
              </header>

              <div
                className={cm.cn(
                  cm.grid({ gap: 'md' }),
                  cm.gridColumns(1),
                  cm.when({ from: 'md' }).gridColumns(2),
                )}
              >
                <div
                  className={cm.cn(
                    cm.sp('p', 4),
                    cm.accentCard({ tone: 'custom' }),
                    'bg-source-pane',
                    cm.cornerRadius('lg'),
                    'font-serif-content',
                    cm.textSize('sm'),
                  )}
                  style={{ ['--mol-accent' as string]: 'var(--color-secondary)' }}
                >
                  <p className={cm.cn(cm.accentCardLabel({ tone: 'custom' }), cm.sp('mb', 2))}>
                    {t('review.sourceLabel', {}, { defaultValue: 'Source' })}
                  </p>
                  {active.source}
                </div>
                <div
                  className={cm.cn(
                    cm.sp('p', 4),
                    cm.accentCard({ tone: 'warning' }),
                    'bg-target-pane',
                    cm.cornerRadius('lg'),
                    'font-serif-content',
                    cm.textSize('sm'),
                  )}
                >
                  <p className={cm.cn(cm.accentCardLabel({ tone: 'warning' }), cm.sp('mb', 2))}>
                    {t('review.currentLabel', {}, { defaultValue: 'Current translation' })}
                  </p>
                  {active.target}
                </div>
              </div>

              <div
                className={cm.cn(
                  cm.sp('p', 4),
                  cm.accentCard({ tone: 'success' }),
                  cm.bgColor('success-light'),
                  cm.cornerRadius('lg'),
                  'font-serif-content',
                  cm.textSize('sm'),
                )}
              >
                <p className={cm.cn(cm.accentCardLabel({ tone: 'success' }), cm.sp('mb', 2))}>
                  {t('review.proposedLabel', {}, { defaultValue: 'Proposed' })}
                </p>
                {active.proposed}
              </div>

              <footer
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'md' }),
                )}
              >
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontFamily('mono'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    'review.commentsCount',
                    { count: active.comments, reviewer: active.reviewer },
                    { defaultValue: '{{count}} comments · reviewed by {{reviewer}}' },
                  )}
                </span>
                <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                  <button
                    data-mol-id="review-reject"
                    onClick={handleReject}
                    type="button"
                    className={cm.cn(
                      cm.sp('px', 5),
                      cm.sp('py', 2),
                      cm.fontWeight('semibold'),
                      cm.textSize('sm'),
                      cm.cornerRadius('full'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 40),
                      cm.textColor('on-surface'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                      cm.transition('colors'),
                    )}
                  >
                    {t('review.reject', {}, { defaultValue: 'Reject' })}
                  </button>
                  <button
                    data-mol-id="review-approve"
                    onClick={handleApprove}
                    type="button"
                    className={cm.cn(
                      cm.sp('px', 5),
                      cm.sp('py', 2),
                      cm.fontWeight('semibold'),
                      cm.textSize('sm'),
                      cm.cornerRadius('full'),
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(1),
                      cm.textColor('on-primary'),
                      cm.gradientDirection('br'),
                      cm.gradientFrom('primary'),
                      cm.gradientTo('primary-container'),
                      cm.when({ on: 'hover' }).opacity(90),
                      cm.transition('opacity'),
                      cm.shadow('sm'),
                      cm.shadowColor('primary', 30),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                      aria-hidden="true"
                    >
                      check
                    </span>
                    {t('review.approve', {}, { defaultValue: 'Approve translation' })}
                  </button>
                </div>
              </footer>
            </section>
          )}
        </div>
      )}
    </div>
  )
}

export default Review
export { Review as ReviewPage }
