import { useMemo } from 'react'
import { useNavigate } from 'react-router'

import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, ThemeToggle } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { NimbusFilesLayout } from '../components/NimbusFilesLayout.js'
import { SettingsPanel } from '../components/SettingsPanel.js'

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user } = useAuth()

  const displayName = useMemo(() => {
    const raw = (user as { name?: string; email?: string } | null | undefined)?.name?.trim()
    if (raw) return raw
    const email = (user as { email?: string } | null | undefined)?.email
    if (email) return email.split('@')[0]
    return t('settings.identity.fallbackName', {}, { defaultValue: 'Account holder' })
  }, [user, t])

  const initials = useMemo(() => {
    const parts = displayName.split(/\s+/).filter(Boolean)
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
    return displayName.slice(0, 2).toUpperCase()
  }, [displayName])

  const email = (user as { email?: string } | null | undefined)?.email ?? ''

  return (
    <NimbusFilesLayout
      breadcrumbs={[
        {
          to: '/files',
          label: t('settings.crumbs.home', { appName: APP_NAME }, { defaultValue: '{{appName}}' }),
        },
        { label: t('nav.settings', {}, { defaultValue: 'Settings' }) },
      ]}
      showSearch={false}
    >
      <div
        className={cm.cn(
          cm.flex({ direction: 'col', gap: 'lg' }),
          cm.maxW('4xl'),
          cm.sp('mx', 'auto'),
          cm.w('full'),
        )}
        data-mol-id="settings-page"
      >
        <section
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'md' }),
            cm.sp('p', 8),
            cm.cornerRadius('2xl'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary-container', 15),
            cm.gradientTo('tertiary-container', 15),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 15),
          )}
        >
          <span
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(20),
              cm.h(20),
              cm.roundedFull,
              cm.fontWeight('bold'),
              cm.textSize('2xl'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('tertiary-container'),
              cm.textColor('on-primary'),
              cm.flexShrink(0),
            )}
            aria-hidden="true"
          >
            {initials}
          </span>
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('settings.identity.eyebrow', {}, { defaultValue: 'Signed in as' })}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {displayName}
            </h1>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {email || t('settings.identity.noEmail', {}, { defaultValue: 'No email on file' })}
            </p>
          </div>
        </section>

        <section
          className={cm.cn(
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 15),
            cm.overflow('hidden'),
          )}
        >
          <SettingsPanel onClose={() => navigate('/files')} />
        </section>

        <section
          className={cm.cn(
            cm.sp('p', 8),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 15),
          )}
          data-mol-id="settings-language"
        >
          <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.sp('mb', 2))}>
            {t('footer.language', {}, { defaultValue: 'Language' })}
          </h2>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mb', 4), cm.textColor('on-surface-variant'))}
          >
            {t(
              'common.chooseTheLanguage',
              {},
              { defaultValue: 'Choose the language used throughout the app.' },
            )}
          </p>
          <LanguagePicker />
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
    </NimbusFilesLayout>
  )
}

export default Settings
