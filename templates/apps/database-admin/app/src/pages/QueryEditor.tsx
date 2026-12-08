import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { DatabaseAdminLayout } from '../components/DatabaseAdminLayout.js'
import { apiGet, apiPost } from '../lib/api.js'

interface TableRow {
  schema: string
  name: string
  type: 'table' | 'view'
}

interface ExecuteResult {
  rows: Array<Record<string, unknown>>
  row_count: number
  columns?: Array<{ name: string; dataType?: string }>
  duration_ms?: number
}

export function QueryEditor() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { connectionId } = useParams<{ connectionId: string }>()
  const [tables, setTables] = useState<TableRow[]>([])
  const [tablesError, setTablesError] = useState<string | null>(null)
  const [tablesLoading, setTablesLoading] = useState(true)
  const [sql, setSql] = useState('select 1 as ping')
  const [result, setResult] = useState<ExecuteResult | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [running, setRunning] = useState(false)
  const [saveName, setSaveName] = useState('')
  const [saveOk, setSaveOk] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!connectionId) return
    setTablesError(null)
    setTablesLoading(true)
    void apiGet<TableRow[]>(http, `/api/schema/tables?connection_id=${connectionId}`)
      .then((rows) => {
        setTables(Array.isArray(rows) ? rows : [])
        setTablesLoading(false)
      })
      .catch((e: Error) => {
        setTablesError(e.message ?? 'load failed')
        setTablesLoading(false)
      })
  }, [connectionId, http])

  const runQuery = useCallback(async () => {
    if (!connectionId) return
    setRunning(true)
    setErrorMsg(null)
    setResult(null)
    try {
      const res = await apiPost<ExecuteResult>(http, '/api/queries/execute', {
        connection_id: connectionId,
        sql,
      })
      setResult(res)
      track({
        name: 'query.executed',
        properties: {
          connection_id: connectionId,
          row_count: res?.row_count ?? 0,
          duration_ms: res?.duration_ms ?? 0,
        },
      })
    } catch (e) {
      const err = e as { response?: { data?: { error?: string } }; message?: string }
      setErrorMsg(err?.response?.data?.error ?? err?.message ?? 'execution failed')
    } finally {
      setRunning(false)
    }
  }, [connectionId, http, sql])

  const saveSnippet = useCallback(async () => {
    if (!connectionId || !saveName.trim()) return
    setSaveOk(false)
    setSaving(true)
    try {
      const saved = await apiPost<{ id?: string }>(http, '/api/queries/saved', {
        connection_id: connectionId,
        name: saveName.trim(),
        sql,
      })
      setSaveOk(true)
      track({
        name: 'query.saved',
        properties: { connection_id: connectionId, saved_query_id: saved?.id },
      })
    } catch (e) {
      setErrorMsg((e as Error).message ?? 'save failed')
    } finally {
      setSaving(false)
    }
  }, [connectionId, http, saveName, sql])

  return (
    <DatabaseAdminLayout>
      <div
        data-mol-id="qe-page"
        className={cm.cn(cm.flexFactor(1), cm.overflow('auto', 'y'), cm.sp('p', 6))}
        aria-label={t('queryEditor.title', {}, { defaultValue: 'Query editor' })}
      >
        <header
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('between'),
            cm.sp('mb', 4),
          )}
        >
          <h1 className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'))}>
            {t('queryEditor.title', {}, { defaultValue: 'Query editor' })}
          </h1>
          {connectionId && (
            <Link
              to={`/schema/${connectionId}`}
              className={cm.cn(
                cm.cornerRadius('default'),
                cm.sp('px', 2),
                cm.sp('py', 2),
                cm.textSize('xs'),
                cm.textDecoration('underline'),
              )}
            >
              {t('queryEditor.openSchema', {}, { defaultValue: 'Schema' })}
            </Link>
          )}
        </header>

        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.gap(4),
            cm.when({ from: 'md' }).gridColumns(12),
          )}
        >
          <aside
            className={cm.cn(
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.borderColor('border'),
              cm.bgColor('surface'),
              cm.sp('p', 3),
              cm.when({ from: 'md' }).columnSpan(3),
            )}
          >
            <h2
              className={cm.cn(
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                'text-muted',
                cm.sp('mb', 2),
              )}
            >
              {t('queryEditor.tables', {}, { defaultValue: 'Tables' })}
            </h2>
            {tablesError ? (
              <div className={cm.cn(cm.textSize('xs'), cm.textColor('error'))}>{tablesError}</div>
            ) : tablesLoading ? (
              <div className={cm.cn(cm.textSize('xs'), 'text-muted')}>
                {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
              </div>
            ) : tables.length === 0 ? (
              <div className={cm.cn(cm.textSize('xs'), 'text-muted')}>
                {t('queryEditor.noTables', {}, { defaultValue: 'No tables' })}
              </div>
            ) : (
              <ul
                className={cm.cn(
                  cm.spaceBetween(1, 'vertical'),
                  cm.fontFamily('mono'),
                  cm.textSize('xs'),
                )}
              >
                {tables.map((tbl) => (
                  <li key={`${tbl.schema}.${tbl.name}`}>
                    <button
                      type="button"
                      data-mol-id={`qe-table-${tbl.name}`}
                      onClick={() =>
                        setSql(
                          (s) => `${s.trim() ? s + '\n' : ''}select * from ${tbl.name} limit 100`,
                        )
                      }
                      className={cm.cn(
                        cm.w('full'),
                        cm.cornerRadius('default'),
                        cm.sp('px', 2),
                        cm.sp('py', 2),
                        cm.textAlign('left'),
                        'hover:bg-bg',
                      )}
                    >
                      {tbl.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </aside>

          <section
            className={cm.cn(
              cm.minW(0),
              cm.spaceBetween(3, 'vertical'),
              cm.when({ from: 'md' }).columnSpan(9),
            )}
          >
            <textarea
              data-mol-id="qe-textarea"
              value={sql}
              onChange={(e) => setSql(e.target.value)}
              spellCheck={false}
              className={cm.cn(
                cm.h(48),
                cm.w('full'),
                cm.cornerRadius('default'),
                cm.borderWidth(),
                cm.borderColor('border'),
                'bg-bg',
                cm.sp('p', 3),
                cm.fontFamily('mono'),
                cm.textSize('sm'),
                'text-text',
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).outline('none'),
              )}
              placeholder="select 1"
            />

            <div
              className={cm.cn(
                cm.display('flex'),
                cm.flexWrap('wrap'),
                cm.alignItems('center'),
                cm.gap(3),
              )}
            >
              <button
                type="button"
                data-mol-id="qe-run"
                onClick={runQuery}
                disabled={running || !connectionId}
                className={cm.cn(
                  cm.cornerRadius('default'),
                  cm.bgColor('primary'),
                  cm.sp('px', 4),
                  cm.sp('py', 2.5),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'disabled' }).opacity(60),
                )}
              >
                {running
                  ? t('common.runningEllipsis', {}, { defaultValue: 'Running…' })
                  : t('common.run', {}, { defaultValue: 'Run' })}
              </button>
              <input
                type="text"
                data-mol-id="qe-save-name"
                value={saveName}
                onChange={(e) => setSaveName(e.target.value)}
                placeholder={t('queryEditor.savePlaceholder', {}, { defaultValue: 'Snippet name' })}
                className={cm.cn(
                  cm.h(10),
                  cm.w('full'),
                  cm.minW(0),
                  cm.cornerRadius('default'),
                  cm.borderWidth(),
                  cm.borderColor('border'),
                  'bg-bg',
                  cm.sp('px', 3),
                  cm.fontFamily('mono'),
                  cm.textSize('sm'),
                  'text-text',
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.when({ on: 'focus' }).outline('none'),
                  cm.when({ from: 'sm' }).w(64),
                )}
              />
              <button
                type="button"
                data-mol-id="qe-save-button"
                onClick={saveSnippet}
                disabled={saving || !saveName.trim() || !connectionId}
                className={cm.cn(
                  cm.cornerRadius('default'),
                  cm.borderWidth(),
                  cm.borderColor('border'),
                  cm.sp('px', 4),
                  cm.sp('py', 2.5),
                  cm.textSize('sm'),
                  cm.when({ on: 'disabled' }).opacity(60),
                )}
              >
                {saving
                  ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                  : t('queryEditor.saveSnippet', {}, { defaultValue: 'Save snippet' })}
              </button>
              {saveOk && (
                <span
                  data-mol-id="qe-save-ok"
                  className={cm.cn(cm.textSize('xs'), cm.textColor('primary'))}
                >
                  {t('common.savedPeriod', {}, { defaultValue: 'Saved.' })}
                </span>
              )}
            </div>

            {errorMsg && (
              <div
                role="alert"
                data-mol-id="qe-error"
                className={cm.cn(
                  cm.cornerRadius('default'),
                  cm.borderWidth(),
                  cm.borderColor('error', undefined, 30),
                  cm.bgColor('error', 10),
                  cm.sp('p', 3),
                  cm.fontFamily('mono'),
                  cm.textSize('xs'),
                  cm.textColor('error'),
                )}
              >
                {errorMsg}
              </div>
            )}

            {result && (
              <div
                className={cm.cn(
                  cm.cornerRadius('default'),
                  cm.borderWidth(),
                  cm.borderColor('border'),
                  cm.bgColor('surface'),
                  cm.sp('p', 3),
                )}
              >
                <div
                  data-mol-id="qe-result-meta"
                  className={cm.cn(cm.textSize('xs'), 'text-muted', cm.sp('mb', 2))}
                >
                  {t(
                    'queryEditor.resultMeta',
                    { rows: result.row_count, ms: result.duration_ms ?? 0 },
                    { defaultValue: `${result.row_count} rows · ${result.duration_ms ?? 0} ms` },
                  )}
                </div>
                <div className={cm.cn(cm.overflow('auto', 'x'))}>
                  <table
                    data-mol-id="qe-result-table"
                    className={cm.cn(cm.w('full'), cm.textSize('xs'), cm.fontFamily('mono'))}
                  >
                    <thead>
                      <tr>
                        {(result.columns ?? []).map((f) => (
                          <th
                            key={f.name}
                            className={cm.cn(
                              cm.borderWidth(undefined, 'bottom'),
                              cm.borderColor('border'),
                              cm.sp('px', 2),
                              cm.sp('py', 1),
                              cm.textAlign('left'),
                              'text-muted',
                            )}
                          >
                            {f.name}
                          </th>
                        ))}
                        {(!result.columns || result.columns.length === 0) && result.rows[0]
                          ? Object.keys(result.rows[0]).map((k) => (
                              <th
                                key={k}
                                className={cm.cn(
                                  cm.borderWidth(undefined, 'bottom'),
                                  cm.borderColor('border'),
                                  cm.sp('px', 2),
                                  cm.sp('py', 1),
                                  cm.textAlign('left'),
                                  'text-muted',
                                )}
                              >
                                {k}
                              </th>
                            ))
                          : null}
                      </tr>
                    </thead>
                    <tbody>
                      {result.rows.map((row, i) => (
                        <tr key={i}>
                          {Object.values(row).map((v, j) => (
                            <td
                              key={j}
                              className={cm.cn(
                                cm.borderWidth(undefined, 'bottom'),
                                cm.borderColor('border', undefined, 50),
                                cm.sp('px', 2),
                                cm.sp('py', 1),
                              )}
                            >
                              {formatCell(v)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </DatabaseAdminLayout>
  )
}

function formatCell(v: unknown): string {
  if (v == null) return ''
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}

export default QueryEditor
