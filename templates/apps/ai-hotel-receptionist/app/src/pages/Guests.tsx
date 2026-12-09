import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { languageLabel } from '../lib/format.js'
import { unwrapList } from '../lib/unwrap.js'

interface GuestRow {
  id: string
  name: string
  email: string | null
  phone: string | null
  preferred_language: string
  stay_count: number
}

/** Up-to-two-letter initials for the guest avatar tile. */
function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return parts
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('')
}

export function Guests() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [guests, setGuests] = useState<GuestRow[] | null>(null)
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setGuests(null)
    ;(async () => {
      try {
        const query = search.trim() === '' ? '' : '?search=' + encodeURIComponent(search.trim())
        const res = await http.get('/api/guests' + query)
        if (cancelled) return
        setGuests(unwrapList<GuestRow>(res))
      } catch (_e) {
        if (!cancelled) {
          setError(t('guests.loadError', {}, { defaultValue: 'Failed to load guests.' }))
          setGuests([])
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [http, t, search])

  // Directory telemetry — derived from the SAME fetched list, the design's
  // KPI strip fed by real data.
  const kpis = useMemo(() => {
    const list = guests ?? []
    const langs = new Set(list.map((g) => g.preferred_language).filter(Boolean))
    const repeats = list.filter((g) => g.stay_count > 1).length
    const stays = list.reduce((acc, g) => acc + g.stay_count, 0)
    return { count: list.length, langs: langs.size, repeats, stays }
  }, [guests])

  return (
    <div className={cm.cn(cm.maxW('6xl'), cm.sp('px', 6), cm.sp('py', 8), cm.mxAuto)}>
      {/* Header strip — eyebrow ledger trail, serif headline */}
      <div
        className={cm.cn(
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 60),
          cm.sp('pb', 6),
        )}
      >
        <p
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('xs'),
            cm.fontWeight('semibold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wider'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span>{t('guests.eyebrow', {}, { defaultValue: 'Switchboard autonomous ledger' })}</span>
          <span
            className={cm.cn(
              'sb-icon',
              cm.display('flex'),
              cm.h(3),
              cm.w(3),
              cm.alignItems('center'),
              cm.justifyContent('center'),
            )}
            aria-hidden="true"
          >
            <span className="material-symbols-outlined">chevron_right</span>
          </span>
          <span className={cm.textColor('secondary')}>
            {t('guests.eyebrowSegment', {}, { defaultValue: 'Guest directory' })}
          </span>
        </p>
        <h1
          className={cm.cn(
            'sb-serif',
            cm.sp('mt', 1),
            cm.textSize('3xl'),
            cm.fontWeight('normal'),
            cm.letterSpacing('tight'),
            cm.textColor('primary'),
          )}
          data-mol-id="guests-heading"
        >
          {t('guests.heading', {}, { defaultValue: 'Guests' })}
        </h1>
        <p className={cm.cn(cm.sp('mt', 1), cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'guests.subheading',
            {},
            {
              defaultValue:
                'Guest profiles with preferred language and stay history — the voice agent greets repeat guests in theirs.',
            },
          )}
        </p>
      </div>

      {/* Directory telemetry strip */}
      <div
        className={cm.cn(
          cm.sp('mt', 6),
          cm.display('grid'),
          cm.gridColumns(1),
          cm.gap(4),
          cm.when({ from: 'sm' }).gridColumns(2),
          cm.when({ from: 'lg' }).gridColumns(4),
        )}
      >
        <div
          data-mol-id="guests-kpi-profiles"
          className={cm.cn(
            'sb-card-shadow',
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.justifyContent('between'),
            cm.cornerRadius('lg'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 50),
            cm.bgColor('surface-container-lowest'),
            cm.sp('p', 4),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between' }),
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span>{t('guests.kpiProfiles', {}, { defaultValue: 'Total guest profiles' })}</span>
            <span
              className={cm.cn(
                'sb-icon',
                cm.display('flex'),
                cm.h(5),
                cm.w(5),
                cm.alignItems('center'),
                cm.justifyContent('center'),
              )}
              aria-hidden="true"
            >
              <span className="material-symbols-outlined">badge</span>
            </span>
          </div>
          <div
            className={cm.cn(
              'sb-serif',
              cm.sp('mt', 1),
              cm.textSize('2xl'),
              cm.fontWeight('medium'),
              cm.letterSpacing('tight'),
              cm.textColor('primary'),
            )}
          >
            {guests === null ? '—' : String(kpis.count)}
          </div>
          <p
            className={cm.cn(
              cm.sp('mt', 2),
              cm.sp('pt', 2),
              cm.textSize('xs'),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('outline-variant', undefined, 30),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('guests.kpiProfilesSub', {}, { defaultValue: 'Every caller the desk has on file' })}
          </p>
        </div>
        <div
          data-mol-id="guests-kpi-languages"
          className={cm.cn(
            'sb-card-shadow',
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.justifyContent('between'),
            cm.cornerRadius('lg'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 50),
            cm.bgColor('surface-container-lowest'),
            cm.sp('p', 4),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between' }),
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span>{t('guests.kpiLanguages', {}, { defaultValue: 'Languages on file' })}</span>
            <span
              className={cm.cn(
                'sb-icon',
                cm.display('flex'),
                cm.h(5),
                cm.w(5),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.textColor('secondary'),
              )}
              aria-hidden="true"
            >
              <span className="material-symbols-outlined">translate</span>
            </span>
          </div>
          <div
            className={cm.cn(
              'sb-serif',
              cm.sp('mt', 1),
              cm.textSize('2xl'),
              cm.fontWeight('medium'),
              cm.letterSpacing('tight'),
              cm.textColor('primary'),
            )}
          >
            {guests === null ? '—' : String(kpis.langs)}
          </div>
          <p
            className={cm.cn(
              cm.sp('mt', 2),
              cm.sp('pt', 2),
              cm.textSize('xs'),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('outline-variant', undefined, 30),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'guests.kpiLanguagesSub',
              {},
              { defaultValue: 'The agent opens in the guest’s own language' },
            )}
          </p>
        </div>
        <div
          data-mol-id="guests-kpi-repeats"
          className={cm.cn(
            'sb-card-shadow',
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.justifyContent('between'),
            cm.cornerRadius('lg'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 50),
            cm.bgColor('surface-container-lowest'),
            cm.sp('p', 4),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between' }),
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span>{t('guests.kpiRepeats', {}, { defaultValue: 'Repeat guests' })}</span>
            <span
              className={cm.cn(
                'sb-icon',
                cm.display('flex'),
                cm.h(5),
                cm.w(5),
                cm.alignItems('center'),
                cm.justifyContent('center'),
              )}
              aria-hidden="true"
            >
              <span className="material-symbols-outlined">group</span>
            </span>
          </div>
          <div
            className={cm.cn(
              'sb-serif',
              cm.sp('mt', 1),
              cm.textSize('2xl'),
              cm.fontWeight('medium'),
              cm.letterSpacing('tight'),
              cm.textColor('primary'),
            )}
          >
            {guests === null ? '—' : String(kpis.repeats)}
          </div>
          <p
            className={cm.cn(
              cm.sp('mt', 2),
              cm.sp('pt', 2),
              cm.textSize('xs'),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('outline-variant', undefined, 30),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('guests.kpiRepeatsSub', {}, { defaultValue: 'More than one completed stay' })}
          </p>
        </div>
        <div
          data-mol-id="guests-kpi-stays"
          className={cm.cn(
            'sb-card-shadow',
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.justifyContent('between'),
            cm.cornerRadius('lg'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 50),
            cm.bgColor('surface-container-lowest'),
            cm.sp('p', 4),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between' }),
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span>{t('guests.kpiStays', {}, { defaultValue: 'Stays served' })}</span>
            <span
              className={cm.cn(
                'sb-icon',
                cm.display('flex'),
                cm.h(5),
                cm.w(5),
                cm.alignItems('center'),
                cm.justifyContent('center'),
              )}
              aria-hidden="true"
            >
              <span className="material-symbols-outlined">hotel_class</span>
            </span>
          </div>
          <div
            className={cm.cn(
              'sb-serif',
              cm.sp('mt', 1),
              cm.textSize('2xl'),
              cm.fontWeight('medium'),
              cm.letterSpacing('tight'),
              cm.textColor('primary'),
            )}
          >
            {guests === null ? '—' : String(kpis.stays)}
          </div>
          <p
            className={cm.cn(
              cm.sp('mt', 2),
              cm.sp('pt', 2),
              cm.textSize('xs'),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('outline-variant', undefined, 30),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('guests.kpiStaysSub', {}, { defaultValue: 'Completed stays across the directory' })}
          </p>
        </div>
      </div>

      {/* Search rail */}
      <div className={cm.cn(cm.sp('mt', 6))}>
        <div className={cm.cn(cm.position('relative'), cm.maxW('xl'))}>
          <span
            className={cm.cn(
              'sb-icon',
              cm.pointerEvents('none'),
              cm.position('absolute'),
              cm.inset(0, 'y'),
              cm.offset('left', 0),
              cm.display('flex'),
              cm.w(10),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.textColor('on-surface-variant'),
            )}
            aria-hidden="true"
          >
            <span className="material-symbols-outlined">search</span>
          </span>
          <input
            id="guest_search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(
              'guests.searchPlaceholder',
              {},
              { defaultValue: 'Search guests by name…' },
            )}
            data-mol-id="guests-search"
            aria-label={t('guests.searchLabel', {}, { defaultValue: 'Search guests' })}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2.5),
              cm.w('full'),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 60),
              cm.bgColor('surface-container-lowest'),
              cm.sp('pl', 10),
              cm.textColor('primary'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
              cm.when({ on: 'focus' }).borderColor('primary'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 20),
              cm.outline('none'),
              cm.transition('colors'),
            )}
          />
        </div>
      </div>

      {error ? (
        <p
          data-mol-id="guests-error"
          className={cm.cn(
            cm.sp('mt', 4),
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.cornerRadius('lg'),
            cm.bgColor('error', 10),
            cm.textColor('error'),
            cm.borderWidth(),
            cm.borderColor('error', undefined, 30),
          )}
        >
          {error}
        </p>
      ) : null}

      {/* Guest roster */}
      <ul
        className={cm.cn(
          cm.sp('mt', 4),
          cm.display('grid'),
          cm.gridColumns(1),
          cm.gap(3.5),
          cm.when({ from: 'lg' }).gridColumns(2),
        )}
      >
        {guests === null ? (
          <li data-mol-id="guests-loading" className={cm.textColor('on-surface-variant')}>
            {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
          </li>
        ) : guests.length === 0 ? (
          <li data-mol-id="guests-empty" className={cm.textColor('on-surface-variant')}>
            {t('guests.empty', {}, { defaultValue: 'No guests match that search.' })}
          </li>
        ) : (
          guests.map((g) => (
            <li key={g.id}>
              <Link
                to={'/guests/' + g.id}
                data-mol-id={'guest-row-' + g.id}
                className={cm.cn(
                  cm.sp('p', 4),
                  cm.display('block'),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 50),
                  cm.bgColor('surface-container-lowest'),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).borderColor('secondary', undefined, 60),
                )}
              >
                <div className={cm.cn(cm.flex({ align: 'start', justify: 'between', gap: 'sm' }))}>
                  <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                    <span
                      aria-hidden="true"
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.h(10),
                        cm.w(10),
                        cm.flexShrink(0),
                        cm.cornerRadius('lg'),
                        cm.bgColor('primary'),
                        cm.textColor('on-primary'),
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                      )}
                    >
                      {initials(g.name)}
                    </span>
                    <span>
                      <span
                        className={cm.cn(
                          'sb-serif',
                          cm.display('block'),
                          cm.textSize('lg'),
                          cm.fontWeight('medium'),
                          cm.textColor('primary'),
                        )}
                      >
                        {g.name}
                      </span>
                      <span
                        className={cm.cn(
                          cm.display('block'),
                          cm.fontFamily('mono'),
                          cm.textColor('on-surface-variant'),
                          cm.textSize('xs'),
                        )}
                      >
                        {g.email ?? g.phone ?? '—'}
                      </span>
                    </span>
                  </div>
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.textSize('xs'),
                      cm.fontWeight('medium'),
                      cm.whiteSpace('nowrap'),
                      cm.cornerRadius('default'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 60),
                      cm.bgColor('surface-container'),
                      cm.sp('px', 2),
                      cm.sp('py', 1),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        'sb-icon',
                        cm.display('flex'),
                        cm.h(3.5),
                        cm.w(3.5),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                      )}
                      aria-hidden="true"
                    >
                      <span className="material-symbols-outlined">translate</span>
                    </span>
                    {languageLabel(g.preferred_language)}
                  </span>
                </div>
                <div
                  className={cm.cn(
                    cm.sp('mt', 3),
                    cm.sp('pt', 3),
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.textSize('xs'),
                    cm.borderWidth(undefined, 'top'),
                    cm.borderColor('outline-variant', undefined, 30),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <span>
                    <span className={cm.fontWeight('semibold') + ' ' + cm.textColor('primary')}>
                      {t(
                        'guests.stays',
                        { count: g.stay_count },
                        { defaultValue: '{{count}} stays' },
                      )}
                    </span>
                  </span>
                  <span
                    className={
                      cm.flex({ align: 'center', gap: 'xs' }) + ' ' + cm.textColor('secondary')
                    }
                  >
                    {t('guests.viewDossier', {}, { defaultValue: 'View dossier' })}
                    <span
                      className={cm.cn(
                        'sb-icon',
                        cm.display('flex'),
                        cm.h(3.5),
                        cm.w(3.5),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                      )}
                      aria-hidden="true"
                    >
                      <span className="material-symbols-outlined">chevron_right</span>
                    </span>
                  </span>
                </div>
              </Link>
            </li>
          ))
        )}
      </ul>
    </div>
  )
}
