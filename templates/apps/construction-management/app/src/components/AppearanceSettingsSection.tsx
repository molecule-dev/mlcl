import { useEffect, useState } from 'react'

import { useTheme, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function AppearanceSettingsSection() {
  const cm = getClassMap()
  const { mode, setTheme } = useTheme()
  const { t, locale, setLocale, locales } = useTranslation()
  const [language, setLanguage] = useState(locale || 'en')
  useEffect(() => {
    setLanguage(locale || 'en')
  }, [locale])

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
            {t('nav.appearance', {}, { defaultValue: 'Appearance' })}
          </h3>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'appearanceSettingsSection.description',
              {},
              { defaultValue: 'Customize the visual interface of your workspace.' },
            )}
          </p>
        </div>
        <div className={cm.cn(cm.w('full'), cm.stack(8), cm.when({ from: 'md' }).w('2/3'))}>
          <div className={cm.cn(cm.grid({ cols: 2, gap: 'lg' }))}>
            <button
              onClick={() => setTheme('light')}
              className={cm.cn(
                cm.sp('p', 4),
                cm.flex({ direction: 'col', align: 'start', gap: 'md' }),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
                mode === 'light' ? cm.cn(cm.ring(2), cm.ringColor('primary')) : '',
              )}
            >
              <div
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('p', 2),
                  cm.stack(2),
                  cm.aspectRatio('video'),
                  cm.bgColor('surface'),
                  cm.cornerRadius('lg'),
                  cm.shadow('sm'),
                  cm.overflow('hidden'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.h(2),
                    cm.w('1/2'),
                    cm.roundedFull,
                    cm.bgColor('surface-container'),
                  )}
                ></div>
                <div
                  className={cm.cn(
                    cm.h(2),
                    cm.w('full'),
                    cm.roundedFull,
                    cm.bgColor('surface-container-low'),
                  )}
                ></div>
                <div
                  className={cm.cn(
                    cm.h(2),
                    cm.w('2/3'),
                    cm.roundedFull,
                    cm.bgColor('surface-container-low'),
                  )}
                ></div>
              </div>
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-background'),
                )}
              >
                {t('appearanceSettingsSection.lightMode', {}, { defaultValue: 'Light Mode' })}
              </span>
            </button>
            <button
              onClick={() => setTheme('dark')}
              className={cm.cn(
                cm.sp('p', 4),
                cm.flex({ direction: 'col', align: 'start', gap: 'md' }),
                cm.cornerRadius('xl'),
                cm.bgColor('foreground'),
                mode === 'dark' ? cm.cn(cm.ring(2), cm.ringColor('primary')) : '',
              )}
            >
              <div
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('p', 2),
                  cm.stack(2),
                  cm.aspectRatio('video'),
                  cm.bgColor('foreground'),
                  cm.cornerRadius('lg'),
                  cm.shadow('sm'),
                  cm.overflow('hidden'),
                )}
              >
                <div
                  className={cm.cn(cm.h(2), cm.w('1/2'), cm.roundedFull, cm.bgColor('foreground'))}
                ></div>
                <div
                  className={cm.cn(cm.h(2), cm.w('full'), cm.roundedFull, cm.bgColor('foreground'))}
                ></div>
                <div
                  className={cm.cn(cm.h(2), cm.w('2/3'), cm.roundedFull, cm.bgColor('foreground'))}
                ></div>
              </div>
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textColor('white'),
                )}
              >
                {t('appearanceSettingsSection.darkMode', {}, { defaultValue: 'Dark Mode' })}
              </span>
            </button>
          </div>
          <div className={cm.cn(cm.stack(2))}>
            <label
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ rem: 0.68 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'appearanceSettingsSection.languageLabel',
                {},
                { defaultValue: 'Interface Language' },
              )}
            </label>
            <select
              data-mol-id="language-picker-select"
              value={language}
              onChange={(e) => {
                const v = e.target.value
                setLanguage(v)
                setLocale(v)
              }}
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
                cm.appearance,
              )}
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
    </section>
  )
}

export default AppearanceSettingsSection
export { AppearanceSettingsSection }
