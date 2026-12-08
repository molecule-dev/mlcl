import { useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, ThemeToggle } from '@molecule/app-ui-react'

import { ApiError, apiGet, apiPatch } from '../lib/api.js'

const SECTIONS = ['profile', 'gallery', 'privacy', 'notifications'] as const
type Section = (typeof SECTIONS)[number]

interface UserProps {
  id: string
  name?: string | null
  username?: string | null
  email?: string | null
}

interface CurrentUser {
  props: UserProps
}

interface PhotoPrefs {
  bio?: string
  location?: string
  showExif?: boolean
  showLocation?: boolean
  watermarkLarge?: boolean
  allowDownload?: boolean
  publicProfile?: boolean
  searchable?: boolean
  blockAi?: boolean
  notifyFeatured?: boolean
  notifyComments?: boolean
  notifyFollows?: boolean
  weeklyDigest?: boolean
}

const DEFAULT_PREFS: PhotoPrefs = {
  bio: '',
  location: '',
  showExif: true,
  showLocation: true,
  watermarkLarge: false,
  allowDownload: false,
  publicProfile: true,
  searchable: true,
  blockAi: true,
  notifyFeatured: true,
  notifyComments: true,
  notifyFollows: false,
  weeklyDigest: true,
}

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [section, setSection] = useState<Section>('profile')
  const [user, setUser] = useState<UserProps | null>(null)
  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [prefs, setPrefs] = useState<PhotoPrefs>({ ...DEFAULT_PREFS })
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [savedAt, setSavedAt] = useState<number | null>(null)

  const refresh = async () => {
    try {
      // Name/handle/email come from /users/me. The photoPrefs slice CANNOT —
      // the platform user resource never returns oauthData on reads — so the
      // prefs come from the server-side /preferences channel, which merges
      // the stored slice over defaults. Reading prefs through /users/me used
      // to render defaults after every reload and a later save clobbered the
      // stored values with those defaults.
      const me = await apiGet<CurrentUser>('/users/me')
      const props = me.props
      setUser(props)
      setName(props.name ?? '')
      setUsername(props.username ?? '')
      setEmail(props.email ?? '')
      const prefsRes = await apiGet<{ photoPrefs: PhotoPrefs }>('/preferences')
      setPrefs({ ...prefsRes.photoPrefs })
      setError(null)
    } catch (err) {
      const detail =
        err instanceof ApiError
          ? `${err.status}: ${err.message}`
          : err instanceof Error
            ? err.message
            : String(err)
      setError(detail)
    }
  }

  useEffect(() => {
    refresh()
  }, [])

  const save = async () => {
    if (!user) return
    setSaving(true)
    setError(null)
    try {
      // Profile fields PATCH the platform user resource. The prefs slice
      // goes through the server-side /preferences channel — the client
      // never assembles oauthData itself (GET /users/me never returns it,
      // so a client-side merge would clobber stored prefs with defaults).
      const payload: Record<string, unknown> = {}
      const trimmedName = name.trim()
      if (trimmedName) payload.name = trimmedName
      else if (user.name) payload.name = null
      const trimmedUsername = username.trim()
      if (trimmedUsername) payload.username = trimmedUsername
      else if (user.username) payload.username = null
      const trimmedEmail = email.trim()
      if (trimmedEmail && trimmedEmail !== (user.email ?? '')) payload.email = trimmedEmail
      if (Object.keys(payload).length > 0) {
        await apiPatch<UserProps>(`/users/${user.id}`, payload)
      }
      const prefsRes = await apiPatch<{ photoPrefs: PhotoPrefs }>('/preferences', prefs)
      setPrefs({ ...prefsRes.photoPrefs })
      await refresh()
      setSavedAt(Date.now())
      void track({ name: 'settings.updated', properties: { user_id: user.id } })
    } catch (err) {
      const detail =
        err instanceof ApiError
          ? `${err.status}: ${err.message}`
          : err instanceof Error
            ? err.message
            : String(err)
      setError(detail)
    } finally {
      setSaving(false)
    }
  }

  const setPref = <K extends keyof PhotoPrefs>(key: K, value: PhotoPrefs[K]) => {
    setPrefs((p) => ({ ...p, [key]: value }))
  }

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('6xl'),
        cm.mxAuto,
        cm.spaceBetween(8, 'vertical'),
      )}
    >
      <header className={cm.spaceBetween(2, 'vertical')}>
        <p
          className={cm.cn(
            cm.textSize({ px: 11 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('settings.eyebrow', {}, { defaultValue: 'Account & preferences' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.lineHeight({ ratio: 1.05 }),
          )}
          style={{ fontFamily: 'Playfair Display, Georgia, serif' }}
        >
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </h1>
      </header>

      {error && (
        <p
          className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}
          role="alert"
          data-testid="settings-error"
        >
          {error}
        </p>
      )}
      {savedAt && (
        <p
          className={cm.cn(cm.textSize('sm'), cm.textColor('success-text'))}
          role="status"
          data-testid="settings-saved-banner"
        >
          {t('common.savedPeriod', {}, { defaultValue: 'Saved.' })}
        </p>
      )}

      <div className={cm.cn(cm.grid({ cols: 12, gap: 'lg' }))}>
        <aside className={cm.cn(cm.columnSpan(12), cm.when({ from: 'md' }).columnSpan(3))}>
          <nav
            className={cm.spaceBetween(1, 'vertical')}
            aria-label={t('nav.settingsSections', {}, { defaultValue: 'Settings sections' })}
          >
            {SECTIONS.map((s) => {
              const isActive = section === s
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSection(s)}
                  data-testid={`settings-tab-${s}`}
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.display('block'),
                    cm.w('full'),
                    cm.textAlign('left'),
                    cm.cornerRadius('md'),
                    cm.transition('colors'),
                    isActive
                      ? cm.cn(
                          cm.bgColor('primary', 10),
                          cm.textColor('primary'),
                          cm.borderWidth(4, 'left'),
                          cm.borderColor('primary'),
                          cm.sp('pl', 2),
                        )
                      : cm.cn(
                          cm.textColor('on-surface-variant'),
                          cm.when({ on: 'hover' }).bgColor('surface-container'),
                          cm.when({ on: 'hover' }).textColor('on-surface'),
                        ),
                  )}
                  aria-current={isActive ? 'page' : undefined}
                >
                  {t(
                    `settings.section.${s}`,
                    {},
                    { defaultValue: s.charAt(0).toUpperCase() + s.slice(1) },
                  )}
                </button>
              )
            })}
          </nav>
        </aside>

        <main
          className={cm.cn(
            cm.columnSpan(12),
            cm.when({ from: 'md' }).columnSpan(9),
            cm.spaceBetween(4, 'vertical'),
          )}
        >
          {!user ? (
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.italic,
                cm.sp('py', 12),
                cm.textAlign('center'),
              )}
              data-testid="settings-loading"
            >
              {t('common.loading', {}, { defaultValue: 'Loading…' })}
            </p>
          ) : (
            <>
              {section === 'profile' && (
                <section
                  className={cm.cn(
                    cm.sp('p', 6),
                    cm.bgColor('surface-container-lowest'),
                    cm.cornerRadius('2xl'),
                    cm.shadow('sm'),
                    cm.spaceBetween(4, 'vertical'),
                  )}
                >
                  <h2
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tight'),
                    )}
                    style={{ fontFamily: 'Playfair Display, Georgia, serif' }}
                  >
                    {t('settings.profile.heading', {}, { defaultValue: 'Photographer profile' })}
                  </h2>
                  <Field
                    label={t('form.displayName', {}, { defaultValue: 'Display name' })}
                    value={name}
                    onChange={setName}
                    testid="settings-name"
                  />
                  <Field
                    label={t('settings.profile.handle', {}, { defaultValue: 'Handle' })}
                    value={username}
                    onChange={setUsername}
                    testid="settings-username"
                  />
                  <Field
                    label={t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
                    value={email}
                    onChange={setEmail}
                    type="email"
                    testid="settings-email"
                  />
                  <Field
                    label={t('settings.profile.location', {}, { defaultValue: 'Based in' })}
                    value={prefs.location ?? ''}
                    onChange={(v) => setPref('location', v)}
                    testid="settings-location"
                  />
                  <label className={cm.display('block')}>
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.display('block'),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                        cm.sp('mb', 1),
                      )}
                    >
                      {t('form.bio', {}, { defaultValue: 'Bio' })}
                    </span>
                    <textarea
                      value={prefs.bio ?? ''}
                      onChange={(e) => setPref('bio', e.target.value)}
                      rows={3}
                      data-testid="settings-bio"
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 2),
                        cm.w('full'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant'),
                        cm.cornerRadius('md'),
                        cm.bgColor('surface'),
                        cm.when({ on: 'focus' }).borderColor('primary'),
                        cm.when({ on: 'focus' }).ring(1),
                        cm.when({ on: 'focus' }).ringColor('primary', 30),
                        cm.outline('none'),
                        cm.transition('colors'),
                        cm.resize('none'),
                      )}
                    />
                  </label>
                  <div
                    className={cm.cn(cm.sp('pt', 2), cm.stack(2))}
                    data-mol-id="settings-language"
                  >
                    <h3
                      className={cm.cn(
                        cm.textSize('lg'),
                        cm.fontWeight('extrabold'),
                        cm.letterSpacing('tight'),
                      )}
                      style={{ fontFamily: 'Playfair Display, Georgia, serif' }}
                    >
                      {t('footer.language', {}, { defaultValue: 'Language' })}
                    </h3>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.sp('mb', 2),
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
                  </div>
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
                </section>
              )}

              {section === 'gallery' && (
                <section
                  className={cm.cn(
                    cm.sp('p', 6),
                    cm.bgColor('surface-container-lowest'),
                    cm.cornerRadius('2xl'),
                    cm.shadow('sm'),
                    cm.spaceBetween(3, 'vertical'),
                  )}
                >
                  <h2
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tight'),
                    )}
                    style={{ fontFamily: 'Playfair Display, Georgia, serif' }}
                  >
                    {t('settings.gallery.heading', {}, { defaultValue: 'Gallery preferences' })}
                  </h2>
                  <Toggle
                    label={t(
                      'settings.gallery.exif',
                      {},
                      { defaultValue: 'Display EXIF data on photo pages' },
                    )}
                    checked={!!prefs.showExif}
                    onChange={(v) => setPref('showExif', v)}
                    testid="settings-show-exif"
                  />
                  <Toggle
                    label={t(
                      'settings.gallery.location',
                      {},
                      { defaultValue: 'Display location metadata' },
                    )}
                    checked={!!prefs.showLocation}
                    onChange={(v) => setPref('showLocation', v)}
                    testid="settings-show-location"
                  />
                  <Toggle
                    label={t(
                      'settings.gallery.watermark',
                      {},
                      { defaultValue: 'Add subtle watermark to large variants' },
                    )}
                    checked={!!prefs.watermarkLarge}
                    onChange={(v) => setPref('watermarkLarge', v)}
                    testid="settings-watermark"
                  />
                  <Toggle
                    label={t(
                      'settings.gallery.allowDownload',
                      {},
                      { defaultValue: 'Allow downloads of original files' },
                    )}
                    checked={!!prefs.allowDownload}
                    onChange={(v) => setPref('allowDownload', v)}
                    testid="settings-allow-download"
                  />
                </section>
              )}

              {section === 'privacy' && (
                <section
                  className={cm.cn(
                    cm.sp('p', 6),
                    cm.bgColor('surface-container-lowest'),
                    cm.cornerRadius('2xl'),
                    cm.shadow('sm'),
                    cm.spaceBetween(3, 'vertical'),
                  )}
                >
                  <h2
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tight'),
                    )}
                    style={{ fontFamily: 'Playfair Display, Georgia, serif' }}
                  >
                    {t('nav.privacy', {}, { defaultValue: 'Privacy' })}
                  </h2>
                  <Toggle
                    label={t(
                      'settings.privacy.publicProfile',
                      {},
                      { defaultValue: 'Public profile (anyone can view your portfolio)' },
                    )}
                    checked={!!prefs.publicProfile}
                    onChange={(v) => setPref('publicProfile', v)}
                    testid="settings-public-profile"
                  />
                  <Toggle
                    label={t(
                      'settings.privacy.indexable',
                      {},
                      { defaultValue: 'Index portfolio in search engines' },
                    )}
                    checked={!!prefs.searchable}
                    onChange={(v) => setPref('searchable', v)}
                    testid="settings-searchable"
                  />
                  <Toggle
                    label={t(
                      'settings.privacy.aiTraining',
                      {},
                      { defaultValue: 'Block AI scrapers (X-Robots-Tag noai)' },
                    )}
                    checked={!!prefs.blockAi}
                    onChange={(v) => setPref('blockAi', v)}
                    testid="settings-block-ai"
                  />
                </section>
              )}

              {section === 'notifications' && (
                <section
                  className={cm.cn(
                    cm.sp('p', 6),
                    cm.bgColor('surface-container-lowest'),
                    cm.cornerRadius('2xl'),
                    cm.shadow('sm'),
                    cm.spaceBetween(3, 'vertical'),
                  )}
                >
                  <h2
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tight'),
                    )}
                    style={{ fontFamily: 'Playfair Display, Georgia, serif' }}
                  >
                    {t('settings.notifications', {}, { defaultValue: 'Notifications' })}
                  </h2>
                  <Toggle
                    label={t(
                      'settings.notifications.featured',
                      {},
                      { defaultValue: 'When my photo is featured in a gallery' },
                    )}
                    checked={!!prefs.notifyFeatured}
                    onChange={(v) => setPref('notifyFeatured', v)}
                    testid="settings-notify-featured"
                  />
                  <Toggle
                    label={t(
                      'settings.notifications.comments',
                      {},
                      { defaultValue: 'New comments on my photos' },
                    )}
                    checked={!!prefs.notifyComments}
                    onChange={(v) => setPref('notifyComments', v)}
                    testid="settings-notify-comments"
                  />
                  <Toggle
                    label={t(
                      'settings.notifications.follows',
                      {},
                      { defaultValue: 'New followers' },
                    )}
                    checked={!!prefs.notifyFollows}
                    onChange={(v) => setPref('notifyFollows', v)}
                    testid="settings-notify-follows"
                  />
                  <Toggle
                    label={t(
                      'settings.notifications.weeklyDigest',
                      {},
                      { defaultValue: 'Weekly editorial digest' },
                    )}
                    checked={!!prefs.weeklyDigest}
                    onChange={(v) => setPref('weeklyDigest', v)}
                    testid="settings-weekly-digest"
                  />
                </section>
              )}

              <div className={cm.cn(cm.flex({ justify: 'end', gap: 'sm' }), cm.sp('pt', 2))}>
                <button
                  type="button"
                  onClick={save}
                  disabled={saving}
                  data-testid="settings-save"
                  className={cm.cn(
                    cm.sp('px', 6),
                    cm.sp('py', 2.5),
                    cm.cornerRadius('full'),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.when({ on: 'hover' }).bgColor('primary', 90),
                    cm.transition('colors'),
                    cm.shadow(),
                    cm.when({ on: 'disabled' }).opacity(50),
                    cm.when({ on: 'disabled' }).cursor('not-allowed'),
                  )}
                >
                  {saving
                    ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                    : t('common.saveChanges', {}, { defaultValue: 'Save changes' })}
                </button>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  )
}

function Field({
  label,
  value,
  onChange,
  type = 'text',
  readOnly,
  testid,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  type?: string
  readOnly?: boolean
  testid?: string
}) {
  const cm = getClassMap()
  return (
    <label className={cm.display('block')}>
      <span
        className={cm.cn(
          cm.textSize('xs'),
          cm.display('block'),
          cm.fontWeight('black'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
          cm.sp('mb', 1),
        )}
      >
        {label}
      </span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        readOnly={readOnly}
        data-testid={testid}
        className={cm.cn(
          cm.sp('px', 3),
          cm.sp('py', 2),
          cm.w('full'),
          cm.borderWidth(),
          cm.borderColor('outline-variant'),
          cm.cornerRadius('md'),
          cm.bgColor('surface'),
          cm.when({ on: 'focus' }).borderColor('primary'),
          cm.when({ on: 'focus' }).ring(1),
          cm.when({ on: 'focus' }).ringColor('primary', 30),
          cm.outline('none'),
          cm.transition('colors'),
          readOnly && cm.cn(cm.opacity(70), cm.cursor('not-allowed')),
        )}
      />
    </label>
  )
}

function Toggle({
  label,
  checked,
  onChange,
  testid,
}: {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
  testid?: string
}) {
  const cm = getClassMap()
  return (
    <label className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.cursor('pointer'))}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        data-testid={testid}
        className={cm.cn(cm.h(4), cm.w(4))}
      />
      <span className={cm.cn(cm.textSize('sm'))}>{label}</span>
    </label>
  )
}
