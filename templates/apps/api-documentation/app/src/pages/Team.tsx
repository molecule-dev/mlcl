import { useEffect, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList } from '../lib/unwrap.js'

type Role = 'admin' | 'developer' | 'viewer'

interface Member {
  id: string
  email?: string | null
  role?: Role | null
  joined_at?: string | null
  invited_at?: string | null
}

const ROLE_LABEL_DEFAULT: Record<Role, string> = {
  admin: 'Admin',
  developer: 'Developer',
  viewer: 'Viewer',
}

const ROLE_TINT: Record<Role, string> = {
  get admin() {
    return getClassMap().cn(
      getClassMap().bgColor('violet-500', 15),
      getClassMap().textColor('violet-300'),
    )
  },
  get developer() {
    return getClassMap().cn(
      getClassMap().bgColor('emerald-500', 15),
      getClassMap().textColor('emerald-300'),
    )
  },
  get viewer() {
    return getClassMap().cn(
      getClassMap().bgColor('blue-500', 15),
      getClassMap().textColor('blue-300'),
    )
  },
}

function fmtRelative(iso?: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function Team() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [members, setMembers] = useState<Member[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<Role>('developer')
  const [inviting, setInviting] = useState(false)
  const [inviteError, setInviteError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get('/api/team_members')
      .then((res) => {
        if (!cancelled) setMembers(unwrapList<Member>(res))
      })
      .catch(() => {
        if (!cancelled) setError(t('team.loadError', {}, { defaultValue: 'Failed to load team.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const active = members.filter((m) => m.joined_at)
  const pending = members.filter((m) => !m.joined_at)
  const roleLabel = (r: Role): string =>
    t(`team.role.${r}`, {}, { defaultValue: ROLE_LABEL_DEFAULT[r] })

  function handleInvite(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    // Read directly from the form so password managers, autofill, and
    // automated probes that set `input.value` without triggering React's
    // synthetic onChange still get their values picked up.
    const formData = new FormData(e.currentTarget)
    const emailValue = (formData.get('email') as string | null) ?? inviteEmail
    const roleValue = ((formData.get('role') as string | null) ?? inviteRole) as Role
    if (!emailValue || !emailValue.includes('@')) {
      setInviteError(
        t('team.inviteEmailRequired', {}, { defaultValue: 'Enter a valid email address.' }),
      )
      return
    }
    setInviting(true)
    setInviteError(null)
    http
      .post<Member>('/api/team_members', {
        team_id: 'self',
        email: emailValue,
        role: roleValue,
      })
      .then((res) => {
        const created = (
          res.data && typeof res.data === 'object'
            ? ((res.data as { data?: Member }).data ?? (res.data as Member))
            : null
        ) as Member | null
        const fallback: Member = {
          id: created?.id ?? `temp_${Date.now()}`,
          email: inviteEmail,
          role: inviteRole,
          invited_at: new Date().toISOString(),
          joined_at: null,
        }
        setMembers((prev) => [...prev, created ?? fallback])
        setInviteEmail('')
      })
      .catch(() => {
        setInviteError(t('team.inviteError', {}, { defaultValue: 'Could not send invitation.' }))
      })
      .finally(() => setInviting(false))
  }

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('5xl'), cm.mxAuto, cm.stack(8))}>
      <header>
        <p
          className={cm.cn(
            cm.textSize({ px: 11 }),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('emerald-400'),
            cm.fontFamily('mono'),
            cm.sp('mb', 2),
          )}
        >
          {t('team.eyebrow', {}, { defaultValue: 'TEAM' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('team.heading', {}, { defaultValue: 'Workspace members' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 2), cm.textColor('on-surface-variant'))}>
          {t(
            'team.subheading',
            { active: active.length, pending: pending.length },
            { defaultValue: '{{active}} active · {{pending}} pending invitation' },
          )}
        </p>
      </header>

      {error ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : (
        <section
          className={cm.cn(
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.overflow('hidden'),
          )}
        >
          {active.length === 0 ? (
            <p
              className={cm.cn(
                cm.sp('py', 12),
                cm.sp('px', 6),
                cm.textCenter,
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'team.empty',
                {},
                { defaultValue: 'No active team members yet — invite someone below.' },
              )}
            </p>
          ) : (
            <table className={cm.cn(cm.w('full'))}>
              <thead
                className={cm.cn(
                  cm.borderWidth(undefined, 'bottom'),
                  cm.borderColor('outline-variant', undefined, 30),
                )}
              >
                <tr>
                  {(
                    [
                      ['email', 'Email'],
                      ['role', 'Role'],
                      ['lastActive', 'Last active'],
                    ] as const
                  ).map(([h, label]) => (
                    <th
                      key={h}
                      className={cm.cn(
                        cm.textAlign('left'),
                        cm.sp('px', 6),
                        cm.sp('py', 3),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('bold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                        cm.fontFamily('mono'),
                      )}
                    >
                      {t(`team.col.${h}`, {}, { defaultValue: label })}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 20))}>
                {active.map((m) => {
                  const role: Role = (m.role as Role) ?? 'viewer'
                  const initial = (m.email ?? '?').charAt(0).toUpperCase()
                  return (
                    <tr
                      key={m.id}
                      className={cm.cn(
                        cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                        cm.transition('colors'),
                      )}
                    >
                      <td className={cm.cn(cm.sp('px', 6), cm.sp('py', 4))}>
                        <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                          <div
                            className={cm.cn(
                              cm.w(8),
                              cm.h(8),
                              cm.cornerRadius('full'),
                              cm.bgColor('emerald-500', 20),
                              cm.display('flex'),
                              cm.alignItems('center'),
                              cm.justifyContent('center'),
                              cm.textSize('xs'),
                              cm.fontWeight('bold'),
                              cm.textColor('emerald-300'),
                            )}
                            aria-hidden="true"
                          >
                            {initial}
                          </div>
                          <span className={cm.cn(cm.textSize('sm'), cm.fontFamily('mono'))}>
                            {m.email ?? '—'}
                          </span>
                        </div>
                      </td>
                      <td className={cm.cn(cm.sp('px', 6), cm.sp('py', 4))}>
                        <span
                          className={cm.cn(
                            cm.sp('px', 2),
                            cm.sp('py', 0.5),
                            cm.cornerRadius('full'),
                            cm.textSize({ px: 9 }),
                            cm.fontWeight('black'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                            ROLE_TINT[role],
                          )}
                        >
                          {roleLabel(role)}
                        </span>
                      </td>
                      <td
                        className={cm.cn(
                          cm.sp('px', 6),
                          cm.sp('py', 4),
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                          cm.fontFamily('mono'),
                        )}
                      >
                        {fmtRelative(m.joined_at)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </section>
      )}

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
        )}
      >
        <h2
          className={cm.cn(
            cm.textSize({ px: 11 }),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
            cm.fontFamily('mono'),
            cm.sp('mb', 4),
          )}
        >
          {t('team.inviteHeading', {}, { defaultValue: 'INVITE_MEMBER' })}
        </h2>
        <form
          onSubmit={handleInvite}
          className={cm.cn(cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }))}
        >
          <input
            type="email"
            name="email"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder={t(
              'team.invitePlaceholder',
              {},
              { defaultValue: 'colleague@yourcompany.com' },
            )}
            className={cm.cn(
              cm.flexFactor(1),
              cm.minW({ px: 260 }),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.bgColor('surface-container-low'),
              cm.fontFamily('mono'),
              cm.textSize('sm'),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).borderColor('primary'),
            )}
          />
          <select
            name="role"
            value={inviteRole}
            onChange={(e) => setInviteRole(e.target.value as Role)}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.bgColor('surface-container-low'),
              cm.fontFamily('mono'),
              cm.textSize('sm'),
            )}
          >
            <option value="admin">{roleLabel('admin')}</option>
            <option value="developer">{roleLabel('developer')}</option>
            <option value="viewer">{roleLabel('viewer')}</option>
          </select>
          <button
            type="submit"
            disabled={inviting}
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 2),
              cm.cornerRadius('full'),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).opacity(90),
              cm.transition('opacity'),
              cm.when({ on: 'disabled' }).opacity(40),
              cm.when({ on: 'disabled' }).cursor('not-allowed'),
            )}
          >
            {inviting
              ? t('common.sendingEllipsis', {}, { defaultValue: 'Sending…' })
              : t('nav.invite', {}, { defaultValue: 'Send invite' })}
          </button>
        </form>
        {inviteError ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'), cm.sp('mt', 2))}>
            {inviteError}
          </p>
        ) : null}

        {pending.length > 0 && (
          <div
            className={cm.cn(
              cm.sp('mt', 6),
              cm.sp('pt', 4),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('outline-variant', undefined, 30),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.fontFamily('mono'),
                cm.sp('mb', 3),
              )}
            >
              {t('team.pendingHeading', {}, { defaultValue: 'PENDING_INVITATIONS' })}
            </p>
            <ul className={cm.cn(cm.spaceBetween(2, 'vertical'))}>
              {pending.map((p) => {
                const role: Role = (p.role as Role) ?? 'viewer'
                return (
                  <li
                    key={p.id ?? p.email ?? Math.random()}
                    className={cm.flex({ align: 'center', justify: 'between', gap: 'md' })}
                  >
                    <span className={cm.cn(cm.textSize('sm'), cm.fontFamily('mono'))}>
                      {p.email ?? '—'}
                    </span>
                    <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                      <span
                        className={cm.cn(
                          cm.sp('px', 2),
                          cm.sp('py', 0.5),
                          cm.cornerRadius('full'),
                          cm.textSize({ px: 9 }),
                          cm.fontWeight('black'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          ROLE_TINT[role],
                        )}
                      >
                        {roleLabel(role)}
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                          cm.fontFamily('mono'),
                        )}
                      >
                        {fmtRelative(p.invited_at)}
                      </span>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </section>
    </div>
  )
}
