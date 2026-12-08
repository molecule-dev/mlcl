import { useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ThemeToggle } from '@molecule/app-ui-react'

import { SettingsPanel } from '../components/SettingsPanel.js'

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()

  return (
    <div data-mol-id="page-settings" className={cm.flex({ direction: 'col', gap: 'lg' })}>
      <header>
        <p
          className={cm.cn(
            cm.textSize({ px: 11 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.3 }),
          )}
          style={{ color: 'var(--mol-color-primary)' }}
        >
          {t('settings.account', {}, { defaultValue: 'Account' })}
        </p>
        <h1
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.sp('mt', 2),
            cm.textSize('3xl'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('settings.title', {}, { defaultValue: 'Settings & preferences.' })}
        </h1>
        <p className={cm.cn(cm.textMuted, cm.sp('mt', 2), cm.maxW('2xl'))}>
          {t(
            'settings.subtitle',
            {},
            {
              defaultValue:
                'Tune notifications, security, devices, and data export — everything stays here, on your terms.',
            },
          )}
        </p>
      </header>

      <section
        style={{
          background: 'var(--color-surface, var(--mol-color-surface))',
          borderRadius: '20px',
          border: '1px solid var(--color-border, var(--mol-color-background-tertiary))',
          overflow: 'hidden',
        }}
      >
        <SettingsPanel onClose={() => navigate('/dashboard')} />
      </section>
      <section
        className={cm.cn(cm.sp('p', 8), cm.bgColor('surface-container-low'), cm.cornerRadius('xl'))}
      >
        <div className={cm.sp('mb', 6)}>
          <h3
            className={cm.cn(cm.fontWeight('bold'), cm.textSize('lg'), cm.textColor('on-surface'))}
          >
            {t('settings.appearance.title', {}, { defaultValue: 'Appearance' })}
          </h3>
          <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {t(
              'settings.appearance.description',
              {},
              { defaultValue: 'Toggle between light and dark mode.' },
            )}
          </p>
        </div>
        <ThemeToggle />
      </section>
    </div>
  )
}
