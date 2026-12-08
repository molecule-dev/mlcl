import { type FormEvent, useEffect, useMemo, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

import { LanguagePairBadge } from '../components/LanguagePairBadge.js'
import { PageHeading } from '../components/PageHeading.js'
import { unwrapList } from '../lib/unwrap.js'

interface Member {
  id: string
  name: string
  initials: string
  email: string
  role: 'owner' | 'admin' | 'reviewer' | 'linguist'
  pairs: ReadonlyArray<{ source: string; target: string }>
  status: 'active' | 'invited'
  created_at?: string
}

interface ApiTeamRow {
  id?: unknown
  email?: unknown
  role?: unknown
  member_user_id?: unknown
  created_at?: unknown
}

const ROLE_TONE: Record<Member['role'], string> = {
  get owner() {
    return getClassMap().cn(
      getClassMap().bgColor('tertiary-container', 15),
      getClassMap().textColor('tertiary'),
    )
  },
  get admin() {
    return getClassMap().cn(
      getClassMap().bgColor('primary-fixed'),
      getClassMap().textColor('on-primary-fixed'),
    )
  },
  get reviewer() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-light'),
      getClassMap().textColor('warning'),
    )
  },
  get linguist() {
    return getClassMap().cn(
      getClassMap().bgColor('secondary-fixed', 50),
      getClassMap().textColor('on-secondary-fixed'),
    )
  },
}

const ROLE_LABEL: Record<Member['role'], string> = {
  owner: 'Owner',
  admin: 'Admin',
  reviewer: 'Reviewer',
  linguist: 'Linguist',
}

const PERMISSIONS = [
  { role: 'owner', description: 'Full workspace control. Billing, member changes, deletion.' },
  { role: 'admin', description: 'Add and remove members, configure integrations, edit glossary.' },
  { role: 'reviewer', description: 'Approve segments, sign-off on releases, comment.' },
  { role: 'linguist', description: 'Translate, edit, and propose glossary additions.' },
] as const

function normalizeRole(raw: string): Member['role'] {
  const r = raw.toLowerCase()
  if (r === 'owner' || r === 'admin' || r === 'reviewer') return r
  if (r === 'translator' || r === 'linguist') return 'linguist'
  return 'linguist'
}

function initialsFromEmail(email: string): string {
  const local = email.split('@')[0] ?? ''
  const parts = local.split(/[.\-_+]/).filter(Boolean)
  if (parts.length === 0) return email.slice(0, 2).toUpperCase()
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[1][0]).toUpperCase()
}

function adapt(row: ApiTeamRow, idx: number): Member {
  const email = String(row.email ?? '')
  const role = normalizeRole(String(row.role ?? 'linguist'))
  return {
    id: String(row.id ?? `t_${idx}`),
    name: email.split('@')[0] ?? email,
    initials: initialsFromEmail(email),
    email,
    role,
    pairs: [],
    status: row.member_user_id ? 'active' : 'invited',
    created_at:
      row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at ?? ''),
  }
}

export function Team() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [members, setMembers] = useState<ReadonlyArray<Member>>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showInvite, setShowInvite] = useState(false)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<'admin' | 'reviewer' | 'translator'>('translator')
  const [inviteStatus, setInviteStatus] = useState<string | null>(null)
  const [editId, setEditId] = useState<string | null>(null)
  const [editRoleDraft, setEditRoleDraft] = useState<'admin' | 'reviewer' | 'translator'>(
    'translator',
  )
  const [resentId, setResentId] = useState<string | null>(null)
  const [actionStatus, setActionStatus] = useState<string | null>(null)

  const refresh = () => {
    setLoading(true)
    setError(null)
    http
      .get('/team')
      .then((res) => {
        const list = unwrapList<ApiTeamRow>(res)
        setMembers(list.map((m, i) => adapt(m, i)))
      })
      .catch(() => {
        setError(t('team.loadError', {}, { defaultValue: 'Failed to load team.' }))
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get('/team')
      .then((res) => {
        if (cancelled) return
        const list = unwrapList<ApiTeamRow>(res)
        setMembers(list.map((m, i) => adapt(m, i)))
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

  const handleInviteSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!inviteEmail) return
    try {
      await http.post('/team', { email: inviteEmail, role: inviteRole })
      setInviteStatus(
        t('team.inviteSent', { email: inviteEmail }, { defaultValue: 'Invite sent to {{email}}.' }),
      )
      setInviteEmail('')
      setShowInvite(false)
      refresh()
    } catch (_error) {
      // Invite request failed — surface the error message to the user.
      setInviteStatus(
        t('team.inviteFailed', {}, { defaultValue: 'Could not send invite. Please retry.' }),
      )
    }
  }

  const startEdit = (m: Member) => {
    if (editId === m.id) {
      setEditId(null)
      return
    }
    setEditId(m.id)
    const role = m.role === 'linguist' ? 'translator' : m.role === 'owner' ? 'admin' : m.role
    setEditRoleDraft(role as 'admin' | 'reviewer' | 'translator')
  }

  const saveEditedRole = async (memberId: string) => {
    try {
      await http.put(`/team/${encodeURIComponent(memberId)}`, { role: editRoleDraft })
      setActionStatus(t('team.roleUpdated', {}, { defaultValue: 'Role updated.' }))
      setEditId(null)
      refresh()
    } catch (_error) {
      // Role update failed — surface the error message to the user.
      setActionStatus(t('team.roleUpdateFailed', {}, { defaultValue: 'Could not update role.' }))
    }
  }

  // Confirmation is handled inline by the two-step ConfirmButton (arm →
  // confirm) — no blocking window.confirm dialog.
  const removeMember = async (memberId: string) => {
    try {
      await http.delete(`/team/${encodeURIComponent(memberId)}`)
      setActionStatus(t('team.removed', {}, { defaultValue: 'Member removed.' }))
      setEditId(null)
      refresh()
    } catch (_error) {
      // Member removal failed — surface the error message to the user.
      setActionStatus(t('team.removeFailed', {}, { defaultValue: 'Could not remove member.' }))
    }
  }

  const resendInvite = async (memberId: string) => {
    try {
      const member = members.find((m) => m.id === memberId)
      if (!member) return
      const apiRole =
        member.role === 'linguist' ? 'translator' : member.role === 'owner' ? 'admin' : member.role
      await http.put(`/team/${encodeURIComponent(memberId)}`, { role: apiRole })
      setResentId(memberId)
      setActionStatus(
        t(
          'team.resentStatus',
          { email: member.email },
          { defaultValue: 'Invite refreshed for {{email}}.' },
        ),
      )
    } catch (_error) {
      // Resend invite failed — surface the error message to the user.
      setActionStatus(t('team.resendFailed', {}, { defaultValue: 'Could not resend the invite.' }))
    }
  }

  const pending = useMemo(() => members.filter((m) => m.status === 'invited'), [members])
  const active = useMemo(() => members.filter((m) => m.status === 'active'), [members])

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', gap: 'lg' }),
        cm.sp('p', 8),
        cm.maxW('7xl'),
        cm.mxAuto,
        cm.minH('screen'),
        cm.w('full'),
      )}
    >
      <PageHeading
        eyebrow={t('nav.workspace', {}, { defaultValue: 'Workspace' })}
        title={t('nav.team', {}, { defaultValue: 'Team' })}
        subtitle={t(
          'team.subtitle',
          {},
          { defaultValue: 'Workspace members and pending invites.' },
        )}
        actions={
          <button
            onClick={() => setShowInvite((prev) => !prev)}
            type="button"
            aria-expanded={showInvite}
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 2),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.cornerRadius('full'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.textColor('on-primary'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-container'),
              cm.when({ on: 'hover' }).opacity(90),
              cm.shadow('sm'),
              cm.shadowColor('primary', 30),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              {showInvite ? 'close' : 'person_add'}
            </span>
            {showInvite
              ? t('common.cancel', {}, { defaultValue: 'Cancel' })
              : t('team.invite', {}, { defaultValue: 'Invite member' })}
          </button>
        }
      />

      {showInvite && (
        <form
          onSubmit={handleInviteSubmit}
          className={cm.cn(
            cm.sp('p', 5),
            cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }),
            cm.cornerRadius('xl'),
            cm.bgColor('surface-container-low'),
            cm.borderWidth(),
            cm.borderColor('surface-container', undefined, 50),
          )}
        >
          <input
            type="email"
            required
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder={t(
              'team.emailPlaceholder',
              {},
              { defaultValue: 'colleague@workspace.com' },
            )}
            className={cm.cn(
              cm.flexFactor(1),
              cm.minW({ rem: 16 }),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('lg'),
              cm.borderWidth(0),
              cm.bgColor('surface-container-lowest'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 30),
              cm.when({ on: 'focus' }).outline('none'),
            )}
          />
          <select
            value={inviteRole}
            onChange={(e) => setInviteRole(e.target.value as 'admin' | 'reviewer' | 'translator')}
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.cornerRadius('lg'),
              cm.borderWidth(0),
              cm.bgColor('surface-container-lowest'),
              cm.textSize('sm'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 30),
              cm.when({ on: 'focus' }).outline('none'),
            )}
          >
            <option value="translator">
              {t('team.role.linguist', {}, { defaultValue: 'Linguist' })}
            </option>
            <option value="reviewer">
              {t('team.role.reviewer', {}, { defaultValue: 'Reviewer' })}
            </option>
            <option value="admin">{t('team.role.admin', {}, { defaultValue: 'Admin' })}</option>
          </select>
          <button
            disabled={!inviteEmail}
            type="submit"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.cornerRadius('full'),
              cm.textColor('on-primary'),
              cm.bgColor('primary'),
              cm.when({ on: 'hover' }).opacity(90),
              cm.transition('opacity'),
            )}
          >
            {t('nav.invite', {}, { defaultValue: 'Send invite' })}
          </button>
        </form>
      )}

      {inviteStatus && (
        <div
          role="status"
          className={cm.cn(
            cm.sp('p', 3),
            cm.cornerRadius('xl'),
            cm.bgColor('primary-fixed', 40),
            cm.textColor('on-primary-fixed'),
            cm.textSize('sm'),
          )}
        >
          {inviteStatus}
        </div>
      )}

      {actionStatus && (
        <div
          role="status"
          data-mol-id="team-action-status"
          className={cm.cn(
            cm.sp('p', 3),
            cm.cornerRadius('xl'),
            cm.bgColor('primary-fixed', 40),
            cm.textColor('on-primary-fixed'),
            cm.textSize('sm'),
          )}
        >
          {actionStatus}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className={cm.cn(
            cm.sp('p', 4),
            cm.cornerRadius('xl'),
            cm.bgColor('error-container'),
            cm.textColor('on-error-container'),
            cm.textSize('sm'),
          )}
        >
          {error}
        </div>
      )}

      {loading && (
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('team.loading', {}, { defaultValue: 'Loading team…' })}
        </p>
      )}

      {!loading && active.length === 0 && !error && (
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.textCenter,
            cm.sp('py', 12),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t(
            'team.empty',
            {},
            { defaultValue: 'No active team members yet — invite someone to start collaborating.' },
          )}
        </p>
      )}

      {active.length > 0 && (
        <section
          className={cm.cn(
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('surface-container', undefined, 50),
            cm.shadow('sm'),
            cm.overflow('hidden'),
          )}
        >
          {/* 4 columns + inline edit forms won't fit a 390px phone — scroll
              horizontally instead of clipping the action buttons. */}
          <div className={cm.overflow('auto', 'x')}>
            <table className={cm.cn(cm.w('full'), cm.textSize('sm'), cm.minW({ px: 560 }))}>
              <thead>
                <tr
                  className={cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.bgColor('surface-container-low'),
                  )}
                >
                  <th
                    className={cm.cn(
                      cm.textAlign('left'),
                      cm.sp('px', 5),
                      cm.sp('py', 3),
                      cm.fontWeight('bold'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                  >
                    {t('status.member', {}, { defaultValue: 'Member' })}
                  </th>
                  <th
                    className={cm.cn(
                      cm.textAlign('left'),
                      cm.sp('px', 5),
                      cm.sp('py', 3),
                      cm.fontWeight('bold'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                  >
                    {t('form.role', {}, { defaultValue: 'Role' })}
                  </th>
                  <th
                    className={cm.cn(
                      cm.textAlign('left'),
                      cm.sp('px', 5),
                      cm.sp('py', 3),
                      cm.fontWeight('bold'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                  >
                    {t('team.col.pairs', {}, { defaultValue: 'Locale pairs' })}
                  </th>
                  <th
                    className={cm.cn(
                      cm.textAlign('right'),
                      cm.sp('px', 5),
                      cm.sp('py', 3),
                      cm.fontWeight('bold'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                  >
                    {t('nav.actions', {}, { defaultValue: 'Actions' })}
                  </th>
                </tr>
              </thead>
              <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('surface-container'))}>
                {active.map((m) => (
                  <tr
                    key={m.id}
                    className={cm.cn(cm.when({ on: 'hover' }).bgColor('surface-container-low'))}
                  >
                    <td className={cm.cn(cm.sp('px', 5), cm.sp('py', 4))}>
                      <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                        <span
                          className={cm.cn(
                            cm.flex({ align: 'center', justify: 'center' }),
                            cm.w(8),
                            cm.h(8),
                            cm.fontWeight('bold'),
                            cm.textSize('xs'),
                            cm.cornerRadius('full'),
                            cm.bgColor('primary'),
                            cm.textColor('on-primary'),
                          )}
                        >
                          {m.initials}
                        </span>
                        <div>
                          <p className={cm.cn(cm.fontWeight('semibold'))}>{m.name}</p>
                          <p
                            className={cm.cn(
                              cm.textSize('xs'),
                              cm.textColor('on-surface-variant'),
                              cm.fontFamily('mono'),
                            )}
                          >
                            {m.email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className={cm.cn(cm.sp('px', 5), cm.sp('py', 4))}>
                      <span
                        className={cm.cn(
                          cm.fontWeight('bold'),
                          cm.display('inline-flex'),
                          cm.alignItems('center'),
                          cm.sp('px', 2.5),
                          cm.sp('py', 1),
                          cm.cornerRadius('full'),
                          cm.textSize({ px: 10 }),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          ROLE_TONE[m.role],
                        )}
                      >
                        {t(`team.role.${m.role}`, {}, { defaultValue: ROLE_LABEL[m.role] })}
                      </span>
                    </td>
                    <td className={cm.cn(cm.sp('px', 5), cm.sp('py', 4))}>
                      <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }))}>
                        {m.pairs.map((p, i) => (
                          <LanguagePairBadge
                            key={i}
                            source={p.source}
                            target={p.target}
                            size="sm"
                          />
                        ))}
                        {m.pairs.length === 0 && (
                          <span
                            className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                          >
                            —
                          </span>
                        )}
                      </div>
                    </td>
                    <td className={cm.cn(cm.sp('px', 5), cm.sp('py', 4), cm.textAlign('right'))}>
                      <button
                        data-mol-id={`team-edit-${m.id}`}
                        onClick={() => startEdit(m)}
                        type="button"
                        aria-expanded={editId === m.id}
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.textColor('primary'),
                          cm.when({ on: 'hover' }).textDecoration('underline'),
                        )}
                      >
                        {editId === m.id
                          ? t('team.editClose', {}, { defaultValue: 'Close' })
                          : t('common.edit', {}, { defaultValue: 'Edit' })}
                      </button>
                      {editId === m.id && (
                        <div
                          className={cm.cn(
                            cm.flex({ direction: 'col', gap: 'sm' }),
                            cm.sp('mt', 2),
                            cm.alignItems('stretch'),
                            cm.textAlign('left'),
                          )}
                        >
                          <select
                            data-mol-id={`team-edit-role-${m.id}`}
                            value={editRoleDraft}
                            onChange={(e) =>
                              setEditRoleDraft(
                                e.target.value as 'admin' | 'reviewer' | 'translator',
                              )
                            }
                            className={cm.cn(
                              cm.sp('px', 3),
                              cm.sp('py', 2),
                              cm.cornerRadius('lg'),
                              cm.borderWidth(0),
                              cm.bgColor('surface-container-low'),
                              cm.textSize('sm'),
                              cm.when({ on: 'focus' }).ring(2),
                              cm.when({ on: 'focus' }).ringColor('primary', 30),
                              cm.when({ on: 'focus' }).outline('none'),
                            )}
                          >
                            <option value="translator">
                              {t('team.role.linguist', {}, { defaultValue: 'Linguist' })}
                            </option>
                            <option value="reviewer">
                              {t('team.role.reviewer', {}, { defaultValue: 'Reviewer' })}
                            </option>
                            <option value="admin">
                              {t('team.role.admin', {}, { defaultValue: 'Admin' })}
                            </option>
                          </select>
                          <div className={cm.flex({ align: 'center', gap: 'sm', justify: 'end' })}>
                            <button
                              data-mol-id={`team-edit-save-${m.id}`}
                              type="button"
                              onClick={() => {
                                void saveEditedRole(m.id)
                              }}
                              className={cm.cn(
                                cm.sp('px', 3),
                                cm.sp('py', 1),
                                cm.fontWeight('semibold'),
                                cm.textSize('xs'),
                                cm.cornerRadius('full'),
                                cm.bgColor('primary'),
                                cm.textColor('on-primary'),
                              )}
                            >
                              {t('common.save', {}, { defaultValue: 'Save' })}
                            </button>
                            <ConfirmButton
                              data-mol-id={`team-remove-${m.id}`}
                              label={t('common.remove', {}, { defaultValue: 'Remove' })}
                              confirmLabel={t(
                                'team.removeConfirm',
                                {},
                                { defaultValue: 'Remove this member from the workspace?' },
                              )}
                              onConfirm={() => removeMember(m.id)}
                              color="error"
                              size="sm"
                            />
                          </div>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <div
        className={cm.cn(
          cm.grid({ gap: 'lg' }),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(2),
        )}
      >
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('surface-container', undefined, 50),
            cm.shadow('sm'),
          )}
        >
          <h3
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('mb', 4),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('team.pendingHeading', {}, { defaultValue: 'Pending invites' })}
          </h3>
          {pending.length === 0 ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t('team.pendingEmpty', {}, { defaultValue: 'No pending invites.' })}
            </p>
          ) : (
            <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
              {pending.map((p) => (
                <li
                  key={p.id}
                  className={cm.cn(
                    cm.sp('p', 3),
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface-container-low'),
                  )}
                >
                  <div>
                    <p
                      className={cm.cn(
                        cm.fontWeight('semibold'),
                        cm.textSize('sm'),
                        cm.fontFamily('mono'),
                      )}
                    >
                      {p.email}
                    </p>
                    <p
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor('on-surface-variant'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.fontWeight('bold'),
                      )}
                    >
                      {t(`team.role.${p.role}`, {}, { defaultValue: ROLE_LABEL[p.role] })}
                    </p>
                  </div>
                  <button
                    data-mol-id={`team-resend-${p.id}`}
                    onClick={() => {
                      void resendInvite(p.id)
                    }}
                    type="button"
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textColor('primary'),
                      cm.when({ on: 'hover' }).textDecoration('underline'),
                    )}
                  >
                    {resentId === p.id
                      ? t('team.resent', {}, { defaultValue: 'Resent ✓' })
                      : t('team.resend', {}, { defaultValue: 'Resend' })}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('surface-container', undefined, 50),
            cm.shadow('sm'),
          )}
        >
          <h3
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('mb', 4),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('team.permissionsHeading', {}, { defaultValue: 'Roles & permissions' })}
          </h3>
          <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
            {PERMISSIONS.map((p) => (
              <li
                key={p.role}
                className={cm.cn(cm.flex({ align: 'start', gap: 'sm' }), cm.textSize('sm'))}
              >
                <span
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.sp('px', 2),
                    cm.sp('py', 0.5),
                    cm.cornerRadius('full'),
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.sp('mt', 0.5),
                    ROLE_TONE[p.role as Member['role']],
                  )}
                >
                  {t(
                    `team.role.${p.role}`,
                    {},
                    { defaultValue: ROLE_LABEL[p.role as Member['role']] },
                  )}
                </span>
                <span className={cm.cn(cm.textColor('on-surface-variant'), cm.flexFactor(1))}>
                  {t(`team.permission.${p.role}`, {}, { defaultValue: p.description })}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}

export default Team
export { Team as TeamPage }
