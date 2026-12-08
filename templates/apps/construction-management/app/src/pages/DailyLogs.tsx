import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { ProjectNav } from '../components/ProjectNav.js'
import { dayKeyOffset, formatDate, formatDateLong, labelize } from '../lib/format.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface LogEntry {
  id: string
  area: string
  work_performed: string
}

interface DailyLog {
  id: string
  project_id: string
  project: string
  log_date: string
  weather: string
  crew_count: number
  hours: number
  notes: string
  entries: LogEntry[]
}

interface PunchLite {
  id: string
  location: string
  severity: string
  status: string
  closed_at: string | null
}

const WEATHER = [
  'sunny',
  'partly_cloudy',
  'cloudy',
  'rain',
  'snow',
  'wind',
  'extreme_heat',
  'extreme_cold',
] as const

/** Lines in the daily record that read as equipment or material movement. */
const DELIVERY_PATTERN =
  /\b(deliver\w*|crane|truck\w*|staged|received|hoist\w*|boom|mixer|forklift|batch|rigg\w*|unloaded|hauled)\b/i

export function DailyLogs() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { projectId } = useParams<{ projectId: string }>()
  const [logs, setLogs] = useState<DailyLog[]>([])
  const [punch, setPunch] = useState<PunchLite[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Create form
  const [showForm, setShowForm] = useState(false)
  const [logDate, setLogDate] = useState(dayKeyOffset(0))
  const [weather, setWeather] = useState<string>('sunny')
  const [crewCount, setCrewCount] = useState('')
  const [hours, setHours] = useState('')
  const [notes, setNotes] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // Entry form (per selected log)
  const [entryLogId, setEntryLogId] = useState<string | null>(null)
  const [entryArea, setEntryArea] = useState('')
  const [entryWork, setEntryWork] = useState('')
  const [entryError, setEntryError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    if (!projectId) return
    setLoading(true)
    http
      .get(`/api/daily-logs?project_id=${projectId}`)
      .then((res) => {
        if (!cancelled) setLogs(unwrapList<DailyLog>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('dailyLogs.loadError', {}, { defaultValue: 'Failed to load daily logs.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    // The inspection sign-off queue comes from the punch list (open
    // high-severity items hold for inspection; closed items carry the
    // sign-off timestamp).
    http
      .get(`/api/punch-items?project_id=${projectId}`)
      .then((res) => {
        if (!cancelled) setPunch(unwrapList<PunchLite>(res))
      })
      .catch(() => {
        /* the ledger sections degrade gracefully without punch data */
      })
    return () => {
      cancelled = true
    }
  }, [http, projectId, t])

  // Delivery / equipment ledger — the lines from the daily record where
  // material or iron moved, pulled from the notes and work entries.
  const deliveryLedger = logs
    .flatMap((log) => {
      const rows: Array<{ logId: string; date: string; area: string; line: string }> = []
      if (log.notes && DELIVERY_PATTERN.test(log.notes)) {
        rows.push({ logId: log.id, date: log.log_date, area: '—', line: log.notes })
      }
      for (const entry of log.entries) {
        if (DELIVERY_PATTERN.test(entry.work_performed)) {
          rows.push({
            logId: log.id,
            date: log.log_date,
            area: entry.area,
            line: entry.work_performed,
          })
        }
      }
      return rows
    })
    .slice(0, 8)

  // Mandatory inspections & official sign-offs — open high-severity punch
  // items are the holds awaiting the inspector; closed items are signed off.
  const signOffsPending = punch.filter((p) => p.status !== 'closed' && p.severity === 'high')
  const signOffsDone = punch
    .filter((p) => p.status === 'closed' && p.closed_at)
    .slice(-3)
    .reverse()

  async function handleCreate(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    if (!projectId) return
    setSaving(true)
    setFormError(null)
    try {
      const res = await http.post('/api/daily-logs', {
        project_id: projectId,
        log_date: logDate,
        weather,
        crew_count: crewCount ? Number(crewCount) : 0,
        hours: hours ? Number(hours) : 0,
        notes,
      })
      const created = (res as unknown as { data?: DailyLog }).data
      if (created) setLogs((prev) => [created, ...prev])
      setShowForm(false)
      setNotes('')
      setCrewCount('')
      setHours('')
      track({
        name: 'dailylog.filed',
        properties: {
          project_id: projectId,
          daily_log_id: created?.id ?? null,
          crew_count: created?.crew_count ?? null,
        },
      })
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : t('dailyLogs.createError', {}, { defaultValue: 'Failed to file the daily log.' }),
      )
    } finally {
      setSaving(false)
    }
  }

  async function handleAddEntry(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    if (!entryLogId) return
    setEntryError(null)
    try {
      await http.post(`/api/daily-logs/${entryLogId}/entries`, {
        area: entryArea,
        work_performed: entryWork,
      })
      const refreshed = await http.get(`/api/daily-logs/${entryLogId}`)
      const fresh = unwrapSingle<DailyLog>(refreshed)
      if (fresh) setLogs((prev) => prev.map((l) => (l.id === entryLogId ? fresh : l)))
      track({
        name: 'dailylog.entry_added',
        properties: { project_id: projectId, daily_log_id: entryLogId },
      })
      setEntryLogId(null)
      setEntryArea('')
      setEntryWork('')
    } catch (err) {
      setEntryError(
        err instanceof Error
          ? err.message
          : t('dailyLogs.entryError', {}, { defaultValue: 'Failed to add the entry.' }),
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
            {t('dailyLogs.heading', {}, { defaultValue: 'Daily logs' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {t(
              'dailyLogs.subheading',
              { count: logs.length },
              { defaultValue: '{{count}} logs on file' },
            )}
          </p>
        </div>
        <button
          type="button"
          data-mol-id="daily-logs-new-button"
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
            ? t('dailyLogs.cancelNew', {}, { defaultValue: 'Cancel' })
            : t('dailyLogs.newButton', {}, { defaultValue: "File today's log" })}
        </button>
      </header>

      <ProjectNav projectId={projectId ?? ''} />

      {showForm && (
        <form
          data-mol-id="daily-logs-new-form"
          onSubmit={handleCreate}
          className={cm.cn(cm.card(), cm.sp('p', 6), cm.spaceBetween(4, 'vertical'))}
        >
          <div
            className={cm.cn(
              cm.grid({ cols: 1, gap: 'md' }),
              cm.when({ from: 'md' }).gridColumns(4),
            )}
          >
            <label className={cm.cn(cm.display('block'), cm.spaceBetween(1, 'vertical'))}>
              <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                {t('dailyLogs.field.date', {}, { defaultValue: 'Date' })}
              </span>
              <input
                type="date"
                required
                value={logDate}
                onChange={(e) => setLogDate(e.target.value)}
                data-mol-id="daily-logs-field-date"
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
                {t('dailyLogs.field.weather', {}, { defaultValue: 'Weather' })}
              </span>
              <select
                value={weather}
                onChange={(e) => setWeather(e.target.value)}
                data-mol-id="daily-logs-field-weather"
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
                {WEATHER.map((w) => (
                  <option key={w} value={w}>
                    {t(`dailyLogs.weather.${w}`, {}, { defaultValue: labelize(w) })}
                  </option>
                ))}
              </select>
            </label>
            <label className={cm.cn(cm.display('block'), cm.spaceBetween(1, 'vertical'))}>
              <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                {t('dailyLogs.field.crew', {}, { defaultValue: 'Crew on site' })}
              </span>
              <input
                type="number"
                min="0"
                value={crewCount}
                onChange={(e) => setCrewCount(e.target.value)}
                data-mol-id="daily-logs-field-crew"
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
                placeholder="24"
              />
            </label>
            <label className={cm.cn(cm.display('block'), cm.spaceBetween(1, 'vertical'))}>
              <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                {t('dailyLogs.field.hours', {}, { defaultValue: 'Hours worked' })}
              </span>
              <input
                type="number"
                min="0"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                data-mol-id="daily-logs-field-hours"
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
                placeholder="192"
              />
            </label>
          </div>
          <label className={cm.cn(cm.display('block'), cm.spaceBetween(1, 'vertical'))}>
            <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
              {t('dailyLogs.field.notes', {}, { defaultValue: 'Delays / notes' })}
            </span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              data-mol-id="daily-logs-field-notes"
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
          {formError && (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))} role="alert">
              {formError}
            </p>
          )}
          <button
            type="submit"
            disabled={saving || !projectId}
            data-mol-id="daily-logs-create-submit"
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
              ? t('dailyLogs.saving', {}, { defaultValue: 'Filing…' })
              : t('dailyLogs.submit', {}, { defaultValue: 'File log' })}
          </button>
        </form>
      )}

      {error ? (
        <p className={cm.cn(cm.sp('py', 12), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 12), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('common.loading', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : logs.length === 0 ? (
        <p
          className={cm.cn(
            cm.card(),
            cm.sp('p', 12),
            cm.textCenter,
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('dailyLogs.empty', {}, { defaultValue: 'No logs yet — file the first daily log.' })}
        </p>
      ) : (
        <div className={cm.spaceBetween(5, 'vertical')}>
          {logs.map((log) => (
            <article
              key={log.id}
              data-mol-id={`daily-log-${log.id}`}
              className={cm.cn(cm.card(), cm.sp('p', 6))}
            >
              <div
                className={cm.flex({
                  align: 'center',
                  justify: 'between',
                  gap: 'md',
                  wrap: 'wrap',
                })}
              >
                <div>
                  <h2 className={cm.cn(cm.textSize('base'), cm.fontWeight('semibold'))}>
                    {formatDateLong(log.log_date)}
                  </h2>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.sp('mt', 1),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(
                      `dailyLogs.weather.${log.weather}`,
                      {},
                      { defaultValue: labelize(log.weather) },
                    )}{' '}
                    ·{' '}
                    {t(
                      'dailyLogs.crew',
                      { count: log.crew_count },
                      { defaultValue: '{{count}} on site' },
                    )}{' '}
                    ·{' '}
                    {t(
                      'dailyLogs.hours',
                      { hours: log.hours },
                      { defaultValue: '{{hours}} hours worked' },
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  data-mol-id={`daily-log-add-entry-${log.id}`}
                  onClick={() => setEntryLogId(entryLogId === log.id ? null : log.id)}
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
                  {t('dailyLogs.addEntry', {}, { defaultValue: '+ Work entry' })}
                </button>
              </div>

              {log.notes ? (
                <p
                  className={cm.cn(
                    cm.sp('mt', 3),
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.italic,
                  )}
                >
                  {log.notes}
                </p>
              ) : null}

              {entryLogId === log.id && (
                <form
                  onSubmit={handleAddEntry}
                  className={cm.cn(cm.sp('mt', 4), cm.spaceBetween(3, 'vertical'))}
                >
                  <div
                    className={cm.cn(
                      cm.grid({ cols: 1, gap: 'md' }),
                      cm.when({ from: 'md' }).gridColumns(3),
                    )}
                  >
                    <label className={cm.cn(cm.display('block'), cm.spaceBetween(1, 'vertical'))}>
                      <span className={cm.cn(cm.textSize('xs'), cm.fontWeight('semibold'))}>
                        {t('dailyLogs.entry.area', {}, { defaultValue: 'Area / grid location' })}
                      </span>
                      <input
                        required
                        value={entryArea}
                        onChange={(e) => setEntryArea(e.target.value)}
                        data-mol-id="daily-logs-entry-area"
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
                          'dailyLogs.entry.areaPlaceholder',
                          {},
                          { defaultValue: 'Level 2 — Grid C4' },
                        )}
                      />
                    </label>
                    <label
                      className={cm.cn(
                        cm.display('block'),
                        cm.spaceBetween(1, 'vertical'),
                        cm.when({ from: 'md' }).columnSpan(2),
                      )}
                    >
                      <span className={cm.cn(cm.textSize('xs'), cm.fontWeight('semibold'))}>
                        {t('dailyLogs.entry.work', {}, { defaultValue: 'Work performed' })}
                      </span>
                      <input
                        required
                        value={entryWork}
                        onChange={(e) => setEntryWork(e.target.value)}
                        data-mol-id="daily-logs-entry-work"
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
                  </div>
                  {entryError && (
                    <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))} role="alert">
                      {entryError}
                    </p>
                  )}
                  <button
                    disabled={!entryLogId}
                    type="submit"
                    data-mol-id="daily-logs-entry-submit"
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
                    {t('dailyLogs.entry.submit', {}, { defaultValue: 'Add entry' })}
                  </button>
                </form>
              )}

              {log.entries.length > 0 && (
                <ul
                  className={cm.cn(
                    cm.sp('mt', 4),
                    cm.divider('y'),
                    cm.dividerColor('outline-variant'),
                  )}
                >
                  {log.entries.map((entry) => (
                    <li
                      key={entry.id}
                      className={cm.cn(cm.flex({ gap: 'md', wrap: 'wrap' }), cm.sp('py', 3))}
                    >
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontWeight('semibold'),
                          cm.textColor('primary'),
                          cm.whiteSpace('nowrap'),
                          cm.sp('pt', 0.5),
                        )}
                      >
                        {entry.area}
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.textColor('on-surface-variant'),
                          cm.minW(0),
                        )}
                      >
                        {entry.work_performed}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </div>
      )}

      {/* Heavy equipment & material delivery ledger */}
      <section data-mol-id="daily-logs-delivery-ledger" className={cm.cn(cm.card(), cm.sp('p', 6))}>
        <h2 className={cm.cn(cm.textSize('base'), cm.fontWeight('semibold'))}>
          {t(
            'dailyLogs.deliveryLedger',
            {},
            { defaultValue: 'Heavy Equipment & Material Delivery Batch Ledger' },
          )}
        </h2>
        <p className={cm.cn(cm.textSize('xs'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}>
          {t(
            'dailyLogs.deliveryLedgerHint',
            {},
            {
              defaultValue:
                'Equipment and material movement pulled from the field notes and work entries above.',
            },
          )}
        </p>
        {deliveryLedger.length === 0 ? (
          <p
            className={cm.cn(cm.sp('mt', 4), cm.textSize('sm'), cm.textColor('on-surface-variant'))}
          >
            {t(
              'dailyLogs.deliveryLedgerEmpty',
              {},
              { defaultValue: 'No delivery or equipment lines in the log yet.' },
            )}
          </p>
        ) : (
          <ul
            className={cm.cn(cm.sp('mt', 4), cm.divider('y'), cm.dividerColor('outline-variant'))}
          >
            {deliveryLedger.map((row, idx) => (
              <li
                key={`${row.logId}-${idx}`}
                className={cm.cn(cm.flex({ gap: 'md' }), cm.sp('py', 2.5))}
              >
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.whiteSpace('nowrap'),
                    cm.sp('pt', 0.5),
                  )}
                >
                  {formatDate(row.date)}
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.textColor('primary'),
                    cm.whiteSpace('nowrap'),
                    cm.sp('pt', 0.5),
                  )}
                >
                  {row.area}
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.minW(0),
                  )}
                >
                  {row.line}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Mandatory inspections & official sign-offs */}
      <section data-mol-id="daily-logs-signoffs" className={cm.cn(cm.card(), cm.sp('p', 6))}>
        <h2 className={cm.cn(cm.textSize('base'), cm.fontWeight('semibold'))}>
          {t(
            'dailyLogs.signOffs',
            {},
            { defaultValue: 'Mandatory Daily Inspections & Official Sign-Offs' },
          )}
        </h2>
        <div
          className={cm.cn(
            cm.sp('mt', 4),
            cm.grid({ cols: 1, gap: 'lg' }),
            cm.when({ from: 'md' }).gridColumns(2),
          )}
        >
          <div className={cm.spaceBetween(2, 'vertical')}>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'dailyLogs.signOffsPending',
                { count: signOffsPending.length },
                { defaultValue: 'Awaiting sign-off ({{count}})' },
              )}
            </p>
            {signOffsPending.length === 0 ? (
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'dailyLogs.signOffsNone',
                  {},
                  { defaultValue: 'No high-severity holds waiting on an inspector.' },
                )}
              </p>
            ) : (
              signOffsPending.map((p) => (
                <div
                  key={p.id}
                  className={cm.flex({ align: 'center', justify: 'between', gap: 'sm' })}
                >
                  <span className={cm.cn(cm.textSize('sm'), cm.textTruncate)}>{p.location}</span>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.textColor('error'),
                      cm.whiteSpace('nowrap'),
                    )}
                  >
                    {t('dailyLogs.signOffHold', {}, { defaultValue: 'Hold — inspection required' })}
                  </span>
                </div>
              ))
            )}
          </div>
          <div className={cm.spaceBetween(2, 'vertical')}>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'dailyLogs.signOffsCleared',
                { count: signOffsDone.length },
                { defaultValue: 'Signed off ({{count}})' },
              )}
            </p>
            {signOffsDone.length === 0 ? (
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'dailyLogs.signOffsNoneYet',
                  {},
                  { defaultValue: 'No closed items with a sign-off timestamp yet.' },
                )}
              </p>
            ) : (
              signOffsDone.map((p) => (
                <div
                  key={p.id}
                  className={cm.flex({ align: 'center', justify: 'between', gap: 'sm' })}
                >
                  <span className={cm.cn(cm.textSize('sm'), cm.textTruncate)}>{p.location}</span>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.textColor('success'),
                      cm.whiteSpace('nowrap'),
                    )}
                  >
                    {p.closed_at ? formatDate(p.closed_at.slice(0, 10)) : ''}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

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

export default DailyLogs
