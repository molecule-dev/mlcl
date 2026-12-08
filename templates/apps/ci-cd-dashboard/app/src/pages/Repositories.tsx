import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList } from '../lib/unwrap.js'

interface Repository {
  id: string
  slug: string
  name: string
  default_branch: string
  language: string
  last_build_status: 'success' | 'failed' | 'running' | 'queued'
  last_build_at: string
  recent_build_durations: number[]
}

const STATUS_BADGE: Record<Repository['last_build_status'], string> = {
  get success() {
    return getClassMap().cn(
      getClassMap().bgColor('success', 10),
      getClassMap().textColor('success'),
    )
  },
  get failed() {
    return getClassMap().cn(getClassMap().bgColor('error', 10), getClassMap().textColor('error'))
  },
  get running() {
    return getClassMap().cn(getClassMap().bgColor('info', 10), getClassMap().textColor('info'))
  },
  get queued() {
    return getClassMap().cn(
      getClassMap().bgColor('warning', 10),
      getClassMap().textColor('warning'),
    )
  },
}

function fmtRelative(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime()
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}

function Sparkline({ values }: { values: number[] }) {
  const cm = getClassMap()
  const max = Math.max(...values, 1)
  return (
    <span
      className={cm.cn(cm.display('inline-flex'), cm.alignItems('end'), cm.gap({ px: 1 }), cm.h(4))}
    >
      {values.map((v, i) => (
        <span
          key={i}
          className={cm.cn(cm.w(1), cm.bgColor('primary'), cm.cornerRadius('sm'))}
          style={{ height: `${Math.max(2, Math.round((v / max) * 16))}px` }}
          aria-hidden="true"
        />
      ))}
    </span>
  )
}

export function Repositories() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [repos, setRepos] = useState<Repository[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    http
      .get('/api/repositories')
      .then((res) => {
        if (!cancelled) setRepos(unwrapList<Repository>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(
            t('repositories.loadError', {}, { defaultValue: 'Failed to load repositories.' }),
          )
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8))}>
      <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.sp('mb', 6))}>
        {t('repositories.heading', {}, { defaultValue: 'Repositories' })}
      </h1>

      {error ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : repos.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('repositories.empty', {}, { defaultValue: 'No repositories connected.' })}
        </p>
      ) : (
        <ul className={cm.spaceBetween(2, 'vertical')}>
          {repos.map((r) => (
            <li key={r.id}>
              <Link
                to={`/repositories/${r.slug}`}
                className={cm.cn(
                  cm.sp('p', 4),
                  cm.flex({ align: 'center', gap: 'md' }),
                  cm.display('block'),
                  cm.bgColor('surface'),
                  cm.cornerRadius('md'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.when({ on: 'hover' }).borderColor('primary'),
                  cm.transition('colors'),
                )}
              >
                <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
                  <p className={cm.cn(cm.fontWeight('semibold'), cm.fontFamily('mono'))}>
                    {r.name}
                  </p>
                  <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {r.language} · {r.default_branch}
                  </p>
                </div>
                <span
                  className={cm.cn(
                    cm.sp('px', 2),
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.fontFamily('mono'),
                    cm.textTransform('uppercase'),
                    cm.cornerRadius('full'),
                    STATUS_BADGE[r.last_build_status],
                  )}
                >
                  {r.last_build_status}
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontFamily('mono'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {fmtRelative(r.last_build_at)}
                </span>
                <Sparkline values={r.recent_build_durations} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
