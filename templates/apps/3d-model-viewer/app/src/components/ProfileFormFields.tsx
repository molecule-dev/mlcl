import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface ProfileFormFieldsProps {
  firstName: string
  setFirstName: (v: string) => void
  lastName: string
  setLastName: (v: string) => void
  username: string
  setUsername: (v: string) => void
  bio: string
  setBio: (v: string) => void
  email: string
  setEmail: (v: string) => void
}
function ProfileFormFields({
  firstName,
  setFirstName,
  lastName,
  setLastName,
  username,
  setUsername,
  bio,
  setBio,
  email,
  setEmail,
}: ProfileFormFieldsProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div className={cm.cn(cm.grid({ cols: 2 }), cm.sp('mb', 12), cm.columnGap(6), cm.rowGap(8))}>
      <div className={cm.columnSpan(1)}>
        <label
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('medium'),
            cm.sp('mb', 2),
            cm.display('block'),
            cm.textColor('on-surface'),
            cm.fontFamily('body'),
          )}
        >
          {t('profileForm.firstName', {}, { defaultValue: 'First Name' })}
        </label>
        <input
          data-testid="profile-first-name"
          className={cm.cn(
            cm.w('full'),
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.bgColor('surface-container-lowest'),
            cm.textColor('on-surface'),
            cm.borderWidth(0),
            cm.borderWidth(2, 'bottom'),
            cm.borderColor('transparent'),
            cm.when({ on: 'focus' }).borderColor('primary'),
            cm.when({ on: 'focus' }).ring(0),
            cm.cornerRadius('lg'),
            cm.fontFamily('body'),
            cm.when({ part: 'placeholder' }).textColor('outline'),
            cm.transition('all'),
          )}
          type="text"
          value={firstName}
          onChange={(e) => setFirstName(e.target.value)}
        />
      </div>
      <div className={cm.columnSpan(1)}>
        <label
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('medium'),
            cm.sp('mb', 2),
            cm.display('block'),
            cm.textColor('on-surface'),
            cm.fontFamily('body'),
          )}
        >
          {t('profileForm.lastName', {}, { defaultValue: 'Last Name' })}
        </label>
        <input
          data-testid="profile-last-name"
          className={cm.cn(
            cm.w('full'),
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.bgColor('surface-container-lowest'),
            cm.textColor('on-surface'),
            cm.borderWidth(0),
            cm.borderWidth(2, 'bottom'),
            cm.borderColor('transparent'),
            cm.when({ on: 'focus' }).borderColor('primary'),
            cm.when({ on: 'focus' }).ring(0),
            cm.cornerRadius('lg'),
            cm.fontFamily('body'),
            cm.when({ part: 'placeholder' }).textColor('outline'),
            cm.transition('all'),
          )}
          type="text"
          value={lastName}
          onChange={(e) => setLastName(e.target.value)}
        />
      </div>
      <div className={cm.columnSpan(2)}>
        <label
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('medium'),
            cm.sp('mb', 2),
            cm.display('block'),
            cm.textColor('on-surface'),
            cm.fontFamily('body'),
          )}
        >
          {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
        </label>
        <input
          data-testid="profile-email"
          className={cm.cn(
            cm.w('full'),
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.bgColor('surface-container-lowest'),
            cm.textColor('on-surface'),
            cm.borderWidth(0),
            cm.borderWidth(2, 'bottom'),
            cm.borderColor('transparent'),
            cm.when({ on: 'focus' }).borderColor('primary'),
            cm.when({ on: 'focus' }).ring(0),
            cm.cornerRadius('lg'),
            cm.fontFamily('body'),
            cm.when({ part: 'placeholder' }).textColor('outline'),
            cm.transition('all'),
          )}
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <div className={cm.columnSpan(2)}>
        <label
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('medium'),
            cm.sp('mb', 2),
            cm.display('block'),
            cm.textColor('on-surface'),
            cm.fontFamily('body'),
          )}
        >
          {t('auth.username', {}, { defaultValue: 'Username' })}
        </label>
        <div
          className={cm.cn(
            cm.flex({}),
            cm.cornerRadius('lg'),
            cm.overflow('hidden'),
            cm.bgColor('surface-container-lowest'),
            cm.when({ on: 'focus-within' }).ring(2),
            cm.when({ on: 'focus-within' }).ringColor('primary', 50),
            cm.transition('all'),
          )}
        >
          <span
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.textColor('outline'),
              cm.borderWidth(undefined, 'right'),
              cm.borderColor('outline-variant', undefined, 15),
              cm.bgColor('surface-container-low'),
              cm.fontFamily('body'),
            )}
          >
            tessera.io/
          </span>
          <input
            data-testid="profile-username"
            className={cm.cn(
              cm.flex1,
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.bgColor('transparent'),
              cm.borderWidth(0),
              cm.when({ on: 'focus' }).ring(0),
              cm.textColor('on-surface'),
              cm.fontFamily('body'),
            )}
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </div>
      </div>
      <div className={cm.columnSpan(2)}>
        <label
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('medium'),
            cm.sp('mb', 2),
            cm.display('block'),
            cm.textColor('on-surface'),
            cm.fontFamily('body'),
          )}
        >
          {t('form.bio', {}, { defaultValue: 'Bio' })}
        </label>
        <textarea
          className={cm.cn(
            cm.w('full'),
            cm.h('[160px]'),
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.bgColor('surface-container-lowest'),
            cm.textColor('on-surface'),
            cm.borderWidth(0),
            cm.borderWidth(2, 'bottom'),
            cm.borderColor('transparent'),
            cm.when({ on: 'focus' }).borderColor('primary'),
            cm.when({ on: 'focus' }).ring(0),
            cm.cornerRadius('lg'),
            cm.fontFamily('body'),
            cm.resize('none'),
            cm.transition('all'),
            cm.when({ part: 'placeholder' }).textColor('outline'),
          )}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
        ></textarea>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.sp('mt', 2),
            cm.textColor('outline'),
            cm.fontFamily('body'),
          )}
        >
          {t('profileForm.markdownSupported', {}, { defaultValue: 'Supports basic markdown.' })}
        </p>
      </div>
    </div>
  )
}

export default ProfileFormFields
export { ProfileFormFields }
