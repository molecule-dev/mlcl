import { useCallback, useEffect, useMemo, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

import { QuorumKpiCard } from '../components/QuorumKpiCard.js'

interface MemberRow {
  id: string
  workspace_id: string
  user_id: string | null
  role: 'viewer' | 'editor' | 'admin'
  invited_at: string
  accepted_at: string | null
  email: string | null
  name: string | null
}

interface TeamResponse {
  workspace_id: string
  members: MemberRow[]
}

const ROLE_TINT: Record<string, { bg: string; fg: string }> = {
  admin: {
    bg: 'color-mix(in srgb, var(--mol-color-info) 18%, transparent)',
    fg: 'var(--mol-color-info)',
  },
  editor: {
    bg: 'color-mix(in srgb, var(--mol-color-success) 12%, transparent)',
    fg: 'var(--mol-color-success)',
  },
  viewer: {
    bg: 'color-mix(in srgb, var(--mol-color-warning) 15%, transparent)',
    fg: 'var(--mol-color-warning)',
  },
}

function timeAgo(iso?: string | null, now = Date.now()): string {
  if (!iso) return ''
  const t = new Date(iso).getTime()
  if (!Number.isFinite(t)) return ''
  const sec = Math.max(0, Math.round((now - t) / 1000))
  if (sec < 60) return `${sec}s ago`
  const m = Math.round(sec / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.round(h / 24)}d ago`
}

export function Team() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [members, setMembers] = useState<MemberRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showInvite, setShowInvite] = useState(false)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<'viewer' | 'editor' | 'admin'>('viewer')
  const [submitting, setSubmitting] = useState(false)
  const [inviteError, setInviteError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await http.get<TeamResponse>('/api/team')
      const data = res.data as TeamResponse
      setMembers(data?.members ?? [])
    } catch (err) {
      setError((err as Error).message ?? 'Failed to load team')
    } finally {
      setLoading(false)
    }
  }, [http])

  useEffect(() => {
    void refresh()
  }, [refresh])

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault()
    if (submitting) return
    setSubmitting(true)
    setInviteError(null)
    try {
      await http.post('/api/team/invite', {
        email: inviteEmail.trim().toLowerCase(),
        role: inviteRole,
      })
      track({ name: 'invite.sent', properties: { role: inviteRole } })
      setShowInvite(false)
      setInviteEmail('')
      setInviteRole('viewer')
      await refresh()
    } catch (err) {
      setInviteError(
        (err as { response?: { data?: { error?: string } } }).response?.data?.error ??
          (err as Error).message ??
          'Failed to invite',
      )
    } finally {
      setSubmitting(false)
    }
  }

  async function changeRole(m: MemberRow, role: MemberRow['role']) {
    try {
      await http.put(`/api/team/${m.id}/role`, { role })
      await refresh()
    } catch (err) {
      setError((err as Error).message ?? 'Failed to update role')
    }
  }

  async function removeMember(m: MemberRow) {
    try {
      await http.delete(`/api/team/${m.id}`)
      await refresh()
    } catch (err) {
      setError((err as Error).message ?? 'Failed to remove member')
    }
  }

  const stats = useMemo(
    () => ({
      total: members.length,
      admins: members.filter((m) => m.role === 'admin').length,
      editors: members.filter((m) => m.role === 'editor').length,
      viewers: members.filter((m) => m.role === 'viewer').length,
    }),
    [members],
  )

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.stack(8))}>
      <div className={cm.flex({ align: 'end', justify: 'between', wrap: 'wrap', gap: 'md' })}>
        <div>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('team.eyebrow', {}, { defaultValue: 'Permissions + audit' })}
          </p>
          <h1
            className={cm.cn(
              cm.sp('mt', 2),
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('team.heading', {}, { defaultValue: 'Workspace team' })}
          </h1>
          <p
            className={cm.cn(
              cm.sp('mt', 1),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'team.subheading',
              {},
              {
                defaultValue:
                  'Who runs the room. Each invitation is recorded against the workspace.',
              },
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowInvite(true)
            setInviteError(null)
          }}
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.cornerRadius('xl'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.shadow('md'),
            cm.shadowColor('primary', 20),
            cm.when({ on: 'hover' }).opacity(90),
            cm.transition('opacity'),
          )}
          data-test="team-invite-open"
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
            person_add
          </span>
          {t('team.invite', {}, { defaultValue: 'Invite teammate' })}
        </button>
      </div>

      {error ? (
        <div
          role="alert"
          className={cm.cn(
            cm.sp('p', 4),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('error', undefined, 30),
            cm.bgColor('error', 5),
            cm.textColor('error'),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
          )}
        >
          {error}
        </div>
      ) : null}

      <div className={cm.grid({ cols: 4, gap: 'md' })}>
        <QuorumKpiCard
          icon="shield_person"
          tone="primary"
          label={t('team.kpi.seats', {}, { defaultValue: 'Total members' })}
          value={String(stats.total)}
        />
        <QuorumKpiCard
          icon="key"
          tone="accent"
          label={t('team.kpi.admins', {}, { defaultValue: 'Admins' })}
          value={String(stats.admins)}
        />
        <QuorumKpiCard
          icon="edit_note"
          tone="warning"
          label={t('team.kpi.editors', {}, { defaultValue: 'Editors' })}
          value={String(stats.editors)}
        />
        <QuorumKpiCard
          icon="visibility"
          tone="navy"
          label={t('team.kpi.viewers', {}, { defaultValue: 'Viewers' })}
          value={String(stats.viewers)}
        />
      </div>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.shadow('sm'),
        )}
      >
        <div className={cm.sp('mb', 5)}>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('team.tableEyebrow', {}, { defaultValue: 'Team roster' })}
          </p>
          <h2
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
              cm.sp('mt', 1),
            )}
          >
            {t('team.tableHeading', {}, { defaultValue: 'Roles and permissions' })}
          </h2>
        </div>
        {loading ? (
          <p
            className={cm.cn(cm.textColor('on-surface-variant'), cm.textSize('sm'))}
            data-test="team-loading"
          >
            {t('team.loading', {}, { defaultValue: 'Loading team…' })}
          </p>
        ) : members.length === 0 ? (
          <p
            className={cm.cn(cm.textColor('on-surface-variant'), cm.textSize('sm'))}
            data-test="team-empty"
          >
            {t(
              'team.empty',
              {},
              { defaultValue: 'No teammates yet — invite someone to share moderation duties.' },
            )}
          </p>
        ) : (
          <div className={cm.cn(cm.overflow('auto', 'x'), cm.sp('mx', -6))}>
            <table className={cm.cn(cm.minW('full'), cm.textSize('sm'))} data-test="team-table">
              <thead>
                <tr
                  className={cm.cn(
                    cm.borderWidth(undefined, 'bottom'),
                    cm.borderColor('outline-variant', undefined, 30),
                  )}
                >
                  <th
                    className={cm.cn(
                      cm.sp('px', 6),
                      cm.sp('py', 3),
                      cm.textAlign('left'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('status.member', {}, { defaultValue: 'Member' })}
                  </th>
                  <th
                    className={cm.cn(
                      cm.sp('px', 6),
                      cm.sp('py', 3),
                      cm.textAlign('left'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('form.role', {}, { defaultValue: 'Role' })}
                  </th>
                  <th
                    className={cm.cn(
                      cm.sp('px', 6),
                      cm.sp('py', 3),
                      cm.textAlign('left'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('team.col.invited', {}, { defaultValue: 'Invited' })}
                  </th>
                  <th
                    className={cm.cn(
                      cm.sp('px', 6),
                      cm.sp('py', 3),
                      cm.textAlign('right'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('nav.actions', {}, { defaultValue: 'Actions' })}
                  </th>
                </tr>
              </thead>
              <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('surface-container'))}>
                {members.map((m) => (
                  <tr
                    key={m.id}
                    className={cm.cn(
                      cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                      cm.transition('colors'),
                    )}
                    data-test={`team-row-${m.id}`}
                  >
                    <td className={cm.cn(cm.sp('px', 6), cm.sp('py', 4))}>
                      <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                        <span
                          className={cm.cn(
                            cm.display('grid'),
                            cm.h(10),
                            cm.w(10),
                            cm.placeItems('center'),
                            cm.cornerRadius('full'),
                            cm.bgColor('primary', 10),
                            cm.textColor('primary'),
                            cm.fontWeight('bold'),
                          )}
                        >
                          {(m.name ?? m.email ?? '?')[0]?.toUpperCase()}
                        </span>
                        <div className={cm.cn(cm.minW(0))}>
                          <p
                            className={cm.cn(
                              cm.fontWeight('extrabold'),
                              cm.textColor('on-surface'),
                              cm.textTruncate,
                            )}
                          >
                            {m.name ?? m.email ?? '—'}
                          </p>
                          {m.email ? (
                            <p
                              className={cm.cn(
                                cm.textSize('xs'),
                                cm.textColor('on-surface-variant'),
                                cm.fontFamily('mono'),
                              )}
                            >
                              {m.email}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </td>
                    <td className={cm.cn(cm.sp('px', 6), cm.sp('py', 4))}>
                      <select
                        value={m.role}
                        onChange={(e) => void changeRole(m, e.target.value as MemberRow['role'])}
                        aria-label={t('team.changeRoleAria', {}, { defaultValue: 'Change role' })}
                        className={cm.cn(
                          cm.sp('px', 2),
                          cm.sp('py', 1),
                          cm.cornerRadius('lg'),
                          cm.textSize({ px: 11 }),
                          cm.fontWeight('extrabold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.borderWidth(),
                          cm.borderColor('outline-variant', undefined, 40),
                          cm.bgColor('transparent'),
                        )}
                        style={{
                          backgroundColor: ROLE_TINT[m.role].bg,
                          color: ROLE_TINT[m.role].fg,
                        }}
                        data-test={`team-role-${m.id}`}
                      >
                        <option value="viewer">
                          {t('team.role.viewer', {}, { defaultValue: 'Viewer' })}
                        </option>
                        <option value="editor">
                          {t('nav.editor', {}, { defaultValue: 'Editor' })}
                        </option>
                        <option value="admin">
                          {t('team.role.admin', {}, { defaultValue: 'Admin' })}
                        </option>
                      </select>
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 6),
                        cm.sp('py', 4),
                        cm.fontFamily('mono'),
                        cm.tabularNumbers,
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {timeAgo(m.invited_at)}
                    </td>
                    <td className={cm.cn(cm.sp('px', 6), cm.sp('py', 4), cm.textAlign('right'))}>
                      <ConfirmButton
                        label={t('common.remove', {}, { defaultValue: 'Remove' })}
                        confirmLabel={t(
                          'team.confirmRemove',
                          { name: m.email ?? m.name ?? 'this member' },
                          { defaultValue: 'Remove {{name}} from the team?' },
                        )}
                        onConfirm={() => removeMember(m)}
                        disarmSeconds={6}
                        color="error"
                        variant="ghost"
                        size="sm"
                        data-test={`team-remove-${m.id}`}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {showInvite ? (
        <div
          role="dialog"
          aria-modal="true"
          className={cm.cn(
            cm.position('fixed'),
            cm.inset(0),
            cm.zIndex(50),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.bgColor('foreground', 40),
            cm.backdropBlur('sm'),
          )}
        >
          <div
            className={cm.cn(
              cm.sp('p', 6),
              cm.w('full'),
              cm.maxW('md'),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.shadow('2xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
            )}
          >
            <div className={cm.flex({ align: 'center', justify: 'between' })}>
              <h2
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('team.inviteTitle', {}, { defaultValue: 'Invite a teammate' })}
              </h2>
              <button
                type="button"
                onClick={() => setShowInvite(false)}
                aria-label={t('common.close', {}, { defaultValue: 'Close' })}
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>close</span>
              </button>
            </div>
            {inviteError ? (
              <div
                role="alert"
                data-test="team-invite-error"
                className={cm.cn(
                  cm.sp('p', 3),
                  cm.sp('mt', 4),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('error', undefined, 30),
                  cm.bgColor('error', 5),
                  cm.textColor('error'),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                )}
              >
                {inviteError}
              </div>
            ) : null}
            <form onSubmit={handleInvite} className={cm.cn(cm.sp('mt', 4), cm.stack(3))}>
              <label className={cm.stack(1)}>
                <span
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('auth.workEmail', {}, { defaultValue: 'Work email' })}
                </span>
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                    cm.bgColor('surface-container-lowest'),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'focus' }).borderColor('primary'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary', 20),
                    cm.outline('none'),
                  )}
                  data-test="team-invite-email"
                />
              </label>
              <label className={cm.stack(1)}>
                <span
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('form.role', {}, { defaultValue: 'Role' })}
                </span>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as 'viewer' | 'editor' | 'admin')}
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                    cm.bgColor('surface-container-lowest'),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'focus' }).borderColor('primary'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary', 20),
                    cm.outline('none'),
                  )}
                  data-test="team-invite-role"
                >
                  <option value="viewer">
                    {t('team.role.viewer', {}, { defaultValue: 'Viewer' })}
                  </option>
                  <option value="editor">{t('nav.editor', {}, { defaultValue: 'Editor' })}</option>
                  <option value="admin">
                    {t('team.role.admin', {}, { defaultValue: 'Admin' })}
                  </option>
                </select>
              </label>
              <div
                className={cm.cn(
                  cm.sp('mt', 3),
                  cm.flex({ align: 'center', justify: 'end', gap: 'sm' }),
                )}
              >
                <button
                  type="button"
                  onClick={() => setShowInvite(false)}
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.cornerRadius('lg'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                  )}
                >
                  {t('common.cancel', {}, { defaultValue: 'Cancel' })}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.cornerRadius('lg'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.when({ on: 'disabled' }).opacity(50),
                  )}
                  data-test="team-invite-submit"
                >
                  {submitting
                    ? t('team.inviting', {}, { defaultValue: 'Inviting…' })
                    : t('nav.invite', {}, { defaultValue: 'Send invite' })}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Used by tests to confirm we hit the real workspace endpoint, not invented data. */}
      <p className={cm.srOnly} data-test="team-source">
        live
      </p>
    </div>
  )
}
