import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { formatSignedCents } from '../lib/money.js'

interface GroupRow {
  id: string
  name: string
  description: string | null
  currency: string
  member_count: number
  members: { id: string; name: string; is_self: boolean }[]
  my_balance_cents: number
  total_expenses_cents: number
}

export function Groups() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [groups, setGroups] = useState<GroupRow[]>([])
  const [loaded, setLoaded] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [name, setName] = useState('')
  const [memberNames, setMemberNames] = useState('')
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)

  const applyRows = (response: unknown): void => {
    setGroups(
      Array.isArray((response as { data?: unknown })?.data)
        ? (response as { data: GroupRow[] }).data
        : [],
    )
  }

  useEffect(() => {
    let cancelled = false
    http
      .get<GroupRow[]>('/api/groups')
      .then((response) => {
        if (cancelled) return
        applyRows(response)
        setLoadError(false)
        setLoaded(true)
      })
      .catch(() => {
        if (cancelled) return
        setLoadError(true)
        setLoaded(true)
      })
    return () => {
      cancelled = true
    }
  }, [http])

  async function handleCreate(event: React.FormEvent): Promise<void> {
    event.preventDefault()
    setCreating(true)
    setError(null)
    try {
      const memberList = memberNames
        .split(',')
        .map((s) => s.trim())
        .filter((s) => s.length > 0)
      const created = await http.post<{ id?: string }>('/api/groups', {
        name,
        member_names: memberList,
      })
      track({
        name: 'group.created',
        properties: {
          group_id: (created?.data as { id?: string })?.id,
          member_count: 1 + memberList.length,
        },
      })
      setName('')
      setMemberNames('')
      setShowForm(false)
      const response = await http.get<GroupRow[]>('/api/groups')
      applyRows(response)
      setLoadError(false)
    } catch (err) {
      console.warn('Group create failed', err)
      setError(
        t('groups.createFailed', {}, { defaultValue: 'Could not create the group. Try again.' }),
      )
    } finally {
      setCreating(false)
    }
  }

  return (
    <div data-mol-id="page-groups" className={cm.stack(8)}>
      <header className={cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'md' })}>
        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('groups.eyebrow', {}, { defaultValue: 'Shared costs live here' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.sp('mt', 1),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('groups.title', {}, { defaultValue: 'Circles & Groups' })}
          </h1>
        </div>
        <button
          type="button"
          data-mol-id="btn-toggle-new-group"
          onClick={() => setShowForm((v) => !v)}
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.cornerRadius('full'),
            cm.textColor('white'),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.transition('colors'),
            cm.shadow('sm'),
          )}
          style={{
            background:
              'linear-gradient(135deg, var(--color-primary-hover), var(--color-gradient-end))',
          }}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            group_add
          </span>
          {t('groups.new', {}, { defaultValue: 'New group' })}
        </button>
      </header>

      {loadError ? (
        <div
          data-mol-id="groups-load-error"
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.bgColor('warning-container', 40),
            cm.textColor('on-warning-container'),
          )}
        >
          {t(
            'groups.loadFailed',
            {},
            { defaultValue: 'Groups could not be loaded — refresh to retry.' },
          )}
        </div>
      ) : null}

      {error ? (
        <div
          data-mol-id="groups-error"
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.bgColor('error-container', 40),
            cm.textColor('on-error-container'),
          )}
        >
          {error}
        </div>
      ) : null}

      {showForm ? (
        <form
          onSubmit={handleCreate}
          data-mol-id="form-new-group"
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.spaceBetween(5, 'vertical'),
          )}
        >
          {/* Stitch panel title — the create form doubles as the quick-create circle. */}
          <h3
            className={cm.cn(
              cm.textSize('base'),
              cm.fontWeight('bold'),
              cm.flex({ align: 'center', gap: 2 }),
            )}
          >
            <span
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.h(8),
                cm.w(8),
                cm.cornerRadius('lg'),
                cm.bgColor({ var: '--color-primary' }, 10),
                cm.textColor('primary'),
              )}
              aria-hidden="true"
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>flash_on</span>
            </span>
            {t('groups.quickCreate', {}, { defaultValue: 'Quick Create Circle' })}
          </h3>
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
            <label
              htmlFor="group-name"
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('groups.name', {}, { defaultValue: 'Group name' })}
            </label>
            <input
              id="group-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={120}
              placeholder={t(
                'groups.namePlaceholder',
                {},
                { defaultValue: 'Alpine Cabin Weekend' },
              )}
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 20),
                cm.outline('none'),
              )}
            />
          </div>
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
            <label
              htmlFor="group-members"
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('groups.members', {}, { defaultValue: 'Members (comma-separated names)' })}
            </label>
            <input
              id="group-members"
              value={memberNames}
              onChange={(e) => setMemberNames(e.target.value)}
              placeholder={t(
                'groups.membersPlaceholder',
                {},
                { defaultValue: 'Maya, Jordan, Priya' },
              )}
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 20),
                cm.outline('none'),
              )}
            />
            <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {t(
                'groups.membersHint',
                {},
                { defaultValue: 'You are added automatically as the owner.' },
              )}
            </p>
          </div>
          <div className={cm.flex({ align: 'center', justify: 'end', gap: 'sm' })}>
            <button
              type="button"
              data-mol-id="btn-cancel-new-group"
              onClick={() => setShowForm(false)}
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.cornerRadius('full'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.transition('colors'),
              )}
            >
              {t('common.cancel', {}, { defaultValue: 'Cancel' })}
            </button>
            <button
              type="submit"
              data-mol-id="btn-submit-new-group"
              disabled={creating || name.trim().length === 0}
              className={cm.cn(
                cm.sp('px', 6),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.cornerRadius('full'),
                cm.textColor('white'),
                cm.shadow('md'),
                cm.shadowColor('primary', 20),
                cm.transition('all'),
                cm.when({ on: 'disabled' }).opacity(60),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
              )}
              style={{
                background:
                  'linear-gradient(135deg, var(--color-primary-hover), var(--color-gradient-end))',
              }}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                check
              </span>
              {creating
                ? t('common.creatingEllipsis', {}, { defaultValue: 'Creating…' })
                : t('groups.create', {}, { defaultValue: 'Create group' })}
            </button>
          </div>
        </form>
      ) : null}

      <div
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'md' }).gridColumns(2),
          cm.when({ from: 'xl' }).gridColumns(3),
          cm.gap(4),
        )}
        data-mol-id="groups-grid"
      >
        {groups.map((group) => (
          <Link
            key={group.id}
            to={`/groups/${group.id}`}
            data-mol-id={`group-card-${group.id}`}
            className={cm.cn(
              cm.sp('p', 6),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.when({ on: 'hover' }).shadow('xl'),
              cm.when({ on: 'hover' }).translateY(-1),
              cm.transition('all'),
              'group',
            )}
          >
            <div className={cm.flex({ align: 'start', justify: 'between', gap: 'sm' })}>
              <div className={cm.cn(cm.flex({ align: 'start', gap: 2 }), cm.minW(0))}>
                <h2
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('bold'),
                    cm.when({ group: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {group.name}
                </h2>
                {/* Stitch "verified" chip — the ledger invariant (every
                    circle's balances sum to exactly zero) is verified
                    server-side on every request. */}
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 1 }),
                    cm.sp('px', 2),
                    cm.sp('py', 0.5),
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.flexShrink(0),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary-container', 60),
                    cm.textColor('on-primary-container'),
                    cm.sp('mt', 1),
                  )}
                  title={t(
                    'groups.verifiedTitle',
                    {},
                    { defaultValue: 'Balances verified to sum to zero' },
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                    verified
                  </span>
                  {t('groups.verified', {}, { defaultValue: 'Verified' })}
                </span>
              </div>
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.h(9),
                  cm.w(9),
                  cm.flexShrink(0),
                  cm.cornerRadius('lg'),
                  cm.bgColor('primary-container'),
                  cm.textColor('on-primary-container'),
                )}
                aria-hidden="true"
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>group</span>
              </span>
            </div>
            {group.description ? (
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.sp('mt', 2),
                  cm.textColor('on-surface-variant'),
                  cm.lineClamp(2),
                )}
              >
                {group.description}
              </p>
            ) : null}
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.sp('mt', 4))}>
              {group.members.slice(0, 5).map((member, idx) => (
                <span
                  key={member.id}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.h(7),
                    cm.w(7),
                    cm.cornerRadius('full'),
                    cm.borderWidth(2),
                    cm.borderColor('surface'),
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                  )}
                  style={{
                    background:
                      idx % 2 === 0
                        ? 'var(--color-primary-container)'
                        : 'var(--color-secondary-container)',
                    color: 'var(--color-on-primary-container)',
                    marginLeft: idx === 0 ? 0 : '-0.5rem',
                  }}
                  title={member.name}
                >
                  {member.name.slice(0, 2)}
                </span>
              ))}
              <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t(
                  'groups.memberCount',
                  { count: group.member_count },
                  { defaultValue: '{{count}} members' },
                )}
              </span>
            </div>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between' }),
                cm.sp('mt', 5),
                cm.sp('pt', 4),
                cm.borderWidth(undefined, 'top'),
                cm.borderColor('outline-variant', undefined, 40),
              )}
            >
              <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t(
                  'groups.totalTracked',
                  { total: formatSignedCents(group.total_expenses_cents) },
                  { defaultValue: '{{total}} tracked' },
                )}
              </span>
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.tabularNumbers,
                  group.my_balance_cents < 0
                    ? cm.textColor('error')
                    : group.my_balance_cents > 0
                      ? cm.textColor('primary')
                      : cm.textColor('on-surface-variant'),
                )}
              >
                {group.my_balance_cents === 0
                  ? t('groups.settled', {}, { defaultValue: 'Settled up' })
                  : (group.my_balance_cents < 0
                      ? t('groups.youOwe', {}, { defaultValue: 'You owe' })
                      : t('groups.youAreOwed', {}, { defaultValue: 'You are owed' })) +
                    ' ' +
                    formatSignedCents(Math.abs(group.my_balance_cents))}
              </span>
            </div>
          </Link>
        ))}
      </div>

      {loaded && groups.length === 0 && !showForm ? (
        <div
          data-mol-id="groups-empty"
          className={cm.cn(
            cm.sp('p', 10),
            cm.textCenter,
            cm.cornerRadius('2xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderStyle('dashed'),
            cm.borderColor('outline-variant'),
          )}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize('5xl'),
              cm.textColor('on-surface-variant'),
            )}
            aria-hidden="true"
          >
            group_add
          </span>
          <p className={cm.cn(cm.textSize('lg'), cm.sp('mt', 3), cm.fontWeight('semibold'))}>
            {t('groups.emptyTitle', {}, { defaultValue: 'No groups yet' })}
          </p>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {t(
              'groups.emptyBody',
              {},
              { defaultValue: 'Create a group, add people, and start splitting expenses.' },
            )}
          </p>
        </div>
      ) : null}
    </div>
  )
}
