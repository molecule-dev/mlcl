import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface CategoryFilterBarProps {
  categories: ReadonlyArray<string>
  active?: string
  onChange?: (category: string) => void
  includeAllOption?: boolean
}

/**
 * Horizontally scrolling pill chip filter bar — primary chip when active,
 * outlined chip otherwise. Per DESIGN.md "Category Filter Bar" spec.
 */
export function CategoryFilterBar({
  categories,
  active,
  onChange,
  includeAllOption = true,
}: CategoryFilterBarProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const all = t('status.all', {}, { defaultValue: 'All' })
  const items = includeAllOption ? [all, ...categories] : [...categories]
  const current = active ?? all

  return (
    <div
      className={cm.cn(
        cm.flex({ gap: 'sm' }),
        cm.overflow('auto', 'x'),
        cm.sp('pb', 2),
        'no-scrollbar',
        cm.scrollBehavior('smooth'),
      )}
      role="tablist"
      aria-label={t('categoryFilterBar.label', {}, { defaultValue: 'Filter by category' })}
    >
      {items.map((cat) => {
        const isActive = cat.toLowerCase() === current.toLowerCase()
        return (
          <button
            key={cat}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange?.(cat)}
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.roundedFull,
              cm.whiteSpace('nowrap'),
              cm.transition('colors'),
              isActive
                ? cm.cn(cm.bgColor('primary'), cm.textColor('white'), cm.shadow('sm'))
                : cm.cn(
                    cm.bgColor('surface-container-lowest'),
                    cm.textColor('on-surface-variant'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.when({ on: 'hover' }).borderColor('primary'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                  ),
            )}
            data-mol-id={`category-${cat.toLowerCase()}`}
          >
            {cat}
          </button>
        )
      })}
    </div>
  )
}

export default CategoryFilterBar
