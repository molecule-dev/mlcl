import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface AppearanceSettingsCardProps {
  theme: 'light' | 'dark' | 'system'
  setTheme: (v: 'light' | 'dark' | 'system') => void
  language: string
  setLanguage: (v: string) => void
}
function AppearanceSettingsCard({
  theme,
  setTheme,
  language,
  setLanguage,
}: AppearanceSettingsCardProps) {
  const cm = getClassMap()
  const { t, locale, setLocale, locales } = useTranslation()
  // The `language` prop persists to the backend preferences API; `locale`
  // drives the live UI swap via the i18n bond. Seed the <select>'s value
  // from the i18n bond so it reflects what the user actually sees, but
  // continue to call both setters so user-saved preferences keep working.
  const selectedLanguage = locale || language
  return (
    <section
      className={cm.cn(
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 10),
        cm.sp('p', 6),
      )}
    >
      <h3
        className={cm.cn(
          cm.textSize('lg'),
          cm.fontWeight('bold'),
          cm.sp('mb', 6),
          cm.flex({ align: 'center', gap: 2 }),
          cm.fontFamily('headline'),
        )}
      >
        <span className={cm.cn('material-symbols-outlined', cm.textPrimary)} data-icon="palette">
          palette
        </span>
        {t('appearanceSettings.title', {}, { defaultValue: 'Visual Appearance' })}
      </h3>
      <div className={cm.stack(6)}>
        <div className={cm.cn(cm.grid({ cols: 3, gap: 3 }))}>
          <button
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', gap: 3 }),
              cm.sp('p', 4),
              [
                cm.cornerRadius('xl'),
                cm.borderWidth(2),
                cm.transition('colors'),
                theme === 'light'
                  ? cm.cn(cm.borderColor('primary'), cm.bgColor('primary-container', 30))
                  : cm.cn(
                      cm.borderColor('transparent'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    ),
              ].join(' '),
            )}
            onClick={() => setTheme('light')}
            type="button"
          >
            <div
              className={cm.cn(
                cm.w('full'),
                cm.h(12),
                cm.flex({ direction: 'col' }),
                cm.sp('p', 2),
                cm.bgColor('surface'),
                cm.cornerRadius('default'),
                cm.shadow('sm'),
                cm.gap(1.5),
              )}
            >
              <div
                className={cm.cn(cm.w('1/2'), cm.roundedFull, cm.h(1.5), cm.bgColor('border'))}
              ></div>
              <div
                className={cm.cn(
                  cm.w('full'),
                  cm.roundedFull,
                  cm.h(1.5),
                  cm.bgColor('surface-secondary'),
                )}
              ></div>
            </div>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                [
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  theme === 'light' ? cm.textColor('primary') : cm.textColor('on-surface-variant'),
                ].join(' '),
              )}
            >
              {t('appearanceSettings.themeLight', {}, { defaultValue: 'Light' })}
            </span>
          </button>
          <button
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', gap: 3 }),
              cm.sp('p', 4),
              [
                cm.cornerRadius('xl'),
                cm.borderWidth(2),
                cm.transition('colors'),
                theme === 'dark'
                  ? cm.cn(cm.borderColor('primary'), cm.bgColor('primary-container', 30))
                  : cm.cn(
                      cm.borderColor('transparent'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    ),
              ].join(' '),
            )}
            onClick={() => setTheme('dark')}
            type="button"
          >
            <div
              className={cm.cn(
                cm.w('full'),
                cm.h(12),
                cm.flex({ direction: 'col' }),
                cm.sp('p', 2),
                cm.bgColor('foreground'),
                cm.cornerRadius('default'),
                cm.shadow('sm'),
                cm.gap(1.5),
              )}
            >
              <div
                className={cm.cn(cm.w('1/2'), cm.roundedFull, cm.h(1.5), cm.bgColor('foreground'))}
              ></div>
              <div
                className={cm.cn(cm.w('full'), cm.roundedFull, cm.h(1.5), cm.bgColor('foreground'))}
              ></div>
            </div>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                [
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  theme === 'dark' ? cm.textColor('primary') : cm.textColor('on-surface-variant'),
                ].join(' '),
              )}
            >
              {t('appearanceSettings.themeDark', {}, { defaultValue: 'Dark' })}
            </span>
          </button>
          <button
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', gap: 3 }),
              cm.sp('p', 4),
              [
                cm.cornerRadius('xl'),
                cm.borderWidth(2),
                cm.transition('colors'),
                theme === 'system'
                  ? cm.cn(cm.borderColor('primary'), cm.bgColor('primary-container', 30))
                  : cm.cn(
                      cm.borderColor('transparent'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    ),
              ].join(' '),
            )}
            onClick={() => setTheme('system')}
            type="button"
          >
            <div
              className={cm.cn(
                cm.w('full'),
                cm.h(12),
                cm.flex({ direction: 'row' }),
                cm.bgColor('surface-secondary'),
                cm.cornerRadius('default'),
                cm.shadow('sm'),
                cm.overflow('hidden'),
              )}
            >
              <div
                className={cm.cn(
                  cm.w('1/2'),
                  cm.h('full'),
                  cm.flex({ direction: 'col' }),
                  cm.sp('p', 2),
                  cm.bgColor('surface'),
                  cm.gap(1.5),
                )}
              >
                <div
                  className={cm.cn(cm.w('full'), cm.roundedFull, cm.h(1.5), cm.bgColor('border'))}
                ></div>
              </div>
              <div
                className={cm.cn(
                  cm.w('1/2'),
                  cm.h('full'),
                  cm.flex({ direction: 'col' }),
                  cm.sp('p', 2),
                  cm.bgColor('foreground'),
                  cm.gap(1.5),
                )}
              >
                <div
                  className={cm.cn(
                    cm.w('full'),
                    cm.roundedFull,
                    cm.h(1.5),
                    cm.bgColor('foreground'),
                  )}
                ></div>
              </div>
            </div>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                [
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  theme === 'system' ? cm.textColor('primary') : cm.textColor('on-surface-variant'),
                ].join(' '),
              )}
            >
              {t('appearanceSettings.themeSystem', {}, { defaultValue: 'System' })}
            </span>
          </button>
        </div>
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
            {t('appearanceSettings.languageLabel', {}, { defaultValue: 'Interface Language' })}
          </label>
          <div className={cm.cn(cm.position('relative'))}>
            <select
              data-mol-id="language-picker-select"
              className={cm.cn(
                cm.w('full'),
                cm.sp('p', 4),
                cm.bgColor('surface-container-low'),
                cm.borderStyle('none'),
                cm.cornerRadius('xl'),
                cm.appearance,
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 20),
                cm.textColor('on-surface'),
                cm.fontFamily('body'),
                cm.outline('none'),
              )}
              value={selectedLanguage}
              onChange={(e) => {
                const next = e.target.value
                void setLocale(next)
                setLanguage(next)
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
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('right', 4),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.pointerEvents('none'),
                cm.textColor('foreground-tertiary'),
              )}
            >
              <span className={cm.cn('material-symbols-outlined')} data-icon="expand_more">
                expand_more
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default AppearanceSettingsCard
export { AppearanceSettingsCard }
