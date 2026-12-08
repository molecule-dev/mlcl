import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface SettingsProfileSectionProps {
  name: string
  onNameChange: (v: string) => void
  email: string
  onEmailChange: (v: string) => void
  organization: string
  onOrganizationChange: (v: string) => void
  timezone: string
  onTimezoneChange: (v: string) => void
  language: string
  onLanguageChange: (v: string) => void
}
function SettingsProfileSection({
  name,
  onNameChange,
  email,
  onEmailChange,
  organization,
  onOrganizationChange,
  timezone,
  onTimezoneChange,
  language,
  onLanguageChange,
}: SettingsProfileSectionProps) {
  const cm = getClassMap()
  const { t, locale, setLocale, locales } = useTranslation()
  const { user } = useAuth<{ name?: string; avatarUrl?: string }>()
  void language
  return (
    <>
      {/* Profile Section */}
      <section className={cm.stack(6)}>
        <h3
          className={cm.cn(
            cm.textSize('2xl'),
            cm.fontWeight('bold'),
            cm.fontFamily('headline'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('nav.profile', {}, { defaultValue: 'Profile' })}
        </h3>
        <div
          className={cm.cn(
            cm.sp('p', 8),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('3xl'),
            'ambient-shadow',
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'start' }), cm.gap(12))}>
            <div className={cm.cn(cm.position('relative'))}>
              <img
                className={cm.cn(
                  cm.w(32),
                  cm.h(32),
                  cm.roundedFull,
                  cm.objectFit('cover'),
                  cm.ring(4),
                  cm.ringColor('surface-container-high'),
                )}
                alt={user?.name || 'Profile avatar'}
                src={
                  user?.avatarUrl || 'https://picsum.photos/seed/SettingsProfileSection-1/1200/800'
                }
              />
            </div>
            <div
              className={cm.cn(
                cm.flex1,
                cm.grid({ cols: 2, gap: 'none' }),
                cm.columnGap(8),
                cm.rowGap(6),
              )}
            >
              <div className={cm.cn(cm.columnSpan(1))}>
                <label
                  htmlFor="settings-full-name"
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.sp('mb', 2),
                    cm.sp('ml', 1),
                    cm.display('block'),
                    cm.textColor('on-surface-variant'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                  )}
                >
                  {t('settingsProfile.fullName', {}, { defaultValue: 'Full Name' })}
                </label>
                <input
                  className={cm.cn(
                    cm.w('full'),
                    cm.sp('px', 5),
                    cm.fontWeight('medium'),
                    cm.bgColor('surface-container-high'),
                    cm.borderStyle('none'),
                    cm.cornerRadius('2xl'),
                    cm.sp('py', 3.5),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('surface-tint', 15),
                    cm.transition('shadow'),
                  )}
                  id="settings-full-name"
                  type="text"
                  value={name}
                  onChange={(e) => onNameChange(e.target.value)}
                />
              </div>
              <div className={cm.cn(cm.columnSpan(1))}>
                <label
                  htmlFor="settings-email"
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.sp('mb', 2),
                    cm.sp('ml', 1),
                    cm.display('block'),
                    cm.textColor('on-surface-variant'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                  )}
                >
                  {t('settingsProfile.emailAddress', {}, { defaultValue: 'Email Address' })}
                </label>
                <div className={cm.cn(cm.position('relative'))}>
                  <input
                    className={cm.cn(
                      cm.w('full'),
                      cm.sp('px', 5),
                      cm.fontWeight('medium'),
                      cm.bgColor('surface-container-high'),
                      cm.borderStyle('none'),
                      cm.cornerRadius('2xl'),
                      cm.sp('py', 3.5),
                      cm.textColor('on-surface'),
                      cm.when({ on: 'focus' }).ring(2),
                      cm.when({ on: 'focus' }).ringColor('surface-tint', 15),
                      cm.transition('shadow'),
                    )}
                    id="settings-email"
                    type="email"
                    value={email}
                    onChange={(e) => onEmailChange(e.target.value)}
                  />
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center' }),
                      cm.roundedFull,
                      cm.sp('py', 1),
                      cm.position('absolute'),
                      cm.offset('right', 4),
                      cm.offset('top', '1/2'),
                      cm.translateY('-1/2'),
                      cm.gap(1.5),
                      cm.sp('px', 2.5),
                      cm.bgColor('tertiary', 10),
                      cm.textColor('tertiary'),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      verified
                    </span>
                    <span
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('tighter'),
                      )}
                    >
                      {t('settingsProfile.verified', {}, { defaultValue: 'Verified' })}
                    </span>
                  </div>
                </div>
              </div>
              <div className={cm.cn(cm.columnSpan(2))}>
                <label
                  htmlFor="settings-organization"
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.sp('mb', 2),
                    cm.sp('ml', 1),
                    cm.display('block'),
                    cm.textColor('on-surface-variant'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                  )}
                >
                  {t('form.organization', {}, { defaultValue: 'Organization' })}
                </label>
                <input
                  className={cm.cn(
                    cm.w('full'),
                    cm.sp('px', 5),
                    cm.fontWeight('medium'),
                    cm.bgColor('surface-container-high'),
                    cm.borderStyle('none'),
                    cm.cornerRadius('2xl'),
                    cm.sp('py', 3.5),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('surface-tint', 15),
                    cm.transition('shadow'),
                  )}
                  id="settings-organization"
                  type="text"
                  value={organization}
                  onChange={(e) => onOrganizationChange(e.target.value)}
                />
              </div>
              <div className={cm.cn(cm.columnSpan(1))}>
                <label
                  htmlFor="settings-timezone"
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.sp('mb', 2),
                    cm.sp('ml', 1),
                    cm.display('block'),
                    cm.textColor('on-surface-variant'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                  )}
                >
                  {t('form.timezone', {}, { defaultValue: 'Timezone' })}
                </label>
                <select
                  className={cm.cn(
                    cm.w('full'),
                    cm.sp('px', 5),
                    cm.sp('py', 3),
                    cm.fontWeight('medium'),
                    cm.bgColor('surface-container-high'),
                    cm.borderStyle('none'),
                    cm.cornerRadius('xl'),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary', 15),
                    cm.transition('all'),
                    cm.appearance,
                  )}
                  id="settings-timezone"
                  value={timezone}
                  onChange={(e) => onTimezoneChange(e.target.value)}
                >
                  <option>
                    {t(
                      'settingsProfile.timezonePacific',
                      {},
                      { defaultValue: 'Pacific Time (PT) - UTC-8' },
                    )}
                  </option>
                  <option>
                    {t(
                      'settingsProfile.timezoneEastern',
                      {},
                      { defaultValue: 'Eastern Time (ET) - UTC-5' },
                    )}
                  </option>
                  <option>
                    {t('settingsProfile.timezoneUtc', {}, { defaultValue: 'UTC +0:00' })}
                  </option>
                </select>
              </div>
              <div className={cm.cn(cm.columnSpan(1))}>
                <label
                  htmlFor="settings-language"
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.sp('mb', 2),
                    cm.sp('ml', 1),
                    cm.display('block'),
                    cm.textColor('on-surface-variant'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                  )}
                >
                  {t('footer.language', {}, { defaultValue: 'Language' })}
                </label>
                <select
                  className={cm.cn(
                    cm.w('full'),
                    cm.sp('px', 5),
                    cm.sp('py', 3),
                    cm.fontWeight('medium'),
                    cm.bgColor('surface-container-high'),
                    cm.borderStyle('none'),
                    cm.cornerRadius('xl'),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary', 15),
                    cm.transition('all'),
                    cm.appearance,
                  )}
                  data-mol-id="language-picker-select"
                  id="settings-language"
                  value={locale}
                  onChange={(e) => {
                    setLocale(e.target.value)
                    onLanguageChange(e.target.value)
                  }}
                >
                  {[...locales]
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}

export default SettingsProfileSection
export { SettingsProfileSection }
