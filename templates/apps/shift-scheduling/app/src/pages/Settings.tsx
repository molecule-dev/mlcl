import { useEffect, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { AuthSection } from '@molecule/app-settings-panel-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, LoadErrorBanner, ThemeToggle } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface AuditEntry {
  id: string
  occurred_at: string
  actor_name: string
  actor_initial: string
  action: string
  target_label: string
  target_link: string
  details: string
}

const SECTIONS = [
  {
    key: 'company',
    icon: 'apartment',
    defaultTitle: 'Company',
    defaultBody: 'Workspace name, brand, locations, fiscal year.',
  },
  {
    key: 'permissions',
    icon: 'admin_panel_settings',
    defaultTitle: 'Permissions',
    defaultBody: 'Roles & granular access — managers see their teams, leads see all.',
  },
  {
    key: 'integrations',
    icon: 'extension',
    defaultTitle: 'Integrations',
    defaultBody: 'Slack, Google Workspace, Okta, Greenhouse, Stripe payroll.',
  },
  {
    key: 'audit',
    icon: 'history',
    defaultTitle: 'Audit log',
    defaultBody: 'Every change is logged, with actor, target, and a diff.',
    primary: true,
  },
] as const

interface Profile {
  id: string
  email: string
  display_name: string
  workspace_name: string
  language: string
  theme: string
}

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [audit, setAudit] = useState<AuditEntry[]>([])
  const [profile, setProfile] = useState<Profile | null>(null)
  const [openSection, setOpenSection] = useState<string | null>(null)
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileError, setProfileError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.all([
      http.get('/api/audit').catch(() => null),
      http.get('/api/profile/me').catch(() => null),
    ])
      .then(([aRes, pRes]) => {
        if (cancelled) return
        setAudit(unwrapList<AuditEntry>(aRes))
        setProfile(pRes ? unwrapSingle<Profile>(pRes) : null)
      })
      .catch(() => {
        if (!cancelled) setError(t('nav.failedToLoad', {}, { defaultValue: 'Failed to load.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  async function saveProfile(patch: Partial<Profile>) {
    setSavingProfile(true)
    setProfileError(null)
    try {
      const res = await http.patch('/api/profile/me', patch)
      const updated = unwrapSingle<Profile>(res)
      if (updated) setProfile(updated)
    } catch (_error) {
      // Error surfaced to the user via setProfileError below; no additional logging needed.
      setProfileError(
        t('settings.profileSaveError', {}, { defaultValue: 'Failed to save profile.' }),
      )
    } finally {
      setSavingProfile(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.sp('px', 4),
        cm.sp('py', 6),
        cm.when({ from: 'sm' }).sp('px', 8),
        cm.when({ from: 'sm' }).sp('py', 8),
        cm.stack(8),
      )}
    >
      <header>
        <p
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary-dark'),
          )}
        >
          {t('nav.workspace', {}, { defaultValue: 'Workspace' })}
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
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </h1>
        <p
          className={cm.cn(
            cm.sp('mt', 1),
            cm.fontWeight('medium'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t(
            'settings.subheading',
            {},
            { defaultValue: 'Company info, permissions, integrations, and audit log.' },
          )}
        </p>
      </header>

      {/* Active compliance policy (design: NYC Fair Workweek banner) */}
      <section
        data-mol-id="settings-compliance-banner"
        className={cm.cn(
          cm.sp('p', 6),
          cm.flex({ align: 'start', justify: 'between', gap: 'md', wrap: 'wrap' }),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.shadow('sm'),
        )}
      >
        <div
          className={cm.cn(cm.flex({ align: 'start', gap: 'md' }), cm.minW(0), cm.flexFactor(1))}
        >
          <span
            aria-hidden="true"
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.sp('p', 2),
              cm.cornerRadius('lg'),
              cm.bgColor('primary', 10),
              cm.textColor('primary-dark'),
              cm.flexShrink(0),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 24 }))}>verified_user</span>
          </span>
          <div className={cm.cn(cm.minW(0))}>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }))}>
              <h2
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t(
                  'settings.compliance.heading',
                  {},
                  {
                    defaultValue:
                      'NYC Fair Workweek Ordinance (Fast Food & Retail Hospitality) active',
                  },
                )}
              </h2>
              <span
                className={cm.cn(
                  cm.sp('px', 2),
                  cm.sp('py', 1),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('full'),
                  cm.bgColor('secondary-container', 40),
                  cm.textColor('secondary-dark'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                )}
              >
                {t('settings.compliance.badge', {}, { defaultValue: 'Strict compliance' })}
              </span>
            </div>
            <p
              className={cm.cn(
                cm.sp('mt', 2),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'settings.compliance.body',
                {},
                {
                  defaultValue:
                    'Automated guardrails enforce 14-day advance schedule publication, mandatory consent for clopening shifts, and predictable-pay calculation.',
                },
              )}
            </p>
          </div>
        </div>
        <button
          type="button"
          data-mol-id="settings-compliance-log"
          onClick={() => {
            setOpenSection('audit')
            document
              .getElementById('settings-audit-log')
              ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          }}
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.textSize('xs'),
            cm.fontWeight('semibold'),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.textColor('on-surface'),
            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
            cm.transition('colors'),
            cm.flexShrink(0),
          )}
        >
          {t('settings.compliance.viewLog', {}, { defaultValue: 'View compliance log' })}
        </button>
      </section>

      {/* Timeclock & Geofence (design settings tab) */}
      <section
        data-mol-id="settings-timeclock-geofence"
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.shadow('sm'),
          cm.stack(4),
        )}
      >
        <h2
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.textSize('lg'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          <span
            aria-hidden="true"
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.h(8),
              cm.w(8),
              cm.cornerRadius('lg'),
              cm.bgColor('primary', 10),
              cm.flexShrink(0),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'), cm.textColor('primary-dark'))}
            >
              pin_drop
            </span>
          </span>
          {t('settings.timeclock.heading', {}, { defaultValue: 'Timeclock & Geofence' })}
        </h2>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'settings.timeclock.body',
            {},
            {
              defaultValue:
                'Clock-ins are verified against the store geofence, with a tablet kiosk fallback pinned to the counter. Every punch syncs to the timesheet feed for payroll.',
            },
          )}
        </p>
        <ul className={cm.grid({ cols: 3, gap: 'md' })}>
          {(
            [
              {
                icon: 'my_location',
                labelKey: 'settings.timeclock.radius',
                labelDefault: 'Geofence accuracy',
                valueKey: 'settings.timeclock.radiusValue',
                valueDefault: '15 meters',
              },
              {
                icon: 'block',
                labelKey: 'settings.timeclock.buddyPunch',
                labelDefault: 'Buddy punching',
                valueKey: 'settings.timeclock.buddyPunchValue',
                valueDefault: 'Blocked on mobile',
              },
              {
                icon: 'tablet_android',
                labelKey: 'settings.timeclock.kiosk',
                labelDefault: 'Kiosk fallback',
                valueKey: 'settings.timeclock.kioskValue',
                valueDefault: 'Staff PIN at the counter',
              },
            ] as const
          ).map((row) => (
            <li
              key={row.icon}
              className={cm.cn(
                cm.sp('p', 4),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 20),
                cm.stack(2),
              )}
            >
              <span
                aria-hidden="true"
                className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'), cm.textColor('primary-dark'))}
              >
                {row.icon}
              </span>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.display('block'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(row.labelKey, {}, { defaultValue: row.labelDefault })}
              </span>
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.display('block'),
                  cm.textColor('on-surface'),
                )}
              >
                {t(row.valueKey, {}, { defaultValue: row.valueDefault })}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <div className={cm.grid({ cols: 2, gap: 'md' })}>
        {SECTIONS.map((s) => {
          const open = openSection === s.key
          return (
            <section
              key={s.key}
              className={cm.cn(
                cm.sp('p', 6),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 20),
                cm.shadow('sm'),
                cm.transition('all'),
                'primary' in s && s.primary ? cm.accentCard({ tone: 'primary' }) : '',
              )}
            >
              <span
                className={cm.cn(
                  cm.sp('p', 2),
                  cm.display('inline-flex'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('primary', 10),
                  cm.textColor('primary-dark'),
                  cm.iconGlyphFont,
                  cm.textSize({ px: 24 }),
                )}
                aria-hidden="true"
              >
                {s.icon}
              </span>
              <h3
                className={cm.cn(
                  cm.sp('mt', 4),
                  cm.textSize('lg'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t(`settings.section.${s.key}.title`, {}, { defaultValue: s.defaultTitle })}
              </h3>
              <p
                className={cm.cn(
                  cm.sp('mt', 2),
                  cm.textSize('sm'),
                  cm.lineHeight('relaxed'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(`settings.section.${s.key}.body`, {}, { defaultValue: s.defaultBody })}
              </p>
              <button
                type="button"
                onClick={() => setOpenSection(open ? null : s.key)}
                className={cm.cn(
                  cm.sp('mt', 4),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(1),
                  cm.textColor('primary-dark'),
                  cm.when({ on: 'hover' }).textColor('primary-container'),
                  cm.transition('colors'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                {open
                  ? t('settings.closeCta', {}, { defaultValue: 'Close' })
                  : t('common.manage', {}, { defaultValue: 'Manage' })}
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                  aria-hidden="true"
                >
                  {open ? 'expand_less' : 'arrow_forward'}
                </span>
              </button>
              {open ? (
                <div className={cm.cn(cm.sp('mt', 4), cm.stack(3))}>
                  {s.key === 'company' && profile ? (
                    <CompanyEditor
                      profile={profile}
                      onSave={saveProfile}
                      saving={savingProfile}
                      error={profileError}
                    />
                  ) : null}
                  {s.key === 'permissions' ? (
                    <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {t(
                        'settings.permissions.detail',
                        {},
                        {
                          defaultValue:
                            'Default role: Admin (you). Add teammates from Staff, then assign Manager / Lead roles from the roster.',
                        },
                      )}
                    </p>
                  ) : null}
                  {s.key === 'integrations' ? (
                    <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {t(
                        'settings.integrations.detail',
                        {},
                        {
                          defaultValue:
                            'OAuth providers and webhooks ship with the API bonds. Configure secrets in your .env (Stripe, Mailgun, OAuth client IDs).',
                        },
                      )}
                    </p>
                  ) : null}
                  {s.key === 'audit' ? (
                    <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {t(
                        'settings.audit.detail',
                        {},
                        {
                          defaultValue:
                            'See the full feed below. Every CRUD action against a roster or schedule row is logged.',
                        },
                      )}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </section>
          )
        })}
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
        <h2
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('footer.language', {}, { defaultValue: 'Language' })}
        </h2>
        <p
          className={cm.cn(
            cm.sp('mt', 1),
            cm.sp('mb', 4),
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t(
            'common.chooseTheLanguage',
            {},
            { defaultValue: 'Choose the language used throughout the app.' },
          )}
        </p>
        <LanguagePicker />
      </section>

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
        <h2
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('nav.appearance', {}, { defaultValue: 'Appearance' })}
        </h2>
        <p
          className={cm.cn(
            cm.sp('mt', 1),
            cm.sp('mb', 4),
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('common.toggleLightDark', {}, { defaultValue: 'Toggle between light and dark mode.' })}
        </p>
        <ThemeToggle />
      </section>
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
        <h2
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('settings.security.heading', {}, { defaultValue: 'Security' })}
        </h2>
        <p
          className={cm.cn(
            cm.sp('mt', 1),
            cm.sp('mb', 4),
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t(
            'settings.security.subheading',
            {},
            {
              defaultValue:
                'Change your password and protect your workspace with two-factor authentication.',
            },
          )}
        </p>
        <AuthSection />
      </section>
      <section
        id="settings-audit-log"
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.shadow('sm'),
        )}
      >
        <header className={cm.flex({ align: 'center', justify: 'between' })}>
          <div>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('nav.auditLog', {}, { defaultValue: 'Audit log' })}
            </p>
            <h2
              className={cm.cn(
                cm.sp('mt', 1),
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('settings.audit.heading', {}, { defaultValue: 'Recent changes' })}
            </h2>
          </div>
        </header>
        {loading ? (
          <p className={cm.cn(cm.sp('mt', 4), cm.textColor('on-surface-variant'))}>
            {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
          </p>
        ) : error ? (
          <LoadErrorBanner message={error} />
        ) : audit.length === 0 ? (
          <p className={cm.cn(cm.sp('mt', 4), cm.textCenter, cm.textColor('on-surface-variant'))}>
            {t('settings.audit.empty', {}, { defaultValue: 'No changes yet.' })}
          </p>
        ) : (
          <ol
            className={cm.cn(
              cm.sp('mt', 4),
              cm.divider('y'),
              cm.dividerColor('outline-variant', 20),
            )}
          >
            {audit.map((e) => (
              <li
                key={e.id}
                className={cm.cn(cm.sp('py', 3), cm.flex({ align: 'start', gap: 'md' }))}
              >
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontFamily('mono'),
                    cm.tabularNumbers,
                    cm.textColor('on-surface-variant'),
                    cm.w(32),
                    cm.flexShrink(0),
                  )}
                >
                  {new Date(e.occurred_at).toLocaleString()}
                </span>
                <span
                  className={cm.cn(
                    cm.display('grid'),
                    cm.h(7),
                    cm.w(7),
                    cm.placeItems('center'),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary', 10),
                    cm.textColor('primary-dark'),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.flexShrink(0),
                  )}
                >
                  {e.actor_initial.toUpperCase()}
                </span>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.flexFactor(1),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <span className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
                    {e.actor_name}
                  </span>{' '}
                  <span>{e.action}</span>{' '}
                  <span className={cm.cn(cm.fontWeight('semibold'), cm.textColor('primary-dark'))}>
                    {e.target_label}
                  </span>{' '}
                  <span className={cm.cn(cm.textColor('on-surface-variant'))}>— {e.details}</span>
                </p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}

interface CompanyEditorProps {
  profile: Profile
  onSave: (patch: Partial<Profile>) => Promise<void>
  saving: boolean
  error: string | null
}

function CompanyEditor({ profile, onSave, saving, error }: CompanyEditorProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [workspace, setWorkspace] = useState(profile.workspace_name || APP_NAME)
  const [displayName, setDisplayName] = useState(profile.display_name || profile.email)
  const dirty = workspace !== profile.workspace_name || displayName !== profile.display_name
  return (
    <div className={cm.cn(cm.stack(3))}>
      <label className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
        <span
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('settings.company.workspace', {}, { defaultValue: 'Workspace name' })}
        </span>
        <input
          type="text"
          value={workspace}
          onChange={(e) => setWorkspace(e.target.value)}
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
            cm.bgColor('surface-container-low'),
            cm.when({ on: 'focus' }).borderColor('primary'),
            cm.outline('none'),
            cm.textSize('sm'),
            cm.fontWeight('medium'),
            cm.textColor('on-surface'),
          )}
        />
      </label>
      <label className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
        <span
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('settings.company.displayName', {}, { defaultValue: 'Your display name' })}
        </span>
        <input
          type="text"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
            cm.bgColor('surface-container-low'),
            cm.when({ on: 'focus' }).borderColor('primary'),
            cm.outline('none'),
            cm.textSize('sm'),
            cm.fontWeight('medium'),
            cm.textColor('on-surface'),
          )}
        />
      </label>
      {error ? (
        <p className={cm.cn(cm.textSize('xs'), cm.textColor('error'), cm.fontWeight('semibold'))}>
          {error}
        </p>
      ) : null}
      <div>
        <button
          type="button"
          onClick={() => onSave({ workspace_name: workspace, display_name: displayName })}
          disabled={saving || !dirty}
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.fontWeight('bold'),
            cm.textSize('xs'),
            cm.cornerRadius('xl'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.when({ on: 'disabled' }).opacity(50),
          )}
        >
          {saving
            ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
            : t('common.save', {}, { defaultValue: 'Save' })}
        </button>
      </div>
    </div>
  )
}
