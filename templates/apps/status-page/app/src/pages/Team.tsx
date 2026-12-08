import { useEffect, useMemo, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { MetricKpiCard } from '../components/MetricKpiCard.js'
import { unwrapList } from '../lib/unwrap.js'

interface TeamMember {
  id: string
  name: string
  email: string
  role: 'owner' | 'operator' | 'viewer'
  on_call?: boolean
  shift?: string | null
  avatar_initial?: string | null
  tz?: string | null
}

function initialFor(name: string): string {
  const trimmed = (name || '').trim()
  if (!trimmed) return '?'
  return trimmed.slice(0, 1).toUpperCase()
}

const ROLE_TINT: Record<TeamMember['role'], { bg: string; text: string }> = {
  owner: { bg: 'rgba(16, 185, 129, 0.18)', text: '#6ee7b7' },
  operator: { bg: 'rgba(99, 102, 241, 0.18)', text: '#a5b4fc' },
  viewer: { bg: 'rgba(148, 163, 184, 0.18)', text: 'var(--color-chip-text)' },
}

const ROLE_LABEL: Record<TeamMember['role'], string> = {
  owner: 'Owner',
  operator: 'Operator',
  viewer: 'Viewer',
}

export function Team() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [members, setMembers] = useState<TeamMember[]>([])
  const [loading, setLoading] = useState(true)
  const [showInvite, setShowInvite] = useState(false)
  const [inviting, setInviting] = useState(false)
  const [inviteError, setInviteError] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<TeamMember['role']>('operator')

  const refresh = async () => {
    const res = await http.get('/api/team')
    setMembers(unwrapList<TeamMember>(res))
  }

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    refresh()
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [http])

  const onInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    setInviting(true)
    setInviteError(null)
    try {
      const res = await http.post('/api/team', {
        name: name.trim(),
        email: email.trim(),
        role,
      })
      const created = (res.data ?? {}) as { id?: string }
      track({ name: 'team.member_added', properties: { id: created.id, role } })
      setName('')
      setEmail('')
      setShowInvite(false)
      await refresh()
    } catch (err) {
      setInviteError(
        err instanceof Error
          ? err.message
          : t('team.inviteError', {}, { defaultValue: 'Could not invite member' }),
      )
    } finally {
      setInviting(false)
    }
  }

  const counts = useMemo(() => {
    return {
      total: members.length,
      operators: members.filter((m) => m.role === 'operator' || m.role === 'owner').length,
      onCall: members.filter((m) => m.on_call).length,
      viewers: members.filter((m) => m.role === 'viewer').length,
    }
  }, [members])

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8))} data-mol-id="page-team">
      <header
        className={cm.cn(
          cm.display('flex'),
          cm.alignItems('start'),
          cm.justifyContent('between'),
          cm.gap(6),
          cm.flexWrap('wrap'),
          cm.sp('mb', 8),
        )}
      >
        <div>
          <p
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
              cm.sp('mb', 2),
            )}
          >
            {t('team.eyebrow', { app: APP_NAME }, { defaultValue: '$ {{app}} team --on-call' })}
          </p>
          <h1
            className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
          >
            {t('team.heading', {}, { defaultValue: 'Team & on-call' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {t(
              'team.subheading',
              {},
              {
                defaultValue:
                  'Operators, viewers, and the active on-call rotation for incident pages.',
              },
            )}
          </p>
        </div>
        <button
          type="button"
          data-testid="invite-team-btn"
          onClick={() => setShowInvite((s) => !s)}
          className={cm.cn(
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.cornerRadius('md'),
            cm.fontFamily('mono'),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.when({ on: 'hover' }).opacity(90),
          )}
          style={{
            backgroundColor: 'var(--color-status-operational)',
            color: 'var(--color-on-status-operational)',
          }}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            person_add
          </span>
          {t('team.invite', {}, { defaultValue: 'Invite member' })}
        </button>
      </header>

      {showInvite ? (
        <form
          onSubmit={onInvite}
          data-testid="invite-team-form"
          className={cm.cn(cm.cornerRadius('2xl'), cm.sp('p', 6), cm.sp('mb', 8))}
          style={{
            backgroundColor: 'rgba(30, 41, 59, 0.65)',
            border: '1px solid var(--color-border-card)',
          }}
        >
          <p
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
              cm.sp('mb', 3),
            )}
          >
            {t('team.inviteHeading', {}, { defaultValue: 'Invite a team member' })}
          </p>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gap(3),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
            )}
          >
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              data-testid="invite-team-name"
              placeholder={t('form.name', {}, { defaultValue: 'Name' })}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.cornerRadius('md'),
                cm.fontFamily('mono'),
                cm.textSize('sm'),
              )}
              style={{
                backgroundColor: 'rgba(15, 23, 42, 0.6)',
                border: '1px solid var(--color-border-card)',
                color: 'var(--mol-color-text)',
              }}
            />
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              data-testid="invite-team-email"
              placeholder="name@example.com"
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.cornerRadius('md'),
                cm.fontFamily('mono'),
                cm.textSize('sm'),
              )}
              style={{
                backgroundColor: 'rgba(15, 23, 42, 0.6)',
                border: '1px solid var(--color-border-card)',
                color: 'var(--mol-color-text)',
              }}
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as TeamMember['role'])}
              data-testid="invite-team-role"
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.cornerRadius('md'),
                cm.fontFamily('mono'),
                cm.textSize('sm'),
              )}
              style={{
                backgroundColor: 'rgba(15, 23, 42, 0.6)',
                border: '1px solid var(--color-border-card)',
                color: 'var(--mol-color-text)',
              }}
            >
              <option value="owner">{t('team.role.owner', {}, { defaultValue: 'Owner' })}</option>
              <option value="operator">
                {t('team.role.operator', {}, { defaultValue: 'Operator' })}
              </option>
              <option value="viewer">
                {t('team.role.viewer', {}, { defaultValue: 'Viewer' })}
              </option>
            </select>
          </div>
          {inviteError ? (
            <p
              role="alert"
              data-testid="invite-team-error"
              className={cm.cn(cm.sp('mt', 3), cm.fontFamily('mono'), cm.textSize({ px: 11 }))}
              style={{ color: 'var(--color-error-text-vivid-on-dark)' }}
            >
              {inviteError}
            </p>
          ) : null}
          <div
            className={cm.cn(
              cm.sp('mt', 4),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('end'),
              cm.gap(2),
            )}
          >
            <button
              type="button"
              onClick={() => setShowInvite(false)}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1.5),
                cm.cornerRadius('md'),
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
              style={{
                backgroundColor: 'rgba(30, 41, 59, 0.6)',
                color: 'var(--color-chip-text)',
                border: '1px solid var(--color-border-card)',
              }}
            >
              {t('common.cancel', {}, { defaultValue: 'Cancel' })}
            </button>
            <button
              type="submit"
              disabled={inviting || !name.trim() || !email.trim()}
              data-testid="invite-team-submit"
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1.5),
                cm.cornerRadius('md'),
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
              style={{
                backgroundColor: 'var(--color-status-operational)',
                color: 'var(--color-on-status-operational)',
              }}
            >
              {inviting
                ? t('team.inviting', {}, { defaultValue: 'Inviting…' })
                : t('team.inviteSubmit', {}, { defaultValue: 'Add member' })}
            </button>
          </div>
        </form>
      ) : null}

      <section
        className={cm.cn(
          cm.display('grid'),
          cm.gap(4),
          cm.gridColumns(2),
          cm.when({ from: 'md' }).gridColumns(4),
          cm.sp('mb', 8),
        )}
      >
        <MetricKpiCard
          eyebrow={t('nav.members', {}, { defaultValue: 'Members' })}
          value={String(counts.total)}
          icon="group"
          tone="operational"
        />
        <MetricKpiCard
          eyebrow={t('team.kpi.operators', {}, { defaultValue: 'Operators' })}
          value={String(counts.operators)}
          icon="engineering"
          tone="operational"
        />
        <MetricKpiCard
          eyebrow={t('team.kpi.onCall', {}, { defaultValue: 'On-call now' })}
          value={String(counts.onCall)}
          icon="phone_paused"
          tone="maintenance"
        />
        <MetricKpiCard
          eyebrow={t('team.kpi.viewers', {}, { defaultValue: 'Viewers' })}
          value={String(counts.viewers)}
          icon="visibility"
          tone="neutral"
        />
      </section>

      {loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('team.loading', {}, { defaultValue: 'Loading team…' })}
        </p>
      ) : (
        <ul
          className={cm.cn(
            cm.display('grid'),
            cm.gap(3),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(2),
          )}
        >
          {members.map((m) => {
            const tint = ROLE_TINT[m.role]
            return (
              <li
                key={m.id}
                className={cm.cn(
                  cm.cornerRadius('xl'),
                  cm.sp('px', 5),
                  cm.sp('py', 4),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(4),
                  m.on_call && cm.accentCard({ tone: 'custom' }),
                )}
                style={{
                  backgroundColor: 'rgba(30, 41, 59, 0.6)',
                  border: '1px solid var(--color-border-card)',
                  ['--mol-accent' as string]: 'var(--color-status-operational)',
                }}
              >
                <span
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.h(12),
                    cm.w(12),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.cornerRadius('full'),
                    cm.textSize('lg'),
                    cm.fontWeight('extrabold'),
                    cm.flexShrink(0),
                  )}
                  style={{
                    backgroundColor: 'rgba(99, 102, 241, 0.25)',
                    color: '#c7d2fe',
                    border: '2px solid rgba(11, 17, 32, 0.9)',
                  }}
                  aria-hidden="true"
                >
                  {m.avatar_initial || initialFor(m.name)}
                </span>
                <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
                  <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                    <p
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.textColor('on-surface'),
                        cm.textTruncate,
                      )}
                    >
                      {m.name}
                    </p>
                    <span
                      className={cm.cn(
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                        cm.gap(1),
                        cm.sp('px', 2),
                        cm.sp('py', 0.5),
                        cm.cornerRadius('full'),
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('extrabold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                      )}
                      style={{ backgroundColor: tint.bg, color: tint.text }}
                    >
                      {t(`team.role.${m.role}`, {}, { defaultValue: ROLE_LABEL[m.role] ?? m.role })}
                    </span>
                    {m.on_call ? (
                      <span
                        className={cm.cn(
                          cm.display('inline-flex'),
                          cm.alignItems('center'),
                          cm.gap(1),
                          cm.sp('px', 2),
                          cm.sp('py', 0.5),
                          cm.cornerRadius('full'),
                          cm.fontFamily('mono'),
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('extrabold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                        )}
                        style={{
                          backgroundColor: 'rgba(16, 185, 129, 0.20)',
                          color: 'var(--color-link-hover)',
                        }}
                      >
                        <span
                          className={cm.cn(
                            cm.display('inline-block'),
                            cm.h(1.5),
                            cm.w(1.5),
                            cm.cornerRadius('full'),
                            cm.animation('pulse'),
                          )}
                          style={{ backgroundColor: 'var(--color-status-operational)' }}
                          aria-hidden="true"
                        />
                        {t('team.onCallTag', {}, { defaultValue: 'On call' })}
                      </span>
                    ) : null}
                  </div>
                  <p
                    className={cm.cn(
                      cm.sp('mt', 0.5),
                      cm.fontFamily('mono'),
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.textTruncate,
                    )}
                  >
                    {m.email}
                    {m.tz ? ` · ${m.tz}` : ''}
                  </p>
                  {m.shift ? (
                    <p
                      className={cm.cn(
                        cm.sp('mt', 1),
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 11 }),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {m.shift}
                    </p>
                  ) : null}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
