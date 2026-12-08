import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface EmbedThemePanelProps {
  theme: 'light' | 'dark'
  setTheme: (t: 'light' | 'dark') => void
}

function EmbedThemePanel({ theme, setTheme }: EmbedThemePanelProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const themes: Array<{ key: 'light' | 'dark'; label: string }> = [
    { key: 'dark', label: t('embedThemePanel.dark', {}, { defaultValue: 'Dark' }) },
    { key: 'light', label: t('embedThemePanel.light', {}, { defaultValue: 'Light' }) },
  ]
  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.bgColor('surface-container-high'),
        cm.cornerRadius('xl'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 10),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 4))}>
        <h3
          className={cm.cn(
            cm.fontWeight('medium'),
            cm.textSize('base'),
            cm.flex({ align: 'center', gap: 2 }),
          )}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }), cm.textPrimary)}
            data-icon="palette"
          >
            palette
          </span>
          {t('nav.theme', {}, { defaultValue: 'Theme' })}
        </h3>
        <div
          className={cm.cn(
            cm.flex({}),
            cm.sp('p', 1),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('lg'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 10),
          )}
        >
          {themes.map(({ key, label }) => (
            <button
              key={key}
              data-mol-id={`embed-theme-${key}`}
              className={
                theme === key
                  ? cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.textSize('xs'),
                      cm.fontWeight('medium'),
                      cm.cornerRadius('default'),
                      cm.bgColor('surface-variant'),
                      cm.textColor('on-surface'),
                      cm.shadow('sm'),
                    )
                  : cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.textSize('xs'),
                      cm.fontWeight('medium'),
                      cm.cornerRadius('default'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).textColor('on-surface'),
                    )
              }
              onClick={() => setTheme(key)}
              aria-pressed={theme === key}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

export default EmbedThemePanel
export { EmbedThemePanel }
