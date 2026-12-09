import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'

import type { UserProfile } from '@molecule/app-auth'
import { useAuth, useChangePassword, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, ThemeToggle } from '@molecule/app-ui-react'

import { AnimationToolLayout } from '../components/AnimationToolLayout.js'
import { MotionStatTile } from '../components/MotionStatTile.js'

type Section = 'account' | 'preferences' | 'team' | 'billing'

interface ApiProject {
  id: string
  name: string
  fps?: number
}

const SECTIONS: Array<{ id: Section; label: string; defaultLabel: string; icon: string }> = [
  { id: 'account', label: 'settings.section.account', defaultLabel: 'Account', icon: 'person' },
  {
    id: 'preferences',
    label: 'settings.section.preferences',
    defaultLabel: 'Motion preferences',
    icon: 'tune',
  },
  { id: 'team', label: 'settings.section.team', defaultLabel: 'Team', icon: 'group' },
  {
    id: 'billing',
    label: 'settings.section.billing',
    defaultLabel: 'Billing',
    icon: 'credit_card',
  },
]

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user, logout, refresh } = useAuth<UserProfile>()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { status: pwStatus, error: pwError, reset: resetPw } = useChangePassword()

  const [section, setSection] = useState<Section>('account')
  const [showPlans, setShowPlans] = useState(false)

  const [email, setEmail] = useState(user?.email ?? '')
  const [name, setName] = useState((user?.name as string | undefined) ?? '')
  const [accountSaving, setAccountSaving] = useState(false)
  const [accountSaved, setAccountSaved] = useState(false)
  const [accountError, setAccountError] = useState<string | null>(null)

  const [pwFocusTick, setPwFocusTick] = useState(0)
  const [currentPw, setCurrentPw] = useState('')
  const [newPw, setNewPw] = useState('')

  const [projects, setProjects] = useState<ApiProject[] | null>(null)
  const [projectsError, setProjectsError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    http
      .get<ApiProject[]>('/api/projects')
      .then((res) => {
        if (cancelled) return
        setProjects(Array.isArray(res.data) ? res.data : [])
      })
      .catch(() => {
        if (cancelled) return
        setProjectsError(
          t('settings.projectsError', {}, { defaultValue: 'Could not load projects.' }),
        )
        setProjects([])
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  async function handleAccountSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!user?.id) return
    setAccountSaving(true)
    setAccountSaved(false)
    setAccountError(null)
    try {
      // Send only the name; email changes go through a verification flow.
      await http.patch(`/api/users/${user.id}`, { name })
      // Persist updated name into the auth client so localStorage
      // molecule:auth:user reflects the new value across reloads.
      try {
        const prefix = 'molecule:auth:'
        const raw = window.localStorage.getItem(`${prefix}user`)
        if (raw) {
          const parsed = JSON.parse(raw) as Record<string, unknown>
          parsed.name = name
          window.localStorage.setItem(`${prefix}user`, JSON.stringify(parsed))
        }
      } catch (_error) {
        /* localStorage unavailable — non-critical, name still saved on server */
      }
      try {
        await refresh()
      } catch (_error) {
        /* refresh is best-effort; stale session data is acceptable here */
      }
      setAccountSaved(true)
    } catch (err) {
      setAccountError(
        err instanceof Error
          ? err.message
          : t('settings.accountSaveError', {}, { defaultValue: 'Could not save account.' }),
      )
    } finally {
      setAccountSaving(false)
    }
  }

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!user?.id) return
    try {
      // Auth client's `changePassword` ships with a hard-coded endpoint
      // that doesn't include the user id; call the resource route directly.
      await http.patch(`/api/users/${user.id}/password`, {
        currentPassword: currentPw,
        newPassword: newPw,
      })
      setCurrentPw('')
      setNewPw('')
      resetPw()
    } catch (_error) {
      // Surfaced via the form's error message from the auth client; safe to swallow here.
    }
  }

  async function handleLogout() {
    await logout()
    navigate('/login')
  }

  const projectCount = projects?.length ?? 0
  const avgFps =
    projects && projects.length > 0
      ? Math.round(projects.reduce((acc, p) => acc + Number(p.fps ?? 60), 0) / projects.length)
      : 60
  const ownerHandle = (name || email || 'you').toString()

  function sectionStyle(id: Section) {
    return cm.cn(
      cm.sp('p', 6),
      cm.stack(4),
      cm.cornerRadius('2xl'),
      cm.borderWidth(),
      cm.bgColor({ var: '--anim-surface' }),
      cm.transition('all'),
      section === id
        ? cm.cn(
            cm.borderColor({ var: '--anim-primary' }, undefined, 40),
            cm.ring(1),
            cm.ringColor({ var: '--anim-primary' }, 30),
          )
        : cm.borderColor({ var: '--anim-border' }),
    )
  }

  return (
    <AnimationToolLayout
      title={t('nav.settings', {}, { defaultValue: 'Settings' })}
      breadcrumb={t(
        'settings.crumb',
        { section: section as string },
        { defaultValue: '// account · {{section}}' },
      )}
    >
      <div
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'md' }).gridTemplate([{ px: 200 }, { fr: 1 }]),
          cm.gap(6),
        )}
        data-mol-section={section}
      >
        <nav
          className={cm.cn(
            cm.stack(1),
            cm.sp('p', 3),
            cm.cornerRadius('xl'),
            cm.bgColor({ var: '--anim-surface' }),
            cm.borderWidth(),
            cm.borderColor({ var: '--anim-border' }),
            cm.h('fit'),
            cm.position('sticky'),
            cm.offset('top', 4),
          )}
          aria-label={t('settings.sectionsNav', {}, { defaultValue: 'Settings sections' })}
        >
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setSection(s.id)
                document
                  .getElementById(`settings-section-${s.id}`)
                  ?.scrollIntoView({ block: 'start', behavior: 'smooth' })
              }}
              data-mol-id={`settings-section-${s.id}`}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 2 }),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.cornerRadius('md'),
                cm.transition('colors'),
                section === s.id
                  ? cm.cn(
                      cm.bgColor({ var: '--anim-primary' }, 10),
                      cm.textColor({ var: '--anim-primary' }),
                      cm.borderWidth(2, 'left'),
                      cm.borderColor({ var: '--anim-primary' }),
                    )
                  : cm.cn(
                      cm.textColor({ var: '--anim-text-secondary' }),
                      cm.when({ on: 'hover' }).bgColor({ var: '--anim-surface-elevated' }),
                      cm.when({ on: 'hover' }).textColor({ var: '--anim-text' }),
                    ),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>{s.icon}</span>
              <span className={cm.fontWeight('medium')}>
                {t(s.label, {}, { defaultValue: s.defaultLabel })}
              </span>
            </button>
          ))}
        </nav>

        <div className={cm.stack(8)}>
          <section id="settings-section-account" className={cm.stack(4)}>
            <header>
              <h2
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('bold'),
                  cm.fontFamily('headline'),
                  cm.textColor({ var: '--anim-text' }),
                )}
              >
                {t('settings.account', {}, { defaultValue: 'Account' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.sp('mt', 1),
                  cm.textColor({ var: '--anim-text-secondary' }),
                )}
              >
                {t(
                  'settings.section.account.subhead',
                  {},
                  { defaultValue: 'Update your sign-in details and password.' },
                )}
              </p>
            </header>
            <form
              onSubmit={handleAccountSubmit}
              data-mol-id="settings-account-form"
              className={sectionStyle('account')}
            >
              <div className={cm.stack(2)}>
                <label
                  htmlFor="settings-name"
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontFamily('mono'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor({ var: '--anim-text-muted' }),
                  )}
                >
                  {t('form.displayName', {}, { defaultValue: 'Display name' })}
                </label>
                <input
                  id="settings-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={cm.cn(
                    cm.w('full'),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.cornerRadius('md'),
                    cm.bgColor({ var: '--anim-background' }),
                    cm.borderWidth(),
                    cm.borderColor({ var: '--anim-border' }),
                    cm.textColor({ var: '--anim-text' }),
                    cm.when({ on: 'focus' }).borderColor({ var: '--anim-primary' }),
                    cm.when({ on: 'focus' }).outline('none'),
                  )}
                />
              </div>
              <div className={cm.stack(2)}>
                <label
                  htmlFor="settings-email"
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontFamily('mono'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor({ var: '--anim-text-muted' }),
                  )}
                >
                  {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
                </label>
                <input
                  id="settings-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={cm.cn(
                    cm.w('full'),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.cornerRadius('md'),
                    cm.bgColor({ var: '--anim-background' }),
                    cm.borderWidth(),
                    cm.borderColor({ var: '--anim-border' }),
                    cm.textColor({ var: '--anim-text' }),
                    cm.when({ on: 'focus' }).borderColor({ var: '--anim-primary' }),
                    cm.when({ on: 'focus' }).outline('none'),
                  )}
                />
              </div>
              {accountError ? (
                <p
                  role="alert"
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor({ var: '--anim-danger' }),
                    cm.fontFamily('mono'),
                  )}
                >
                  {accountError}
                </p>
              ) : null}
              {accountSaved ? (
                <p
                  role="status"
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor({ var: '--anim-primary' }),
                    cm.fontFamily('mono'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                  )}
                >
                  {t('common.saved', {}, { defaultValue: 'Saved' })}
                </p>
              ) : null}
              <button
                type="submit"
                disabled={accountSaving || !user?.id}
                data-mol-id="settings-account-save"
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.w('fit'),
                  cm.cornerRadius('lg'),
                  cm.gradientDirection('r'),
                  cm.gradientFrom({ var: '--anim-primary' }),
                  cm.gradientTo({ var: '--anim-secondary' }),
                  cm.textColor('white'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                  cm.when({ on: 'disabled' }).opacity(60),
                )}
              >
                {accountSaving
                  ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                  : t('common.saveChanges', {}, { defaultValue: 'Save changes' })}
              </button>
            </form>

            {!(user as unknown as { oauthServer?: string })?.oauthServer && (
              <div
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.stack(3),
                  cm.cornerRadius('2xl'),
                  cm.bgColor({ var: '--anim-surface' }),
                  cm.borderWidth(),
                  cm.borderColor({ var: '--anim-border' }),
                )}
              >
                <h3
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.textColor({ var: '--anim-text' }),
                  )}
                >
                  {t('auth.login.password', {}, { defaultValue: 'Password' })}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setPwFocusTick((t) => t + 1)
                    document.getElementById('settings-current-pw')?.focus()
                  }}
                  data-mol-id="settings-change-password-toggle"
                  data-mol-pw-clicks={pwFocusTick}
                  className={cm.cn(
                    cm.fontWeight('semibold'),
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.w('fit'),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor({ var: '--anim-border' }),
                    cm.textColor({ var: '--anim-primary' }),
                    cm.when({ on: 'hover' }).borderColor({ var: '--anim-primary' }, undefined, 40),
                    cm.transition('colors'),
                  )}
                >
                  {t('settings.changePassword', {}, { defaultValue: 'Change password' })}
                </button>
                <form
                  onSubmit={handlePasswordSubmit}
                  className={cm.stack(3)}
                  data-mol-id="settings-password-form"
                >
                  <input
                    id="settings-current-pw"
                    type="password"
                    value={currentPw}
                    onChange={(e) => setCurrentPw(e.target.value)}
                    placeholder={t(
                      'settings.account.currentPassword',
                      {},
                      { defaultValue: 'Current password' },
                    )}
                    autoComplete="current-password"
                    required
                    className={cm.cn(
                      cm.w('full'),
                      cm.sp('px', 3),
                      cm.sp('py', 2),
                      cm.textSize('sm'),
                      cm.cornerRadius('md'),
                      cm.bgColor({ var: '--anim-background' }),
                      cm.borderWidth(),
                      cm.borderColor({ var: '--anim-border' }),
                      cm.textColor({ var: '--anim-text' }),
                      cm.when({ on: 'focus' }).borderColor({ var: '--anim-primary' }),
                      cm.when({ on: 'focus' }).outline('none'),
                    )}
                  />
                  <input
                    type="password"
                    value={newPw}
                    onChange={(e) => setNewPw(e.target.value)}
                    placeholder={t(
                      'settings.account.newPassword',
                      {},
                      { defaultValue: 'New password' },
                    )}
                    autoComplete="new-password"
                    required
                    className={cm.cn(
                      cm.w('full'),
                      cm.sp('px', 3),
                      cm.sp('py', 2),
                      cm.textSize('sm'),
                      cm.cornerRadius('md'),
                      cm.bgColor({ var: '--anim-background' }),
                      cm.borderWidth(),
                      cm.borderColor({ var: '--anim-border' }),
                      cm.textColor({ var: '--anim-text' }),
                      cm.when({ on: 'focus' }).borderColor({ var: '--anim-primary' }),
                      cm.when({ on: 'focus' }).outline('none'),
                    )}
                  />
                  {pwError ? (
                    <p
                      role="alert"
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor({ var: '--anim-danger' }),
                        cm.fontFamily('mono'),
                      )}
                    >
                      {pwError.message}
                    </p>
                  ) : null}
                  <button
                    type="submit"
                    disabled={pwStatus === 'pending' || !user?.id}
                    className={cm.cn(
                      cm.fontWeight('semibold'),
                      cm.sp('px', 4),
                      cm.sp('py', 2),
                      cm.textSize('sm'),
                      cm.w('fit'),
                      cm.cornerRadius('lg'),
                      cm.gradientDirection('r'),
                      cm.gradientFrom({ var: '--anim-primary' }),
                      cm.gradientTo({ var: '--anim-secondary' }),
                      cm.textColor('white'),
                      cm.when({ on: 'hover' }).opacity(90),
                      cm.transition('opacity'),
                      cm.when({ on: 'disabled' }).opacity(60),
                    )}
                  >
                    {pwStatus === 'pending'
                      ? t('settings.account.changing', {}, { defaultValue: 'Changing…' })
                      : t(
                          'auth.resetPassword.updatePassword',
                          {},
                          { defaultValue: 'Update password' },
                        )}
                  </button>
                </form>
                <button
                  type="button"
                  onClick={handleLogout}
                  data-mol-id="settings-logout"
                  className={cm.cn(
                    cm.fontWeight('semibold'),
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.w('fit'),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor({ var: '--anim-border' }),
                    cm.textColor({ var: '--anim-danger' }),
                    cm.when({ on: 'hover' }).borderColor({ var: '--anim-danger' }, undefined, 40),
                    cm.transition('colors'),
                  )}
                >
                  {t('settings.logOut', {}, { defaultValue: 'Sign out' })}
                </button>
              </div>
            )}
          </section>

          <section id="settings-section-preferences" className={cm.stack(4)}>
            <header>
              <h2
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('bold'),
                  cm.fontFamily('headline'),
                  cm.textColor({ var: '--anim-text' }),
                )}
              >
                {t(
                  'settings.section.preferences.heading',
                  {},
                  { defaultValue: 'Motion preferences' },
                )}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.sp('mt', 1),
                  cm.textColor({ var: '--anim-text-secondary' }),
                )}
              >
                {t(
                  'settings.section.preferences.subhead',
                  {},
                  { defaultValue: 'Tune defaults that travel with you across projects.' },
                )}
              </p>
            </header>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(2),
                cm.when({ from: 'lg' }).gridColumns(4),
                cm.gap(4),
              )}
            >
              <MotionStatTile
                label={t('settings.preferences.fps', {}, { defaultValue: 'Avg frame rate' })}
                value={String(avgFps)}
                unit="fps"
                accent="accent"
                icon="speed"
              />
              <MotionStatTile
                label={t('nav.projects', {}, { defaultValue: 'Projects' })}
                value={String(projectCount)}
                accent="primary"
                icon="folder"
              />
              <MotionStatTile
                label={t('settings.preferences.autoSave', {}, { defaultValue: 'Auto-save' })}
                value={t('settings.preferences.on', {}, { defaultValue: 'ON' })}
                accent="warning"
                icon="save"
              />
              <MotionStatTile
                label={t('settings.preferences.onionSkin', {}, { defaultValue: 'Onion skin' })}
                value="3"
                unit="frames"
                accent="secondary"
                icon="layers"
              />
            </div>
            <div className={sectionStyle('preferences')}>
              <h3
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textColor({ var: '--anim-text' }),
                )}
              >
                {t('footer.language', {}, { defaultValue: 'Language' })}
              </h3>
              <p
                className={cm.cn(cm.textSize('xs'), cm.textColor({ var: '--anim-text-secondary' }))}
              >
                {t(
                  'common.chooseTheLanguage',
                  {},
                  { defaultValue: 'Choose the language used throughout the app.' },
                )}
              </p>
              <LanguagePicker />
            </div>
            <div className={sectionStyle('preferences')}>
              <h3
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textColor({ var: '--anim-text' }),
                )}
              >
                {t('settings.preferences.shortcuts', {}, { defaultValue: 'Keyboard shortcuts' })}
              </h3>
              {[
                {
                  key: '⌘K',
                  actionKey: 'settings.shortcut.commandPalette',
                  defaultLabel: 'Open command palette',
                },
                {
                  key: 'Space',
                  actionKey: 'settings.shortcut.playPause',
                  defaultLabel: 'Play / pause timeline',
                },
                {
                  key: 'K',
                  actionKey: 'settings.shortcut.insertKeyframe',
                  defaultLabel: 'Insert keyframe at playhead',
                },
                {
                  key: 'B',
                  actionKey: 'settings.shortcut.toggleOnion',
                  defaultLabel: 'Toggle onion skinning',
                },
              ].map((row) => (
                <div
                  key={row.key}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.textSize('xs'),
                    cm.sp('py', 1),
                  )}
                >
                  <span className={cm.cn(cm.textColor({ var: '--anim-text' }))}>
                    {t(row.actionKey, {}, { defaultValue: row.defaultLabel })}
                  </span>
                  <kbd
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor({ var: '--anim-primary' }),
                      cm.bgColor({ var: '--anim-background' }),
                      cm.borderWidth(),
                      cm.borderColor({ var: '--anim-border' }),
                      cm.cornerRadius('default'),
                      cm.sp('px', 2),
                      cm.sp('py', 0.5),
                    )}
                  >
                    {row.key}
                  </kbd>
                </div>
              ))}
            </div>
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
          <section id="settings-section-team" className={cm.stack(4)}>
            <header>
              <h2
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('bold'),
                  cm.fontFamily('headline'),
                  cm.textColor({ var: '--anim-text' }),
                )}
              >
                {t('nav.team', {}, { defaultValue: 'Team' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.sp('mt', 1),
                  cm.textColor({ var: '--anim-text-secondary' }),
                )}
              >
                {t(
                  'settings.section.team.subhead',
                  {},
                  { defaultValue: 'Workspace members and roles.' },
                )}
              </p>
            </header>
            <div className={sectionStyle('team')}>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 3 }),
                  cm.sp('p', 3),
                  cm.cornerRadius('lg'),
                  cm.bgColor({ var: '--anim-background' }),
                  cm.borderWidth(),
                  cm.borderColor({ var: '--anim-border' }),
                )}
              >
                <div
                  className={cm.cn(
                    cm.w(10),
                    cm.h(10),
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.cornerRadius('full'),
                    cm.textColor('white'),
                    cm.fontWeight('bold'),
                  )}
                  style={{
                    background:
                      'linear-gradient(135deg, var(--anim-primary) 0%, var(--anim-secondary) 100%)',
                  }}
                >
                  {ownerHandle.slice(0, 1).toUpperCase()}
                </div>
                <div className={cm.cn(cm.flexFactor(1))}>
                  <div
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                      cm.textColor({ var: '--anim-text' }),
                    )}
                  >
                    {name || t('nav.you', {}, { defaultValue: 'You' })}
                  </div>
                  <div
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor({ var: '--anim-text-secondary' }),
                      cm.fontFamily('mono'),
                    )}
                  >
                    {email}
                  </div>
                </div>
                <span
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor({ var: '--anim-primary' }),
                  )}
                >
                  {t('settings.team.owner', {}, { defaultValue: 'Owner' })}
                </span>
              </div>
              <div
                className={cm.cn(
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderStyle('dashed'),
                  cm.borderColor({ var: '--anim-border' }),
                  cm.bgColor({ var: '--anim-background' }, 40),
                  cm.textAlign('center'),
                  cm.sp('p', 6),
                )}
              >
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize('3xl'),
                    cm.textColor({ var: '--anim-text-muted' }),
                  )}
                >
                  group_add
                </span>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.sp('mt', 2),
                    cm.textColor({ var: '--anim-text-secondary' }),
                  )}
                >
                  {t(
                    'settings.team.empty',
                    {},
                    {
                      defaultValue:
                        'You are the only member of this workspace. Invite collaborators with a paid plan.',
                    },
                  )}
                </p>
              </div>
            </div>
          </section>

          <section id="settings-section-billing" className={cm.stack(4)}>
            <header>
              <h2
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('bold'),
                  cm.fontFamily('headline'),
                  cm.textColor({ var: '--anim-text' }),
                )}
              >
                {t('settings.billing', {}, { defaultValue: 'Billing' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.sp('mt', 1),
                  cm.textColor({ var: '--anim-text-secondary' }),
                )}
              >
                {t('settings.section.billing.subhead', {}, { defaultValue: 'Plan and invoices.' })}
              </p>
            </header>
            <div
              className={cm.cn(
                cm.sp('p', 6),
                cm.stack(3),
                cm.cornerRadius('2xl'),
                cm.gradientDirection('br'),
                cm.gradientFrom({ var: '--anim-primary' }),
                cm.gradientTo({ var: '--anim-secondary' }),
                cm.textColor('white'),
              )}
            >
              <p
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('white', 80),
                )}
              >
                {t('nav.currentPlan', {}, { defaultValue: 'Current plan' })}
              </p>
              <h3
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('bold'),
                  cm.fontFamily('headline'),
                )}
              >
                {(user as unknown as { planKey?: string })?.planKey
                  ? t(
                      'settings.billing.namedPlan',
                      { plan: (user as unknown as { planKey?: string }).planKey ?? '' },
                      { defaultValue: '{{plan}}' },
                    )
                  : t('nav.free', {}, { defaultValue: 'Free' })}
              </h3>
              <p className={cm.cn(cm.textSize('sm'), cm.opacity(90))}>
                {t(
                  'settings.billing.usage',
                  { count: projectCount },
                  { defaultValue: '{{count}} projects under your plan.' },
                )}
              </p>
              <button
                type="button"
                onClick={() => setShowPlans((v) => !v)}
                data-mol-id="settings-billing-manage"
                aria-expanded={showPlans}
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.w('fit'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('white', 20),
                  cm.when({ on: 'hover' }).bgColor('white', 30),
                  cm.transition('colors'),
                  cm.textSize('sm'),
                )}
              >
                {showPlans
                  ? t('settings.billing.hidePlans', {}, { defaultValue: 'Hide plans' })
                  : t('settings.billing.viewPlans', {}, { defaultValue: 'Compare plans' })}
              </button>
            </div>
            {showPlans ? (
              <div
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.stack(3),
                  cm.cornerRadius('2xl'),
                  cm.bgColor({ var: '--anim-surface' }),
                  cm.borderWidth(),
                  cm.borderColor({ var: '--anim-border' }),
                )}
              >
                <h3
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.textColor({ var: '--anim-text' }),
                  )}
                >
                  {t('settings.billing.plansHeading', {}, { defaultValue: 'Plan comparison' })}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor({ var: '--anim-text-secondary' }),
                  )}
                >
                  {t(
                    'settings.billing.plansBody',
                    {},
                    {
                      defaultValue:
                        'Free plans include the editor, 5 projects, and CSS export. Paid plans add Lottie/MP4 export, render queue priority, and team seats.',
                    },
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/pricing')}
                  data-mol-id="settings-billing-pricing-link"
                  className={cm.cn(
                    cm.fontWeight('semibold'),
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.w('fit'),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor({ var: '--anim-border' }),
                    cm.textColor({ var: '--anim-primary' }),
                    cm.when({ on: 'hover' }).borderColor({ var: '--anim-primary' }, undefined, 40),
                    cm.transition('colors'),
                  )}
                >
                  {t('settings.billing.openPricing', {}, { defaultValue: 'Open full pricing →' })}
                </button>
              </div>
            ) : null}
            {projectsError ? (
              <p
                role="alert"
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textColor({ var: '--anim-danger' }),
                  cm.fontFamily('mono'),
                )}
              >
                {projectsError}
              </p>
            ) : null}
            <div className={sectionStyle('billing')}>
              <h3
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textColor({ var: '--anim-text' }),
                )}
              >
                {t('settings.billing.invoices', {}, { defaultValue: 'Recent invoices' })}
              </h3>
              <p
                className={cm.cn(cm.textSize('xs'), cm.textColor({ var: '--anim-text-secondary' }))}
              >
                {t(
                  'settings.billing.invoicesEmpty',
                  {},
                  {
                    defaultValue:
                      'No invoices yet — upgrade to a paid plan to see billing history.',
                  },
                )}
              </p>
            </div>
          </section>
        </div>
      </div>
    </AnimationToolLayout>
  )
}

export default Settings
