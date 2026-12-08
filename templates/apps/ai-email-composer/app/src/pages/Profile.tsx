import { useEffect, useMemo, useState } from 'react'

import { useHttpClient, useTranslation, useUser } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { StatusPill } from '../components/StatusPill.js'
import type { Tone } from '../components/TonePillRow.js'
import { loadPreferences } from '../lib/preferences.js'

interface DraftRow {
  id: string
  subject: string
  status: string
  ai_generated?: boolean
  updated_at?: string
  created_at?: string
}

interface SentRow {
  id: string
  draft_id: string
  recipient_email: string
  status: string
  created_at?: string
  updated_at?: string
}

interface TemplateRow {
  id: string
  name: string
  category: string
  updated_at?: string
  created_at?: string
}

interface ContactRow {
  id: string
  name?: string | null
  email: string
}

interface AuthUser {
  id?: string
  name?: string | null
  email?: string
  bio?: string | null
}

const TONE_CHIPS: ReadonlyArray<{ tone: Tone; defaultLabel: string; icon: string; tint: string }> =
  [
    {
      tone: 'persuasive',
      defaultLabel: 'Persuasive',
      icon: 'auto_awesome',
      get tint() {
        return getClassMap().textColor('primary')
      },
    },
    {
      tone: 'friendly',
      defaultLabel: 'Warm',
      icon: 'favorite',
      get tint() {
        return getClassMap().textColor('secondary-dark')
      },
    },
    {
      tone: 'formal',
      defaultLabel: 'Formal',
      icon: 'gavel',
      get tint() {
        return getClassMap().textColor('info')
      },
    },
  ]

function initialsFor(name: string, email: string): string {
  const source = (name || email || '').trim()
  if (!source) return '?'
  const parts = source.split(/[\s@._-]+/).filter(Boolean)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + (parts[1][0] ?? '')).toUpperCase()
}

interface ActivityEntry {
  key: string
  label: string
  when: string
  icon: string
  tint: string
  ts: number
}

function timeAgo(ts: number): string {
  const seconds = Math.max(1, Math.round((Date.now() - ts) / 1000))
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  if (days < 7) return `${days}d ago`
  const weeks = Math.round(days / 7)
  return `${weeks}w ago`
}

export function Profile() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const user = useUser<AuthUser>()
  const [drafts, setDrafts] = useState<DraftRow[]>([])
  const [sent, setSent] = useState<SentRow[]>([])
  const [templates, setTemplates] = useState<TemplateRow[]>([])
  const [contacts, setContacts] = useState<ContactRow[]>([])
  const [signature, setSignature] = useState<string>(() => loadPreferences().signature)

  useEffect(() => {
    const handler = () => setSignature(loadPreferences().signature)
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', handler)
      return () => window.removeEventListener('storage', handler)
    }
    return undefined
  }, [])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const [draftsResp, sentResp, templatesResp, contactsResp] = await Promise.all([
          http.get<DraftRow[] | { data: DraftRow[] }>('/drafts'),
          http.get<SentRow[] | { data: SentRow[] }>('/sent-emails'),
          http.get<TemplateRow[] | { data: TemplateRow[] }>('/templates'),
          http.get<ContactRow[] | { data: ContactRow[] }>('/contacts').catch(() => ({ data: [] })),
        ])
        if (cancelled) return
        setDrafts(Array.isArray(draftsResp.data) ? draftsResp.data : (draftsResp.data.data ?? []))
        setSent(Array.isArray(sentResp.data) ? sentResp.data : (sentResp.data.data ?? []))
        setTemplates(
          Array.isArray(templatesResp.data) ? templatesResp.data : (templatesResp.data.data ?? []),
        )
        setContacts(
          Array.isArray(contactsResp.data) ? contactsResp.data : (contactsResp.data.data ?? []),
        )
      } catch (_error) {
        // Profile shouldn't break if any single resource fails — leave arrays empty.
      }
    })()
    return () => {
      cancelled = true
    }
  }, [http])

  const displayName = user?.name?.trim() || (user?.email ?? '').split('@')[0] || ''
  const displayEmail = user?.email ?? ''
  const initials = initialsFor(displayName, displayEmail)
  const bio =
    user?.bio?.trim() ||
    t(
      'profile.bioDefault',
      { app: APP_NAME },
      { defaultValue: `Composing thoughtful emails with ${APP_NAME} — your AI writing partner.` },
    )

  const activity = useMemo<ActivityEntry[]>(() => {
    const cm = getClassMap()
    const entries: ActivityEntry[] = []
    for (const s of sent) {
      const ts = new Date(s.updated_at ?? s.created_at ?? 0).getTime()
      if (!ts) continue
      entries.push({
        key: `sent-${s.id}`,
        label: t(
          'profile.activity.sent',
          { email: s.recipient_email },
          { defaultValue: 'Sent an email to {{email}}' },
        ),
        when: timeAgo(ts),
        icon: 'send',
        tint: cm.cn(cm.bgColor('primary', 10), cm.textColor('primary')),
        ts,
      })
    }
    for (const d of drafts.filter((d) => d.status === 'draft')) {
      const ts = new Date(d.updated_at ?? d.created_at ?? 0).getTime()
      if (!ts) continue
      entries.push({
        key: `draft-${d.id}`,
        label: t(
          'profile.activity.draft',
          { subject: d.subject || t('profile.untitled', {}, { defaultValue: '(no subject)' }) },
          { defaultValue: 'Drafted “{{subject}}”' },
        ),
        when: timeAgo(ts),
        icon: 'drafts',
        tint: cm.cn(cm.bgColor('secondary', 15), cm.textColor('secondary-dark')),
        ts,
      })
    }
    for (const tpl of templates) {
      const ts = new Date(tpl.updated_at ?? tpl.created_at ?? 0).getTime()
      if (!ts) continue
      entries.push({
        key: `tpl-${tpl.id}`,
        label: t(
          'profile.activity.template',
          { name: tpl.name },
          { defaultValue: 'Saved template “{{name}}”' },
        ),
        when: timeAgo(ts),
        icon: 'dashboard_customize',
        tint: cm.cn(cm.bgColor('tertiary', 15), cm.textColor('tertiary')),
        ts,
      })
    }
    return entries.sort((a, b) => b.ts - a.ts).slice(0, 6)
  }, [drafts, sent, t, templates])

  return (
    <div
      data-mol-id="profile-page"
      className={cm.cn(
        cm.sp('px', 4),
        cm.sp('py', 6),
        cm.when({ from: 'md' }).sp('px', 8),
        cm.when({ from: 'md' }).sp('py', 8),
        cm.maxW('5xl'),
        cm.sp('mx', 'auto'),
        cm.stack(8),
      )}
    >
      <section
        data-mol-id="profile-hero"
        className={cm.cn(
          cm.sp('p', 8),
          cm.flex({ align: 'center', gap: 'xl', wrap: 'wrap' }),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('3xl'),
          cm.shadow('sm'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.position('relative'),
          cm.overflow('hidden'),
        )}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -20),
            cm.offset('top', -20),
            cm.w(64),
            cm.h(64),
            cm.cornerRadius('full'),
            cm.blur('3xl'),
          )}
          style={{ background: 'color-mix(in srgb, var(--color-primary) 15%, transparent)' }}
          aria-hidden="true"
        />
        <div
          data-mol-id="profile-avatar"
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(28),
            cm.h(28),
            cm.cornerRadius('full'),
            cm.textColor('white'),
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.position('relative'),
            cm.zIndex(10),
          )}
          style={{
            background:
              'linear-gradient(135deg, var(--color-primary), color-mix(in srgb, var(--color-primary) 70%, #a78bfa))',
            boxShadow: '0 16px 48px color-mix(in srgb, var(--color-primary) 32%, transparent)',
          }}
        >
          {initials}
        </div>
        <div
          className={cm.cn(cm.flexFactor(1), cm.minW(0), cm.position('relative'), cm.zIndex(10))}
        >
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
              cm.sp('mb', 1),
            )}
          >
            {t('profile.eyebrow', {}, { defaultValue: 'Public profile' })}
          </p>
          <h1
            data-mol-id="profile-name"
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tighter'),
            )}
          >
            {displayName || t('profile.unnamedUser', {}, { defaultValue: 'Anonymous user' })}
          </h1>
          {displayEmail && (
            <p
              data-mol-id="profile-email"
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('mt', 1),
                cm.textColor('on-surface-variant'),
              )}
            >
              {displayEmail}
            </p>
          )}
          <p
            className={cm.cn(
              cm.textSize('lg'),
              cm.sp('mt', 2),
              cm.textColor('on-surface-variant'),
              cm.lineHeight('relaxed'),
              cm.maxW('2xl'),
            )}
            style={{ fontFamily: 'Newsreader, Georgia, serif' }}
          >
            {bio}
          </p>
        </div>
      </section>

      <section
        className={cm.cn(
          cm.sp('p', 8),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('3xl'),
          cm.shadow('sm'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <h2
          className={cm.cn(
            cm.textSize('xl'),
            cm.sp('mb', 4),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('profile.toneProfileHeading', {}, { defaultValue: 'Tone profile' })}
        </h2>
        <div className={cm.cn(cm.flex({ wrap: 'wrap', gap: 'sm' }))}>
          {TONE_CHIPS.map((chip) => (
            <span
              key={chip.tone}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.roundedFull,
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize('base'), chip.tint)}
                aria-hidden="true"
              >
                {chip.icon}
              </span>
              {t(`profile.toneChip.${chip.tone}`, {}, { defaultValue: chip.defaultLabel })}
            </span>
          ))}
        </div>
      </section>

      <div
        className={cm.cn(
          cm.grid({ gap: 'lg' }),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(2),
        )}
      >
        <section
          data-mol-id="profile-signature-section"
          className={cm.cn(
            cm.sp('p', 8),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('3xl'),
            cm.shadow('sm'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('lg'),
              cm.sp('mb', 4),
              cm.fontWeight('bold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('profile.signatureHeading', {}, { defaultValue: 'Signature preview' })}
          </h2>
          <div
            className={cm.cn(
              cm.sp('p', 5),
              cm.accentCard({ tone: 'custom' }),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-low'),
            )}
            style={{ ['--mol-accent' as string]: 'var(--color-secondary)' }}
          >
            <pre
              data-mol-id="profile-signature"
              className={cm.cn(
                cm.textSize('sm'),
                cm.whiteSpace('pre-wrap'),
                cm.textColor('on-surface'),
                cm.lineHeight('relaxed'),
              )}
              style={{ fontFamily: 'Newsreader, Georgia, serif' }}
            >
              {signature ||
                t(
                  'profile.signatureEmpty',
                  {},
                  { defaultValue: '— No signature set in Settings —' },
                )}
            </pre>
          </div>
        </section>

        <section
          data-mol-id="profile-activity-section"
          className={cm.cn(
            cm.sp('p', 8),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('3xl'),
            cm.shadow('sm'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('lg'),
              cm.sp('mb', 4),
              cm.fontWeight('bold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('nav.recentActivity', {}, { defaultValue: 'Recent activity' })}
          </h2>
          {activity.length === 0 ? (
            <p
              data-mol-id="profile-activity-empty"
              className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}
            >
              {t(
                'profile.activityEmpty',
                {},
                { defaultValue: 'Your recent sends, drafts, and templates will appear here.' },
              )}
            </p>
          ) : (
            <ul className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(3))}>
              {activity.map((row) => (
                <li
                  key={row.key}
                  data-mol-id="profile-activity-row"
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'md' }),
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-low'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(8),
                      cm.h(8),
                      cm.roundedFull,
                      row.tint,
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                      aria-hidden="true"
                    >
                      {row.icon}
                    </span>
                  </span>
                  <p
                    className={cm.cn(
                      cm.flexFactor(1),
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {row.label}
                  </p>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.tabularNumbers,
                    )}
                  >
                    {row.when}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section
        data-mol-id="profile-connected-section"
        className={cm.cn(
          cm.sp('p', 8),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('3xl'),
          cm.shadow('sm'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <h2
          className={cm.cn(
            cm.textSize('lg'),
            cm.sp('mb', 4),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('profile.connectedHeading', {}, { defaultValue: 'Account at a glance' })}
        </h2>
        <div className={cm.cn(cm.flex({ wrap: 'wrap', gap: 'sm' }))}>
          {displayEmail && (
            <StatusPill
              status="sent"
              label={t(
                'profile.account.email',
                { email: displayEmail },
                { defaultValue: 'Email · {{email}}' },
              )}
              icon="mail"
            />
          )}
          <StatusPill
            status="ai-generated"
            label={t(
              'profile.account.contacts',
              { count: contacts.length },
              { defaultValue: '{{count}} contact(s)' },
            )}
            icon="group"
          />
          <StatusPill
            status="delivered"
            label={t(
              'profile.account.templates',
              { count: templates.length },
              { defaultValue: '{{count}} template(s)' },
            )}
            icon="dashboard_customize"
          />
        </div>
      </section>
    </div>
  )
}

export default Profile
export { Profile as ProfilePage }
