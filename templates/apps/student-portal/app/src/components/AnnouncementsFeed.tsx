import { useEffect, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { type ApiAnnouncement, timeAgo } from '../lib/format.js'
import { unwrapList } from '../lib/unwrap.js'

/**
 * Compact announcements feed — author chip, title + body, and a relative
 * timestamp. Pulls live data from `/api/announcements`. While the request
 * is in flight a friendly placeholder is shown so the layout doesn't
 * jump.
 */
export type AnnouncementTone = 'info' | 'success' | 'warning' | 'error'

export interface AnnouncementItem {
  id: string
  icon: string
  title: string
  body: string
  timeLabel: string
  tone?: AnnouncementTone
  category?: string
}

export interface AnnouncementsFeedProps {
  items?: readonly AnnouncementItem[]
  title?: string
}

const TONE_BG: Record<AnnouncementTone, string> = {
  get info() {
    return getClassMap().cn(
      getClassMap().bgColor('primary', 10),
      getClassMap().textColor('primary'),
    )
  },
  get success() {
    return getClassMap().cn(
      getClassMap().bgColor('success-light'),
      getClassMap().textColor('success'),
    )
  },
  get warning() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-light'),
      getClassMap().textColor('warning'),
    )
  },
  get error() {
    return getClassMap().cn(getClassMap().bgColor('rose-100'), getClassMap().textColor('error'))
  },
}

function categoryFor(audience: ApiAnnouncement['audience']): {
  tone: AnnouncementTone
  label: string
} {
  if (audience === 'school') return { tone: 'info', label: 'School news' }
  if (audience === 'class') return { tone: 'success', label: 'Class update' }
  return { tone: 'warning', label: 'Personal' }
}

export function AnnouncementsFeed({ items, title }: AnnouncementsFeedProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [fetched, setFetched] = useState<AnnouncementItem[] | null>(null)
  const [loading, setLoading] = useState(items ? false : true)

  useEffect(() => {
    if (items) return
    let cancelled = false
    setLoading(true)
    http
      .get('/api/announcements')
      .then((res) => {
        if (cancelled) return
        const list = unwrapList<ApiAnnouncement>(res).map((a) => {
          const cat = categoryFor(a.audience)
          return {
            id: a.id,
            icon: a.icon ?? 'campaign',
            title: a.title,
            body: a.body ?? '',
            timeLabel: timeAgo(a.created_at),
            tone: cat.tone,
            category: cat.label,
          }
        })
        setFetched(list)
      })
      .catch(() => setFetched([]))
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, items])

  const data: readonly AnnouncementItem[] = items ?? fetched ?? []

  return (
    <section
      data-mol-id="announcements-feed"
      className={cm.cn(
        cm.sp('p', 6),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
        cm.shadow('sm'),
      )}
    >
      <header className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 4))}>
        <h2
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {title ?? t('announcementsFeed.title', {}, { defaultValue: 'Latest announcements' })}
        </h2>
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t(
            'announcementsFeed.eyebrow',
            { count: data.length },
            { defaultValue: '{{count}} updates' },
          )}
        </span>
      </header>
      {loading ? (
        <p
          className={cm.cn(
            cm.sp('py', 6),
            cm.textCenter,
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : data.length === 0 ? (
        <p
          className={cm.cn(
            cm.sp('py', 6),
            cm.textCenter,
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('announcementsFeed.empty', {}, { defaultValue: 'No announcements yet.' })}
        </p>
      ) : (
        <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
          {data.map((item) => {
            const tone = item.tone ?? 'info'
            return (
              <li
                key={item.id}
                data-mol-id={`announcement-${item.id}`}
                className={cm.cn(
                  cm.flex({ align: 'start', gap: 'md' }),
                  cm.sp('py', 3),
                  cm.borderWidth(undefined, 'bottom'),
                  cm.borderColor('outline-variant', undefined, 30),
                  cm.when({ last: true }).borderWidth(0, 'bottom'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.w(10),
                    cm.h(10),
                    cm.roundedFull,
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.flexShrink(0),
                    TONE_BG[tone],
                  )}
                  aria-hidden="true"
                >
                  <span className={cm.cn('material-symbols-outlined')}>{item.icon}</span>
                </span>
                <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
                  <div
                    className={cm.cn(cm.flex({ align: 'center', justify: 'between', gap: 'sm' }))}
                  >
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.textColor('on-surface'),
                        cm.textTruncate,
                      )}
                    >
                      {item.title}
                    </p>
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.flexShrink(0),
                        cm.textColor('on-surface-variant'),
                        cm.tabularNumbers,
                      )}
                    >
                      {item.timeLabel}
                    </span>
                  </div>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.sp('mt', 1),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {item.body}
                  </p>
                  {item.category && (
                    <span
                      className={cm.cn(
                        cm.sp('mt', 2),
                        cm.sp('px', 2),
                        cm.sp('py', 1),
                        cm.roundedFull,
                        cm.display('inline-block'),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.bgColor('surface-container'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {item.category}
                    </span>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

export default AnnouncementsFeed
