/**
 * TeamDirectory — /people company-wide directory.
 *
 * Reads the live team roster from /api/team. Filtering by department is
 * preserved as best-effort (the v1 schema does not store department, so
 * the filter only renders when at least one teammate carries a role
 * string we can use as the bucket).
 */
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

interface TeamMember {
  id: string
  name: string
  email: string | null
  username: string | null
  role: string | null
  isAdmin: boolean
  isMe: boolean
}

export function TeamDirectory() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [team, setTeam] = useState<TeamMember[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [department, setDepartment] = useState<string>('all')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get<TeamMember[]>('/team')
      .then((r) => {
        if (cancelled) return
        setTeam(Array.isArray(r.data) ? r.data : [])
      })
      .catch((e) => {
        if (cancelled) return
        setError(e instanceof Error ? e.message : String(e))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http])

  const departments = useMemo(() => {
    const set = new Set<string>()
    team.forEach((m) => {
      if (m.role && m.role.trim()) set.add(m.role.trim())
    })
    return ['all', ...Array.from(set).sort()]
  }, [team])

  const visible = useMemo(() => {
    return team.filter((m) => {
      if (department !== 'all' && (m.role ?? '') !== department) return false
      if (query.trim()) {
        const q = query.toLowerCase()
        return [m.name, m.role ?? '', m.email ?? '', m.username ?? ''].some((v) =>
          v.toLowerCase().includes(q),
        )
      }
      return true
    })
  }, [query, department, team])

  return (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }))}>
      <header className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 11 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('people.eyebrow', { company: APP_NAME }, { defaultValue: '{{company}} · directory' })}
        </span>
        <h1
          data-testid="people-title"
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('3xl'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t(
            'people.title',
            { count: team.length },
            { defaultValue: '{{count}} teammates and counting' },
          )}
        </h1>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
            cm.maxW('xl'),
            cm.lineHeight('relaxed'),
          )}
        >
          {t(
            'people.subtitle',
            {},
            {
              defaultValue: 'Search by name, role, or email. Click anyone to see their profile.',
            },
          )}
        </p>
      </header>

      {error && (
        <div
          role="alert"
          className={cm.cn(
            cm.sp('p', 4),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('error', undefined, 40),
            cm.bgColor('error-container', 40),
            cm.textColor('on-error-container'),
          )}
        >
          {error}
        </div>
      )}

      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.sp('p', 3),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.bgColor('surface'),
        )}
      >
        <span
          className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}
          aria-hidden="true"
        >
          search
        </span>
        <input
          type="search"
          data-testid="people-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('people.searchPlaceholder', {}, { defaultValue: 'Search teammates…' })}
          className={cm.cn(
            cm.textSize('base'),
            cm.minW(0),
            cm.flexFactor(1),
            cm.bgColor('transparent'),
            cm.textColor('on-surface'),
            cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
            cm.when({ on: 'focus' }).outline('none'),
          )}
        />
      </div>

      {departments.length > 1 && (
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.flexWrap('wrap'))}>
          {departments.map((d) => {
            const isActive = department === d
            return (
              <button
                key={d}
                type="button"
                onClick={() => setDepartment(d)}
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.sp('px', 3),
                  cm.sp('py', 1.5),
                  cm.cornerRadius('full'),
                  cm.transition('colors'),
                  isActive
                    ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                    : cm.cn(
                        cm.borderWidth(),
                        cm.borderColor('outline-variant', undefined, 40),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('surface-container-low', 60),
                      ),
                )}
              >
                {d === 'all' ? t('people.deptAll', {}, { defaultValue: 'All roles' }) : d}
              </button>
            )
          })}
        </div>
      )}

      {loading ? (
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('people.loading', {}, { defaultValue: 'Loading teammates…' })}
        </p>
      ) : visible.length === 0 ? (
        <div
          data-testid="people-empty"
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', gap: 'sm' }),
            cm.sp('py', 16),
            cm.textAlign('center'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('5xl'))} aria-hidden="true">
            group
          </span>
          <p
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textSize('lg'),
              cm.textColor('on-surface'),
            )}
          >
            {t('people.empty', {}, { defaultValue: 'No teammates match this search.' })}
          </p>
        </div>
      ) : (
        <div
          data-testid="people-grid"
          className={cm.cn(
            cm.display('grid'),
            cm.gap(3),
            cm.gridColumns(1),
            cm.when({ from: 'sm' }).gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(3),
          )}
        >
          {visible.map((m) => (
            <Link
              key={m.id}
              to={m.isMe ? '/profile' : `/feed?author=${encodeURIComponent(m.id)}`}
              data-testid={`people-row-${m.id}`}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.sp('p', 4),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.bgColor('surface'),
                'group',
                cm.when({ on: 'hover' }).translateY(-0.5),
                cm.when({ on: 'hover' }).shadow('sm'),
                cm.transition('all'),
              )}
            >
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.w(12),
                  cm.h(12),
                  cm.roundedFull,
                  cm.fontWeight('bold'),
                  cm.flexShrink(0),
                  cm.textSize('base'),
                )}
                style={{
                  backgroundColor:
                    'var(--color-priority-normal-light, var(--color-priority-normal-light))',
                  color: 'var(--color-priority-normal, var(--color-priority-normal))',
                }}
                aria-hidden="true"
              >
                {m.name
                  .split(' ')
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()}
              </span>
              <div className={cm.cn(cm.flex({ direction: 'col' }), cm.minW(0), cm.flexFactor(1))}>
                <span
                  className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.flexWrap('wrap'))}
                >
                  <span
                    className={cm.cn(
                      cm.fontWeight('semibold'),
                      cm.textSize('sm'),
                      cm.textColor('on-surface'),
                      cm.when({ group: 'hover' }).textColor('primary'),
                      cm.transition('colors'),
                      cm.textTruncate,
                    )}
                  >
                    {m.name}
                  </span>
                  {m.isAdmin && (
                    <span
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.cornerRadius('full'),
                        cm.sp('px', 1.5),
                        cm.sp('py', 0),
                        cm.textSize({ px: 9 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                      )}
                      style={{
                        backgroundColor:
                          'var(--color-priority-pinned-light, var(--color-priority-pinned-light))',
                        color: 'var(--color-priority-pinned, var(--color-priority-pinned))',
                      }}
                    >
                      {t('people.adminBadge', {}, { defaultValue: 'Admin' })}
                    </span>
                  )}
                  {m.isMe && (
                    <span
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.cornerRadius('full'),
                        cm.sp('px', 1.5),
                        cm.sp('py', 0),
                        cm.textSize({ px: 9 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('primary'),
                        cm.bgColor('primary', 10),
                      )}
                    >
                      {t('nav.you', {}, { defaultValue: 'You' })}
                    </span>
                  )}
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.textTruncate,
                  )}
                >
                  {m.role ?? m.email ?? m.username ?? '—'}
                </span>
                {m.email && m.email !== m.role && (
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.textTruncate,
                    )}
                  >
                    {m.email}
                  </span>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

export default TeamDirectory
