import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'

import { useForm, useHttpClient, useTheme, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, ThemeToggle } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { StatPill } from '../components/StatPill.js'

interface ApiPrefs {
  user_id: string
  workspace_name: string
  subdomain: string | null
  default_landing: 'home' | 'spaces'
  theme: 'system' | 'light' | 'dark'
  locale: string
  notify_mentions: boolean
  notify_replies: boolean
  notify_assignments: boolean
}

interface ApiMe {
  id: string
  name: string | null
  email: string | null
  planKey?: string | null
}

const SECTIONS: Array<{ id: string; icon: string; label: string }> = [
  { id: 'workspace', icon: 'workspaces', label: 'Workspace' },
  { id: 'profile', icon: 'person', label: 'Profile' },
  { id: 'notifications', icon: 'notifications', label: 'Notifications' },
  { id: 'integrations', icon: 'integration_instructions', label: 'Integrations' },
  { id: 'plan', icon: 'credit_card', label: 'Plan' },
]

type Status = 'idle' | 'saving' | 'saved' | 'error'

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const http = useHttpClient()
  const { setTheme } = useTheme()

  const [activeSection, setActiveSection] = useState<string>('workspace')

  const [prefs, setPrefs] = useState<ApiPrefs | null>(null)
  const [me, setMe] = useState<ApiMe | null>(null)
  const [profileName, setProfileName, fillProfileName] = useForm({
    defaultValues: { value: '' },
  }).asState('value')
  const [profileEmail, setProfileEmail, fillProfileEmail] = useForm({
    defaultValues: { value: '' },
  }).asState('value')
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const [prefsRes, meRes] = await Promise.all([
          http.get<ApiPrefs>('/prefs/me'),
          http.get<ApiMe>('/me'),
        ])
        if (cancelled) return
        if (prefsRes.data) {
          setPrefs(prefsRes.data)
          if (prefsRes.data.theme === 'light' || prefsRes.data.theme === 'dark') {
            try {
              setTheme(prefsRes.data.theme)
            } catch (_error) {
              // No-op: provider may not support this theme name; ignore.
            }
          }
        }
        if (meRes.data) {
          setMe(meRes.data)
          fillProfileName(meRes.data.name ?? '')
          fillProfileEmail(meRes.data.email ?? '')
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load settings')
      }
    }
    load()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [http]) // setTheme intentionally omitted: it is stable and including it risks re-fetching on every render

  const updatePrefs = (patch: Partial<ApiPrefs>) => {
    setPrefs((prev) => (prev ? { ...prev, ...patch } : prev))
  }

  const savePrefs = async () => {
    if (!prefs) return
    setStatus('saving')
    setError(null)
    try {
      await http.patch('/prefs/me', {
        workspace_name: prefs.workspace_name,
        subdomain: prefs.subdomain,
        default_landing: prefs.default_landing,
        theme: prefs.theme,
        locale: prefs.locale,
        notify_mentions: prefs.notify_mentions,
        notify_replies: prefs.notify_replies,
        notify_assignments: prefs.notify_assignments,
      })
      setStatus('saved')
      setTimeout(() => setStatus('idle'), 2000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed')
      setStatus('error')
    }
  }

  const saveProfile = async () => {
    if (!me?.id) return
    setStatus('saving')
    setError(null)
    try {
      await http.patch(`/users/${me.id}`, { name: profileName, email: profileEmail })
      setStatus('saved')
      setTimeout(() => setStatus('idle'), 2000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed')
      setStatus('error')
    }
  }

  return (
    <div className={cm.stack(8)} data-testid="settings-page">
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
          {t(
            'settingsPage.eyebrow',
            { appName: APP_NAME },
            { defaultValue: 'Workspace · {{appName}}' },
          )}
        </span>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'settingsPage.subtitle',
            {},
            {
              defaultValue:
                'Workspace, profile, notifications, integrations — all in one calm shell.',
            },
          )}
        </p>
      </div>

      {error ? (
        <div
          className={cm.cn(
            cm.sp('p', 4),
            cm.accentCard({ tone: 'error' }),
            cm.cornerRadius('md'),
            cm.bgColor('error', 10),
            cm.textColor('on-surface'),
          )}
          role="alert"
        >
          {error}
        </div>
      ) : null}

      <div
        className={cm.cn(
          cm.flex({ direction: 'col', gap: 'md' }),
          cm.when({ from: 'lg' }).flexDirection('row'),
          cm.when({ from: 'lg' }).alignItems('start'),
        )}
      >
        <nav
          className={cm.cn(
            cm.stack(0),
            cm.w('full'),
            cm.when({ from: 'lg' }).w(60),
            cm.flexShrink(0),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.bgColor('surface-container-lowest'),
            cm.overflow('hidden'),
          )}
          data-testid="settings-nav"
        >
          {SECTIONS.map((s) => {
            const active = activeSection === s.id
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveSection(s.id)}
                data-testid={`settings-nav-${s.id}`}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.sp('px', 4),
                  cm.textSize('sm'),
                  cm.h(11),
                  cm.textAlign('left'),
                  cm.transition('colors'),
                  active
                    ? cm.cn(
                        cm.bgColor('primary', 10),
                        cm.borderWidth({ px: 3 }, 'left'),
                        cm.borderColor('primary'),
                        cm.textColor('primary'),
                        cm.fontWeight('semibold'),
                      )
                    : cm.cn(
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                        cm.borderWidth({ px: 3 }, 'left'),
                        cm.borderColor('transparent'),
                      ),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                  aria-hidden="true"
                >
                  {s.icon}
                </span>
                {t(`settingsPage.section.${s.id}`, {}, { defaultValue: s.label })}
              </button>
            )
          })}
        </nav>

        <section className={cm.cn(cm.stack(6), cm.flexFactor(1), cm.minW(0))}>
          {activeSection === 'workspace' && prefs ? (
            <article
              className={cm.cn(
                cm.sp('p', 6),
                cm.stack(5),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.bgColor('surface-container-lowest'),
              )}
              data-testid="settings-workspace"
            >
              <div className={cm.flex({ align: 'center', justify: 'between', gap: 'sm' })}>
                <h2
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t('settingsPage.workspace.title', {}, { defaultValue: 'Workspace' })}
                </h2>
                {status === 'saved' ? (
                  <StatPill tone="published" icon="check_circle" data-testid="settings-saved-pill">
                    {t(
                      'settingsPage.savedAt',
                      { when: 'just now' },
                      { defaultValue: 'Saved {{when}}' },
                    )}
                  </StatPill>
                ) : null}
              </div>

              <div className={cm.stack(2)}>
                <label
                  htmlFor="ws-name"
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('form.name', {}, { defaultValue: 'Name' })}
                </label>
                <input
                  id="ws-name"
                  type="text"
                  value={prefs.workspace_name}
                  onChange={(e) => updatePrefs({ workspace_name: e.target.value })}
                  data-testid="settings-workspace-name"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.textSize('base'),
                    cm.h(11),
                    cm.w('full'),
                    cm.cornerRadius('md'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 60),
                    cm.bgColor('surface-container-lowest'),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'focus' }).outline('none'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary', 40),
                  )}
                />
              </div>

              <div className={cm.stack(2)}>
                <label
                  htmlFor="ws-sub"
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('settingsPage.workspace.subdomainLabel', {}, { defaultValue: 'Subdomain' })}
                </label>
                <input
                  id="ws-sub"
                  type="text"
                  value={prefs.subdomain ?? ''}
                  onChange={(e) => updatePrefs({ subdomain: e.target.value || null })}
                  data-testid="settings-workspace-subdomain"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.textSize('base'),
                    cm.h(11),
                    cm.w('full'),
                    cm.cornerRadius('md'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 60),
                    cm.bgColor('surface-container-lowest'),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'focus' }).outline('none'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary', 40),
                  )}
                />
              </div>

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
                  {t(
                    'settingsPage.workspace.defaultLanding',
                    {},
                    { defaultValue: 'Default landing screen' },
                  )}
                </span>
                <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                  {(['home', 'spaces'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => updatePrefs({ default_landing: opt })}
                      data-testid={`settings-landing-${opt}`}
                      className={cm.cn(
                        cm.sp('px', 5),
                        cm.textSize('sm'),
                        cm.h(10),
                        cm.cornerRadius('md'),
                        cm.borderWidth(),
                        cm.transition('colors'),
                        prefs.default_landing === opt
                          ? cm.cn(
                              cm.borderColor('primary'),
                              cm.bgColor('primary', 10),
                              cm.textColor('primary'),
                              cm.fontWeight('semibold'),
                            )
                          : cm.cn(
                              cm.borderColor('outline-variant'),
                              cm.textColor('on-surface-variant'),
                              cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                            ),
                      )}
                    >
                      {opt === 'home'
                        ? t('settingsPage.workspace.landingHome', {}, { defaultValue: 'Home' })
                        : t('settingsPage.workspace.landingSpaces', {}, { defaultValue: 'Spaces' })}
                    </button>
                  ))}
                </div>
              </div>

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
                  {t('nav.theme', {}, { defaultValue: 'Theme' })}
                </span>
                <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                  {(['system', 'light', 'dark'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        updatePrefs({ theme: opt })
                        if (opt === 'light' || opt === 'dark') {
                          try {
                            setTheme(opt)
                          } catch (_error) {
                            // No-op: provider may not support this theme name; ignore.
                          }
                        }
                      }}
                      data-testid={`settings-theme-${opt}`}
                      className={cm.cn(
                        cm.sp('px', 5),
                        cm.textSize('sm'),
                        cm.h(10),
                        cm.cornerRadius('md'),
                        cm.borderWidth(),
                        cm.transition('colors'),
                        prefs.theme === opt
                          ? cm.cn(
                              cm.borderColor('primary'),
                              cm.bgColor('primary', 10),
                              cm.textColor('primary'),
                              cm.fontWeight('semibold'),
                            )
                          : cm.cn(
                              cm.borderColor('outline-variant'),
                              cm.textColor('on-surface-variant'),
                              cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                            ),
                      )}
                    >
                      {t(
                        `settingsPage.theme.${opt}`,
                        {},
                        {
                          defaultValue:
                            opt === 'system' ? 'System' : opt === 'light' ? 'Light' : 'Dark',
                        },
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <div className={cm.stack(2)} data-testid="settings-language">
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('footer.language', {}, { defaultValue: 'Language' })}
                </span>
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'common.chooseTheLanguage',
                    {},
                    { defaultValue: 'Choose the language used throughout the app.' },
                  )}
                </p>
                <LanguagePicker />
              </div>

              <div className={cm.flex({ align: 'center', justify: 'end', gap: 'sm' })}>
                <button
                  type="button"
                  onClick={savePrefs}
                  disabled={status === 'saving'}
                  data-testid="settings-workspace-save"
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.sp('px', 5),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.h(10),
                    cm.cornerRadius('md'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.when({ on: 'hover' }).bgColor('primary-hover'),
                    cm.when({ on: 'disabled' }).opacity(60),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                    aria-hidden="true"
                  >
                    check
                  </span>
                  {status === 'saving'
                    ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                    : t('common.saveChanges', {}, { defaultValue: 'Save changes' })}
                </button>
              </div>
            </article>
          ) : null}

          {activeSection === 'profile' && me ? (
            <article
              className={cm.cn(
                cm.sp('p', 6),
                cm.stack(4),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.bgColor('surface-container-lowest'),
              )}
              data-testid="settings-profile"
            >
              <h2
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('settingsPage.profile.title', {}, { defaultValue: 'Your profile' })}
              </h2>
              <div className={cm.stack(2)}>
                <label
                  htmlFor="profile-name"
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('form.displayName', {}, { defaultValue: 'Display name' })}
                </label>
                <input
                  id="profile-name"
                  type="text"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  data-testid="settings-profile-name"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.h(11),
                    cm.w('full'),
                    cm.cornerRadius('md'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 60),
                    cm.bgColor('surface-container-lowest'),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'focus' }).outline('none'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary', 40),
                  )}
                />
              </div>
              <div className={cm.stack(2)}>
                <label
                  htmlFor="profile-email"
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
                </label>
                <input
                  id="profile-email"
                  type="email"
                  value={profileEmail}
                  onChange={(e) => setProfileEmail(e.target.value)}
                  data-testid="settings-profile-email"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.h(11),
                    cm.w('full'),
                    cm.cornerRadius('md'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 60),
                    cm.bgColor('surface-container-lowest'),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'focus' }).outline('none'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary', 40),
                  )}
                />
              </div>
              <div className={cm.flex({ align: 'center', justify: 'end', gap: 'sm' })}>
                <button
                  type="button"
                  onClick={saveProfile}
                  disabled={status === 'saving' || !me?.id}
                  data-testid="settings-profile-save"
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.sp('px', 5),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.h(10),
                    cm.cornerRadius('md'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.when({ on: 'hover' }).bgColor('primary-hover'),
                    cm.when({ on: 'disabled' }).opacity(60),
                  )}
                >
                  {status === 'saving'
                    ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                    : t('common.saveChanges', {}, { defaultValue: 'Save changes' })}
                </button>
              </div>
            </article>
          ) : null}

          {activeSection === 'notifications' && prefs ? (
            <article
              className={cm.cn(
                cm.sp('p', 6),
                cm.stack(4),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.bgColor('surface-container-lowest'),
              )}
              data-testid="settings-notifications"
            >
              <h2
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('settings.notifications', {}, { defaultValue: 'Notifications' })}
              </h2>
              <ul className={cm.stack(3)}>
                {[
                  {
                    key: 'notify_mentions',
                    label: 'Mentions',
                    i18nKey: 'settingsPage.notify.mentions',
                  },
                  {
                    key: 'notify_replies',
                    label: 'Replies',
                    i18nKey: 'settingsPage.notify.replies',
                  },
                  {
                    key: 'notify_assignments',
                    label: 'Assignments',
                    i18nKey: 'settingsPage.notify.assignments',
                  },
                ].map((row) => {
                  const rowLabel = t(row.i18nKey, {}, { defaultValue: row.label })
                  return (
                    <li
                      key={row.key}
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'between' }),
                        cm.sp('p', 4),
                        cm.cornerRadius('lg'),
                        cm.bgColor('surface-container-low', 60),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('semibold'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {rowLabel}
                      </span>
                      <label
                        className={cm.cn(
                          cm.display('inline-flex'),
                          cm.alignItems('center'),
                          cm.cursor('pointer'),
                        )}
                      >
                        <input
                          type="checkbox"
                          aria-label={rowLabel}
                          checked={prefs[row.key as keyof ApiPrefs] as boolean}
                          data-testid={`settings-${row.key}`}
                          onChange={(e) =>
                            updatePrefs({ [row.key]: e.target.checked } as Partial<ApiPrefs>)
                          }
                          className={cm.cn(cm.h(5), cm.w(5), cm.accentColor('primary'))}
                        />
                      </label>
                    </li>
                  )
                })}
              </ul>
              <div className={cm.flex({ align: 'center', justify: 'end' })}>
                <button
                  type="button"
                  onClick={savePrefs}
                  disabled={status === 'saving'}
                  data-testid="settings-notifications-save"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.h(10),
                    cm.cornerRadius('md'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.when({ on: 'hover' }).bgColor('primary-hover'),
                    cm.when({ on: 'disabled' }).opacity(60),
                  )}
                >
                  {status === 'saving'
                    ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                    : t('common.saveChanges', {}, { defaultValue: 'Save changes' })}
                </button>
              </div>
            </article>
          ) : null}

          {activeSection === 'integrations' ? (
            <article
              className={cm.cn(
                cm.sp('p', 6),
                cm.stack(4),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.bgColor('surface-container-lowest'),
              )}
              data-testid="settings-integrations"
            >
              <h2
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('nav.integrations', {}, { defaultValue: 'Integrations' })}
              </h2>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'settingsPage.integrations.subtitle',
                  {},
                  {
                    defaultValue:
                      'Slack, GitHub, Linear, and Figma — coming next sprint. Subscribe to the changelog for launch notice.',
                  },
                )}
              </p>
              <ul
                className={cm.cn(
                  cm.display('grid'),
                  cm.gap(3),
                  cm.when({ from: 'md' }).gridColumns(2),
                )}
              >
                {[
                  { name: 'Slack', icon: 'forum' },
                  { name: 'GitHub', icon: 'code' },
                  { name: 'Linear', icon: 'task' },
                  { name: 'Figma', icon: 'palette' },
                ].map((i) => (
                  <li
                    key={i.name}
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'between' }),
                      cm.sp('p', 4),
                      cm.cornerRadius('lg'),
                      cm.bgColor('surface-container-low', 60),
                    )}
                  >
                    <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                      <span
                        className={cm.cn(
                          cm.flex({ align: 'center', justify: 'center' }),
                          cm.h(9),
                          cm.w(9),
                          cm.cornerRadius('lg'),
                          cm.bgColor('primary', 10),
                          cm.textColor('primary'),
                        )}
                        aria-hidden="true"
                      >
                        <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>
                          {i.icon}
                        </span>
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('semibold'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {i.name}
                      </span>
                    </div>
                    <StatPill tone="archived">
                      {t(
                        'settingsPage.integrations.comingSoon',
                        {},
                        { defaultValue: 'Coming soon' },
                      )}
                    </StatPill>
                  </li>
                ))}
              </ul>
            </article>
          ) : null}

          {activeSection === 'plan' ? (
            <article
              className={cm.cn(
                cm.sp('p', 6),
                cm.stack(4),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.bgColor('surface-container-lowest'),
              )}
              data-testid="settings-plan"
            >
              <h2
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('nav.planAndBilling', {}, { defaultValue: 'Plan & billing' })}
              </h2>
              <div
                className={cm.cn(
                  cm.sp('p', 5),
                  cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
                  cm.cornerRadius('xl'),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary', 10),
                  cm.gradientTo('secondary', 10),
                )}
              >
                <div className={cm.stack(1)}>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('primary'),
                    )}
                  >
                    {t('nav.currentPlan', {}, { defaultValue: 'Current plan' })}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('3xl'),
                      cm.fontWeight('extrabold'),
                      cm.textColor('on-surface'),
                      cm.letterSpacing('tight'),
                      cm.textTransform('capitalize'),
                    )}
                    data-testid="settings-plan-key"
                  >
                    {me?.planKey ?? 'free'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/pricing')}
                  data-testid="settings-plan-manage"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.h(10),
                    cm.cornerRadius('md'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.when({ on: 'hover' }).bgColor('primary-hover'),
                    cm.transition('colors'),
                  )}
                >
                  {t('settingsPage.plan.manage', {}, { defaultValue: 'Manage plan' })}
                </button>
              </div>
            </article>
          ) : null}
        </section>
        <section
          className={cm.cn(
            cm.sp('p', 8),
            cm.bgColor('surface-container-low'),
            cm.cornerRadius('xl'),
          )}
        >
          <div className={cm.sp('mb', 6)}>
            <h3
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('lg'),
                cm.textColor('on-surface'),
              )}
            >
              {t('nav.appearance', {}, { defaultValue: 'Appearance' })}
            </h3>
            <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {t(
                'common.toggleLightDark',
                {},
                { defaultValue: 'Toggle between light and dark mode.' },
              )}
            </p>
          </div>
          <ThemeToggle />
        </section>
      </div>
    </div>
  )
}
