import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AVATAR_BG } from '../lib/avatarColors.js'
import { unwrapList } from '../lib/unwrap.js'

interface Group {
  id: string
  name: string
  description: string
  member_count: number
  avatar_index: number
  unread_count: number
  encrypted: boolean
  last_active_at: string
}

export function Groups() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [list, setList] = useState<Group[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get('/api/groups')
      .then((res) => {
        if (!cancelled) setList(unwrapList<Group>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('groups.loadError', {}, { defaultValue: 'Failed to load groups.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('4xl'),
        cm.mxAuto,
        cm.spaceBetween(6, 'vertical'),
      )}
    >
      <header className={cm.flex({ align: 'center', justify: 'between' })}>
        <div>
          <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'))}>
            {t('groups.heading', {}, { defaultValue: 'Groups' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {t('groups.subheading', { count: list.length }, { defaultValue: '{{count}} groups' })}
          </p>
        </div>
        <Link
          to="/groups/new"
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.cornerRadius('md'),
          )}
        >
          + {t('groups.newLabel', {}, { defaultValue: 'New group' })}
        </Link>
      </header>

      {error ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : list.length === 0 ? (
        <p
          className={cm.cn(
            cm.card(),
            cm.sp('p', 12),
            cm.textCenter,
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('groups.empty', {}, { defaultValue: 'No groups yet — create one to get started.' })}
        </p>
      ) : (
        <ul className={cm.spaceBetween(2, 'vertical')}>
          {list.map((g) => (
            <li key={g.id}>
              <Link
                to={`/groups/${g.id}`}
                className={cm.cn(
                  cm.card(),
                  cm.sp('p', 5),
                  cm.flex({ align: 'center', gap: 'md' }),
                  cm.when({ on: 'hover' }).bgColor('surface-container'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.h(12),
                    cm.w(12),
                    cm.cornerRadius('full'),
                    cm.textColor('white'),
                    cm.flexShrink(0),
                  )}
                  style={{ backgroundColor: AVATAR_BG[g.avatar_index % AVATAR_BG.length] }}
                >
                  <span className="material-symbols-outlined" aria-hidden="true">
                    group
                  </span>
                </div>
                <div className={cm.cn(cm.flex1, cm.minW(0))}>
                  <div className={cm.flex({ align: 'baseline', gap: 'xs' })}>
                    <p
                      className={cm.cn(
                        cm.textSize('base'),
                        cm.fontWeight('semibold'),
                        cm.textTruncate,
                      )}
                    >
                      {g.name}
                    </p>
                    {g.encrypted && (
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                        style={{ opacity: 0.5 }}
                        aria-label={t(
                          'common.endToEndEncrypted',
                          {},
                          { defaultValue: 'End-to-end encrypted' },
                        )}
                      >
                        lock
                      </span>
                    )}
                  </div>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.textTruncate,
                    )}
                  >
                    {g.description}
                  </p>
                </div>
                <div className={cm.cn(cm.shrink0, cm.textCenter)}>
                  <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {g.member_count} {t('groups.membersLabel', {}, { defaultValue: 'members' })}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.sp('mt', 1),
                    )}
                  >
                    {new Date(g.last_active_at).toLocaleDateString()}
                  </p>
                </div>
                {g.unread_count > 0 && (
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.sp('px', 2),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary'),
                      cm.textColor('white'),
                      cm.flexShrink(0),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                    )}
                    style={{ minWidth: '24px', height: '24px' }}
                  >
                    {g.unread_count}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
