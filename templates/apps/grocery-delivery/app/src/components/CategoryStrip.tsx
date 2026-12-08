import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface Category {
  key: string
  label: string
  icon: string
}

interface CategoryStripProps {
  categories: Category[]
  activeKey: string
  onSelect: (key: string) => void
}

/**
 * Horizontally-scrolling category pill row with material-symbols glyphs.
 * Active pill uses the green primary; inactive uses surface-container-low
 * with a subtle border. Translated from food-delivery/CategoryChips.tsx.
 */
export function CategoryStrip({ categories, activeKey, onSelect }: CategoryStripProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <nav
      aria-label={t('categoryStrip.navLabel', {}, { defaultValue: 'Filter by category' })}
      className={cm.cn(
        cm.display('flex'),
        cm.alignItems('center'),
        cm.gap(3),
        cm.overflow('auto', 'x'),
        cm.sp('pb', 2),
        cm.sp('mx', -2),
        cm.sp('px', 2),
      )}
      style={{ scrollbarWidth: 'thin' }}
    >
      {categories.map((c) => {
        const active = activeKey === c.key
        return (
          <button
            key={c.key}
            type="button"
            onClick={() => onSelect(c.key)}
            aria-pressed={active}
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.sp('px', 5),
              cm.sp('py', 2.5),
              cm.cornerRadius('full'),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.whiteSpace('nowrap'),
              cm.transition('all'),
              cm.flexShrink(0),
              active
                ? cm.cn(
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.shadow('md'),
                    cm.shadowColor('primary', 30),
                  )
                : cm.cn(
                    cm.bgColor('surface-container-low'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                  ),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              {c.icon}
            </span>
            {c.label}
          </button>
        )
      })}
    </nav>
  )
}
