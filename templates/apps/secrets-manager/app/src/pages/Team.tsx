import { type FormEvent, useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

import { SecretsManagerLayout } from '../components/SecretsManagerLayout.js'
import { SecretStatusPill, type SecretStatusTone } from '../components/SecretStatusPill.js'

interface TeamMemberApi {
  id: string
  email: string
  role: 'owner' | 'admin' | 'editor' | 'viewer'
  status: 'invited' | 'active' | 'suspended'
  sso_group?: string | null
  vaults?: string[] | null
  last_active_at?: string | null
}

const STATUS_TONE: Record<TeamMemberApi['status'], SecretStatusTone> = {
  invited: 'pending',
  active: 'active',
  suspended: 'revoked',
}

const ROLES = ['owner', 'admin', 'editor', 'viewer'] as const

export function Team() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [members, setMembers] = useState<TeamMemberApi[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [inviting, setInviting] = useState(false)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<TeamMemberApi['role']>('editor')
  const [submitting, setSubmitting] = useState(false)

  const reload = async () => {
    try {
      const res = await http.get<TeamMemberApi[]>('/api/team-members')
      setMembers(Array.isArray(res.data) ? (res.data as TeamMemberApi[]) : [])
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'load failed')
    }
  }

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        await reload()
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [http])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!email.trim()) return
    setSubmitting(true)
    try {
      await http.post('/api/team-members', { email: email.trim(), role })
      // Role only — the invited email is PII and stays out of telemetry.
      void track({ name: 'member.invited', properties: { role } })
      setEmail('')
      setRole('editor')
      setInviting(false)
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'invite failed')
    } finally {
      setSubmitting(false)
    }
  }

  const remove = async (id: string) => {
    try {
      await http.delete(`/api/team-members/${id}`)
      void track({ name: 'member.removed', properties: { member_id: id } })
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'remove failed')
    }
  }

  return (
    <SecretsManagerLayout
      topAction={
        <button
          type="button"
          onClick={() => setInviting((v) => !v)}
          data-mol-id="team-invite-toggle"
          className={cm.cn(
            cm.display('inline-flex'),
            cm.h(8),
            cm.alignItems('center'),
            cm.gap(1),
            cm.cornerRadius('default'),
            cm.bgColor('primary'),
            cm.sp('px', 3),
            cm.fontFamily('headline'),
            cm.textSize({ px: 12 }),
            cm.fontWeight('bold'),
            cm.textColor('on-primary'),
            cm.transition('colors'),
            cm.when({ on: 'hover' }).bgColor('primary', 90),
          )}
        >
          <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>
            person_add
          </span>
          {t('team.invite', {}, { defaultValue: 'Invite member' })}
        </button>
      }
    >
      <div
        className={cm.cn(
          cm.display('flex'),
          cm.flexDirection('col'),
          cm.gap(5),
          cm.sp('p', 6),
          cm.sp('pb', 12),
          cm.when({ from: 'md' }).sp('p', 8),
        )}
      >
        <header className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(2))}>
          <span
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize({ px: 11 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              'text-muted',
            )}
          >
            {t(
              'nav.team',
              { count: members.length },
              { defaultValue: `${members.length} team members` },
            )}
          </span>
          <h1
            className={cm.cn(
              cm.fontFamily('headline'),
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              'text-text',
            )}
          >
            {t('team.heading', {}, { defaultValue: 'Team' })}
          </h1>
          <p className={cm.cn(cm.fontFamily('body'), cm.textSize('sm'), 'text-muted')}>
            {t(
              'team.subheading',
              {},
              {
                defaultValue:
                  'Owners, admins, engineers, auditors. Per-vault scoping inherited from groups.',
              },
            )}
          </p>
        </header>

        {inviting ? (
          <form
            onSubmit={submit}
            className={cm.cn(
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.gap(3),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('border'),
              cm.bgColor('surface'),
              cm.sp('p', 4),
              cm.when({ from: 'md' }).flexDirection('row'),
              cm.when({ from: 'md' }).alignItems('end'),
              cm.when({ from: 'md' }).gap(2),
            )}
          >
            <label
              className={cm.cn(
                cm.display('flex'),
                cm.flexFactor(1),
                cm.flexDirection('col'),
                cm.gap(1),
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                'text-muted',
              )}
            >
              {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                data-mol-id="team-invite-email"
                className={cm.cn(
                  cm.h(9),
                  cm.cornerRadius('md'),
                  cm.borderWidth(),
                  cm.borderColor('border'),
                  cm.bgColor('background'),
                  cm.sp('px', 3),
                  cm.fontFamily('mono'),
                  cm.textSize('sm'),
                  'text-text',
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.when({ on: 'focus' }).outline('none'),
                  cm.when({ on: 'focus' }).ring(1),
                  cm.when({ on: 'focus' }).ringColor('primary'),
                )}
              />
            </label>
            <label
              className={cm.cn(
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.gap(1),
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                'text-muted',
              )}
            >
              {t('form.role', {}, { defaultValue: 'Role' })}
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as TeamMemberApi['role'])}
                data-mol-id="team-invite-role"
                className={cm.cn(
                  cm.h(9),
                  cm.cornerRadius('md'),
                  cm.borderWidth(),
                  cm.borderColor('border'),
                  cm.bgColor('background'),
                  cm.sp('px', 3),
                  cm.fontFamily('mono'),
                  cm.textSize('sm'),
                  'text-text',
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.when({ on: 'focus' }).outline('none'),
                  cm.when({ on: 'focus' }).ring(1),
                  cm.when({ on: 'focus' }).ringColor('primary'),
                )}
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              disabled={submitting || !email.trim()}
              data-mol-id="team-invite-submit"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.h(9),
                cm.alignItems('center'),
                cm.gap(1),
                cm.cornerRadius('default'),
                cm.bgColor('primary'),
                cm.sp('px', 3),
                cm.fontFamily('headline'),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textColor('on-primary'),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).bgColor('primary', 90),
                cm.when({ on: 'disabled' }).cursor('not-allowed'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
            >
              {submitting
                ? t('common.inviting', {}, { defaultValue: 'Inviting…' })
                : t('nav.invite', {}, { defaultValue: 'Send invite' })}
            </button>
          </form>
        ) : null}

        {loading ? (
          <div
            data-mol-id="team-loading"
            className={cm.cn(
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('border'),
              cm.bgColor('surface'),
              cm.sp('p', 6),
              cm.textAlign('center'),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              'text-muted',
            )}
          >
            {t('team.loading', {}, { defaultValue: 'Loading team…' })}
          </div>
        ) : error ? (
          <div
            data-mol-id="team-error"
            className={cm.cn(
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('error', undefined, 40),
              cm.bgColor('error', 10),
              cm.sp('p', 4),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.textColor('error'),
            )}
          >
            {error}
          </div>
        ) : members.length === 0 ? (
          <div
            data-mol-id="team-empty"
            className={cm.cn(
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderStyle('dashed'),
              cm.borderColor('border'),
              cm.bgColor('surface'),
              cm.sp('p', 10),
              cm.textAlign('center'),
            )}
          >
            <span
              aria-hidden="true"
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 28 }), 'text-muted')}
            >
              group_add
            </span>
            <p className={cm.cn(cm.fontFamily('body'), cm.textSize('sm'), 'text-muted')}>
              {t(
                'team.empty',
                {},
                { defaultValue: 'No teammates yet — invite collaborators to share access.' },
              )}
            </p>
          </div>
        ) : (
          <section
            className={cm.cn(
              cm.overflow('hidden'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('border'),
              cm.bgColor('surface'),
            )}
          >
            <header
              className={cm.cn(
                cm.display('flex'),
                cm.h(9),
                cm.alignItems('center'),
                cm.gap(3),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor('border'),
                cm.bgColor('surface-secondary'),
                cm.sp('px', 4),
                cm.fontFamily('mono'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                'text-muted',
              )}
            >
              <span className={cm.cn(cm.flexFactor(1))}>
                {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
              </span>
              <span className={cm.cn(cm.w(24))}>
                {t('form.role', {}, { defaultValue: 'Role' })}
              </span>
              <span className={cm.cn(cm.w(24))}>
                {t('nav.status', {}, { defaultValue: 'Status' })}
              </span>
              <span
                className={cm.cn(
                  cm.display('hidden'),
                  cm.w(44),
                  cm.textAlign('right'),
                  cm.when({ from: 'md' }).display('inline'),
                )}
              >
                {t('team.col.lastActive', {}, { defaultValue: 'Last active' })}
              </span>
              <span className={cm.cn(cm.w(32), cm.textAlign('right'))}>
                {t('team.col.actions', {}, { defaultValue: '' })}
              </span>
            </header>
            <ol data-mol-id="team-list">
              {members.map((m) => (
                <li
                  key={m.id}
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(3),
                    cm.borderWidth(undefined, 'bottom'),
                    cm.borderColor('border', undefined, 60),
                    cm.sp('px', 4),
                    cm.sp('py', 2.5),
                    cm.when({ last: true }).borderWidth(0, 'bottom'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.flexFactor(1),
                      cm.textTruncate,
                      cm.fontFamily('mono'),
                      cm.textSize('sm'),
                      'text-text',
                    )}
                  >
                    {m.email}
                  </span>
                  <span
                    className={cm.cn(
                      cm.w(24),
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 11 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      'text-muted',
                    )}
                  >
                    {m.role}
                  </span>
                  <span className={cm.cn(cm.w(24))}>
                    <SecretStatusPill tone={STATUS_TONE[m.status]} label={m.status} compact />
                  </span>
                  <span
                    className={cm.cn(
                      cm.display('hidden'),
                      cm.w(44),
                      cm.textAlign('right'),
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 11 }),
                      'text-muted',
                      cm.when({ from: 'md' }).display('inline'),
                    )}
                  >
                    {m.last_active_at ? new Date(m.last_active_at).toLocaleString() : '—'}
                  </span>
                  <span className={cm.cn(cm.w(32), cm.display('flex'), cm.justifyContent('end'))}>
                    {/* Two-step destructive confirm (arm → "Remove this
                        member?" → commit, 6s auto-disarm, Escape, aria-live)
                        replacing window.confirm; the old icon-only button's
                        aria-label is now the visible label. */}
                    <ConfirmButton
                      label={t('team.remove', {}, { defaultValue: 'Remove member' })}
                      confirmLabel={t(
                        'team.confirmRemove',
                        {},
                        { defaultValue: 'Remove this member?' },
                      )}
                      onConfirm={() => remove(m.id)}
                      color="error"
                      size="sm"
                      disarmSeconds={6}
                      data-mol-id={`team-remove-${m.id}`}
                    />
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
    </SecretsManagerLayout>
  )
}

export default Team
