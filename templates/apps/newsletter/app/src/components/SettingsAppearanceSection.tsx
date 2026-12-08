import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

interface SettingsAppearanceSectionProps {
  theme: 'light' | 'dark'
  fontSize: 'small' | 'medium' | 'large'
  onThemeChange: (theme: 'light' | 'dark') => void
  onFontSizeChange: (size: 'small' | 'medium' | 'large') => void
}
function SettingsAppearanceSection({
  theme,
  fontSize,
  onThemeChange,
  onFontSizeChange,
}: SettingsAppearanceSectionProps) {
  const { t } = useTranslation()
  const cm = getClassMap()
  return (
    <section
      className={cm.cn(
        cm.grid({ cols: 1, gap: 'none' }),
        cm.when({ from: 'md' }).gridColumns(12),
        cm.alignItems('start'),
        cm.columnGap(10),
        cm.rowGap(6),
      )}
    >
      <div className={cm.fvf71e6921}>
        <h3
          className={cm.cn(cm.textSize('xl'), cm.fontWeight('semibold'), cm.fontFamily('headline'))}
        >
          {t('nav.appearance', {}, { defaultValue: 'Appearance' })}
        </h3>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.sp('mt', 2),
            cm.textColor('on-surface-variant'),
            cm.fontFamily('label'),
          )}
        >
          {t(
            'settingsAppearanceSection.description',
            { appName: APP_NAME },
            { defaultValue: 'Customize how {{appName}} looks in your browser.' },
          )}
        </p>
      </div>
      <div
        className={cm.cn(
          cm.sp('p', 8),
          cm.stack(6),
          cm.when({ from: 'md' }).columnSpan(8),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('xl'),
          'editorial-shadow',
        )}
      >
        <div className={cm.grid({ cols: 2, gap: 'md' })}>
          <button
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'sm' }),
              cm.sp('p', 4),
              cm.cornerRadius('xl'),
              cm.borderWidth(2),
              cm.transition('all'),
              cm.textAlign('left'),
              `${theme === 'light' ? cm.cn(cm.borderColor('primary'), cm.bgColor('surface')) : cm.cn(cm.borderColor('transparent'), cm.when({ on: 'hover' }).borderColor('outline-variant', undefined, 40), cm.bgColor('inverse-surface'))}`,
            )}
            data-mol-id="mode-light"
            onClick={() => onThemeChange('light')}
            aria-pressed={theme === 'light'}
          >
            <div
              className={cm.cn(
                cm.h(20),
                cm.sp('p', 2),
                cm.w('full'),
                cm.bgColor('surface-container-low'),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 20),
                cm.overflow('hidden'),
              )}
            >
              <div
                className={cm.cn(
                  cm.h(2),
                  cm.sp('mb', 2),
                  cm.w('3/4'),
                  cm.bgColor('stone-300'),
                  cm.cornerRadius('default'),
                )}
              ></div>
              <div
                className={cm.cn(
                  cm.h(2),
                  cm.w('1/2'),
                  cm.bgColor('stone-200'),
                  cm.cornerRadius('default'),
                )}
              ></div>
            </div>
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textPrimary,
                cm.fontFamily('label'),
              )}
            >
              {t('settingsAppearanceSection.lightMode', {}, { defaultValue: 'Light Mode' })}
            </span>
          </button>
          <button
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'sm' }),
              cm.sp('p', 4),
              cm.cornerRadius('xl'),
              cm.borderWidth(2),
              cm.transition('all'),
              cm.textAlign('left'),
              `${theme === 'dark' ? cm.cn(cm.borderColor('primary'), cm.bgColor('inverse-surface')) : cm.cn(cm.borderColor('transparent'), cm.when({ on: 'hover' }).borderColor('outline-variant', undefined, 40), cm.bgColor('surface'))}`,
            )}
            data-mol-id="mode-dark"
            onClick={() => onThemeChange('dark')}
            aria-pressed={theme === 'dark'}
          >
            <div
              className={cm.cn(
                cm.h(20),
                cm.sp('p', 2),
                cm.w('full'),
                cm.bgColor('stone-800'),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('stone-700'),
                cm.overflow('hidden'),
              )}
            >
              <div
                className={cm.cn(
                  cm.h(2),
                  cm.sp('mb', 2),
                  cm.w('3/4'),
                  cm.bgColor('stone-600'),
                  cm.cornerRadius('default'),
                )}
              ></div>
              <div
                className={cm.cn(
                  cm.h(2),
                  cm.w('1/2'),
                  cm.bgColor('stone-700'),
                  cm.cornerRadius('default'),
                )}
              ></div>
            </div>
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.fontFamily('label'),
                cm.textColor('stone-400'),
              )}
            >
              {t('settingsAppearanceSection.darkMode', {}, { defaultValue: 'Dark Mode' })}
            </span>
          </button>
        </div>
        <div>
          <label
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.sp('mb', 4),
              cm.display('block'),
              cm.fontFamily('label'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'settingsAppearanceSection.readingFontSize',
              {},
              { defaultValue: 'Reading Font Size' },
            )}
          </label>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between' }),
              cm.sp('p', 2),
              cm.roundedFull,
              cm.bgColor('surface-container-low'),
            )}
          >
            <button
              className={cm.cn(
                cm.flex1,
                cm.sp('py', 2),
                cm.textSize('xs'),
                cm.fontFamily('label'),
                cm.transition('colors'),
                `${fontSize === 'small' ? [cm.fontWeight('bold'), cm.textColor('on-primary'), cm.bgColor('primary'), cm.roundedFull, cm.shadow('sm')].join(' ') : cm.cn(cm.textColor('on-surface-variant'), cm.when({ on: 'hover' }).textColor('on-surface'))}`,
              )}
              data-mol-id="font-small"
              onClick={() => onFontSizeChange('small')}
              aria-pressed={fontSize === 'small'}
            >
              {t('common.small', {}, { defaultValue: 'Small' })}
            </button>
            <button
              className={cm.cn(
                cm.flex1,
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontFamily('label'),
                cm.transition('colors'),
                `${fontSize === 'medium' ? [cm.fontWeight('bold'), cm.textColor('on-primary'), cm.bgColor('primary'), cm.roundedFull, cm.shadow('sm')].join(' ') : cm.cn(cm.textColor('on-surface-variant'), cm.when({ on: 'hover' }).textColor('on-surface'))}`,
              )}
              data-mol-id="font-medium"
              onClick={() => onFontSizeChange('medium')}
              aria-pressed={fontSize === 'medium'}
            >
              {t('common.medium', {}, { defaultValue: 'Medium' })}
            </button>
            <button
              className={cm.cn(
                cm.flex1,
                cm.sp('py', 2),
                cm.textSize('base'),
                cm.fontFamily('label'),
                cm.transition('colors'),
                `${fontSize === 'large' ? [cm.fontWeight('bold'), cm.textColor('on-primary'), cm.bgColor('primary'), cm.roundedFull, cm.shadow('sm')].join(' ') : cm.cn(cm.textColor('on-surface-variant'), cm.when({ on: 'hover' }).textColor('on-surface'))}`,
              )}
              data-mol-id="font-large"
              onClick={() => onFontSizeChange('large')}
              aria-pressed={fontSize === 'large'}
            >
              {t('common.large', {}, { defaultValue: 'Large' })}
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}

export default SettingsAppearanceSection
export { SettingsAppearanceSection }
