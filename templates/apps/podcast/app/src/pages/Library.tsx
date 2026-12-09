import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList } from '../lib/unwrap.js'

interface Show {
  id: string
  title: string
  publisher?: string
  category?: string
  cover_index: number
  episodes_count?: number
  unplayed_count?: number
}

interface Episode {
  id: string
  show_id: string
  show_title: string
  title: string
  duration_seconds: number
  played_position: number
  cover_index: number
  saved_at: string
}

const TABS = ['shows', 'saved'] as const
type Tab = (typeof TABS)[number]

export function Library() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [tab, setTab] = useState<Tab>('shows')
  const [shows, setShows] = useState<Show[]>([])
  const [saved, setSaved] = useState<Episode[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.all([http.get('/api/subscriptions/shows'), http.get('/api/episodes?saved=true')])
      .then(([s, e]) => {
        if (cancelled) return
        setShows(unwrapList<Show>(s))
        setSaved(unwrapList<Episode>(e))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('library.loadError', {}, { defaultValue: 'Failed to load library.' }))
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
        cm.sp('py', 8),
        cm.maxW('5xl'),
        cm.mxAuto,
        cm.spaceBetween(6, 'vertical'),
        cm.sp('px', 4),
        cm.when({ from: 'sm' }).sp('px', 8),
      )}
    >
      <header>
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
          {t('library.eyebrow', {}, { defaultValue: 'Your collection' })}
        </p>
        <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}>
          {t('nav.yourLibrary', {}, { defaultValue: 'Your library' })}
        </h1>
        {!loading && !error && (shows.length > 0 || saved.length > 0) ? (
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
                'library.showsCount',
                { count: shows.length },
                { defaultValue: '{{count}} shows' },
              )}
            </span>
            <span
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.roundedFull,
                cm.bgColor('success-light'),
                cm.textColor('success'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
              )}
            >
              {t(
                'library.savedCount',
                { count: saved.length },
                { defaultValue: '{{count}} saved' },
              )}
            </span>
            {(() => {
              const unplayed = shows.reduce((s, x) => s + (x.unplayed_count ?? 0), 0)
              return unplayed > 0 ? (
                <span
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.roundedFull,
                    cm.bgColor('warning-light'),
                    cm.textColor('warning'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                  )}
                >
                  {t(
                    'library.unplayedCount',
                    { count: unplayed },
                    { defaultValue: '{{count}} unplayed' },
                  )}
                </span>
              ) : null
            })()}
          </div>
        ) : null}
      </header>

      <nav
        aria-label={t('library.tabsLabel', {}, { defaultValue: 'Library tabs' })}
        className={cm.flex({ gap: 'xs', align: 'center' })}
      >
        {TABS.map((s) => {
          const active = tab === s
          return (
            <button
              key={s}
              type="button"
              onClick={() => setTab(s)}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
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
              aria-pressed={active}
            >
              {t(
                `library.tab.${s}`,
                {},
                { defaultValue: s === 'shows' ? 'Subscribed shows' : 'Saved episodes' },
              )}
            </button>
          )
        })}
      </nav>

      {error ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('library.loading', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : (
        <div>
          {tab === 'shows' &&
            (shows.length === 0 ? (
              <div
                className={cm.cn(cm.sp('py', 12), cm.textCenter, cm.spaceBetween(3, 'vertical'))}
                data-testid="library-shows-empty"
              >
                <p className={cm.cn(cm.textColor('on-surface-variant'))}>
                  {t(
                    'library.noShows',
                    {},
                    { defaultValue: 'You are not subscribed to any shows yet.' },
                  )}
                </p>
                <Link
                  to="/discover"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.display('inline-block'),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                  )}
                >
                  {t('library.browseShows', {}, { defaultValue: 'Browse shows' })}
                </Link>
              </div>
            ) : (
              <ul
                className={
                  cm.grid({ gap: 'lg' }) +
                  ' ' +
                  cm.cn(
                    cm.gridColumns(2),
                    cm.when({ from: 'sm' }).gridColumns(3),
                    cm.when({ from: 'lg' }).gridColumns(4),
                  )
                }
              >
                {shows.map((s) => (
                  <li key={s.id}>
                    <Link
                      to={`/shows/${s.id}`}
                      className={cm.cn(
                        cm.card(),
                        cm.sp('p', 4),
                        cm.display('block'),
                        cm.when({ on: 'hover' }).bgColor('surface-container'),
                        cm.spaceBetween(2, 'vertical'),
                      )}
                    >
                      <div
                        className={cm.cn(
                          cm.aspectRatio('square'),
                          cm.cornerRadius('default'),
                          cm.position('relative'),
                        )}
                        style={{ background: `var(--color-cover-${s.cover_index})` }}
                        aria-hidden="true"
                      >
                        {(s.unplayed_count ?? 0) > 0 && (
                          <span
                            className={cm.cn(
                              cm.flex({ align: 'center', justify: 'center' }),
                              cm.sp('px', 2),
                              cm.position('absolute'),
                              cm.offset('top', 2),
                              cm.offset('right', 2),
                              cm.cornerRadius('full'),
                              cm.textSize('xs'),
                              cm.fontWeight('bold'),
                            )}
                            style={{
                              backgroundColor: 'var(--mol-color-primary)',
                              color: 'var(--color-on-primary)',
                              minWidth: '24px',
                              height: '24px',
                            }}
                          >
                            {s.unplayed_count}
                          </span>
                        )}
                      </div>
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('semibold'),
                          cm.textTruncate,
                        )}
                      >
                        {s.title}
                      </p>
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                          cm.textTruncate,
                        )}
                      >
                        {s.publisher ?? s.category ?? ''}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            ))}
          {tab === 'saved' &&
            (saved.length === 0 ? (
              <p
                className={cm.cn(
                  cm.sp('py', 12),
                  cm.textCenter,
                  cm.textColor('on-surface-variant'),
                )}
                data-testid="library-saved-empty"
              >
                {t(
                  'library.noSaved',
                  {},
                  { defaultValue: 'No saved episodes yet — save one from any show page.' },
                )}
              </p>
            ) : (
              <ul className={cm.spaceBetween(2, 'vertical')}>
                {saved.map((e) => {
                  const progressPct =
                    e.duration_seconds > 0
                      ? Math.round((e.played_position / e.duration_seconds) * 100)
                      : 0
                  return (
                    <li key={e.id}>
                      <Link
                        to={`/episodes/${e.id}`}
                        className={cm.cn(
                          cm.card(),
                          cm.sp('p', 4),
                          cm.flex({ align: 'center', gap: 'md' }),
                          cm.when({ on: 'hover' }).bgColor('surface-container'),
                        )}
                      >
                        <div
                          className={cm.cn(
                            cm.h(11),
                            cm.w(11),
                            cm.cornerRadius('default'),
                            cm.flexShrink(0),
                          )}
                          style={{ background: `var(--color-cover-${e.cover_index})` }}
                          aria-hidden="true"
                        />
                        <div className={cm.cn(cm.flex1, cm.minW(0))}>
                          <p
                            className={cm.cn(
                              cm.textSize('sm'),
                              cm.fontWeight('semibold'),
                              cm.textTruncate,
                            )}
                          >
                            {e.title}
                          </p>
                          <p
                            className={cm.cn(
                              cm.textSize('xs'),
                              cm.textColor('on-surface-variant'),
                              cm.textTruncate,
                            )}
                          >
                            {e.show_title}
                          </p>
                        </div>
                        <div className={cm.cn(cm.shrink0, cm.textCenter)}>
                          <p
                            className={cm.cn(
                              cm.textSize('xs'),
                              cm.textColor('on-surface-variant'),
                              cm.fontFamily('mono'),
                            )}
                          >
                            {Math.floor(e.duration_seconds / 60)}:
                            {(e.duration_seconds % 60).toString().padStart(2, '0')}
                          </p>
                          {progressPct > 0 && (
                            <p className={cm.cn(cm.textSize('xs'), cm.textPrimary)}>
                              {progressPct}%
                            </p>
                          )}
                        </div>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            ))}
        </div>
      )}
    </div>
  )
}
