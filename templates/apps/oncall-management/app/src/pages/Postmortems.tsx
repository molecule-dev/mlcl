import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BRAND_COLOR } from '../branding.js'
import { type Severity, SeverityPill } from '../components/SeverityPill.js'
import { unwrapList } from '../lib/unwrap.js'

interface IncidentOption {
  id: string
  title: string
  service: string
}

interface PostmortemRow {
  id: string
  incident_id: string
  title: string
  summary: string
  contributing_factors: string[]
  status: 'draft' | 'published'
  open_action_items: number
  incident: {
    id: string
    title: string
    severity: Severity
    status: string
    service: string
    triggered_at: string
    resolved_at: string | null
  } | null
}

export function Postmortems() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [postmortems, setPostmortems] = useState<PostmortemRow[]>([])
  const [incidents, setIncidents] = useState<IncidentOption[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [incidentId, setIncidentId] = useState('')

  const refetch = useCallback(() => {
    setLoading(true)
    return http
      .get('/api/postmortems')
      .then((res) => setPostmortems(unwrapList<PostmortemRow>(res)))
      .catch(() =>
        setError(t('postmortems.loadError', {}, { defaultValue: "Couldn't load postmortems." })),
      )
      .finally(() => setLoading(false))
  }, [http, t])

  useEffect(() => {
    refetch()
  }, [refetch])

  useEffect(() => {
    http
      .get('/api/incidents?status=resolved&limit=100')
      .then((res) => {
        setIncidents(
          unwrapList<IncidentOption>(res).map((i) => ({
            id: i.id,
            title: i.title,
            service: i.service,
          })),
        )
      })
      .catch(() => {})
  }, [http])

  /** Resolved incidents that don't have a postmortem yet. */
  const candidates = useMemo(() => {
    const withPm = new Set(postmortems.map((pm) => pm.incident_id))
    return incidents.filter((i) => !withPm.has(i.id))
  }, [incidents, postmortems])

  const onCreate = async () => {
    if (!incidentId) return
    setSaving(true)
    setError(null)
    try {
      const res = await http.post('/api/postmortems', { incident_id: incidentId })
      const created = res.data as { id?: string } | undefined
      setIncidentId('')
      if (created?.id) {
        void track({
          name: 'postmortem.created',
          properties: { postmortem_id: created.id, incident_id: incidentId },
        })
        navigate(`/postmortems/${created.id}`)
        return
      }
      await refetch()
    } catch (_error) {
      setError(t('postmortems.createError', {}, { defaultValue: "Couldn't start the postmortem." }))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8))}>
      <header className={cm.cn(cm.sp('mb', 8))}>
        <p
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.sp('mb', 2),
          )}
          style={{ color: BRAND_COLOR }}
        >
          {t('postmortems.eyebrow', {}, { defaultValue: '$ klaxon retro ls' })}
        </p>
        <h1
          className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
          style={{ color: 'var(--color-text)' }}
        >
          {t('nav.postmortems', {}, { defaultValue: 'Postmortems' })}
        </h1>
        <p
          className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1))}
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {t(
            'postmortems.subheading',
            {},
            { defaultValue: 'Blameless reviews: what broke, why, and who is fixing it.' },
          )}
        </p>
      </header>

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

      {loading ? (
        <p
          className={cm.cn(cm.sp('py', 16), cm.textCenter)}
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {t('postmortems.loading', {}, { defaultValue: 'Loading postmortems…' })}
        </p>
      ) : postmortems.length === 0 ? (
        <div
          className={cm.cn(cm.sp('py', 16), cm.textCenter)}
          style={{ color: 'var(--color-text-secondary)' }}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize('5xl'),
              cm.opacity(40),
              cm.sp('mb', 3),
              cm.display('inline-block'),
            )}
            aria-hidden="true"
          >
            history_edu
          </span>
          <p className={cm.cn(cm.textSize('sm'))}>
            {t(
              'postmortems.empty',
              {},
              { defaultValue: 'No postmortems yet — resolve an incident and write the first one.' },
            )}
          </p>
        </div>
      ) : (
        <ul className={cm.cn(cm.spaceBetween(4, 'vertical'), cm.sp('mb', 8))}>
          {postmortems.map((pm) => (
            <li key={pm.id}>
              <Link
                to={`/postmortems/${pm.id}`}
                data-mol-id={`postmortem-card-${pm.id}`}
                className={cm.cn(
                  cm.display('block'),
                  cm.cornerRadius('xl'),
                  cm.sp('p', 5),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                )}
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
                    cm.sp('mb', 2),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(1),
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
                  {pm.incident ? <SeverityPill severity={pm.incident.severity} /> : null}
                  {pm.open_action_items > 0 ? (
                    <span
                      className={cm.cn(
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                        cm.gap(1),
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
                        backgroundColor: 'var(--color-severity-new-light)',
                        color: 'var(--color-severity-new)',
                      }}
                    >
                      {t(
                        'postmortems.openItems',
                        { count: pm.open_action_items },
                        { defaultValue: '{{count}} open item(s)' },
                      )}
                    </span>
                  ) : null}
                </div>
                <h2
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('tight'),
                  )}
                  style={{ color: 'var(--color-text)' }}
                >
                  {pm.title}
                </h2>
                <p
                  className={cm.cn(
                    cm.sp('mt', 1),
                    cm.textSize('sm'),
                    cm.lineClamp(2),
                    cm.maxW('3xl'),
                  )}
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {pm.summary}
                </p>
                {pm.incident ? (
                  <p
                    className={cm.cn(
                      cm.sp('mt', 2),
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 11 }),
                    )}
                    style={{ color: 'var(--color-text-tertiary)' }}
                  >
                    {pm.incident.service} · {pm.contributing_factors.length}{' '}
                    {t('postmortems.factors', {}, { defaultValue: 'contributing factors' })}
                  </p>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <section
        className={cm.cn(cm.cornerRadius('xl'), cm.sp('p', 5))}
        style={{
          backgroundColor: 'var(--color-surface)',
          border: '1px solid var(--color-border)',
        }}
      >
        <h2
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
            cm.sp('mb', 2),
          )}
          style={{ color: 'var(--color-text)' }}
        >
          {t('postmortems.startNew', {}, { defaultValue: 'Draft New Retrospective' })}
        </h2>
        <p
          className={cm.cn(cm.textSize('sm'), cm.sp('mb', 4))}
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {t(
            'postmortems.startHint',
            {},
            { defaultValue: 'Pick a resolved incident without a review yet.' },
          )}
        </p>
        {candidates.length === 0 ? (
          <p
            className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'))}
            style={{ color: 'var(--color-text-secondary)' }}
          >
            {t(
              'postmortems.noCandidates',
              {},
              { defaultValue: 'Every resolved incident already has a postmortem.' },
            )}
          </p>
        ) : (
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.flexWrap('wrap'),
            )}
          >
            <select
              value={incidentId}
              onChange={(e) => setIncidentId(e.target.value)}
              aria-label={t('postmortems.pickIncident', {}, { defaultValue: 'Pick an incident' })}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.cornerRadius('md'),
                cm.textSize('sm'),
                cm.outline('none'),
                cm.flexFactor(1),
                cm.minW({ rem: 16 }),
              )}
              style={{
                backgroundColor: 'var(--color-input-background)',
                border: '1px solid var(--color-border)',
                color: 'var(--color-text)',
              }}
              data-mol-id="postmortem-incident-select"
            >
              <option value="">
                {t(
                  'postmortems.pickIncidentOption',
                  {},
                  { defaultValue: 'Pick a resolved incident…' },
                )}
              </option>
              {candidates.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!incidentId || saving}
              onClick={onCreate}
              data-mol-id="postmortem-create-submit"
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
                ? t('postmortems.creating', {}, { defaultValue: 'Creating…' })
                : t('postmortems.createSubmit', {}, { defaultValue: 'Create postmortem' })}
            </button>
          </div>
        )}
      </section>
    </div>
  )
}
