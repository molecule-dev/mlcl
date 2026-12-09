import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

import { DatabaseAdminLayout } from '../components/DatabaseAdminLayout.js'
import { apiDelete, apiGet, apiPost, apiPut } from '../lib/api.js'

interface SavedRow {
  id: string
  connection_id: string | null
  name: string
  sql: string
  description: string
  updated_at: string
}

interface ExecuteResult {
  rows: Array<Record<string, unknown>>
  row_count: number
  fields?: Array<{ name: string }>
  duration_ms?: number
}

export function SavedQueryDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { queryId } = useParams<{ queryId: string }>()
  const [row, setRow] = useState<SavedRow | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [name, setName, fillName] = useForm({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([queryId]),
  }).asState('value')
  const [sql, setSql, fillSql] = useForm({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([queryId]),
  }).asState('value')
  const [savedOk, setSavedOk] = useState(false)
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState<ExecuteResult | null>(null)
  const [runError, setRunError] = useState<string | null>(null)

  useEffect(() => {
    if (!queryId) return
    setError(null)
    void apiGet<SavedRow>(http, `/api/queries/saved/${queryId}`)
      .then((res) => {
        setRow(res)
        fillName(res.name)
        fillSql(res.sql)
      })
      .catch((e: Error) => setError(e.message ?? 'load failed'))
  }, [fillName, fillSql, http, queryId])

  const onSave = useCallback(async () => {
    if (!queryId) return
    setSavedOk(false)
    setError(null)
    try {
      await apiPut(http, `/api/queries/saved/${queryId}`, { name, sql })
      setSavedOk(true)
      track({ name: 'saved_query.updated', properties: { saved_query_id: queryId } })
    } catch (e) {
      setError((e as Error).message ?? 'save failed')
    }
  }, [http, queryId, name, sql])

  const onRun = useCallback(async () => {
    if (!row?.connection_id) {
      setRunError(
        t('savedQuery.noConnection', {}, { defaultValue: 'No connection bound to this snippet.' }),
      )
      return
    }
    setRunning(true)
    setRunError(null)
    setResult(null)
    try {
      const res = await apiPost<ExecuteResult>(http, '/api/queries/execute', {
        connection_id: row.connection_id,
        sql,
      })
      setResult(res)
      track({
        name: 'query.executed',
        properties: {
          connection_id: row.connection_id,
          saved_query_id: queryId,
          row_count: res?.row_count ?? 0,
          duration_ms: res?.duration_ms ?? 0,
        },
      })
    } catch (e) {
      const err = e as { response?: { data?: { error?: string } }; message?: string }
      setRunError(err?.response?.data?.error ?? err?.message ?? 'execution failed')
    } finally {
      setRunning(false)
    }
  }, [http, queryId, row, sql, t])

  const onDelete = useCallback(async () => {
    if (!queryId) return
    try {
      await apiDelete(http, `/api/queries/saved/${queryId}`)
      track({ name: 'saved_query.deleted', properties: { saved_query_id: queryId } })
      navigate('/history')
    } catch (e) {
      setError((e as Error).message ?? 'delete failed')
    }
  }, [http, navigate, queryId])

  if (!row) {
    return (
      <DatabaseAdminLayout>
        <div
          data-mol-id="sqd-page"
          className={cm.cn(cm.flexFactor(1), cm.overflow('auto', 'y'), cm.sp('p', 6))}
        >
          {error ?? t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </div>
      </DatabaseAdminLayout>
    )
  }

  return (
    <DatabaseAdminLayout>
      <div
        data-mol-id="sqd-page"
        className={cm.cn(
          cm.flexFactor(1),
          cm.overflow('auto', 'y'),
          cm.sp('p', 6),
          cm.spaceBetween(4, 'vertical'),
        )}
        aria-label={t('savedQuery.title', {}, { defaultValue: 'Saved query' })}
      >
        <header
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('between'),
          )}
        >
          <h1 className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'))}>
            {t('savedQuery.title', {}, { defaultValue: 'Saved query' })}
          </h1>
          <Link to="/history" className={cm.cn(cm.textSize('xs'), cm.textDecoration('underline'))}>
            {t('common.back', {}, { defaultValue: 'Back to history' })}
          </Link>
        </header>

        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.gap(4),
          )}
        >
          <div className={cm.cn(cm.spaceBetween(1, 'vertical'))}>
            <label
              className={cm.cn(
                cm.display('block'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                'text-muted',
              )}
              htmlFor="sqd-name"
            >
              {t('form.name', {}, { defaultValue: 'Name' })}
            </label>
            <input
              id="sqd-name"
              data-mol-id="sqd-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={cm.cn(
                cm.h(10),
                cm.w('full'),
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
              )}
            />
          </div>
          <div className={cm.cn(cm.spaceBetween(1, 'vertical'))}>
            <span
              className={cm.cn(
                cm.display('block'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                'text-muted',
              )}
            >
              {t('savedQuery.connection', {}, { defaultValue: 'Connection' })}
            </span>
            <div
              className={cm.cn(
                cm.h(10),
                cm.w('full'),
                cm.cornerRadius('default'),
                cm.borderWidth(),
                cm.borderColor('border'),
                'bg-bg',
                cm.sp('px', 3),
                cm.fontFamily('mono'),
                cm.textSize('sm'),
                'text-muted',
                cm.display('flex'),
                cm.alignItems('center'),
              )}
            >
              {row.connection_id ?? t('savedQuery.notBound', {}, { defaultValue: 'Not bound' })}
            </div>
          </div>
        </div>

        <textarea
          data-mol-id="sqd-sql"
          value={sql}
          onChange={(e) => setSql(e.target.value)}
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
            disabled={!queryId}
            type="button"
            data-mol-id="sqd-save"
            onClick={onSave}
            className={cm.cn(
              cm.cornerRadius('default'),
              cm.bgColor('primary'),
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.textColor('on-primary'),
            )}
          >
            {t('common.saveChanges', {}, { defaultValue: 'Save changes' })}
          </button>
          <button
            type="button"
            data-mol-id="sqd-run"
            onClick={onRun}
            disabled={running}
            className={cm.cn(
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.borderColor('border'),
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.textSize('sm'),
            )}
          >
            {running
              ? t('common.runningEllipsis', {}, { defaultValue: 'Running…' })
              : t('common.run', {}, { defaultValue: 'Run' })}
          </button>
          <ConfirmButton
            data-mol-id="sqd-delete"
            label={t('common.delete', {}, { defaultValue: 'Delete' })}
            confirmLabel={t(
              'savedQuery.confirmDelete',
              {},
              { defaultValue: 'Delete this snippet?' },
            )}
            onConfirm={onDelete}
            disarmSeconds={5}
            color="error"
            variant="outline"
          />
          {savedOk && (
            <span
              data-mol-id="sqd-saved-ok"
              className={cm.cn(cm.textSize('xs'), cm.textColor('primary'))}
            >
              {t('common.savedPeriod', {}, { defaultValue: 'Saved.' })}
            </span>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className={cm.cn(
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.borderColor('error', undefined, 30),
              cm.bgColor('error', 10),
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.textSize('xs'),
              cm.textColor('error'),
            )}
          >
            {error}
          </div>
        )}
        {runError && (
          <div
            role="alert"
            data-mol-id="sqd-run-error"
            className={cm.cn(
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.borderColor('error', undefined, 30),
              cm.bgColor('error', 10),
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.textSize('xs'),
              cm.textColor('error'),
            )}
          >
            {runError}
          </div>
        )}
        {result && (
          <div
            data-mol-id="sqd-result"
            className={cm.cn(
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.borderColor('border'),
              cm.bgColor('surface'),
              cm.sp('p', 3),
            )}
          >
            <div className={cm.cn(cm.textSize('xs'), 'text-muted', cm.sp('mb', 2))}>
              {t(
                'queryEditor.resultMeta',
                { rows: result.row_count, ms: result.duration_ms ?? 0 },
                { defaultValue: `${result.row_count} rows · ${result.duration_ms ?? 0} ms` },
              )}
            </div>
            <div className={cm.cn(cm.overflow('auto', 'x'))}>
              <table className={cm.cn(cm.w('full'), cm.textSize('xs'), cm.fontFamily('mono'))}>
                <thead>
                  <tr>
                    {(result.fields && result.fields.length > 0
                      ? result.fields.map((f) => f.name)
                      : result.rows[0]
                        ? Object.keys(result.rows[0])
                        : []
                    ).map((col) => (
                      <th
                        key={col}
                        className={cm.cn(
                          cm.textAlign('left'),
                          'text-muted',
                          cm.sp('px', 2),
                          cm.sp('py', 1),
                          cm.borderWidth(undefined, 'bottom'),
                          cm.borderColor('border'),
                        )}
                      >
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.rows.map((r, i) => (
                    <tr key={i}>
                      {Object.values(r).map((v, j) => (
                        <td
                          key={j}
                          className={cm.cn(
                            cm.sp('px', 2),
                            cm.sp('py', 1),
                            cm.borderWidth(undefined, 'bottom'),
                            cm.borderColor('border', undefined, 50),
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
      </div>
    </DatabaseAdminLayout>
  )
}

function formatCell(v: unknown): string {
  if (v == null) return ''
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}

export default SavedQueryDetail
