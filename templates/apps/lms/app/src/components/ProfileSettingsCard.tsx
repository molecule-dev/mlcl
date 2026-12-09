import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface ProfileSettingsCardProps {
  name: string
  setName: (v: string) => void
  email: string
  setEmail: (v: string) => void
  bio: string
  setBio: (v: string) => void
  profileSuccess: boolean
  profileError?: string | null
  /** True while the email field differs from the signed-in address. */
  emailChanged?: boolean
  emailPassword?: string
  setEmailPassword?: (v: string) => void
}

function ProfileSettingsCard({
  name,
  setName,
  email,
  setEmail,
  bio,
  setBio,
  profileSuccess,
  profileError,
  emailChanged = false,
  emailPassword = '',
  setEmailPassword,
}: ProfileSettingsCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user } = useAuth<{ id?: string; email?: string; name?: string }>()
  const avatarSeed = user?.id || user?.email || name || email || 'student'
  return (
    <section
      className={cm.cn(
        cm.sp('p', 6),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 10),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'start' }), cm.gap(12))}>
        <div className={cm.cn(cm.position('relative'), 'group')} data-mol-id="profile-avatar">
          <div
            className={cm.cn(
              cm.w(20),
              cm.h(20),
              cm.flex({ align: 'center', justify: 'center' }),
              cm.roundedFull,
              cm.bgColor('surface-secondary'),
              cm.overflow('hidden'),
              cm.ring(4),
              cm.ringColor('white'),
              cm.shadow('sm'),
            )}
          >
            <img
              alt={t(
                'profileSettingsCard.avatarAlt',
                { name: name || email },
                { defaultValue: 'Avatar' },
              )}
              className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
              src={`https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(avatarSeed)}`}
            />
          </div>
        </div>
        <div className={cm.cn(cm.flex1, cm.stack(6))}>
          <div className={cm.grid({ cols: 2, gap: 'lg' })}>
            <div className={cm.stack(2)}>
              <label
                htmlFor="profile-name"
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.sp('ml', 1),
                  cm.textSize({ rem: 0.75 }),
                  cm.textColor('foreground-secondary'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                )}
              >
                {t('profileSettingsCard.fullName', {}, { defaultValue: 'Full Name' })}
              </label>
              <input
                id="profile-name"
                name="name"
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('p', 4),
                  cm.bgColor('surface-container-low'),
                  cm.borderStyle('none'),
                  cm.cornerRadius('xl'),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('primary', 20),
                  cm.textColor('on-surface'),
                  cm.fontFamily('body'),
                  cm.outline('none'),
                )}
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className={cm.stack(2)}>
              <label
                htmlFor="profile-email"
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.sp('ml', 1),
                  cm.textSize({ rem: 0.75 }),
                  cm.textColor('foreground-secondary'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                )}
              >
                {t('profileSettingsCard.emailAddress', {}, { defaultValue: 'Email Address' })}
              </label>
              <input
                id="profile-email"
                name="email"
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('p', 4),
                  cm.bgColor('surface-container-low'),
                  cm.borderStyle('none'),
                  cm.cornerRadius('xl'),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('primary', 20),
                  cm.textColor('on-surface'),
                  cm.fontFamily('body'),
                  cm.outline('none'),
                )}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>
          {emailChanged && (
            <div className={cm.stack(2)}>
              <label
                htmlFor="profile-email-password"
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.sp('ml', 1),
                  cm.textSize({ rem: 0.75 }),
                  cm.textColor('foreground-secondary'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                )}
              >
                {t(
                  'profileSettingsCard.confirmCurrentPassword',
                  {},
                  { defaultValue: 'Current Password (to change email)' },
                )}
              </label>
              <input
                id="profile-email-password"
                name="currentPassword"
                autoComplete="current-password"
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('p', 4),
                  cm.bgColor('surface-container-low'),
                  cm.borderStyle('none'),
                  cm.cornerRadius('xl'),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('primary', 20),
                  cm.textColor('on-surface'),
                  cm.fontFamily('body'),
                  cm.outline('none'),
                )}
                placeholder={t(
                  'profileSettingsCard.confirmCurrentPasswordHint',
                  {},
                  { defaultValue: 'Confirm your identity to change your email' },
                )}
                type="password"
                value={emailPassword}
                onChange={(e) => setEmailPassword?.(e.target.value)}
              />
            </div>
          )}
          <div className={cm.stack(2)}>
            <label
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.sp('ml', 1),
                cm.textSize({ rem: 0.75 }),
                cm.textColor('foreground-secondary'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
              )}
            >
              {t('profileSettingsCard.academicBio', {}, { defaultValue: 'Academic Bio' })}
            </label>
            <textarea
              className={cm.cn(
                cm.w('full'),
                cm.sp('p', 4),
                cm.bgColor('surface-container-low'),
                cm.borderStyle('none'),
                cm.cornerRadius('xl'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 20),
                cm.textColor('on-surface'),
                cm.fontFamily('body'),
                cm.outline('none'),
                cm.resize('none'),
              )}
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
            />
          </div>
        </div>
      </div>
      {profileSuccess && (
        <p
          className={cm.cn(
            cm.sp('mt', 4),
            cm.textSize('xs'),
            cm.fontWeight('semibold'),
            cm.textColor('success'),
          )}
          role="status"
        >
          {t(
            'profileSettingsCard.updateSuccess',
            {},
            { defaultValue: 'Profile updated successfully.' },
          )}
        </p>
      )}
      {profileError && (
        <p
          className={cm.cn(
            cm.sp('mt', 4),
            cm.textSize('xs'),
            cm.fontWeight('semibold'),
            cm.textColor('error'),
          )}
          role="alert"
        >
          {profileError}
        </p>
      )}
    </section>
  )
}

export default ProfileSettingsCard
export { ProfileSettingsCard }
