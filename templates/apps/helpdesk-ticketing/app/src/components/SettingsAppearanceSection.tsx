import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Switch } from '@molecule/app-ui-react'

interface SettingsAppearanceSectionProps {
  theme: 'light' | 'dark' | 'system'
  setTheme: (v: 'light' | 'dark' | 'system') => void
  language: string
  setLanguage: (v: string) => void
  compactMode: boolean
  setCompactMode: (v: boolean) => void
  saving: boolean
  onSave: () => void
}

function SettingsAppearanceSection({
  theme,
  setTheme,
  language: _language,
  setLanguage,
  compactMode,
  setCompactMode,
  saving,
  onSave,
}: SettingsAppearanceSectionProps) {
  const cm = getClassMap()
  const { t, locale, setLocale, locales } = useTranslation()
  return (
    <section
      className={cm.cn(
        cm.sp('p', 8),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.shadow([
          { x: 0, y: 4, blur: 20, spread: -2, color: { rgb: [19, 27, 46], alpha: 0.04 } },
          { x: 0, y: 12, blur: 40, spread: -8, color: { rgb: [19, 27, 46], alpha: 0.08 } },
        ]),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 4, wrap: 'wrap' }),
          cm.sp('mb', 8),
        )}
      >
        <h3 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}>
          {t('nav.appearance', {}, { defaultValue: 'Appearance' })}
        </h3>
        <button
          onClick={onSave}
          disabled={saving}
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-container'),
            cm.textColor('on-primary'),
            cm.cornerRadius('xl'),
            cm.shadow('lg'),
            cm.transition('transform'),
            cm.when({ on: 'active' }).scale(95),
          )}
        >
          {saving
            ? t('common.saving', {}, { defaultValue: 'Saving...' })
            : t('common.save', {}, { defaultValue: 'Save Changes' })}
        </button>
      </div>
      <div
        className={cm.cn(cm.grid({ cols: 1, gap: 'xl' }), cm.when({ from: 'md' }).gridColumns(3))}
      >
        <div className={cm.stack(3)}>
          <label
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textColor('on-surface-variant'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
            )}
          >
            {t('settingsAppearance.themeLabel', {}, { defaultValue: 'Interface Theme' })}
          </label>
          <div className={cm.grid({ cols: 3, gap: 'sm' })}>
            <button
              onClick={() => setTheme('light')}
              className={cm.cn(
                cm.flex({ direction: 'col', align: 'center', gap: 2 }),
                cm.sp('p', 2),
                cm.cornerRadius('lg'),
                theme === 'light'
                  ? cm.cn(cm.bgColor('surface-container-high'), cm.ring(2), cm.ringColor('primary'))
                  : cm.bgColor('surface-container-low'),
              )}
            >
              <div
                className={cm.cn(
                  cm.w('full'),
                  cm.aspectRatio('video'),
                  cm.bgColor('white'),
                  cm.cornerRadius('default'),
                  cm.borderWidth(2),
                  cm.borderColor('primary', undefined, 20),
                )}
              ></div>
              <span className={cm.cn(cm.fontWeight('bold'), cm.textSize({ px: 10 }))}>
                {t('settingsAppearance.themeLight', {}, { defaultValue: 'Light' })}
              </span>
            </button>
            <button
              onClick={() => setTheme('dark')}
              className={cm.cn(
                cm.flex({ direction: 'col', align: 'center', gap: 2 }),
                cm.sp('p', 2),
                cm.cornerRadius('lg'),
                theme === 'dark'
                  ? cm.cn(cm.bgColor('surface-container-high'), cm.ring(2), cm.ringColor('primary'))
                  : cm.bgColor('surface-container-low'),
              )}
            >
              <div
                className={cm.cn(
                  cm.w('full'),
                  cm.aspectRatio('video'),
                  cm.bgColor('slate-900'),
                  cm.cornerRadius('default'),
                )}
              ></div>
              <span className={cm.cn(cm.fontWeight('bold'), cm.textSize({ px: 10 }))}>
                {t('settingsAppearance.themeDark', {}, { defaultValue: 'Dark' })}
              </span>
            </button>
            <button
              onClick={() => setTheme('system')}
              className={cm.cn(
                cm.flex({ direction: 'col', align: 'center', gap: 2 }),
                cm.sp('p', 2),
                cm.cornerRadius('lg'),
                theme === 'system'
                  ? cm.cn(cm.bgColor('surface-container-high'), cm.ring(2), cm.ringColor('primary'))
                  : cm.bgColor('surface-container-low'),
              )}
            >
              <div
                className={cm.cn(
                  cm.w('full'),
                  cm.aspectRatio('video'),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('white'),
                  cm.gradientTo('slate-900'),
                  cm.cornerRadius('default'),
                )}
              ></div>
              <span className={cm.cn(cm.fontWeight('bold'), cm.textSize({ px: 10 }))}>
                {t('settingsAppearance.themeSystem', {}, { defaultValue: 'System' })}
              </span>
            </button>
          </div>
        </div>
        <div className={cm.stack(3)}>
          <label
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textColor('on-surface-variant'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
            )}
          >
            {t('settingsAppearance.languageLabel', {}, { defaultValue: 'System Language' })}
          </label>
          <select
            data-mol-id="language-picker-select"
            className={cm.cn(
              cm.w('full'),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.fontWeight('medium'),
              cm.bgColor('surface-container-low'),
              cm.borderStyle('none'),
              cm.cornerRadius('lg'),
            )}
            value={locale}
            onChange={(e) => {
              setLocale(e.target.value)
              setLanguage(e.target.value)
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
        <div
          className={cm.cn(cm.flex({ direction: 'col', justify: 'end', gap: 3 }), cm.sp('pb', 2))}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between' }),
              cm.sp('p', 4),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('xl'),
            )}
          >
            <div>
              <span
                className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.display('block'))}
              >
                {t('settingsAppearance.compactModeLabel', {}, { defaultValue: 'Compact Mode' })}
              </span>
              <span className={cm.cn(cm.textSize({ px: 10 }), cm.textColor('on-surface-variant'))}>
                {t(
                  'settingsAppearance.compactModeDescription',
                  {},
                  { defaultValue: 'Maximize information density' },
                )}
              </span>
            </div>
            <Switch
              checked={compactMode}
              onChange={(e) => setCompactMode((e.target as HTMLInputElement).checked)}
              aria-label={t(
                'settingsAppearance.compactModeLabel',
                {},
                { defaultValue: 'Compact Mode' },
              )}
              data-mol-id="compact-mode-switch"
            />
          </div>
        </div>
      </div>
    </section>
  )
}

export default SettingsAppearanceSection
export { SettingsAppearanceSection }
