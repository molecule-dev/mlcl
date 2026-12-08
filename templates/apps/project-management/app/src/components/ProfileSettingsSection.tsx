import { useEffect, useRef, useState } from 'react'

import { useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface ProfileResponse {
  id: string
  name: string
  email: string
  preferences: {
    bio?: string
    displayName?: string
  }
}

export default function ProfileSettingsSection() {
  const cm = getClassMap()
  const http = useHttpClient()
  const { t } = useTranslation()
  const [loading, setLoading] = useState(false)
  const [saved, setSaved] = useState(false)
  const [displayName, setDisplayName, fillDisplayName] = useForm({
    defaultValues: { value: '' },
  }).asState('value')
  const [email, setEmail, fillEmail] = useForm({ defaultValues: { value: '' } }).asState('value')
  const [bio, setBio, fillBio] = useForm({ defaultValues: { value: '' } }).asState('value')
  // Store http in a ref so the mount-once effect always uses the latest client
  // without re-running on every render (which would cause an infinite GET loop
  // if useHttpClient() returns a new reference each render).
  const httpRef = useRef(http)
  httpRef.current = http

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const res = await httpRef.current.get<ProfileResponse>('/api/profile/me')
        const data =
          (res as unknown as { data?: ProfileResponse }).data ?? (res as unknown as ProfileResponse)
        if (cancelled) return
        fillDisplayName(data.preferences?.displayName ?? data.name ?? '')
        fillEmail(data.email ?? '')
        fillBio(data.preferences?.bio ?? '')
      } catch (_error) {
        // Leave fields empty; user can fill and save.
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [fillBio, fillDisplayName, fillEmail])

  const onSave = async () => {
    setLoading(true)
    setSaved(false)
    try {
      await http.patch('/api/profile/me', {
        name: displayName,
        email,
        preferences: { displayName, bio },
      })
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    } finally {
      setLoading(false)
    }
  }

  return (
    <section
      className={cm.cn(
        cm.sp('p', 10),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ direction: 'col', gap: 'xl' }),
          cm.when({ from: 'md' }).flexDirection('row'),
        )}
      >
        <div className={cm.cn(cm.w('full'), cm.stack(2), cm.when({ from: 'md' }).w('1/3'))}>
          <h3
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('bold'),
              cm.textColor('on-background'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('nav.profile', {}, { defaultValue: 'Profile' })}
          </h3>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'profileSettings.description',
              {},
              {
                defaultValue:
                  'Update your personal information and how others see you across projects.',
              },
            )}
          </p>
        </div>
        <div className={cm.cn(cm.w('full'), cm.stack(8), cm.when({ from: 'md' }).w('2/3'))}>
          <div
            className={cm.cn(
              cm.grid({ cols: 1, gap: 'lg' }),
              cm.when({ from: 'md' }).gridColumns(2),
            )}
          >
            <div className={cm.stack(2)}>
              <label
                htmlFor="profile-display-name"
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize({ rem: 0.68 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('profileSettings.displayNameLabel', {}, { defaultValue: 'Display Name' })}
              </label>
              <input
                id="profile-display-name"
                aria-label={t(
                  'profileSettings.displayNameLabel',
                  {},
                  { defaultValue: 'Display Name' },
                )}
                className={cm.cn(
                  cm.w('full'),
                  cm.h(12),
                  cm.sp('px', 4),
                  cm.cornerRadius('lg'),
                  cm.bgColor('surface-container-low'),
                  cm.borderStyle('none'),
                  cm.when({ on: 'focus' }).bgColor('surface'),
                  cm.when({ on: 'focus' }).ring(1),
                  cm.when({ on: 'focus' }).ringColor('primary-container', 20),
                  cm.transition('all'),
                  cm.outline('none'),
                )}
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>
            <div className={cm.stack(2)}>
              <label
                htmlFor="profile-email"
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize({ rem: 0.68 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('profileSettings.emailLabel', {}, { defaultValue: 'Email Address' })}
              </label>
              <input
                id="profile-email"
                aria-label={t('profileSettings.emailLabel', {}, { defaultValue: 'Email Address' })}
                className={cm.cn(
                  cm.w('full'),
                  cm.h(12),
                  cm.sp('px', 4),
                  cm.cornerRadius('lg'),
                  cm.bgColor('surface-container-low'),
                  cm.borderStyle('none'),
                  cm.when({ on: 'focus' }).bgColor('surface'),
                  cm.when({ on: 'focus' }).ring(1),
                  cm.when({ on: 'focus' }).ringColor('primary-container', 20),
                  cm.transition('all'),
                  cm.outline('none'),
                )}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>
          <div className={cm.stack(2)}>
            <label
              htmlFor="profile-bio"
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ rem: 0.68 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('form.bio', {}, { defaultValue: 'Bio' })}
            </label>
            <textarea
              id="profile-bio"
              aria-label={t('form.bio', {}, { defaultValue: 'Bio' })}
              className={cm.cn(
                cm.w('full'),
                cm.sp('p', 4),
                cm.cornerRadius('lg'),
                cm.bgColor('surface-container-low'),
                cm.borderStyle('none'),
                cm.when({ on: 'focus' }).bgColor('surface'),
                cm.when({ on: 'focus' }).ring(1),
                cm.when({ on: 'focus' }).ringColor('primary-container', 20),
                cm.transition('all'),
                cm.outline('none'),
                cm.resize('none'),
              )}
              rows={4}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
            />
          </div>
          <div
            className={cm.cn(
              cm.sp('pt', 4),
              cm.flex({ justify: 'end', align: 'center', gap: 'md' }),
            )}
          >
            {saved && (
              <span
                className={cm.cn(cm.textSize('sm'), cm.textColor('success'))}
                role="status"
                data-testid="profile-saved"
              >
                {t('common.saved', {}, { defaultValue: 'Saved' })}
              </span>
            )}
            <button
              type="button"
              className={cm.cn(
                cm.sp('px', 8),
                cm.sp('py', 3),
                cm.fontWeight('semibold'),
                cm.cornerRadius('lg'),
                cm.textColor('on-primary'),
                'indigo-gradient',
                cm.when({ on: 'active' }).scale(95),
                cm.transition('transform'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
              disabled={loading}
              onClick={onSave}
            >
              {loading
                ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                : t('common.saveChanges', {}, { defaultValue: 'Save changes' })}
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
export { ProfileSettingsSection }
