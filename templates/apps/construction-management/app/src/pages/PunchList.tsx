import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { ProjectNav } from '../components/ProjectNav.js'
import { SEVERITY_TONE, STATUS_TONE, StatusBadge } from '../components/StatusBadge.js'
import { daysSince, formatDate, formatDateTime } from '../lib/format.js'
import { unwrapList } from '../lib/unwrap.js'

interface PunchItem {
  id: string
  project_id: string
  project: string
  location: string
  severity: string
  description: string
  assignee: string | null
  status: string
  photo_url: string | null
  closed_at: string | null
  created_at: string
}

const SEVERITIES = ['low', 'medium', 'high'] as const
const STATUSES = ['all', 'open', 'in_progress', 'closed'] as const
type StatusFilter = (typeof STATUSES)[number]

/** Sentinel for the unassigned bucket in the accountability matrix. */
const UNASSIGNED_KEY = '__unassigned__'

export function PunchList() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { projectId } = useParams<{ projectId: string }>()
  const [items, setItems] = useState<PunchItem[]>([])
  const [status, setStatus] = useState<StatusFilter>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [showForm, setShowForm] = useState(false)
  const [location, setLocation] = useState('')
  const [severity, setSeverity] = useState<string>('medium')
  const [description, setDescription] = useState('')
  const [assignee, setAssignee] = useState('')
  const [photoUrl, setPhotoUrl] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const [assignId, setAssignId] = useState<string | null>(null)
  const [assignName, setAssignName] = useState('')

  useEffect(() => {
    let cancelled = false
    if (!projectId) return
    setLoading(true)
    http
      .get(`/api/punch-items?project_id=${projectId}`)
      .then((res) => {
        if (!cancelled) setItems(unwrapList<PunchItem>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('punch.loadError', {}, { defaultValue: 'Failed to load punch items.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, projectId, t])

  const visible = status === 'all' ? items : items.filter((i) => i.status === status)

  // Trade accountability matrix — live remediation status per assignee:
  // open vs closed counts and the oldest open item per trade.
  const matrix = Object.entries(
    items.reduce<Record<string, { open: number; closed: number; oldest: number }>>((acc, item) => {
      const key = item.assignee?.trim() || UNASSIGNED_KEY
      const entry = acc[key] ?? { open: 0, closed: 0, oldest: 0 }
      if (item.status === 'closed') {
        entry.closed += 1
      } else {
        entry.open += 1
        entry.oldest = Math.max(entry.oldest, daysSince(item.created_at) ?? 0)
      }
      acc[key] = entry
      return acc
    }, {}),
  )
    .map(([assignee, counts]) => ({ assignee, ...counts }))
    .sort((a, b) => b.open - a.open || a.assignee.localeCompare(b.assignee))
    .slice(0, 6)

  async function refresh(): Promise<void> {
    if (!projectId) return
    const res = await http.get(`/api/punch-items?project_id=${projectId}`)
    setItems(unwrapList<PunchItem>(res))
  }

  async function handleCreate(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    if (!projectId) return
    setSaving(true)
    setFormError(null)
    try {
      await http.post('/api/punch-items', {
        project_id: projectId,
        location,
        severity,
        description,
        assignee: assignee || null,
        photo_url: photoUrl || null,
      })
      await refresh()
      track({
        name: 'punchlist.item_filed',
        properties: { project_id: projectId, severity },
      })
      setShowForm(false)
      setLocation('')
      setDescription('')
      setAssignee('')
      setPhotoUrl('')
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : t('punch.createError', {}, { defaultValue: 'Failed to file the punch item.' }),
      )
    } finally {
      setSaving(false)
    }
  }

  async function transition(item: PunchItem, next: 'in_progress' | 'closed'): Promise<void> {
    try {
      await http.post(`/api/punch-items/${item.id}/status`, { status: next })
      await refresh()
      track({
        name: next === 'closed' ? 'punchlist.item_closed' : 'punchlist.item_started',
        properties: { project_id: item.project_id, punch_item_id: item.id, status: next },
      })
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('punch.statusError', {}, { defaultValue: 'Status change rejected.' }),
      )
    }
  }

  async function handleAssign(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    if (!assignId) return
    try {
      await http.put(`/api/punch-items/${assignId}`, { assignee: assignName || null })
      await refresh()
      setAssignId(null)
      setAssignName('')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('punch.assignError', {}, { defaultValue: 'Failed to assign.' }),
      )
    }
  }

  return (
    <div
      className={cm.cn(
        cm.sp('px', 4),
        cm.when({ from: 'md' }).sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('7xl'),
        cm.mxAuto,
        cm.spaceBetween(6, 'vertical'),
      )}
    >
      <header className={cm.flex({ align: 'center', justify: 'between', gap: 'md', wrap: 'wrap' })}>
        <div>
          <h1
            className={cm.cn(
              cm.textSize('2xl'),
              cm.when({ from: 'md' }).textSize('3xl'),
              cm.fontWeight('bold'),
              cm.wordBreak('anywhere'),
            )}
          >
            {t('punch.heading', {}, { defaultValue: 'Punch list' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {t(
              'punch.subheading',
              { open: items.filter((i) => i.status !== 'closed').length },
              { defaultValue: '{{open}} open items' },
            )}
          </p>
        </div>
        <button
          type="button"
          data-mol-id="punch-new-button"
          onClick={() => setShowForm((v) => !v)}
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.cornerRadius('md'),
            'brand-gradient',
            cm.textColor('on-primary'),
          )}
        >
          {showForm
            ? t('punch.cancelNew', {}, { defaultValue: 'Cancel' })
            : t('punch.newButton', {}, { defaultValue: 'File punch item' })}
        </button>
      </header>

      <ProjectNav projectId={projectId ?? ''} />

      {showForm && (
        <form
          data-mol-id="punch-new-form"
          onSubmit={handleCreate}
          className={cm.cn(cm.card(), cm.sp('p', 6), cm.spaceBetween(4, 'vertical'))}
        >
          <div
            className={cm.cn(
              cm.grid({ cols: 1, gap: 'md' }),
              cm.when({ from: 'md' }).gridColumns(2),
            )}
          >
            <label className={cm.cn(cm.display('block'), cm.spaceBetween(1, 'vertical'))}>
              <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                {t('punch.field.location', {}, { defaultValue: 'Location on plans' })}
              </span>
              <input
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                data-mol-id="punch-field-location"
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.minW(0),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.cornerRadius('md'),
                  cm.bgColor('surface'),
                )}
                placeholder={t(
                  'punch.field.locationPlaceholder',
                  {},
                  { defaultValue: 'Level 2 — Grid C4' },
                )}
              />
            </label>
            <label className={cm.cn(cm.display('block'), cm.spaceBetween(1, 'vertical'))}>
              <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                {t('punch.field.severity', {}, { defaultValue: 'Severity' })}
              </span>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value)}
                data-mol-id="punch-field-severity"
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.minW(0),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.cornerRadius('md'),
                  cm.bgColor('surface'),
                )}
              >
                {SEVERITIES.map((s) => (
                  <option key={s} value={s}>
                    {t(`punch.severity.${s}`, {}, { defaultValue: s.toUpperCase() })}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className={cm.cn(cm.display('block'), cm.spaceBetween(1, 'vertical'))}>
            <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
              {t('punch.field.description', {}, { defaultValue: 'Description' })}
            </span>
            <textarea
              required
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              data-mol-id="punch-field-description"
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.minW(0),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.cornerRadius('md'),
                cm.bgColor('surface'),
              )}
            />
          </label>
          <div
            className={cm.cn(
              cm.grid({ cols: 1, gap: 'md' }),
              cm.when({ from: 'md' }).gridColumns(2),
            )}
          >
            <label className={cm.cn(cm.display('block'), cm.spaceBetween(1, 'vertical'))}>
              <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                {t('punch.field.assignee', {}, { defaultValue: 'Assignee (optional)' })}
              </span>
              <input
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                data-mol-id="punch-field-assignee"
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.minW(0),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.cornerRadius('md'),
                  cm.bgColor('surface'),
                )}
              />
            </label>
            <label className={cm.cn(cm.display('block'), cm.spaceBetween(1, 'vertical'))}>
              <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                {t('punch.field.photo', {}, { defaultValue: 'Photo URL (optional)' })}
              </span>
              <input
                type="url"
                value={photoUrl}
                onChange={(e) => setPhotoUrl(e.target.value)}
                data-mol-id="punch-field-photo"
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.minW(0),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.cornerRadius('md'),
                  cm.bgColor('surface'),
                )}
                placeholder="https://…"
              />
            </label>
          </div>
          {formError && (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))} role="alert">
              {formError}
            </p>
          )}
          <button
            type="submit"
            disabled={saving || !projectId}
            data-mol-id="punch-create-submit"
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.cornerRadius('md'),
              'brand-gradient',
              cm.textColor('on-primary'),
              cm.when({ on: 'disabled' }).opacity(50),
            )}
          >
            {saving
              ? t('punch.saving', {}, { defaultValue: 'Filing…' })
              : t('punch.submit', {}, { defaultValue: 'File item' })}
          </button>
        </form>
      )}

      <nav
        aria-label={t('punch.filterLabel', {}, { defaultValue: 'Filter punch items by status' })}
        className={cm.flex({ gap: 'xs', align: 'center', wrap: 'wrap' })}
      >
        {STATUSES.map((s) => {
          const active = status === s
          return (
            <button
              key={s}
              type="button"
              onClick={() => setStatus(s)}
              aria-pressed={active}
              data-mol-id={`punch-filter-${s}`}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.textSize('xs'),
                cm.fontWeight('medium'),
                cm.cornerRadius('full'),
                active
                  ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                  : cm.cn(
                      cm.bgColor('surface'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.textColor('on-surface-variant'),
                    ),
              )}
            >
              {t(`punch.status.${s}`, {}, { defaultValue: s.replace(/_/g, ' ') })}
            </button>
          )
        })}
      </nav>

      {error ? (
        <p className={cm.cn(cm.sp('py', 12), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 12), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('common.loading', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : visible.length === 0 ? (
        <p
          className={cm.cn(
            cm.card(),
            cm.sp('p', 12),
            cm.textCenter,
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('punch.empty', {}, { defaultValue: 'No punch items match — the job is clean.' })}
        </p>
      ) : (
        <ul className={cm.spaceBetween(4, 'vertical')}>
          {visible.map((item) => (
            <li
              key={item.id}
              data-mol-id={`punch-item-${item.id}`}
              className={cm.cn(cm.card(), cm.sp('p', 5))}
            >
              <div
                className={cm.flex({
                  align: 'start',
                  justify: 'between',
                  gap: 'md',
                  wrap: 'wrap',
                })}
              >
                <div>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.textColor('primary'),
                    )}
                  >
                    {item.location}
                  </p>
                  <p className={cm.cn(cm.sp('mt', 1), cm.textSize('sm'))}>{item.description}</p>
                  <p
                    className={cm.cn(
                      cm.sp('mt', 2),
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(
                      'punch.filed',
                      { date: formatDate(item.created_at) },
                      { defaultValue: 'Filed {{date}}' },
                    )}
                    {item.assignee ? ` · ${item.assignee}` : ''}
                    {item.closed_at
                      ? ` · ${t('punch.closedAt', { date: formatDateTime(item.closed_at) }, { defaultValue: 'closed {{date}}' })}`
                      : ''}
                  </p>
                </div>
                <div className={cm.flex({ direction: 'col', gap: 'xs', align: 'end' })}>
                  <StatusBadge
                    value={item.severity}
                    tone={SEVERITY_TONE[item.severity] ?? 'neutral'}
                    translationKeyPrefix="punch.severity"
                  />
                  <StatusBadge
                    value={item.status}
                    tone={STATUS_TONE[item.status] ?? 'neutral'}
                    translationKeyPrefix="punch.status"
                  />
                </div>
              </div>

              {item.photo_url ? (
                <img
                  src={item.photo_url}
                  alt={t('punch.photoAlt', {}, { defaultValue: 'Punch item photo' })}
                  className={cm.cn(
                    cm.sp('mt', 3),
                    cm.cornerRadius('md'),
                    cm.h(32),
                    cm.w('auto'),
                    cm.objectFit('cover'),
                  )}
                />
              ) : null}

              {item.status !== 'closed' && (
                <div
                  className={cm.cn(
                    cm.sp('mt', 3),
                    cm.flex({ gap: 'sm', align: 'center', wrap: 'wrap' }),
                  )}
                >
                  {item.status === 'open' && (
                    <button
                      type="button"
                      data-mol-id={`punch-start-${item.id}`}
                      onClick={() => transition(item, 'in_progress')}
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 2),
                        cm.textSize('xs'),
                        cm.fontWeight('medium'),
                        cm.cornerRadius('md'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant'),
                        cm.when({ on: 'hover' }).bgColor('surface-container'),
                      )}
                    >
                      {t('punch.start', {}, { defaultValue: 'Start work' })}
                    </button>
                  )}
                  <button
                    type="button"
                    data-mol-id={`punch-assign-${item.id}`}
                    onClick={() => setAssignId(assignId === item.id ? null : item.id)}
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 2),
                      cm.textSize('xs'),
                      cm.fontWeight('medium'),
                      cm.cornerRadius('md'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container'),
                    )}
                  >
                    {item.assignee
                      ? t('punch.reassign', {}, { defaultValue: 'Reassign' })
                      : t('punch.assign', {}, { defaultValue: 'Assign' })}
                  </button>
                  <button
                    type="button"
                    data-mol-id={`punch-close-${item.id}`}
                    onClick={() => transition(item, 'closed')}
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 2),
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.cornerRadius('md'),
                      cm.bgColor('primary'),
                      cm.textColor('on-primary'),
                      cm.when({ on: 'hover' }).opacity(90),
                    )}
                  >
                    {t('punch.close', {}, { defaultValue: 'Close out' })}
                  </button>
                </div>
              )}

              {assignId === item.id && (
                <form
                  onSubmit={handleAssign}
                  className={cm.cn(
                    cm.sp('mt', 3),
                    cm.flex({ gap: 'sm', align: 'end', wrap: 'wrap' }),
                  )}
                >
                  <label className={cm.cn(cm.display('block'), cm.spaceBetween(1, 'vertical'))}>
                    <span className={cm.cn(cm.textSize('xs'), cm.fontWeight('semibold'))}>
                      {t('punch.assignTo', {}, { defaultValue: 'Assign to' })}
                    </span>
                    <input
                      required
                      value={assignName}
                      onChange={(e) => setAssignName(e.target.value)}
                      data-mol-id="punch-assign-name"
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 2),
                        cm.textSize('sm'),
                        cm.minW(0),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant'),
                        cm.cornerRadius('md'),
                        cm.bgColor('surface'),
                      )}
                    />
                  </label>
                  <button
                    disabled={!assignId}
                    type="submit"
                    data-mol-id="punch-assign-submit"
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 2),
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.cornerRadius('md'),
                      'brand-gradient',
                      cm.textColor('on-primary'),
                    )}
                  >
                    {t('punch.assignSave', {}, { defaultValue: 'Save' })}
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}

      {/* Trade accountability matrix */}
      {matrix.length > 0 && (
        <section
          data-mol-id="punch-accountability-matrix"
          className={cm.cn(cm.card(), cm.sp('p', 6))}
        >
          <h2 className={cm.cn(cm.textSize('base'), cm.fontWeight('semibold'))}>
            {t('punch.matrix', {}, { defaultValue: 'Trade Accountability Matrix' })}
          </h2>
          <p
            className={cm.cn(cm.textSize('xs'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {t(
              'punch.matrixHint',
              {},
              {
                defaultValue:
                  'Live remediation status per assignee — open holds, closures, and the oldest open item.',
              },
            )}
          </p>
          <ul
            className={cm.cn(cm.sp('mt', 4), cm.divider('y'), cm.dividerColor('outline-variant'))}
          >
            {matrix.map((row) => (
              <li
                key={row.assignee}
                className={cm.flex({
                  align: 'center',
                  justify: 'between',
                  gap: 'md',
                  wrap: 'wrap',
                })}
              >
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.minW(0),
                    cm.textTruncate,
                  )}
                >
                  {row.assignee === UNASSIGNED_KEY
                    ? t('punch.matrixUnassigned', {}, { defaultValue: 'Unassigned' })
                    : row.assignee}
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.whiteSpace('nowrap'),
                  )}
                >
                  {t(
                    'punch.matrixCounts',
                    { open: row.open, closed: row.closed },
                    { defaultValue: '{{open}} open · {{closed}} closed' },
                  )}
                  {row.oldest > 0
                    ? ` · ${t(
                        'punch.matrixOldest',
                        { days: row.oldest },
                        { defaultValue: 'oldest {{days}}d' },
                      )}`
                    : ''}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p>
        <Link
          to={projectId ? `/projects/${projectId}` : '/projects'}
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          {t('project.backToOverview', {}, { defaultValue: '← Back to project overview' })}
        </Link>
      </p>
    </div>
  )
}

export default PunchList
