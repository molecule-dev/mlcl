import { useCallback, useEffect, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { unwrapList } from '../lib/unwrap.js'

interface Statement {
  id: string
  account_id: string
  account_name: string
  account_last4: string
  period_start_iso: string
  period_end_iso: string
  size_bytes: number
  download_url: string
}

function fmtPeriod(start: string, end: string): string {
  const s = new Date(start)
  const e = new Date(end)
  if (s.getMonth() === e.getMonth() && s.getFullYear() === e.getFullYear()) {
    return s.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
  }
  return `${s.toLocaleDateString(undefined, { month: 'short' })} – ${e.toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}`
}

function fmtSize(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)}KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)}MB`
}

export function Statements() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [statements, setStatements] = useState<Statement[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Extracted so the shared LoadErrorBanner's Retry can re-run the same
  // fetch the mount effect uses (the banner owns the retry pending state).
  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await http.get('/api/statements')
      setStatements(unwrapList<Statement>(res))
    } catch (_error) {
      setError(t('statements.loadError', {}, { defaultValue: 'Failed to load statements.' }))
    } finally {
      setLoading(false)
    }
  }, [http, t])

  useEffect(() => {
    void load()
  }, [load])

  const totalSize = statements.reduce((acc, s) => acc + s.size_bytes, 0)
  const accountCount = new Set(statements.map((s) => s.account_id)).size

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8))}>
      <header className={cm.sp('mb', 6)}>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.sp('mb', 2),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('statements.eyebrow', {}, { defaultValue: 'Documents' })}
        </p>
        <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}>
          {t('statements.heading', {}, { defaultValue: 'Statements' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.textMuted, cm.sp('mt', 1))}>
          {t(
            'statements.subheading',
            {},
            { defaultValue: 'Monthly summaries of every account, downloadable as PDF.' },
          )}
        </p>

        {/* Summary chips */}
        {!loading && !error && statements.length > 0 ? (
          <div className={cm.cn(cm.flex({ gap: 'sm', wrap: 'wrap' }), cm.sp('mt', 4))}>
            <span
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.roundedFull,
                cm.bgColor('primary-container'),
                cm.textColor('primary'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
              )}
            >
              {t(
                'statements.totalCount',
                { count: statements.length },
                { defaultValue: '{{count}} statements' },
              )}
            </span>
            <span
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.roundedFull,
                cm.bgColor('surface-container'),
                cm.textColor('on-surface-variant'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
              )}
            >
              {t(
                'statements.accountsCount',
                { count: accountCount },
                { defaultValue: '{{count}} accounts' },
              )}
            </span>
            <span
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.roundedFull,
                cm.bgColor('surface-container'),
                cm.textColor('on-surface-variant'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.fontFamily('mono'),
              )}
            >
              {fmtSize(totalSize)}
            </span>
          </div>
        ) : null}
      </header>

      {error ? (
        <LoadErrorBanner message={error} onRetry={load} />
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textMuted)}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : statements.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textMuted)}>
          {t('statements.empty', {}, { defaultValue: 'No statements available yet.' })}
        </p>
      ) : (
        <ul className={cm.cn(cm.spaceBetween(2, 'vertical'))}>
          {statements.map((s) => (
            <li
              key={s.id}
              className={cm.cn(
                cm.card(),
                cm.sp('p', 4),
                cm.flex({ align: 'center', justify: 'between', gap: 'md', wrap: 'wrap' }),
              )}
            >
              <div className={cm.flex({ align: 'center', gap: 'md' })}>
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'), cm.textColor('primary'))}
                  aria-hidden="true"
                >
                  description
                </span>
                <div>
                  <p className={cm.fontWeight('semibold')}>
                    {fmtPeriod(s.period_start_iso, s.period_end_iso)}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textMuted,
                      cm.fontFamily('mono'),
                      cm.textTruncate,
                    )}
                  >
                    {s.account_name} · •••• {s.account_last4}
                  </p>
                </div>
              </div>
              <div className={cm.flex({ align: 'center', gap: 'md' })}>
                <span className={cm.cn(cm.textSize('xs'), cm.textMuted, cm.fontFamily('mono'))}>
                  {fmtSize(s.size_bytes)}
                </span>
                <a
                  href={s.download_url}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.borderWidth(),
                    cm.borderColor('outline'),
                    cm.cornerRadius('md'),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                  )}
                >
                  {t('statements.downloadCta', {}, { defaultValue: 'Download PDF' })}
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
