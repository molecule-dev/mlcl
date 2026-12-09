import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { DatabaseAdminLayout } from '../components/DatabaseAdminLayout.js'
import { apiGet } from '../lib/api.js'

interface RecentRow {
  id: string
  sql: string
  status: string
  row_count: number
  duration_ms: number
  error_message: string | null
  created_at: string
}

interface SavedRow {
  id: string
  name: string
  sql: string
  description: string
  updated_at: string
}

type Tab = 'recent' | 'saved'

export function QueryHistory() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [tab, setTab] = useState<Tab>('recent')
  const [recent, setRecent] = useState<RecentRow[] | null>(null)
  const [saved, setSaved] = useState<SavedRow[] | null>(null)

  useEffect(() => {
    void apiGet<RecentRow[]>(http, '/api/queries/history')
      .then((rows) => setRecent(Array.isArray(rows) ? rows : []))
      .catch(() => setRecent([]))
    void apiGet<SavedRow[]>(http, '/api/queries/saved')
      .then((rows) => setSaved(Array.isArray(rows) ? rows : []))
      .catch(() => setSaved([]))
  }, [http])

  return (
    <DatabaseAdminLayout>
      <div
        data-mol-id="qh-page"
        className={cm.cn(
          cm.flexFactor(1),
          cm.overflow('auto', 'y'),
          cm.sp('p', 6),
          cm.spaceBetween(4, 'vertical'),
        )}
        aria-label={t('queryHistory.title', {}, { defaultValue: 'Query history' })}
      >
        <header
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('between'),
          )}
        >
          <h1 className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'))}>
            {t('queryHistory.title', {}, { defaultValue: 'Query history' })}
          </h1>
        </header>

        <div
          className={cm.cn(
            cm.display('flex'),
            cm.flexWrap('wrap'),
            cm.alignItems('center'),
            cm.gap(2),
          )}
        >
          <button
            type="button"
            data-mol-id="qh-tab-recent"
            onClick={() => setTab('recent')}
            className={cm.cn(
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.sp('px', 3),
              cm.sp('py', 1.5),
              cm.textSize('xs'),
              tab === 'recent'
                ? cm.cn(cm.borderColor('primary'), cm.textColor('primary'))
                : cm.borderColor('border'),
            )}
          >
            {t('status.recent', {}, { defaultValue: 'Recent' })}
          </button>
          <button
            type="button"
            data-mol-id="qh-tab-saved"
            onClick={() => setTab('saved')}
            className={cm.cn(
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.sp('px', 3),
              cm.sp('py', 1.5),
              cm.textSize('xs'),
              tab === 'saved'
                ? cm.cn(cm.borderColor('primary'), cm.textColor('primary'))
                : cm.borderColor('border'),
            )}
          >
            {t('common.saved', {}, { defaultValue: 'Saved' })}
          </button>
        </div>

        {tab === 'recent' &&
          (recent === null ? (
            <div className={cm.cn(cm.textSize('sm'), 'text-muted')}>
              {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
            </div>
          ) : recent.length === 0 ? (
            <div
              data-mol-id="qh-recent-empty"
              className={cm.cn(
                cm.cornerRadius('default'),
                cm.borderWidth(),
                cm.borderColor('border'),
                cm.bgColor('surface'),
                cm.sp('p', 6),
                cm.textAlign('center'),
                cm.textSize('sm'),
                'text-muted',
              )}
            >
              {t('queryHistory.recentEmpty', {}, { defaultValue: 'No queries run yet.' })}
            </div>
          ) : (
            <ul data-mol-id="qh-recent-list" className={cm.cn(cm.spaceBetween(2, 'vertical'))}>
              {recent.map((row) => (
                <li
                  key={row.id}
                  data-mol-id={`qh-recent-${row.id}`}
                  className={cm.cn(
                    cm.cornerRadius('default'),
                    cm.borderWidth(),
                    cm.borderColor('border'),
                    cm.bgColor('surface'),
                    cm.sp('p', 3),
                    cm.fontFamily('mono'),
                    cm.textSize('xs'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.flexWrap('wrap'),
                      cm.alignItems('center'),
                      cm.justifyContent('between'),
                      cm.columnGap(3),
                      cm.rowGap(1),
                      'text-muted',
                    )}
                  >
                    <span>{new Date(row.created_at).toLocaleString()}</span>
                    <span>
                      {row.status} · {row.row_count} rows · {row.duration_ms}ms
                    </span>
                  </div>
                  <pre className={cm.cn(cm.whiteSpace('pre-wrap'), cm.sp('mt', 1), 'text-text')}>
                    {row.sql}
                  </pre>
                  {row.error_message && (
                    <div className={cm.cn(cm.sp('mt', 1), cm.textColor('error'))}>
                      {row.error_message}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          ))}

        {tab === 'saved' &&
          (saved === null ? (
            <div className={cm.cn(cm.textSize('sm'), 'text-muted')}>
              {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
            </div>
          ) : saved.length === 0 ? (
            <div
              data-mol-id="qh-saved-empty"
              className={cm.cn(
                cm.cornerRadius('default'),
                cm.borderWidth(),
                cm.borderColor('border'),
                cm.bgColor('surface'),
                cm.sp('p', 6),
                cm.textAlign('center'),
                cm.textSize('sm'),
                'text-muted',
              )}
            >
              {t('queryHistory.savedEmpty', {}, { defaultValue: 'No saved snippets yet.' })}
            </div>
          ) : (
            <ul className={cm.cn(cm.spaceBetween(2, 'vertical'))}>
              {saved.map((row) => (
                <li
                  key={row.id}
                  className={cm.cn(
                    cm.cornerRadius('default'),
                    cm.borderWidth(),
                    cm.borderColor('border'),
                    cm.bgColor('surface'),
                    cm.sp('p', 3),
                  )}
                >
                  <Link
                    to={`/history/saved/${row.id}`}
                    data-mol-id={`qh-saved-link-${row.id}`}
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('bold'),
                      cm.textDecoration('underline'),
                    )}
                  >
                    {row.name}
                  </Link>
                  <pre
                    className={cm.cn(
                      cm.whiteSpace('pre-wrap'),
                      cm.sp('mt', 1),
                      cm.fontFamily('mono'),
                      cm.textSize('xs'),
                      'text-muted',
                    )}
                  >
                    {row.sql}
                  </pre>
                </li>
              ))}
            </ul>
          ))}
      </div>
    </DatabaseAdminLayout>
  )
}

export default QueryHistory
