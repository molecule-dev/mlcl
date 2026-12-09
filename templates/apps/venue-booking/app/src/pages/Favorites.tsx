import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { type VenueListing, VenueListingCard } from '../components/VenueListingCard.js'
import { unwrapList } from '../lib/unwrap.js'

export function Favorites() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [favorites, setFavorites] = useState<VenueListing[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [bookmarks, setBookmarks] = useState<Set<string>>(new Set())
  const [compareMode, setCompareMode] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set())

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    http
      .get('/api/favorites')
      .then((res) => {
        if (cancelled) return
        const list = unwrapList<VenueListing>(res)
        setFavorites(list)
        setBookmarks(new Set(list.map((v) => v.venue_id ?? v.id)))
      })
      .catch(() => {
        if (cancelled) return
        setError(t('favorites.loadError', {}, { defaultValue: 'Failed to load favorites.' }))
      })
      .finally(() => {
        if (cancelled) return
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const toggleBookmark = (id: string) => {
    const wasBookmarked = bookmarks.has(id)
    setBookmarks((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
    if (wasBookmarked) {
      // Optimistically remove the row, then ask the API to drop it.
      const previous = favorites
      setFavorites((prev) => prev.filter((v) => (v.venue_id ?? v.id) !== id))
      http
        .delete(`/api/favorites/by-venue/${encodeURIComponent(id)}`)
        .then(() =>
          track({ name: 'favorite.removed', properties: { venue_id: id, source: 'favorites' } }),
        )
        .catch(() => {
          // Roll back if the server rejects.
          setFavorites(previous)
          setBookmarks((prev) => {
            const next = new Set(prev)
            next.add(id)
            return next
          })
        })
    } else {
      // Re-favoriting from this page is rare (the row has already
      // been removed) but we still kick the POST so a future
      // restore action lands.
      http
        .post('/api/favorites', { venue_id: id })
        .then(() =>
          track({ name: 'favorite.added', properties: { venue_id: id, source: 'favorites' } }),
        )
        .catch(() => {
          setBookmarks((prev) => {
            const next = new Set(prev)
            next.delete(id)
            return next
          })
        })
    }
  }

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else if (next.size < 3) next.add(id)
      return next
    })
  }

  const compared = useMemo(
    () => favorites.filter((v) => selected.has(v.venue_id ?? v.id)),
    [favorites, selected],
  )

  return (
    <div className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 8), cm.mxAuto)}>
      <div
        className={cm.cn(
          cm.sp('mb', 6),
          cm.flex({ align: 'end', justify: 'between', wrap: 'wrap', gap: 'md' }),
        )}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.25 }),
              cm.textColor('primary'),
            )}
          >
            {t('favorites.eyebrow', {}, { defaultValue: 'Saved spaces' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.sp('mt', 2),
              cm.lineHeight('tight'),
            )}
            style={{ fontFamily: '"DM Sans", system-ui, sans-serif', letterSpacing: '-0.02em' }}
          >
            {t('favorites.heading', {}, { defaultValue: 'Favorites' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 2), cm.textColor('on-surface-variant'))}
          >
            {t(
              'favorites.subheading',
              { count: favorites.length },
              { defaultValue: "{{count}} venues you've saved · pick up to 3 to compare" },
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setCompareMode(!compareMode)
            setSelected(new Set())
          }}
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 2),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.cornerRadius('full'),
            cm.transition('colors'),
            compareMode
              ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
              : cm.cn(
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).borderColor('primary'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                ),
          )}
        >
          {t(
            compareMode ? 'favorites.compareDone' : 'favorites.compareStart',
            {},
            { defaultValue: compareMode ? 'Exit compare' : 'Compare' },
          )}
        </button>
      </div>

      {compareMode && compared.length > 0 ? (
        <section
          className={cm.cn(
            cm.sp('mb', 8),
            cm.sp('p', 6),
            cm.bgColor('surface-container-low'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t(
              'favorites.compareHeading',
              { count: compared.length },
              { defaultValue: 'Comparing {{count}} venues' },
            )}
          </h2>
          <div className={cm.cn(cm.sp('mt', 4), cm.overflow('auto', 'x'))}>
            <table className={cm.cn(cm.w('full'), cm.textSize('sm'))}>
              <thead>
                <tr className={cm.cn(cm.textAlign('left'), cm.textColor('on-surface-variant'))}>
                  <th
                    className={cm.cn(
                      cm.sp('py', 2),
                      cm.sp('pr', 4),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                    )}
                  >
                    {t('favorites.compare.venue', {}, { defaultValue: 'Venue' })}
                  </th>
                  <th
                    className={cm.cn(
                      cm.sp('py', 2),
                      cm.sp('pr', 4),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                    )}
                  >
                    {t('form.location', {}, { defaultValue: 'Location' })}
                  </th>
                  <th
                    className={cm.cn(
                      cm.sp('py', 2),
                      cm.sp('pr', 4),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                    )}
                  >
                    {t('form.rate', {}, { defaultValue: 'Rate' })}
                  </th>
                  <th
                    className={cm.cn(
                      cm.sp('py', 2),
                      cm.sp('pr', 4),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                    )}
                  >
                    {t('form.rating', {}, { defaultValue: 'Rating' })}
                  </th>
                </tr>
              </thead>
              <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant'))}>
                {compared.map((v) => (
                  <tr key={v.id}>
                    <td className={cm.cn(cm.sp('py', 3), cm.sp('pr', 4), cm.fontWeight('bold'))}>
                      {v.name}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('py', 3),
                        cm.sp('pr', 4),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {v.city}
                    </td>
                    <td className={cm.cn(cm.sp('py', 3), cm.sp('pr', 4), cm.tabularNumbers)}>
                      ${Math.round((v.rate_unit_cents ?? 0) / 100).toLocaleString()}
                      <span
                        className={cm.cn(
                          cm.sp('ml', 1),
                          cm.textSize('xs'),
                          v.rate_kind === 'day'
                            ? cm.textColor('violet-600')
                            : cm.textColor('indigo-600'),
                        )}
                      >
                        {v.rate_kind === 'day' ? '/day' : '/hr'}
                      </span>
                    </td>
                    <td className={cm.cn(cm.sp('py', 3), cm.sp('pr', 4), cm.tabularNumbers)}>
                      {v.rating?.toFixed(1) ?? '—'} ({v.review_count ?? 0})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {error ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(3),
            cm.gap(6),
          )}
        >
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className={cm.cn(
                cm.aspectRatio([4, 3]),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface-container'),
                cm.animation('pulse'),
              )}
            />
          ))}
        </div>
      ) : favorites.length === 0 ? (
        <div
          className={cm.cn(
            cm.sp('py', 20),
            cm.textCenter,
            cm.flex({ direction: 'col', align: 'center', gap: 'md' }),
          )}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize('6xl'),
              cm.textColor('on-surface-variant'),
            )}
            aria-hidden="true"
          >
            favorite
          </span>
          <p className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'))}>
            {t('favorites.empty', {}, { defaultValue: 'No favorites yet.' })}
          </p>
          <Link
            to="/search"
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 2),
              cm.fontWeight('bold'),
              cm.cornerRadius('full'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).bgColor('primary-container'),
              cm.transition('colors'),
            )}
          >
            {t('favorites.browseCta', {}, { defaultValue: 'Browse spaces' })}
          </Link>
        </div>
      ) : (
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(3),
            cm.gap(6),
          )}
        >
          {favorites.map((v) => {
            const id = v.venue_id ?? v.id
            const sel = selected.has(id)
            return (
              <div key={v.id} className={cm.position('relative')}>
                {compareMode ? (
                  <button
                    type="button"
                    onClick={() => toggleSelect(id)}
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('top', 3),
                      cm.offset('left', 3),
                      cm.zIndex(10),
                      cm.w(7),
                      cm.h(7),
                      cm.cornerRadius('full'),
                      cm.ring(2),
                      cm.transition('colors'),
                      sel
                        ? cm.cn(
                            cm.bgColor('accent'),
                            cm.textColor('on-primary'),
                            cm.ringColor('accent'),
                            cm.display('flex'),
                            cm.alignItems('center'),
                            cm.justifyContent('center'),
                          )
                        : cm.cn(cm.bgColor('surface', 95), cm.ringColor('white', 95)),
                    )}
                    aria-label={t(
                      'favorites.compareToggle',
                      { name: v.name },
                      { defaultValue: 'Toggle compare for {{name}}' },
                    )}
                  >
                    {sel ? (
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                        aria-hidden="true"
                      >
                        check
                      </span>
                    ) : null}
                  </button>
                ) : null}
                <VenueListingCard
                  venue={v}
                  bookmarked={bookmarks.has(id)}
                  onToggleBookmark={toggleBookmark}
                />
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
