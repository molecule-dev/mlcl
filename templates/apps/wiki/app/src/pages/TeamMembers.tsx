import { useMemo, useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { StatPill, type StatPillTone } from '../components/StatPill.js'

interface Member {
  id: string
  name: string
  initials: string
  email: string
  role: 'owner' | 'editor' | 'viewer'
  pages: number
  lastActive: string
}

interface AuditEntry {
  id: string
  who: string
  whoInitials: string
  action: string
  target: string
  when: string
}

// TODO: replace with /api/team/members + /api/team/audit once backend lands
const MEMBERS: Member[] = [
  {
    id: 'm1',
    name: 'Alex Lin',
    initials: 'AL',
    email: 'alex@cairn.dev',
    role: 'owner',
    pages: 142,
    lastActive: '2 minutes ago',
  },
  {
    id: 'm2',
    name: 'Mira Khan',
    initials: 'MK',
    email: 'mira@cairn.dev',
    role: 'editor',
    pages: 86,
    lastActive: '40 minutes ago',
  },
  {
    id: 'm3',
    name: 'Sam Park',
    initials: 'SP',
    email: 'sam@cairn.dev',
    role: 'editor',
    pages: 64,
    lastActive: '2 hours ago',
  },
  {
    id: 'm4',
    name: 'Riya Mehra',
    initials: 'RM',
    email: 'riya@cairn.dev',
    role: 'editor',
    pages: 48,
    lastActive: 'Yesterday',
  },
  {
    id: 'm5',
    name: 'Jules Vega',
    initials: 'JV',
    email: 'jules@cairn.dev',
    role: 'editor',
    pages: 31,
    lastActive: '3 days ago',
  },
  {
    id: 'm6',
    name: 'Edith Mu',
    initials: 'EM',
    email: 'edith@cairn.dev',
    role: 'viewer',
    pages: 0,
    lastActive: '1 week ago',
  },
  {
    id: 'm7',
    name: 'Noor Farah',
    initials: 'NF',
    email: 'noor@cairn.dev',
    role: 'viewer',
    pages: 0,
    lastActive: '2 weeks ago',
  },
]

const AUDIT: AuditEntry[] = [
  {
    id: 'a1',
    who: 'Alex Lin',
    whoInitials: 'AL',
    action: 'changed role',
    target: 'Riya Mehra → Editor',
    when: '2h ago',
  },
  {
    id: 'a2',
    who: 'Alex Lin',
    whoInitials: 'AL',
    action: 'invited',
    target: 'noor@cairn.dev (Viewer)',
    when: 'Yesterday',
  },
  {
    id: 'a3',
    who: 'Mira Khan',
    whoInitials: 'MK',
    action: 'transferred ownership of',
    target: 'Engineering space → Alex',
    when: 'Last week',
  },
]

const ROLES: Member['role'][] = ['owner', 'editor', 'viewer']

export function TeamMembers() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<'all' | Member['role']>('all')

  const filtered = useMemo(() => {
    return MEMBERS.filter((m) => {
      if (roleFilter !== 'all' && m.role !== roleFilter) return false
      if (!search) return true
      const blob = `${m.name} ${m.email}`.toLowerCase()
      return blob.includes(search.toLowerCase())
    })
  }, [search, roleFilter])

  const counts: Record<Member['role'], number> = useMemo(() => {
    return MEMBERS.reduce((acc, m) => ({ ...acc, [m.role]: acc[m.role] + 1 }), {
      owner: 0,
      editor: 0,
      viewer: 0,
    })
  }, [])

  return (
    <div className={cm.stack(8)}>
      <div
        className={cm.cn(
          cm.flex({ align: 'end', justify: 'between', gap: 'md' }),
          cm.flexWrap('wrap'),
        )}
      >
        <div className={cm.stack(2)}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('teamMembers.eyebrow', {}, { defaultValue: 'Workspace · Admin' })}
          </span>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('teamMembers.heading', {}, { defaultValue: 'Members & roles' })}
          </h1>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'teamMembers.subtitle',
              {},
              {
                defaultValue:
                  'Owner, Editor, Viewer — and an append-only audit log of every change.',
              },
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {}}
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('px', 5),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.h(10),
            cm.cornerRadius('full'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.when({ on: 'hover' }).bgColor('primary-hover'),
            cm.transition('colors'),
          )}
        >
          {/* TODO: open invite-member dialog */}
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
            person_add
          </span>
          {t('teamMembers.invite', {}, { defaultValue: 'Invite member' })}
        </button>
      </div>

      <div className={cm.cn(cm.display('grid'), cm.gap(4), cm.when({ from: 'md' }).gridColumns(3))}>
        {ROLES.map((role) => (
          <div
            key={role}
            className={cm.cn(
              cm.sp('p', 5),
              cm.accentCard({ tone: 'primary' }),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-lowest'),
              cm.shadow('sm'),
            )}
          >
            <p className={cm.accentCardLabel({ tone: 'primary' })}>
              {t(`teamMembers.role.${role}`, {}, { defaultValue: role })}
            </p>
            <p
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.textColor('on-surface'),
                cm.letterSpacing('tight'),
              )}
            >
              {counts[role]}
            </p>
            <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {t(
                `teamMembers.roleHint.${role}`,
                {},
                {
                  defaultValue:
                    role === 'owner'
                      ? 'Full admin · billing + space ownership'
                      : role === 'editor'
                        ? 'Can write + comment'
                        : 'Read-only access',
                },
              )}
            </p>
          </div>
        ))}
      </div>

      <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t(
            'teamMembers.searchPlaceholder',
            {},
            { defaultValue: 'Filter by name or email…' },
          )}
          className={cm.cn(
            cm.sp('px', 4),
            cm.textSize('sm'),
            cm.h(10),
            cm.flexFactor(1),
            cm.minW({ rem: 16 }),
            cm.cornerRadius('md'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 60),
            cm.bgColor('surface-container-lowest'),
            cm.textColor('on-surface'),
            cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
            cm.when({ on: 'focus' }).outline('none'),
            cm.when({ on: 'focus' }).ring(2),
            cm.when({ on: 'focus' }).ringColor('primary', 40),
          )}
        />
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('p', 1),
            cm.cornerRadius('full'),
            cm.bgColor('surface-container-low'),
          )}
        >
          {(['all', ...ROLES] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoleFilter(r)}
              className={cm.cn(
                cm.sp('px', 4),
                cm.textSize('xs'),
                cm.h(8),
                cm.cornerRadius('full'),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.transition('colors'),
                roleFilter === r
                  ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                  : cm.cn(
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).textColor('on-surface'),
                    ),
              )}
            >
              {t(
                `teamMembers.filter.${r}`,
                {},
                { defaultValue: r === 'all' ? 'All' : r.charAt(0).toUpperCase() + r.slice(1) },
              )}
            </button>
          ))}
        </div>
      </div>

      <div
        className={cm.cn(
          cm.overflow('hidden'),
          cm.cornerRadius('xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.bgColor('surface-container-lowest'),
        )}
      >
        <table className={cm.cn(cm.w('full'))}>
          <thead className={cm.cn(cm.bgColor('surface-container-low', 60))}>
            <tr>
              {['member', 'role', 'pages', 'lastActive', 'actions'].map((col) => (
                <th
                  key={col}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.textSize('xs'),
                    cm.textAlign('left'),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                    col === 'actions' ? cm.textAlign('right') : '',
                  )}
                >
                  {t(
                    `teamMembers.col.${col}`,
                    {},
                    { defaultValue: col.charAt(0).toUpperCase() + col.slice(1) },
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 30))}>
            {filtered.map((m) => (
              <tr
                key={m.id}
                className={cm.cn(
                  cm.when({ on: 'hover' }).bgColor('surface-container-low', 50),
                  cm.transition('colors'),
                )}
              >
                <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}>
                  <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.textSize('xs'),
                        cm.fontWeight('semibold'),
                        cm.h(9),
                        cm.w(9),
                        cm.cornerRadius('full'),
                        cm.bgColor('secondary', 15),
                        cm.textColor('secondary'),
                      )}
                      aria-hidden="true"
                    >
                      {m.initials}
                    </span>
                    <div className={cm.stack(0)}>
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('semibold'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {m.name}
                      </p>
                      <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                        {m.email}
                      </p>
                    </div>
                  </div>
                </td>
                <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}>
                  <StatPill tone={m.role as StatPillTone}>
                    {t(`teamMembers.role.${m.role}`, {}, { defaultValue: m.role })}
                  </StatPill>
                </td>
                <td
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.textSize('sm'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {m.pages.toLocaleString()}
                </td>
                <td
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {m.lastActive}
                </td>
                <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('right'))}>
                  <button
                    type="button"
                    onClick={() => {}}
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.h(8),
                      cm.cornerRadius('md'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                      cm.when({ on: 'hover' }).textColor('primary'),
                      cm.transition('colors'),
                    )}
                  >
                    {/* TODO: open member management menu */}
                    {t('teamMembers.manage', {}, { defaultValue: 'Manage' })}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.stack(4),
          cm.cornerRadius('xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.bgColor('surface-container-lowest'),
        )}
      >
        <h2
          className={cm.cn(
            cm.textSize('xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('nav.auditLog', {}, { defaultValue: 'Audit log' })}
        </h2>
        <ul className={cm.stack(3)}>
          {AUDIT.map((a) => (
            <li key={a.id} className={cm.flex({ align: 'start', gap: 'sm' })}>
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.h(7),
                  cm.w(7),
                  cm.flexShrink(0),
                  cm.cornerRadius('full'),
                  cm.bgColor('secondary', 15),
                  cm.textColor('secondary'),
                )}
                aria-hidden="true"
              >
                {a.whoInitials}
              </span>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.flexFactor(1),
                  cm.textColor('on-surface'),
                  cm.lineHeight('snug'),
                )}
              >
                <span className={cm.cn(cm.fontWeight('semibold'))}>{a.who}</span>
                <span className={cm.cn(cm.textColor('on-surface-variant'))}> {a.action} </span>
                <span className={cm.cn(cm.fontWeight('medium'))}>{a.target}</span>
              </p>
              <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {a.when}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
