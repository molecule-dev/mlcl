import { useEffect, useMemo, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { DesignCanvasLayout } from '../components/DesignCanvasLayout.js'

interface Member {
  id: string
  name: string
  email: string | null
  role: 'owner' | 'admin' | 'editor' | 'viewer'
  avatarColor: string
  joined: string
  online?: boolean
  projectsShared?: number
}

interface PendingInvite {
  id: string
  email: string
  invitedBy: string
  role: string
  invitedAt: string | null
}

interface TeamResponse {
  members: Member[]
  pending: PendingInvite[]
  stats: {
    members: number
    pending: number
    online: number
    seatsRemaining: number
    byRole: { owner: number; admin: number; editor: number; viewer: number }
  }
}

const ROLE_TINTS: Record<Member['role'], { bg: string; label: string }> = {
  owner: {
    get bg() {
      return getClassMap().cn(getClassMap().bgColor('primary'), getClassMap().textColor('white'))
    },
    label: 'Owner',
  },
  admin: {
    get bg() {
      return getClassMap().cn(getClassMap().bgColor('secondary'), getClassMap().textColor('white'))
    },
    label: 'Admin',
  },
  editor: {
    get bg() {
      return getClassMap().cn(
        getClassMap().bgColor('tertiary', 15),
        getClassMap().textColor('tertiary'),
      )
    },
    label: 'Editor',
  },
  viewer: {
    get bg() {
      return getClassMap().cn(
        getClassMap().bgColor('surface-container'),
        getClassMap().textColor('on-surface-variant'),
      )
    },
    label: 'Viewer',
  },
}

const PERMISSIONS = [
  {
    key: 'viewFiles',
    capability: 'View files',
    owner: true,
    admin: true,
    editor: true,
    viewer: true,
  },
  { key: 'comment', capability: 'Comment', owner: true, admin: true, editor: true, viewer: true },
  {
    key: 'editSave',
    capability: 'Edit & save',
    owner: true,
    admin: true,
    editor: true,
    viewer: false,
  },
  {
    key: 'publishLibrary',
    capability: 'Publish library',
    owner: true,
    admin: true,
    editor: false,
    viewer: false,
  },
  {
    key: 'manageBilling',
    capability: 'Manage billing',
    owner: true,
    admin: true,
    editor: false,
    viewer: false,
  },
  {
    key: 'inviteMembers',
    capability: 'Invite members',
    owner: true,
    admin: true,
    editor: false,
    viewer: false,
  },
  {
    key: 'deleteWorkspace',
    capability: 'Delete workspace',
    owner: true,
    admin: false,
    editor: false,
    viewer: false,
  },
]

export function Team() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [filter, setFilter] = useState<'all' | Member['role']>('all')
  const [data, setData] = useState<TeamResponse | null>(null)
  const [loading, setLoading] = useState(true)

  const [showInvite, setShowInvite] = useState(false)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<'editor' | 'viewer' | 'admin'>('editor')
  const [inviting, setInviting] = useState(false)
  const [inviteStatus, setInviteStatus] = useState<string | null>(null)

  const load = () => {
    setLoading(true)
    http
      .get('/api/team')
      .then((resp) => {
        const payload = ((resp as { data?: unknown }).data ?? null) as TeamResponse | null
        setData(payload)
      })
      .catch(() => setData(null))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [http])

  const submitInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!inviteEmail.trim()) return
    setInviting(true)
    setInviteStatus(null)
    try {
      await http.post('/api/team/invite', { email: inviteEmail.trim(), role: inviteRole })
      setInviteStatus(t('team.inviteSent', {}, { defaultValue: 'Invite sent' })!)
      setInviteEmail('')
      void track({
        name: 'team.invited',
        properties: { role: inviteRole },
      })
      load()
    } catch (err) {
      setInviteStatus(
        ((err as { message?: string }).message ?? null) ||
          t('team.inviteFailed', {}, { defaultValue: 'Could not send invite' })!,
      )
    } finally {
      setInviting(false)
    }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps -- members derives from data?.members ?? [] which creates a new array each render; stabilizing it with a nested useMemo would duplicate the fallback logic
  const members = data?.members ?? []
  const pending = data?.pending ?? []
  const stats = data?.stats ?? {
    members: 0,
    pending: 0,
    online: 0,
    seatsRemaining: 10,
    byRole: { owner: 0, admin: 0, editor: 0, viewer: 0 },
  }

  const filtered = useMemo(
    () => (filter === 'all' ? members : members.filter((m) => m.role === filter)),
    [filter, members],
  )

  return (
    <DesignCanvasLayout
      eyebrow={t('team.eyebrow', {}, { defaultValue: 'Workspace · Team' })}
      title={t('nav.team', {}, { defaultValue: 'Team' })}
      actions={
        <button
          onClick={() => setShowInvite((v) => !v)}
          type="button"
          data-mol-id="team-invite-toggle"
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 2),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('secondary'),
            cm.textColor('white'),
            cm.cornerRadius('xl'),
            cm.shadow('md'),
            cm.shadowColor('primary', 30),
            cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
            cm.transition('transform'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>person_add</span>
          {t('team.inviteCta', {}, { defaultValue: 'Invite members' })}
        </button>
      }
    >
      <div className={cm.cn(cm.stack(8))}>
        {showInvite && (
          <form
            onSubmit={submitInvite}
            data-mol-id="team-invite-form"
            className={cm.cn(
              cm.sp('p', 6),
              cm.stack(4),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
            )}
          >
            <h3
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
              )}
            >
              {t('team.inviteTitle', {}, { defaultValue: 'Invite a teammate' })}
            </h3>
            <div className={cm.cn(cm.flex({ gap: 'sm', align: 'end' }), cm.flexWrap('wrap'))}>
              <label className={cm.cn(cm.stack(1), cm.flex1)}>
                <span className={cm.cn(cm.textSize('xs'), cm.fontWeight('semibold'))}>
                  {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
                </span>
                <input
                  type="email"
                  required
                  data-mol-id="team-invite-email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder={t(
                    'team.invite.emailPlaceholder',
                    {},
                    { defaultValue: 'teammate@studio.com' },
                  )!}
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.bgColor('surface'),
                    cm.w('full'),
                  )}
                />
              </label>
              <label className={cm.cn(cm.stack(1))}>
                <span className={cm.cn(cm.textSize('xs'), cm.fontWeight('semibold'))}>
                  {t('form.role', {}, { defaultValue: 'Role' })}
                </span>
                <select
                  data-mol-id="team-invite-role"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as 'editor' | 'viewer' | 'admin')}
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.bgColor('surface'),
                  )}
                >
                  <option value="editor">
                    {t('team.role.editor', {}, { defaultValue: 'Editor' })}
                  </option>
                  <option value="viewer">
                    {t('team.role.viewer', {}, { defaultValue: 'Viewer' })}
                  </option>
                  <option value="admin">
                    {t('team.role.admin', {}, { defaultValue: 'Admin' })}
                  </option>
                </select>
              </label>
              <button
                type="submit"
                disabled={inviting || !inviteEmail.trim()}
                data-mol-id="team-invite-submit"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('primary'),
                  cm.textColor('white'),
                  cm.when({ on: 'hover' }).bgColor('primary-hover'),
                  cm.when({ on: 'disabled' }).opacity(60),
                )}
              >
                {inviting
                  ? t('common.sendingEllipsis', {}, { defaultValue: 'Sending…' })
                  : t('nav.invite', {}, { defaultValue: 'Send invite' })}
              </button>
            </div>
            {inviteStatus && (
              <p
                data-mol-id="team-invite-status"
                className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}
              >
                {inviteStatus}
              </p>
            )}
          </form>
        )}

        <div className={cm.cn(cm.grid({ cols: 4, gap: 'lg' }))} data-mol-id="team-stats">
          {[
            {
              key: 'members',
              label: 'Members',
              value: stats.members,
              icon: 'group',
              accent: '#7c3aed',
            },
            {
              key: 'online',
              label: 'Online now',
              value: stats.online,
              icon: 'fiber_manual_record',
              accent: '#10b981',
            },
            {
              key: 'pending',
              label: 'Pending invites',
              value: stats.pending,
              icon: 'mark_email_unread',
              accent: '#ec4899',
            },
            {
              key: 'seats',
              label: 'Seats remaining',
              value: stats.seatsRemaining,
              icon: 'event_seat',
              accent: '#06b6d4',
            },
          ].map((s) => (
            <article
              key={s.key}
              data-mol-id={`team-stat-${s.key}`}
              className={cm.cn(
                cm.sp('p', 5),
                cm.stack(2),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('2xl'),
                cm.shadow('sm'),
                cm.when({ on: 'hover' }).translateY(-0.5),
                cm.transition('transform'),
                cm.accentCard({ tone: 'custom' }),
              )}
              style={{ ['--mol-accent' as string]: s.accent }}
            >
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.accentCardLabel({ tone: 'custom' }),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                  style={{ color: s.accent }}
                >
                  {s.icon}
                </span>
                {t(`team.stat.${s.key}`, {}, { defaultValue: s.label })}
              </span>
              <span
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tighter'),
                  cm.textColor('on-surface'),
                )}
              >
                {s.value}
              </span>
            </article>
          ))}
        </div>

        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}>
          {(['all', 'owner', 'admin', 'editor', 'viewer'] as const).map((r) => {
            const active = r === filter
            return (
              <button
                key={r}
                type="button"
                onClick={() => setFilter(r)}
                data-mol-id={`team-filter-${r}`}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  active
                    ? cm.cn(
                        cm.bgColor('primary'),
                        cm.textColor('white'),
                        cm.cornerRadius('xl'),
                        cm.shadow('sm'),
                        cm.shadowColor('primary', 30),
                      )
                    : cm.cn(
                        cm.bgColor('surface-container-lowest'),
                        cm.textColor('on-surface-variant'),
                        cm.cornerRadius('xl'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant', undefined, 30),
                        cm.when({ on: 'hover' }).bgColor('surface-container'),
                        cm.transition('colors'),
                      ),
                )}
              >
                {t(`team.filter.${r}`, {}, { defaultValue: r === 'all' ? 'All' : r })}
              </button>
            )
          })}
        </div>

        <article
          data-mol-id="team-members-table"
          className={cm.cn(
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
            cm.overflow('hidden'),
          )}
        >
          <header
            className={cm.cn(
              cm.flex({ align: 'center' }),
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.bgColor('surface-container-low'),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant', undefined, 30),
            )}
          >
            {[
              { label: 'Member', flex: cm.flexFactor(3) },
              { label: 'Role', flex: cm.flexFactor(1.5) },
              { label: 'Projects', flex: cm.flexFactor(1.5) },
              { label: 'Joined', flex: cm.flexFactor(1.5) },
            ].map((col) => (
              <span
                key={col.label}
                className={cm.cn(
                  col.flex,
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(`team.col.${col.label}`, {}, { defaultValue: col.label })}
              </span>
            ))}
          </header>
          <ul className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 20))}>
            {loading ? (
              <li className={cm.cn(cm.sp('px', 5), cm.sp('py', 4), cm.textSize('sm'))}>
                {t('team.loading', {}, { defaultValue: 'Loading team…' })}
              </li>
            ) : filtered.length === 0 ? (
              <li
                data-mol-id="team-members-empty"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 6),
                  cm.textCenter,
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('team.empty', {}, { defaultValue: 'No teammates yet — invite someone above.' })}
              </li>
            ) : (
              filtered.map((m) => (
                <li
                  key={m.id}
                  data-mol-id={`team-member-${m.id}`}
                  className={cm.cn(cm.flex({ align: 'center' }), cm.sp('px', 5), cm.sp('py', 4))}
                >
                  <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexFactor(3))}>
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.w(10),
                        cm.h(10),
                        cm.roundedFull,
                        cm.fontWeight('bold'),
                        cm.flexShrink(0),
                        cm.textColor('white'),
                        cm.textSize('sm'),
                        cm.position('relative'),
                      )}
                      style={{ backgroundColor: m.avatarColor }}
                    >
                      {(m.name || '?').charAt(0).toUpperCase()}
                      {m.online && (
                        <span
                          className={cm.cn(
                            cm.position('absolute'),
                            cm.offset('bottom', -0.5),
                            cm.offset('right', -0.5),
                            cm.w(2.5),
                            cm.h(2.5),
                            cm.cornerRadius('full'),
                            cm.bgColor('tertiary'),
                            cm.borderWidth(2),
                            cm.borderColor('surface-container-lowest'),
                          )}
                        ></span>
                      )}
                    </span>
                    <div className={cm.stack(0)}>
                      <span
                        className={cm.cn(
                          cm.fontWeight('bold'),
                          cm.textSize('sm'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {m.name}
                      </span>
                      <span
                        className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                      >
                        {m.email ?? '—'}
                      </span>
                    </div>
                  </div>
                  <div className={cm.cn(cm.flexFactor(1.5))}>
                    <span
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 1),
                        cm.fontWeight('bold'),
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.cornerRadius('full'),
                        cm.display('inline-block'),
                        ROLE_TINTS[m.role].bg,
                      )}
                    >
                      {t(`team.role.${m.role}`, {}, { defaultValue: ROLE_TINTS[m.role].label })}
                    </span>
                  </div>
                  <span
                    className={cm.cn(
                      cm.flexFactor(1.5),
                      cm.fontWeight('semibold'),
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {m.projectsShared ?? 0}
                  </span>
                  <span
                    className={cm.cn(
                      cm.flexFactor(1.5),
                      cm.fontWeight('semibold'),
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {m.joined}
                  </span>
                </li>
              ))
            )}
          </ul>
        </article>

        <article
          data-mol-id="team-pending-invites"
          className={cm.cn(
            cm.sp('p', 6),
            cm.stack(4),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
            <h3
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('team.pending.title', {}, { defaultValue: 'Pending invitations' })}
            </h3>
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'team.pending.count',
                { count: pending.length },
                { defaultValue: '{{count}} sent' },
              )}
            </span>
          </div>
          {pending.length === 0 ? (
            <p
              data-mol-id="team-pending-empty"
              className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}
            >
              {t('team.pending.empty', {}, { defaultValue: 'No invites awaiting acceptance.' })}
            </p>
          ) : (
            <ul className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 20))}>
              {pending.map((p) => (
                <li
                  key={p.id}
                  data-mol-id={`team-pending-${p.id}`}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('py', 3),
                  )}
                >
                  <div className={cm.stack(0)}>
                    <span
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.textSize('sm'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {p.email}
                    </span>
                    <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {p.invitedBy} ·{' '}
                      {p.invitedAt ? new Date(p.invitedAt).toLocaleDateString() : ''}
                    </span>
                  </div>
                  <span
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.fontWeight('bold'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.cornerRadius('full'),
                      cm.bgColor('tertiary', 15),
                      cm.textColor('tertiary'),
                    )}
                  >
                    {t(`team.role.${p.role}`, {}, { defaultValue: p.role })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </article>

        <article
          className={cm.cn(
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
            cm.overflow('hidden'),
          )}
        >
          <header
            className={cm.cn(
              cm.flex({ align: 'center' }),
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.bgColor('surface-container-low'),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant', undefined, 30),
            )}
          >
            <span
              className={cm.cn(
                cm.flexFactor(3),
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('team.permissions.title', {}, { defaultValue: 'Permission matrix' })}
            </span>
            {(['owner', 'admin', 'editor', 'viewer'] as const).map((r) => (
              <span
                key={r}
                className={cm.cn(
                  cm.flexFactor(1),
                  cm.textAlign('center'),
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(`team.role.${r}`, {}, { defaultValue: r })}
              </span>
            ))}
          </header>
          <ul className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 20))}>
            {PERMISSIONS.map((row) => (
              <li
                key={row.capability}
                className={cm.cn(cm.flex({ align: 'center' }), cm.sp('px', 5), cm.sp('py', 3))}
              >
                <span
                  className={cm.cn(
                    cm.flexFactor(3),
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(`team.permission.${row.key}`, {}, { defaultValue: row.capability })}
                </span>
                {(['owner', 'admin', 'editor', 'viewer'] as const).map((r) => (
                  <span key={r} className={cm.cn(cm.flexFactor(1), cm.textAlign('center'))}>
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize({ px: 18 }),
                        row[r] ? cm.textColor('tertiary') : cm.textColor('on-surface-variant', 30),
                      )}
                      style={{ fontVariationSettings: row[r] ? "'FILL' 1" : undefined }}
                    >
                      {row[r] ? 'check_circle' : 'remove_circle'}
                    </span>
                  </span>
                ))}
              </li>
            ))}
          </ul>
        </article>
      </div>
    </DesignCanvasLayout>
  )
}

export default Team
