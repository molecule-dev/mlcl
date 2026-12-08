import { useEffect, useRef, useState } from 'react'

import type { UserProfile } from '@molecule/app-auth'
import { useAuth, useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

type CrmUser = UserProfile & {
  oauthData?: Record<string, unknown> | null
}

function SettingsProfileForm() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user } = useAuth<CrmUser>()
  const http = useHttpClient()
  const [firstName, setFirstName, fillFirstName] = useForm({
    defaultValues: { value: '' },
  }).asState('value')
  const [lastName, setLastName, fillLastName] = useForm({ defaultValues: { value: '' } }).asState(
    'value',
  )
  const [email, setEmail, fillEmail] = useForm({ defaultValues: { value: '' } }).asState('value')
  const [phone, setPhone, fillPhone] = useForm({ defaultValues: { value: '' } }).asState('value')
  const [jobTitle, setJobTitle, fillJobTitle] = useForm({ defaultValues: { value: '' } }).asState(
    'value',
  )
  const [saving, setSaving] = useState(false)
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const photoInputRef = useRef<HTMLInputElement>(null)

  const userId = user?.id ?? null

  async function handlePhotoChange(_e: React.ChangeEvent<HTMLInputElement>) {
    // Photo upload is not yet wired to a real /uploads endpoint; user feedback only.
    setSavedAt(Date.now())
  }

  useEffect(() => {
    if (user) {
      const name = user.name || ''
      const oauth = user.oauthData ?? null
      const profile = (oauth?.crm as Record<string, unknown> | null) ?? null
      const words = name.split(' ')
      fillFirstName(words[0] || '')
      fillLastName(words.length > 1 ? words.slice(1).join(' ') : '')
      fillEmail(user.email || '')
      if (profile) {
        if (typeof profile.phone === 'string') fillPhone(profile.phone)
        if (typeof profile.jobTitle === 'string') fillJobTitle(profile.jobTitle)
      }
    }
  }, [fillEmail, fillFirstName, fillJobTitle, fillLastName, fillPhone, user])

  useEffect(() => {
    if (savedAt === null) return
    const timer = setTimeout(() => setSavedAt(null), 2500)
    return () => clearTimeout(timer)
  }, [savedAt])

  async function handleSave() {
    if (!userId) return
    setSaving(true)
    try {
      const fullName = `${firstName} ${lastName}`.trim()
      const oauthData = {
        ...((user as { oauthData?: Record<string, unknown> })?.oauthData ?? {}),
        crm: {
          ...(((user as { oauthData?: Record<string, unknown> })?.oauthData?.crm as
            Record<string, unknown> | undefined) ?? {}),
          phone,
          jobTitle,
        },
      }
      await http.patch(`/api/users/${userId}`, {
        name: fullName,
        email,
        oauthData,
      })
      setSavedAt(Date.now())
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      {/* Profile Form Section */}
      <section
        className={cm.cn(cm.sp('p', 8), cm.bgColor('surface-container-low'), cm.cornerRadius('xl'))}
      >
        <div className={cm.cn(cm.flex({ align: 'center' }), cm.sp('mb', 10), cm.gap(8))}>
          <div className={cm.fvd683bc2b}>
            <div
              className={cm.cn(
                cm.w(24),
                cm.h(24),
                cm.roundedFull,
                cm.overflow('hidden'),
                cm.bgColor('surface-container-highest'),
              )}
            >
              <img
                alt={t('settingsProfileForm.profilePhoto', {}, { defaultValue: 'Profile Photo' })}
                className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
                data-alt="Professional headshot of a man with short hair in a bright office environment, high resolution"
                src="https://picsum.photos/seed/SettingsProfileForm-1/1200/800"
              />
            </div>
            <button
              onClick={() => photoInputRef.current?.click()}
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.roundedFull,
                cm.position('absolute'),
                cm.inset(0),
                cm.bgColor('on-surface', 40),
                cm.opacity(0),
                cm.when({ group: 'hover' }).opacity(100),
                cm.transition('opacity'),
              )}
            >
              <span
                className={cm.cn(cm.textSize('xl'), cm.iconGlyphFont, cm.textColor('white'))}
                data-icon="photo_camera"
              >
                photo_camera
              </span>
            </button>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              className={cm.fvb76e9daa}
              onChange={handlePhotoChange}
            />
          </div>
          <div>
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('lg'),
                cm.textColor('on-surface'),
              )}
            >
              {t('settingsProfileForm.profilePhoto', {}, { defaultValue: 'Profile Photo' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mb', 3),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'settingsProfileForm.photoHint',
                {},
                { defaultValue: 'Update your avatar. Recommended size: 400x400px.' },
              )}
            </p>
            <button
              onClick={() => photoInputRef.current?.click()}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textPrimary,
                cm.bgColor('surface-container-highest'),
                cm.cornerRadius('default'),
                cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                cm.transition('colors'),
              )}
            >
              {t('settingsProfileForm.changePhoto', {}, { defaultValue: 'Change Photo' })}
            </button>
          </div>
        </div>
        <div className={cm.cn(cm.grid({ cols: 2, gap: 6 }))}>
          <div className={cm.fv4f3df6dd}>
            <label className={cm.fv9d12c199}>
              {t('settingsProfileForm.firstNameLabel', {}, { defaultValue: 'First Name' })}
            </label>
            <input
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.bgColor('surface-container-lowest'),
                cm.borderStyle('none'),
                cm.cornerRadius('default'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary-fixed'),
                cm.outline('none'),
                cm.shadow('sm'),
              )}
              type="text"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
            />
          </div>
          <div className={cm.fv4f3df6dd}>
            <label className={cm.fv9d12c199}>
              {t('settingsProfileForm.lastNameLabel', {}, { defaultValue: 'Last Name' })}
            </label>
            <input
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.bgColor('surface-container-lowest'),
                cm.borderStyle('none'),
                cm.cornerRadius('default'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary-fixed'),
                cm.outline('none'),
                cm.shadow('sm'),
              )}
              type="text"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
            />
          </div>
          <div className={cm.fv5a9df07f}>
            <label className={cm.fv9d12c199}>
              {t('settingsProfileForm.emailLabel', {}, { defaultValue: 'Email Address' })}
            </label>
            <input
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.bgColor('surface-container-lowest'),
                cm.borderStyle('none'),
                cm.cornerRadius('default'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary-fixed'),
                cm.outline('none'),
                cm.shadow('sm'),
              )}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className={cm.fv4f3df6dd}>
            <label className={cm.fv9d12c199}>
              {t('form.phone', {}, { defaultValue: 'Phone' })}
            </label>
            <input
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.bgColor('surface-container-lowest'),
                cm.borderStyle('none'),
                cm.cornerRadius('default'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary-fixed'),
                cm.outline('none'),
                cm.shadow('sm'),
              )}
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <div className={cm.fv4f3df6dd}>
            <label className={cm.fv9d12c199}>
              {t('settingsProfileForm.jobTitleLabel', {}, { defaultValue: 'Job Title' })}
            </label>
            <input
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.bgColor('surface-container-lowest'),
                cm.borderStyle('none'),
                cm.cornerRadius('default'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary-fixed'),
                cm.outline('none'),
                cm.shadow('sm'),
              )}
              type="text"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
            />
          </div>
        </div>
        <div
          className={cm.cn(
            cm.sp('mt', 10),
            cm.flex({ align: 'center', justify: 'end' }),
            cm.gap(4),
          )}
        >
          {savedAt && (
            <span
              className={cm.textSize('xs')}
              style={{ color: 'var(--color-success, var(--mol-color-success))' }}
            >
              {t('common.saved', {}, { defaultValue: 'Saved' })}
            </span>
          )}
          <button
            onClick={handleSave}
            disabled={saving || !userId}
            className={cm.cn(
              cm.sp('px', 8),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.bgColor('primary'),
              cm.textColor('white'),
              cm.cornerRadius('default'),
              cm.shadow('lg'),
              cm.shadowColor('primary', 20),
              cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
              cm.transition('transform'),
              cm.when({ on: 'disabled' }).opacity(60),
            )}
          >
            {saving
              ? t('common.saving', {}, { defaultValue: 'Saving...' })
              : t('common.saveChanges', {}, { defaultValue: 'Save Changes' })}
          </button>
        </div>
      </section>
    </>
  )
}

export default SettingsProfileForm
export { SettingsProfileForm }
