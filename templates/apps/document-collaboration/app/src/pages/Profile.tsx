import { useEffect, useState } from 'react'

import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapSingle } from '../lib/unwrap.js'

const CURSOR_PALETTE = ['#4f46e5', '#e11d48', '#16a34a', '#d97706', '#7c3aed'] as const

interface ProfileResponse {
  user_id: string
  email: string | null
  display_name: string
  handle: string | null
  pronouns: string | null
  role: string | null
  location: string | null
  bio: string | null
  cursor_color: string
  public_profile: boolean
  editor_prefs: Record<string, boolean>
  notification_prefs: Record<string, boolean>
}

export function Profile() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [savedAt, setSavedAt] = useState<number | null>(null)

  const [original, setOriginal] = useState<ProfileResponse | null>(null)
  const [displayName, setDisplayName] = useState('')
  const [handle, setHandle] = useState('')
  const [pronouns, setPronouns] = useState('')
  const [role, setRole] = useState('')
  const [location, setLocation] = useState('')
  const [bio, setBio] = useState('')
  const [publicProfile, setPublicProfile] = useState(true)
  const [cursorColor, setCursorColor] = useState<string>(CURSOR_PALETTE[0])

  const initials = (displayName || 'U U')
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const adoptProfile = (p: ProfileResponse): void => {
    setOriginal(p)
    setDisplayName(p.display_name ?? '')
    setHandle(p.handle ?? '')
    setPronouns(p.pronouns ?? '')
    setRole(p.role ?? '')
    setLocation(p.location ?? '')
    setBio(p.bio ?? '')
    setPublicProfile(p.public_profile)
    setCursorColor(p.cursor_color || CURSOR_PALETTE[0])
  }

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get('/api/profile/me')
      .then((res) => {
        if (cancelled) return
        const profile = unwrapSingle<ProfileResponse>(res)
        if (profile) adoptProfile(profile)
      })
      .catch(() => {
        if (!cancelled)
          setError(t('nav.couldNotLoadProfile', {}, { defaultValue: 'Could not load profile.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const cancel = (): void => {
    if (original) adoptProfile(original)
  }

  const save = async (): Promise<void> => {
    setSaving(true)
    setError(null)
    try {
      const res = await http.patch('/api/profile/me', {
        display_name: displayName,
        handle: handle || null,
        pronouns: pronouns || null,
        role: role || null,
        location: location || null,
        bio: bio || null,
        cursor_color: cursorColor,
        public_profile: publicProfile,
      })
      const updated = unwrapSingle<ProfileResponse>(res)
      if (updated) adoptProfile(updated)
      setSavedAt(Date.now())
    } catch (error) {
      logError('profile.save', error)
      setError(t('common.saveFailed', {}, { defaultValue: 'Save failed.' }))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.sp('mx', 'auto'),
        cm.w('full'),
        cm.maxW('3xl'),
        cm.spaceBetween(8, 'vertical'),
      )}
      data-testid="profile-root"
    >
      <header>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('extrabold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('secondary'),
          )}
        >
          {t('profile.eyebrow', {}, { defaultValue: 'Studio identity' })}
        </p>
        <h1
          className={cm.cn(
            cm.sp('mt', 1),
            cm.textSize('3xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('nav.profile', {}, { defaultValue: 'Profile' })}
        </h1>
        <p
          className={cm.cn(
            cm.sp('mt', 1),
            cm.textSize('lg'),
            cm.italic,
            cm.textColor('on-surface-variant'),
          )}
          style={{ fontFamily: 'Charter, Georgia, serif' }}
        >
          {t('profile.subtitle', {}, { defaultValue: 'How you appear to your collaborators.' })}
        </p>
      </header>

      {error ? (
        <div
          className={cm.cn(
            cm.sp('p', 4),
            cm.accentCard({ tone: 'error' }),
            cm.cornerRadius('xl'),
            cm.bgColor('error', 5),
            cm.textSize('sm'),
            cm.textColor('error'),
          )}
        >
          {error}
        </div>
      ) : null}
      {savedAt ? (
        <div
          className={cm.cn(
            cm.sp('p', 3),
            cm.accentCard({ tone: 'success' }),
            cm.cornerRadius('xl'),
            cm.bgColor('success', 5),
            cm.textSize('sm'),
            cm.textColor('success'),
          )}
          data-testid="profile-saved-banner"
        >
          {t('common.savedPeriod', {}, { defaultValue: 'Saved.' })}
        </div>
      ) : null}

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.ring(1),
          cm.ringColor('outline-variant'),
        )}
      >
        <h2 className={cm.cn(cm.fontWeight('extrabold'), cm.textSize('lg'))}>
          {t('nav.identity', {}, { defaultValue: 'Identity' })}
        </h2>
        <p className={cm.cn(cm.sp('mt', 1), cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'profile.identity.description',
            {},
            { defaultValue: 'The name, handle, and pronouns that show up next to your cursor.' },
          )}
        </p>

        <div className={cm.cn(cm.sp('mt', 6), cm.flex({ align: 'center', gap: 'md' }))}>
          <span
            className={cm.cn(
              cm.display('inline-flex'),
              cm.h(16),
              cm.w(16),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.cornerRadius('full'),
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.textColor('white'),
              cm.shadow('sm'),
            )}
            style={{ backgroundColor: cursorColor }}
            aria-hidden="true"
          >
            {initials}
          </span>
        </div>

        <div
          className={cm.cn(
            cm.sp('mt', 6),
            cm.display('grid'),
            cm.gridColumns(1),
            cm.gap(4),
            cm.when({ from: 'sm' }).gridColumns(2),
          )}
        >
          <ProfileField
            label={t('form.displayName', {}, { defaultValue: 'Display name' })}
            value={displayName}
            onChange={setDisplayName}
            testId="profile-input-display-name"
          />
          <ProfileField
            label={t('profile.handle', {}, { defaultValue: 'Handle' })}
            value={handle}
            onChange={setHandle}
            testId="profile-input-handle"
          />
          <ProfileField
            label={t('profile.pronouns', {}, { defaultValue: 'Pronouns' })}
            value={pronouns}
            onChange={setPronouns}
            testId="profile-input-pronouns"
          />
        </div>
      </section>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.ring(1),
          cm.ringColor('outline-variant'),
        )}
      >
        <h2 className={cm.cn(cm.fontWeight('extrabold'), cm.textSize('lg'))}>
          {t('nav.about', {}, { defaultValue: 'About' })}
        </h2>
        <p className={cm.cn(cm.sp('mt', 1), cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'profile.about.description',
            {},
            { defaultValue: 'A short bio for your public profile and the contributor pages.' },
          )}
        </p>

        <div
          className={cm.cn(
            cm.sp('mt', 6),
            cm.display('grid'),
            cm.gridColumns(1),
            cm.gap(4),
            cm.when({ from: 'sm' }).gridColumns(2),
          )}
        >
          <ProfileField
            label={t('profile.role', {}, { defaultValue: 'Role / title' })}
            value={role}
            onChange={setRole}
            testId="profile-input-role"
          />
          <ProfileField
            label={t('form.location', {}, { defaultValue: 'Location' })}
            value={location}
            onChange={setLocation}
            testId="profile-input-location"
          />
        </div>

        <div className={cm.sp('mt', 4)}>
          <label
            htmlFor="bio"
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('extrabold'),
              cm.display('block'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('form.bio', {}, { defaultValue: 'Bio' })}
          </label>
          <textarea
            id="bio"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            rows={3}
            data-testid="profile-input-bio"
            className={cm.cn(
              cm.w('full'),
              cm.sp('mt', 2),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.bgColor('surface-container-lowest'),
              cm.textColor('on-surface'),
              cm.when({ on: 'focus' }).borderColor('primary'),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 30),
            )}
            style={{ fontFamily: 'Charter, Georgia, serif' }}
          />
        </div>
      </section>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.ring(1),
          cm.ringColor('outline-variant'),
        )}
      >
        <h2 className={cm.cn(cm.fontWeight('extrabold'), cm.textSize('lg'))}>
          {t('profile.presence.title', {}, { defaultValue: 'Presence' })}
        </h2>
        <p className={cm.cn(cm.sp('mt', 1), cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'profile.presence.description',
            {},
            {
              defaultValue:
                'Pick the color your cursor wears in shared documents. The same color is used for your selections, comments, and avatar.',
            },
          )}
        </p>

        <div className={cm.cn(cm.sp('mt', 4), cm.flex({ align: 'center', gap: 'sm' }))}>
          {CURSOR_PALETTE.map((color) => {
            const isActive = cursorColor === color
            return (
              <button
                key={color}
                type="button"
                onClick={() => setCursorColor(color)}
                aria-label={t(
                  'profile.presence.color',
                  { color },
                  { defaultValue: 'Cursor color {{color}}' },
                )}
                data-testid={`profile-cursor-color-${color}`}
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.h(10),
                  cm.w(10),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.cornerRadius('full'),
                  cm.transition('transform'),
                  isActive
                    ? cm.cn(cm.scale(110), cm.ring(2), cm.ringColor('on-surface'))
                    : cm.when({ on: 'hover' }).scale(105),
                )}
                style={{ backgroundColor: color }}
              >
                {isActive ? (
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textColor('white'))}
                    style={{ fontSize: '1.1rem' }}
                    aria-hidden="true"
                  >
                    check
                  </span>
                ) : null}
              </button>
            )
          })}
        </div>

        <label className={cm.cn(cm.sp('mt', 6), cm.flex({ align: 'center', gap: 'sm' }))}>
          <input
            type="checkbox"
            checked={publicProfile}
            onChange={(e) => setPublicProfile(e.target.checked)}
            data-testid="profile-public-toggle"
            className={cm.cn(
              cm.h(4),
              cm.w(4),
              cm.cornerRadius('default'),
              cm.borderColor('outline'),
              cm.textColor('primary'),
              cm.when({ on: 'focus' }).ringColor('primary', 40),
            )}
          />
          <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface'))}>
            {t('profile.publicToggle', {}, { defaultValue: 'Show profile to teammates' })}
          </span>
        </label>
      </section>

      <div className={cm.flex({ align: 'center', justify: 'end', gap: 'sm' })}>
        <button
          type="button"
          onClick={cancel}
          disabled={loading || saving || !original}
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.fontWeight('semibold'),
            cm.textSize('sm'),
            cm.cornerRadius('full'),
            cm.borderWidth(),
            cm.borderColor('outline'),
            cm.textColor('on-surface'),
            cm.when({ on: 'hover' }).bgColor('surface-container'),
            cm.when({ on: 'disabled' }).opacity(50),
          )}
          data-testid="profile-cancel"
        >
          {t('common.cancel', {}, { defaultValue: 'Cancel' })}
        </button>
        <button
          type="button"
          onClick={save}
          disabled={loading || saving}
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.fontWeight('extrabold'),
            cm.textSize('sm'),
            cm.cornerRadius('full'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('secondary'),
            cm.textColor('white'),
            cm.shadow('md'),
            cm.transition('transform'),
            cm.when({ on: 'hover' }).translateY(-0.5),
            cm.when({ on: 'disabled' }).opacity(50),
            cm.when({ on: ['disabled', 'hover'] }).translateY(0),
          )}
          data-testid="profile-save"
        >
          {saving
            ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
            : t('common.saveChanges', {}, { defaultValue: 'Save changes' })}
        </button>
      </div>
    </div>
  )
}

function ProfileField({
  label,
  value,
  onChange,
  testId,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  testId?: string
}) {
  const cm = getClassMap()
  return (
    <div>
      <label
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('extrabold'),
          cm.display('block'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {label}
      </label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        data-testid={testId}
        className={cm.cn(
          cm.w('full'),
          cm.sp('mt', 2),
          cm.sp('px', 4),
          cm.sp('py', 3),
          cm.textSize('sm'),
          cm.cornerRadius('xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant'),
          cm.bgColor('surface-container-lowest'),
          cm.textColor('on-surface'),
          cm.when({ on: 'focus' }).borderColor('primary'),
          cm.when({ on: 'focus' }).outline('none'),
          cm.when({ on: 'focus' }).ring(2),
          cm.when({ on: 'focus' }).ringColor('primary', 30),
        )}
      />
    </div>
  )
}

export default Profile
