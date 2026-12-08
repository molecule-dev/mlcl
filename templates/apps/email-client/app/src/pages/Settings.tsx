import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'

import { useAuth, useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, Switch, ThemeToggle } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { MeridianAppShell } from '../components/MeridianAppShell.js'
import { deriveInitials } from '../lib/api.js'
import { type PreferenceState, readPrefs, writePrefs } from '../lib/preferences.js'

interface MeUser {
  id: string
  name?: string | null
  email?: string | null
  username?: string | null
  planKey?: string | null
}

const SECTIONS = [
  { key: 'account', icon: 'account_circle', defaultLabel: 'Account' },
  { key: 'notifications', icon: 'notifications', defaultLabel: 'Notifications' },
  { key: 'signatures', icon: 'edit_note', defaultLabel: 'Signatures' },
  { key: 'language', icon: 'language', defaultLabel: 'Language' },
  { key: 'security', icon: 'lock', defaultLabel: 'Security' },
] as const

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { user, logout } = useAuth<MeUser>()

  const [section, setSection] = useState<(typeof SECTIONS)[number]['key']>('account')
  const [me, setMe] = useState<MeUser | null>(user ?? null)
  const [prefs, setPrefs] = useState<PreferenceState>(readPrefs())
  const [editing, setEditing] = useState(false)
  const [editName, setEditName, fillEditName] = useForm({ defaultValues: { value: '' } }).asState(
    'value',
  )
  const [editEmail, setEditEmail, fillEditEmail] = useForm({
    defaultValues: { value: '' },
  }).asState('value')
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileFeedback, setProfileFeedback] = useState<string | null>(null)
  const [signatureSaved, setSignatureSaved] = useState<string | null>(null)

  // Read /api/users/:id on mount to ensure we have fresh data. The API
  // returns `{ props: {…user fields}, plan, … }` as the response body,
  // and `http.get` wraps that in `HttpResponse<…>`, so we unwrap once
  // (`.data` → body) then again (body.props → user fields).
  useEffect(() => {
    if (!user?.id) return
    let cancelled = false
    void (async () => {
      try {
        const res = await http.get<{ props?: MeUser } & MeUser>(`/api/users/${user.id}`)
        const body = res.data
        const payload: MeUser = (body?.props ?? body) as MeUser
        if (cancelled) return
        setMe(payload)
        fillEditName(payload.name ?? '')
        fillEditEmail(payload.email ?? '')
      } catch (_error) {
        // user profile load failed — fall back to cached auth state
        if (!cancelled) {
          setMe(user)
          fillEditName(user.name ?? '')
          fillEditEmail(user.email ?? '')
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [user, http, fillEditName, fillEditEmail])

  const initials = useMemo(() => {
    const name = me?.name?.trim() || me?.email || ''
    return deriveInitials(name)
  }, [me])

  const onTogglePref = useCallback((key: keyof PreferenceState, value: boolean) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: value }
      writePrefs(next)
      return next
    })
  }, [])

  const saveSignature = useCallback(() => {
    writePrefs(prefs)
    setSignatureSaved(
      t('meridian.settings.signatureSaved', {}, { defaultValue: 'Signature saved.' }),
    )
    setTimeout(() => setSignatureSaved(null), 2000)
  }, [prefs, t])

  const saveProfile = useCallback(async () => {
    if (!me?.id) return
    setSavingProfile(true)
    setProfileFeedback(null)
    try {
      const res = await http.patch<{ props?: MeUser } & MeUser>(`/api/users/${me.id}`, {
        name: editName,
        email: editEmail,
      })
      const body = res.data
      const payload: MeUser = (body?.props ?? body) as MeUser
      setMe(payload)
      setProfileFeedback(t('common.profileSavedPeriod', {}, { defaultValue: 'Profile saved.' }))
      setEditing(false)
      setTimeout(() => setProfileFeedback(null), 2500)
    } catch (err) {
      setProfileFeedback(err instanceof Error ? err.message : 'Failed to save profile')
    } finally {
      setSavingProfile(false)
    }
  }, [me?.id, editName, editEmail, http, t])

  const signOut = useCallback(async () => {
    try {
      await logout()
    } finally {
      navigate('/login')
    }
  }, [logout, navigate])

  return (
    <MeridianAppShell>
      <div
        className={cm.cn(cm.flex({}), cm.h('full'), cm.overflow('hidden'))}
        data-mol-id="page-settings"
      >
        <nav
          className={cm.cn(
            cm.flex({ direction: 'col' }),
            cm.sp('p', 4),
            cm.w({ px: 260 }),
            cm.flexShrink(0),
            cm.borderWidth(undefined, 'right'),
            cm.borderColor('outline-variant', undefined, 40),
            cm.bgColor('surface-container-lowest'),
            cm.overflow('auto', 'y'),
          )}
          aria-label={t('nav.settingsSections', {}, { defaultValue: 'Settings sections' })}
        >
          <h2
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('bold'),
              cm.sp('mb', 4),
              cm.sp('px', 2),
              cm.textColor('on-surface'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('nav.settings', {}, { defaultValue: 'Settings' })}
          </h2>
          <div className={cm.flex({ direction: 'col', gap: 'xs' })}>
            {SECTIONS.map((s) => {
              const active = section === s.key
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setSection(s.key)}
                  data-mol-id={`settings-section-${s.key}`}
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'sm' }),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.fontWeight(active ? 'semibold' : 'medium'),
                    cm.textSize('sm'),
                    cm.cornerRadius('xl'),
                    cm.transition('colors'),
                    cm.textAlign('left'),
                    active
                      ? cm.cn(cm.bgColor('primary', 10), cm.textColor('primary-dark'))
                      : cm.cn(
                          cm.textColor('on-surface'),
                          cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                        ),
                  )}
                  aria-current={active ? 'page' : undefined}
                >
                  <span
                    className={cm.cn(
                      'material-symbols-outlined',
                      active ? '' : cm.textColor('on-surface-variant'),
                    )}
                    style={active ? { fontVariationSettings: "'FILL' 1" } : undefined}
                    aria-hidden="true"
                  >
                    {s.icon}
                  </span>
                  {t(`meridian.settings.section.${s.key}`, {}, { defaultValue: s.defaultLabel })}
                </button>
              )
            })}
          </div>
        </nav>

        <section
          className={cm.cn(
            cm.flex1,
            cm.minW(0),
            cm.bgColor('surface-container-lowest'),
            cm.overflow('auto', 'y'),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('4xl'),
              cm.mxAuto,
              cm.sp('p', 8),
              cm.flex({ direction: 'col', gap: 'lg' }),
            )}
          >
            <header>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.sp('mb', 2),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary'),
                )}
              >
                {t(
                  `meridian.settings.section.${section}`,
                  {},
                  {
                    defaultValue:
                      SECTIONS.find((s) => s.key === section)?.defaultLabel ?? 'Settings',
                  },
                )}
              </p>
              <h1
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t(
                  'meridian.settings.heading',
                  { appName: APP_NAME },
                  { defaultValue: 'Customize your {{appName}} experience' },
                )}
              </h1>
            </header>

            {section === 'account' && (
              <article
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.shadow('sm'),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.gap(5),
                )}
                data-mol-id="settings-account"
              >
                <div className={cm.flex({ align: 'center', gap: 'sm', justify: 'between' })}>
                  <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                    <span
                      className={cm.cn(
                        cm.w(12),
                        cm.h(12),
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.fontWeight('bold'),
                        cm.cornerRadius('full'),
                        cm.gradientDirection('br'),
                        cm.gradientFrom('primary'),
                        cm.gradientTo('secondary'),
                        cm.textColor('white'),
                      )}
                    >
                      {initials}
                    </span>
                    <div>
                      <p
                        className={cm.cn(
                          cm.textSize('base'),
                          cm.fontWeight('bold'),
                          cm.textColor('on-surface'),
                        )}
                        data-mol-id="settings-name"
                      >
                        {me?.name ??
                          t('meridian.settings.noName', {}, { defaultValue: '(no name set)' })}
                      </p>
                      <p
                        className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}
                        data-mol-id="settings-email"
                      >
                        {me?.email}
                      </p>
                      {me?.planKey && (
                        <p
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.sp('mt', 1),
                            cm.textColor('primary'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                            cm.fontWeight('bold'),
                          )}
                        >
                          {me.planKey}
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    data-mol-id="settings-edit-profile"
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 2),
                      cm.fontWeight('semibold'),
                      cm.textSize('sm'),
                      cm.cornerRadius('full'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.textColor('on-surface'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                      cm.transition('colors'),
                    )}
                  >
                    {t('nav.editProfile', {}, { defaultValue: 'Edit profile' })}
                  </button>
                </div>
                {editing && (
                  <div
                    className={cm.cn(
                      cm.flex({ direction: 'col', gap: 'sm' }),
                      cm.borderWidth(undefined, 'top'),
                      cm.borderColor('outline-variant', undefined, 40),
                      cm.sp('pt', 4),
                    )}
                  >
                    <label className={cm.flex({ direction: 'col', gap: 'xs' })}>
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {t('form.displayName', {}, { defaultValue: 'Display name' })}
                      </span>
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        data-mol-id="settings-name-input"
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.sp('py', 2),
                          cm.textSize('sm'),
                          cm.borderWidth(),
                          cm.borderColor('outline-variant'),
                          cm.cornerRadius('lg'),
                          cm.when({ on: 'focus' }).borderColor('primary'),
                          cm.when({ on: 'focus' }).ring(2),
                          cm.when({ on: 'focus' }).ringColor('primary', 20),
                          cm.outline('none'),
                        )}
                      />
                    </label>
                    <label className={cm.flex({ direction: 'col', gap: 'xs' })}>
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
                      </span>
                      <input
                        type="email"
                        value={editEmail}
                        onChange={(e) => setEditEmail(e.target.value)}
                        data-mol-id="settings-email-input"
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.sp('py', 2),
                          cm.textSize('sm'),
                          cm.borderWidth(),
                          cm.borderColor('outline-variant'),
                          cm.cornerRadius('lg'),
                          cm.when({ on: 'focus' }).borderColor('primary'),
                          cm.when({ on: 'focus' }).ring(2),
                          cm.when({ on: 'focus' }).ringColor('primary', 20),
                          cm.outline('none'),
                        )}
                      />
                    </label>
                    <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                      <button
                        type="button"
                        onClick={saveProfile}
                        disabled={savingProfile || !me?.id}
                        data-mol-id="settings-save-profile"
                        className={cm.cn(
                          cm.sp('px', 4),
                          cm.sp('py', 2),
                          cm.fontWeight('semibold'),
                          cm.textSize('sm'),
                          cm.cornerRadius('full'),
                          cm.bgColor('primary'),
                          cm.textColor('white'),
                          cm.when({ on: 'hover' }).opacity(90),
                          cm.when({ on: 'disabled' }).opacity(50),
                          cm.transition('opacity'),
                        )}
                      >
                        {savingProfile
                          ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                          : t('common.saveChanges', {}, { defaultValue: 'Save changes' })}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(false)
                          setEditName(me?.name ?? '')
                          setEditEmail(me?.email ?? '')
                        }}
                        className={cm.cn(
                          cm.sp('px', 4),
                          cm.sp('py', 2),
                          cm.fontWeight('medium'),
                          cm.textSize('sm'),
                          cm.cornerRadius('full'),
                          cm.borderWidth(),
                          cm.borderColor('outline-variant'),
                          cm.textColor('on-surface'),
                          cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                          cm.transition('colors'),
                        )}
                      >
                        {t('common.cancel', {}, { defaultValue: 'Cancel' })}
                      </button>
                    </div>
                  </div>
                )}
                {profileFeedback && (
                  <p
                    className={cm.cn(cm.textSize('xs'), cm.textColor('success'))}
                    data-mol-id="settings-profile-feedback"
                  >
                    {profileFeedback}
                  </p>
                )}
              </article>
            )}

            {section === 'notifications' && (
              <article
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.shadow('sm'),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                )}
                data-mol-id="settings-prefs"
              >
                <h3
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.sp('mb', 4),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('nav.preferences', {}, { defaultValue: 'Preferences' })}
                </h3>
                <ul
                  className={cm.cn(
                    cm.flex({ direction: 'col' }),
                    cm.divider('y'),
                    cm.dividerColor('outline-variant', 40),
                    cm.sp('mx', -6),
                    cm.sp('px', 6),
                  )}
                >
                  {(
                    [
                      {
                        key: 'desktop_notifications',
                        defaultLabel: 'Desktop notifications',
                        defaultDesc: 'Notify me about new mail when this tab is open.',
                      },
                      {
                        key: 'sounds',
                        defaultLabel: 'Notification sounds',
                        defaultDesc: 'Play a subtle chime when an urgent thread arrives.',
                      },
                      {
                        key: 'compact',
                        defaultLabel: 'Compact thread rows',
                        defaultDesc: 'Show two extra threads per page in the inbox view.',
                      },
                      {
                        key: 'preview',
                        defaultLabel: 'Show preview pane',
                        defaultDesc: 'Read mail without leaving the inbox list.',
                      },
                      {
                        key: 'send_later',
                        defaultLabel: 'Schedule send',
                        defaultDesc:
                          'Defer outgoing mail until the recipient\u2019s working hours.',
                      },
                    ] as const
                  ).map((item) => (
                    <li
                      key={item.key}
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
                        cm.sp('py', 4),
                      )}
                    >
                      <span className={cm.flex({ direction: 'col' })}>
                        <span
                          className={cm.cn(
                            cm.textSize('sm'),
                            cm.fontWeight('semibold'),
                            cm.textColor('on-surface'),
                          )}
                        >
                          {t(
                            `meridian.settings.toggle.${item.key}`,
                            {},
                            { defaultValue: item.defaultLabel },
                          )}
                        </span>
                        <span
                          className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                        >
                          {t(
                            `meridian.settings.toggle.${item.key}.desc`,
                            {},
                            { defaultValue: item.defaultDesc },
                          )}
                        </span>
                      </span>
                      <Switch
                        checked={prefs[item.key]}
                        onChange={(e) =>
                          onTogglePref(item.key, (e.target as HTMLInputElement).checked)
                        }
                        aria-label={t(
                          `meridian.settings.toggle.${item.key}`,
                          {},
                          { defaultValue: item.defaultLabel },
                        )}
                        data-mol-id={`settings-toggle-${item.key}`}
                      />
                    </li>
                  ))}
                </ul>
              </article>
            )}

            {section === 'signatures' && (
              <article
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.shadow('sm'),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.gap(3),
                )}
                data-mol-id="settings-signature"
              >
                <header className={cm.flex({ align: 'center', justify: 'between' })}>
                  <h3
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('meridian.settings.signature', {}, { defaultValue: 'Signature' })}
                  </h3>
                  <button
                    type="button"
                    onClick={saveSignature}
                    data-mol-id="settings-save-signature"
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.textColor('primary'),
                      cm.when({ on: 'hover' }).textDecoration('underline'),
                    )}
                  >
                    {t('common.save', {}, { defaultValue: 'Save' })}
                  </button>
                </header>
                <textarea
                  value={prefs.signature}
                  onChange={(e) => setPrefs((prev) => ({ ...prev, signature: e.target.value }))}
                  data-mol-id="settings-signature-input"
                  className={cm.cn(
                    cm.sp('p', 4),
                    cm.textSize('sm'),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-low'),
                    cm.textColor('on-surface'),
                    cm.fontFamily('mono'),
                    cm.whiteSpace('pre-wrap'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.minH({ px: 100 }),
                  )}
                  placeholder={t(
                    'meridian.settings.signaturePlaceholder',
                    { name: me?.name ?? '', email: me?.email ?? '', appName: APP_NAME },
                    { defaultValue: '{{name}}\n{{appName}}\n{{email}}' },
                  )}
                />
                {signatureSaved && (
                  <p
                    className={cm.cn(cm.textSize('xs'), cm.textColor('success'))}
                    data-mol-id="settings-signature-feedback"
                  >
                    {signatureSaved}
                  </p>
                )}
              </article>
            )}

            {section === 'language' && (
              <article
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.shadow('sm'),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.gap(3),
                )}
                data-mol-id="settings-language"
              >
                <h3
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('footer.language', {}, { defaultValue: 'Language' })}
                </h3>
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'common.chooseTheLanguage',
                    {},
                    { defaultValue: 'Choose the language used throughout the app.' },
                  )}
                </p>
                <div className={cm.sp('mt', 2)}>
                  <LanguagePicker />
                </div>
              </article>
            )}

            {section === 'security' && (
              <article
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.shadow('sm'),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.gap(3),
                )}
                data-mol-id="settings-security"
              >
                <h3
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('nav.security', {}, { defaultValue: 'Security' })}
                </h3>
                <button
                  type="button"
                  onClick={signOut}
                  data-mol-id="settings-sign-out"
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                    cm.sp('px', 5),
                    cm.sp('py', 3),
                    cm.fontWeight('bold'),
                    cm.textSize('sm'),
                    cm.alignSelf('start'),
                    cm.cornerRadius('full'),
                    cm.textColor('error'),
                    cm.borderWidth(),
                    cm.borderColor('error', undefined, 30),
                    cm.when({ on: 'hover' }).bgColor('error', 10),
                    cm.transition('colors'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                    logout
                  </span>
                  {t('settings.logOut', {}, { defaultValue: 'Sign out' })}
                </button>
              </article>
            )}

            <article
              className={cm.cn(
                cm.sp('p', 6),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.shadow('sm'),
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.gap(3),
              )}
              data-mol-id="settings-appearance"
            >
              <h3
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('nav.appearance', {}, { defaultValue: 'Appearance' })}
              </h3>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'common.toggleLightDark',
                  {},
                  { defaultValue: 'Toggle between light and dark mode.' },
                )}
              </p>
              <div className={cm.sp('mt', 2)}>
                <ThemeToggle />
              </div>
            </article>
          </div>
        </section>
      </div>
    </MeridianAppShell>
  )
}

export default Settings
