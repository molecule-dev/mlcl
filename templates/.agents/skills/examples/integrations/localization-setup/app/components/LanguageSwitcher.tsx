import { useEffect, useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Dropdown language switcher.
 *
 * Reads available locales from the i18n provider, calls setLocale() on change,
 * and persists the selection via the storage bond so the choice survives reload.
 *
 * useTranslation() comes from @molecule/app-react (the framework binding layer).
 * The `locales` array is populated by whatever packageLocales were registered in
 * the app bond (app/bonds/i18n-react-i18next.ts).
 */
function LanguageSwitcher() {
  const cm = getClassMap()
  const { t, locale, setLocale, locales } = useTranslation()
  const [selected, setSelected] = useState(locale ?? 'en')

  useEffect(() => {
    setSelected(locale ?? 'en')
  }, [locale])

  function handleChange(e: React.ChangeEvent<HTMLSelectElement>): void {
    const code = e.target.value
    setSelected(code)
    setLocale(code)
  }

  return (
    <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
      <label
        htmlFor="language-switcher"
        className={cm.cn(
          cm.textSize('sm'),
          cm.fontWeight('medium'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {t('languageSwitcher.label', {}, { defaultValue: 'Language' })}
      </label>
      <select
        id="language-switcher"
        data-mol-id="language-switcher-select"
        value={selected}
        onChange={handleChange}
        aria-label={t('languageSwitcher.ariaLabel', {}, { defaultValue: 'Select language' })}
        className={cm.cn(
          cm.sp('px', 3),
          cm.h(9),
          cm.textSize('sm'),
          cm.cornerRadius('lg'),
          cm.bgColor('surface-container-low'),
          cm.borderStyle('none'),
          cm.when({ on: 'focus' }).ring(1),
          cm.when({ on: 'focus' }).ringColor('primary'),
          cm.outline('none'),
          cm.appearance,
          cm.cursorPointer,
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
  )
}

export default LanguageSwitcher
export { LanguageSwitcher }
