import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BRAND_COLOR } from '../branding.js'
import { unwrapSingle } from '../lib/unwrap.js'

interface ActionItem {
  id: string
  description: string
  owner_member_id: string | null
  owner_name: string | null
  status: 'open' | 'in_progress' | 'done'
  due_at: string | null
}

interface PostmortemDetailData {
  id: string
  incident_id: string
  title: string
  summary: string
  contributing_factors: string[]
  status: 'draft' | 'published'
  incident: {
    id: string
    title: string
    severity: string
    status: string
    service: string
    triggered_at: string
    resolved_at: string | null
  } | null
  action_items: ActionItem[]
  open_action_items: number
}

interface IncidentEvent {
  id: string
  kind: string
  actor: string
  text: string
  at: string
}

const STATUS_TONE: Record<ActionItem['status'], { color: string; bg: string }> = {
  open: { color: 'var(--color-severity-critical)', bg: 'var(--color-severity-critical-light)' },
  in_progress: {
    color: 'var(--color-severity-warning)',
    bg: 'var(--color-severity-warning-light)',
  },
  done: { color: 'var(--color-severity-resolved)', bg: 'var(--color-severity-resolved-light)' },
}

function fmtDate(iso: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

export function PostmortemDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const http = useHttpClient()
  const [pm, setPm] = useState<PostmortemDetailData | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [summary, setSummary, fillSummary] = useForm({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([id]),
  }).asState('value')
  const [factorsText, setFactorsText, fillFactorsText] = useForm({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([id]),
  }).asState('value')
  const [newItem, setNewItem] = useState('')
  const [events, setEvents] = useState<IncidentEvent[]>([])
  const [eventsReady, setEventsReady] = useState(false)

  /** Pull the linked incident's timeline so the response audit is real data. */
  useEffect(() => {
    setEventsReady(false)

    if (!pm?.incident_id) return
    let cancelled = false
    http
      .get(`/api/incidents/${pm.incident_id}`)
      .then((res) => {
        if (cancelled) return
        const single = unwrapSingle<{ events?: IncidentEvent[] }>(res)
        if (Array.isArray(single?.events)) {
          setEvents(single.events)
          setEventsReady(true)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [http, pm?.incident_id])

  const reload = useCallback(async () => {
    if (!id) return
    const res = await http.get(`/api/postmortems/${id}`)
    const single = unwrapSingle<PostmortemDetailData>(res)
    if (single) {
      setPm(single)
      setSummary(single.summary)
      setFactorsText(single.contributing_factors.join('\n'))
    }
  }, [http, id, setFactorsText, setSummary])

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    http
      .get(`/api/postmortems/${id}`)
      .then((res) => {
        if (cancelled) return
        const single = unwrapSingle<PostmortemDetailData>(res)
        if (single) {
          setPm(single)
          fillSummary(single.summary)
          fillFactorsText(single.contributing_factors.join('\n'))
        }
      })
      .catch(() => {
        if (!cancelled)
          setError(
            t('postmortems.loadError', {}, { defaultValue: "Couldn't load the postmortem." }),
          )
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [fillFactorsText, fillSummary, http, id, t])

  const saveEdits = async () => {
    if (!id) return
    setSaving(true)
    setError(null)
    try {
      await http.put(`/api/postmortems/${id}`, {
        summary,
        contributing_factors: factorsText
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean),
      })
      void track({
        name: 'postmortem.updated',
        properties: { postmortem_id: id },
      })
      await reload()
    } catch (_error) {
      setError(
        t('postmortemDetail.saveError', {}, { defaultValue: "Couldn't save — please retry." }),
      )
    } finally {
      setSaving(false)
    }
  }

  const setItemStatus = async (item: ActionItem, status: ActionItem['status']) => {
    if (!id) return
    setSaving(true)
    setError(null)
    try {
      await http.put(`/api/postmortems/${id}/action-items/${item.id}`, { status })
      void track({
        name: 'postmortem.action_item_updated',
        properties: { postmortem_id: id, item_id: item.id, status },
      })
      await reload()
    } catch (_error) {
      setError(
        t('postmortemDetail.saveError', {}, { defaultValue: "Couldn't save — please retry." }),
      )
    } finally {
      setSaving(false)
    }
  }

  const addItem = async () => {
    if (!id || !newItem.trim()) return
    setSaving(true)
    setError(null)
    try {
      await http.post(`/api/postmortems/${id}/action-items`, {
        description: newItem.trim(),
      })
      void track({
        name: 'postmortem.action_item_added',
        properties: { postmortem_id: id },
      })
      setNewItem('')
      await reload()
    } catch (_error) {
      setError(
        t('postmortemDetail.saveError', {}, { defaultValue: "Couldn't save — please retry." }),
      )
    } finally {
      setSaving(false)
    }
  }

  const publish = async () => {
    if (!id) return
    setSaving(true)
    setError(null)
    try {
      await http.put(`/api/postmortems/${id}`, { status: 'published' })
      void track({
        name: 'postmortem.published',
        properties: { postmortem_id: id },
      })
      await reload()
    } catch (_error) {
      setError(
        t('postmortemDetail.saveError', {}, { defaultValue: "Couldn't save — please retry." }),
      )
    } finally {
      setSaving(false)
    }
  }

  if (!pm) {
    return (
      <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8))}>
        <Link
          to="/postmortems"
          className={cm.cn(
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(1),
            cm.textSize('xs'),
            cm.fontFamily('mono'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.sp('mb', 4),
            cm.when({ on: 'hover' }).opacity(80),
          )}
          style={{ color: BRAND_COLOR }}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            arrow_back
          </span>
          {t('postmortemDetail.back', {}, { defaultValue: 'Back to postmortems' })}
        </Link>
        <p
          className={cm.cn(cm.fontFamily('mono'), cm.textSize('sm'))}
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {loading
            ? t('postmortemDetail.loading', {}, { defaultValue: 'Loading postmortem…' })
            : (error ??
              t('postmortemDetail.notFound', {}, { defaultValue: 'Postmortem not found.' }))}
        </p>
      </div>
    )
  }

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8))}>
      <Link
        to="/postmortems"
        className={cm.cn(
          cm.display('inline-flex'),
          cm.alignItems('center'),
          cm.gap(1),
          cm.textSize('xs'),
          cm.fontFamily('mono'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.sp('mb', 4),
          cm.when({ on: 'hover' }).opacity(80),
        )}
        style={{ color: BRAND_COLOR }}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
          arrow_back
        </span>
        {t('postmortemDetail.back', {}, { defaultValue: 'Back to postmortems' })}
      </Link>

      {error ? (
        <p
          className={cm.cn(
            cm.sp('py', 4),
            cm.sp('px', 4),
            cm.cornerRadius('md'),
            cm.textSize('xs'),
            cm.sp('mb', 4),
          )}
          style={{
            color: 'var(--color-severity-warning)',
            backgroundColor: 'var(--color-severity-warning-light)',
            border: '1px solid var(--color-severity-warning)',
          }}
        >
          {error}
        </p>
      ) : null}

      <header
        className={cm.cn(cm.cornerRadius('2xl'), cm.sp('mb', 6), cm.sp('p', 6))}
        style={{
          backgroundColor: 'var(--color-surface)',
          border: '1px solid var(--color-border)',
        }}
      >
        <div
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.flexWrap('wrap'),
            cm.sp('mb', 3),
          )}
        >
          <span
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(1),
              cm.sp('px', 2.5),
              cm.sp('py', 1),
              cm.cornerRadius('full'),
              cm.fontFamily('mono'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
            style={{
              backgroundColor:
                pm.status === 'published'
                  ? 'var(--color-severity-resolved-light)'
                  : 'var(--color-severity-warning-light)',
              color:
                pm.status === 'published'
                  ? 'var(--color-severity-resolved)'
                  : 'var(--color-severity-warning)',
            }}
          >
            {pm.status}
          </span>
          {pm.incident ? (
            <Link
              to={`/incidents/${pm.incident.id}`}
              data-mol-id="postmortem-incident-link"
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.textDecoration('underline'),
                cm.when({ on: 'hover' }).opacity(80),
              )}
              style={{ color: BRAND_COLOR }}
            >
              {t('postmortemDetail.linkedIncident', {}, { defaultValue: 'linked incident' })} ↗
            </Link>
          ) : null}
        </div>
        <h1
          className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
          style={{ color: 'var(--color-text)' }}
        >
          {pm.title}
        </h1>
        {pm.incident ? (
          <p
            className={cm.cn(cm.sp('mt', 2), cm.fontFamily('mono'), cm.textSize('xs'))}
            style={{ color: 'var(--color-text-secondary)' }}
          >
            {pm.incident.service} ·{' '}
            {t('postmortemDetail.triggered', {}, { defaultValue: 'triggered' })}{' '}
            {fmtDate(pm.incident.triggered_at)} ·{' '}
            {t('postmortemDetail.resolved', {}, { defaultValue: 'resolved' })}{' '}
            {fmtDate(pm.incident.resolved_at)}
          </p>
        ) : null}
        <div className={cm.cn(cm.sp('mt', 4), cm.display('flex'), cm.flexWrap('wrap'), cm.gap(2))}>
          <button
            type="button"
            disabled={
              saving ||
              (summary === pm.summary && factorsText === pm.contributing_factors.join('\n')) ||
              !id
            }
            onClick={saveEdits}
            data-mol-id="postmortem-save"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('md'),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.borderWidth(),
              cm.when({ on: 'disabled' }).opacity(50),
            )}
            style={{ borderColor: BRAND_COLOR, color: BRAND_COLOR }}
          >
            {saving
              ? t('common.saving', {}, { defaultValue: 'Saving…' })
              : t('postmortemDetail.saveDraft', {}, { defaultValue: 'Save draft' })}
          </button>
          {pm.status !== 'published' ? (
            <button
              type="button"
              disabled={saving || !id}
              onClick={publish}
              data-mol-id="postmortem-publish"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('md'),
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.borderWidth(),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
              style={{
                backgroundColor: 'var(--color-severity-resolved)',
                borderColor: 'var(--color-severity-resolved)',
                color: 'var(--color-text-inverse)',
              }}
            >
              {t('postmortemDetail.publish', {}, { defaultValue: 'Publish' })}
            </button>
          ) : null}
        </div>
      </header>

      <div
        className={cm.cn(cm.display('grid'), cm.gap(6), cm.when({ from: 'lg' }).gridColumns(12))}
      >
        {/* Summary + factors editor */}
        <section
          className={cm.cn(
            cm.minW(0),
            cm.when({ from: 'lg' }).columnSpan(7),
            cm.spaceBetween(4, 'vertical'),
          )}
        >
          <div
            className={cm.cn(cm.cornerRadius('xl'), cm.sp('p', 5))}
            style={{
              backgroundColor: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
            }}
          >
            <h2
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.sp('mb', 3),
              )}
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {t(
                'postmortemDetail.summary',
                {},
                { defaultValue: 'Executive Summary & Customer Impact' },
              )}
            </h2>
            <textarea
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              rows={6}
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.cornerRadius('md'),
                cm.textSize('sm'),
                cm.outline('none'),
                cm.resize('y'),
              )}
              style={{
                backgroundColor: 'var(--color-input-background)',
                border: '1px solid var(--color-border)',
                color: 'var(--color-text)',
              }}
              aria-label={t('postmortemDetail.summary', {}, { defaultValue: 'Summary' })}
              data-mol-id="postmortem-summary-input"
            />
          </div>

          <div
            className={cm.cn(cm.cornerRadius('xl'), cm.sp('p', 5))}
            style={{
              backgroundColor: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
            }}
          >
            <h2
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.sp('mb', 3),
              )}
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {t(
                'postmortemDetail.contributingFactors',
                {},
                { defaultValue: 'Contributing Factors & Swiss Cheese Model' },
              )}
            </h2>
            <p
              className={cm.cn(cm.fontFamily('mono'), cm.textSize({ px: 10 }), cm.sp('mb', 2))}
              style={{ color: 'var(--color-text-tertiary)' }}
            >
              {t(
                'postmortemDetail.contributingFactorsHint',
                {},
                { defaultValue: 'One defensive layer per line — where did each fail?' },
              )}
            </p>
            <textarea
              value={factorsText}
              onChange={(e) => setFactorsText(e.target.value)}
              rows={5}
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.cornerRadius('md'),
                cm.textSize('sm'),
                cm.outline('none'),
                cm.resize('y'),
              )}
              style={{
                backgroundColor: 'var(--color-input-background)',
                border: '1px solid var(--color-border)',
                color: 'var(--color-text)',
              }}
              aria-label={t(
                'postmortemDetail.contributingFactors',
                {},
                { defaultValue: 'Contributing factors, one per line' },
              )}
              data-mol-id="postmortem-factors-input"
            />
          </div>
        </section>

        {/* Action items */}
        <section className={cm.cn(cm.minW(0), cm.when({ from: 'lg' }).columnSpan(5))}>
          <div
            className={cm.cn(cm.cornerRadius('xl'), cm.sp('p', 5))}
            style={{
              backgroundColor: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
            }}
          >
            <h2
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.sp('mb', 3),
              )}
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {t(
                'postmortemDetail.actionItems',
                {},
                { defaultValue: 'Preventative Action Items & Remediation Tracking' },
              )}
            </h2>
            <ul className={cm.cn(cm.spaceBetween(2, 'vertical'), cm.sp('mb', 4))}>
              {pm.action_items.map((item) => (
                <li
                  key={item.id}
                  data-mol-id={`action-item-${item.id}`}
                  className={cm.cn(
                    cm.cornerRadius('lg'),
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(3),
                    cm.flexWrap('wrap'),
                  )}
                  style={{
                    backgroundColor: 'var(--color-background-tertiary)',
                    border: '1px solid var(--color-border-subtle)',
                  }}
                >
                  <button
                    type="button"
                    disabled={saving || item.status === 'done' || !id}
                    onClick={() =>
                      setItemStatus(item, item.status === 'open' ? 'in_progress' : 'done')
                    }
                    data-mol-id={`action-item-advance-${item.id}`}
                    aria-label={t(
                      'postmortemDetail.advanceItem',
                      { description: item.description },
                      { defaultValue: 'Advance "{{description}}"' },
                    )}
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize('lg'),
                      cm.flexShrink(0),
                      cm.when({ on: 'disabled' }).cursor('default'),
                    )}
                    style={{
                      color: STATUS_TONE[item.status].color,
                    }}
                  >
                    {item.status === 'done' ? 'check_circle' : 'radio_button_unchecked'}
                  </button>
                  <div className={cm.cn(cm.flexFactor(1), cm.minW({ rem: 10 }))}>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        item.status === 'done' &&
                          cm.cn(cm.textDecoration('line-through'), cm.opacity(60)),
                      )}
                      style={{ color: 'var(--color-text)' }}
                    >
                      {item.description}
                    </p>
                    <p
                      className={cm.cn(
                        cm.sp('mt', 0.5),
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 11 }),
                      )}
                      style={{ color: 'var(--color-text-tertiary)' }}
                    >
                      {item.owner_name ??
                        t('postmortemDetail.unowned', {}, { defaultValue: 'unassigned' })}
                      {' · '}
                      {t('postmortemDetail.due', {}, { defaultValue: 'due' })}{' '}
                      {fmtDate(item.due_at)}
                    </p>
                  </div>
                  <span
                    className={cm.cn(
                      cm.sp('px', 2),
                      cm.sp('py', 0.5),
                      cm.cornerRadius('full'),
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 9 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                    style={{
                      backgroundColor: STATUS_TONE[item.status].bg,
                      color: STATUS_TONE[item.status].color,
                    }}
                  >
                    {item.status.replace('_', ' ')}
                  </span>
                </li>
              ))}
            </ul>
            <div className={cm.cn(cm.display('flex'), cm.gap(2))}>
              <input
                type="text"
                value={newItem}
                onChange={(e) => setNewItem(e.target.value)}
                className={cm.cn(
                  cm.flexFactor(1),
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.cornerRadius('md'),
                  cm.textSize('sm'),
                  cm.outline('none'),
                )}
                style={{
                  backgroundColor: 'var(--color-input-background)',
                  border: '1px solid var(--color-border)',
                  color: 'var(--color-text)',
                }}
                placeholder={t(
                  'postmortemDetail.newItemPlaceholder',
                  {},
                  { defaultValue: 'New follow-up item…' },
                )}
                aria-label={t('postmortemDetail.newItem', {}, { defaultValue: 'New action item' })}
                data-mol-id="postmortem-new-item-input"
              />
              <button
                type="button"
                disabled={!newItem.trim() || saving || !id}
                onClick={addItem}
                data-mol-id="postmortem-new-item-submit"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('md'),
                  cm.fontFamily('mono'),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.borderWidth(),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
                style={{ borderColor: BRAND_COLOR, color: BRAND_COLOR }}
              >
                {t('common.add', {}, { defaultValue: 'Add' })}
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Chronological telemetry & response timeline — real events from the linked incident */}
      <section
        className={cm.cn(
          cm.display('grid'),
          cm.gap(6),
          cm.when({ from: 'lg' }).gridColumns(12),
          cm.sp('mt', 6),
        )}
      >
        <section className={cm.cn(cm.minW(0), cm.when({ from: 'lg' }).columnSpan(7))}>
          <div
            className={cm.cn(cm.cornerRadius('xl'), cm.sp('p', 5))}
            style={{
              backgroundColor: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
            }}
            data-mol-id="postmortem-timeline"
          >
            <h2
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.sp('mb', 3),
              )}
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {t(
                'postmortemDetail.timelineHeading',
                {},
                { defaultValue: 'Chronological Telemetry & Response Timeline' },
              )}
            </h2>
            {eventsReady && events.length === 0 ? (
              <p
                className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'))}
                style={{ color: 'var(--color-text-secondary)' }}
              >
                {t(
                  'postmortemDetail.timelineEmpty',
                  {},
                  { defaultValue: 'No dispatch telemetry recorded for the linked incident yet.' },
                )}
              </p>
            ) : (
              <ol className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
                {events.map((e) => (
                  <li
                    key={e.id}
                    className={cm.cn(cm.display('flex'), cm.alignItems('start'), cm.gap(3))}
                  >
                    <span
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.sp('py', 0.5),
                        cm.cornerRadius('default'),
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 9 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.flexShrink(0),
                        cm.sp('mt', 0.5),
                      )}
                      style={{
                        backgroundColor: 'var(--color-background-tertiary)',
                        color:
                          e.kind === 'trigger'
                            ? 'var(--color-severity-critical)'
                            : e.kind === 'ack'
                              ? 'var(--color-severity-warning)'
                              : 'var(--color-severity-resolved)',
                      }}
                    >
                      {e.kind}
                    </span>
                    <div className={cm.cn(cm.minW(0))}>
                      <p
                        className={cm.cn(cm.textSize('sm'))}
                        style={{ color: 'var(--color-text)' }}
                      >
                        {e.text}
                      </p>
                      <p
                        className={cm.cn(cm.fontFamily('mono'), cm.textSize({ px: 11 }))}
                        style={{ color: 'var(--color-text-tertiary)' }}
                      >
                        {e.actor} · {new Date(e.at).toLocaleString()}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </section>

        <section
          className={cm.cn(
            cm.minW(0),
            cm.when({ from: 'lg' }).columnSpan(5),
            cm.spaceBetween(4, 'vertical'),
          )}
        >
          {/* Telemetry snapshot at time of incident — facts from the linked record */}
          <div
            className={cm.cn(cm.cornerRadius('xl'), cm.sp('p', 5))}
            style={{
              backgroundColor: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
            }}
            data-mol-id="postmortem-telemetry"
          >
            <h2
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.sp('mb', 3),
              )}
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {t(
                'postmortemDetail.telemetryHeading',
                {},
                { defaultValue: 'Telemetry At Time of Incident' },
              )}
            </h2>
            {pm.incident ? (
              <dl className={cm.cn(cm.display('grid'), cm.gridColumns(2), cm.gap(3))}>
                {[
                  {
                    label: t('postmortemDetail.telemetryService', {}, { defaultValue: 'Service' }),
                    value: pm.incident.service,
                  },
                  {
                    label: t(
                      'postmortemDetail.telemetrySeverity',
                      {},
                      { defaultValue: 'Severity' },
                    ),
                    value: pm.incident.severity,
                  },
                  {
                    label: t('postmortemDetail.telemetryStatus', {}, { defaultValue: 'Status' }),
                    value: pm.incident.status,
                  },
                  {
                    label: t(
                      'postmortemDetail.telemetryTriggered',
                      {},
                      { defaultValue: 'Triggered' },
                    ),
                    value: fmtDate(pm.incident.triggered_at),
                  },
                  {
                    label: t(
                      'postmortemDetail.telemetryResolved',
                      {},
                      { defaultValue: 'Resolved' },
                    ),
                    value: fmtDate(pm.incident.resolved_at),
                  },
                  {
                    label: t('postmortemDetail.telemetryItems', {}, { defaultValue: 'Open items' }),
                    value: String(pm.open_action_items),
                  },
                ].map((row) => (
                  <div key={row.label}>
                    <dt
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 9 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                      )}
                      style={{ color: 'var(--color-text-tertiary)' }}
                    >
                      {row.label}
                    </dt>
                    <dd
                      className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.textTruncate)}
                      style={{ color: 'var(--color-text)' }}
                    >
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p
                className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'))}
                style={{ color: 'var(--color-text-secondary)' }}
              >
                {t(
                  'postmortemDetail.telemetryNone',
                  {},
                  { defaultValue: 'This retrospective is not linked to an incident record.' },
                )}
              </p>
            )}
          </div>

          {/* Required reviewers — derived from action-item owners */}
          <div
            className={cm.cn(cm.cornerRadius('xl'), cm.sp('p', 5))}
            style={{
              backgroundColor: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
            }}
            data-mol-id="postmortem-reviewers"
          >
            <h2
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.sp('mb', 3),
              )}
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {t('postmortemDetail.reviewersHeading', {}, { defaultValue: 'Required Reviewers' })}
            </h2>
            <div className={cm.cn(cm.display('flex'), cm.flexWrap('wrap'), cm.gap(2))}>
              {(Array.from(
                new Set(
                  pm.action_items.map((i) => i.owner_name).filter((n): n is string => Boolean(n)),
                ),
              ).length > 0
                ? Array.from(
                    new Set(
                      pm.action_items
                        .map((i) => i.owner_name)
                        .filter((n): n is string => Boolean(n)),
                    ),
                  )
                : [
                    t(
                      'postmortemDetail.reviewersFallback',
                      {},
                      { defaultValue: 'Assign action-item owners to build the review roster' },
                    ),
                  ]
              ).map((name) => (
                <span
                  key={name}
                  className={cm.cn(
                    cm.sp('px', 2.5),
                    cm.sp('py', 1),
                    cm.cornerRadius('full'),
                    cm.fontFamily('mono'),
                    cm.textSize({ px: 11 }),
                    cm.borderWidth(),
                  )}
                  style={{
                    borderColor: 'var(--color-border-secondary)',
                    color: 'var(--color-text)',
                  }}
                >
                  {name}
                </span>
              ))}
            </div>
          </div>

          {/* War room artifacts — the real records this retrospective draws on */}
          <div
            className={cm.cn(cm.cornerRadius('xl'), cm.sp('p', 5))}
            style={{
              backgroundColor: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
            }}
            data-mol-id="postmortem-artifacts"
          >
            <h2
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.sp('mb', 3),
              )}
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {t('postmortemDetail.artifactsHeading', {}, { defaultValue: 'War Room Artifacts' })}
            </h2>
            <ul className={cm.cn(cm.spaceBetween(2, 'vertical'), cm.textSize('sm'))}>
              {pm.incident ? (
                <li>
                  <Link
                    to={`/incidents/${pm.incident.id}`}
                    data-mol-id="postmortem-artifact-incident"
                    className={cm.cn(
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(1.5),
                      cm.when({ on: 'hover' }).opacity(80),
                    )}
                    style={{ color: BRAND_COLOR }}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                      aria-hidden="true"
                    >
                      menu_book
                    </span>
                    {t(
                      'postmortemDetail.artifactIncident',
                      {},
                      { defaultValue: 'Incident record & full dispatch timeline' },
                    )}
                  </Link>
                </li>
              ) : null}
              <li
                className={cm.cn(cm.display('inline-flex'), cm.alignItems('center'), cm.gap(1.5))}
                style={{ color: 'var(--color-text-secondary)' }}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  article
                </span>
                {t(
                  'postmortemDetail.artifactDoc',
                  { status: pm.status },
                  { defaultValue: 'This document — auto-compiled markdown ({{status}})' },
                )}
              </li>
              <li
                className={cm.cn(cm.display('inline-flex'), cm.alignItems('center'), cm.gap(1.5))}
                style={{ color: 'var(--color-text-secondary)' }}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  fact_check
                </span>
                {t(
                  'postmortemDetail.artifactFactors',
                  { count: pm.contributing_factors.length },
                  { defaultValue: '{{count}} contributing factor(s) on record' },
                )}
              </li>
            </ul>
          </div>
        </section>
      </section>
    </div>
  )
}
