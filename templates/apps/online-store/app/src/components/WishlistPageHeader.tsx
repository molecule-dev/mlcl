import { useEffect, useRef, useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function WishlistPageHeader({
  itemCount = 0,
  loading = false,
  error = null,
}: {
  itemCount?: number
  loading?: boolean
  error?: string | null
}) {
  const { t } = useTranslation()
  const cm = getClassMap()
  const [sortOpen, setSortOpen] = useState(false)
  const [sortBy, setSortBy] = useState<'date' | 'price' | 'name'>('date')
  const sortRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!sortOpen) return
    function onMouseDown(e: MouseEvent) {
      if (sortRef.current && !sortRef.current.contains(e.target as Node)) setSortOpen(false)
    }
    document.addEventListener('mousedown', onMouseDown)
    return () => document.removeEventListener('mousedown', onMouseDown)
  }, [sortOpen])

  const sortLabels: Record<string, string> = {
    date: t('wishlistPageHeader.sortDateAdded', {}, { defaultValue: 'Date Added' }),
    price: t('form.price', {}, { defaultValue: 'Price' }),
    name: t('form.name', {}, { defaultValue: 'Name' }),
  }
  const subtitle = loading
    ? t('wishlistPageHeader.loading', {}, { defaultValue: 'Loading your saved items...' })
    : error || itemCount === 0
      ? t(
          'wishlistPageHeader.emptySubtitle',
          {},
          { defaultValue: 'Save products you love for later.' },
        )
      : t(
          'wishlistPageHeader.itemCount',
          { count: itemCount },
          { defaultValue: '{{count}} items saved' },
        )
  return (
    <section
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between', gap: 6 }),
        cm.sp('mb', 8),
        cm.when({ from: 'md' }).flexDirection('row'),
        cm.when({ from: 'md' }).alignItems('end'),
      )}
      data-mol-id="wishlist-header-01"
    >
      <div>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('black'),
            cm.letterSpacing('tight'),
            cm.textColor('foreground'),
          )}
        >
          {t('wishlistPageHeader.title', {}, { defaultValue: 'My Wishlist' })}
        </h1>
        <p className={cm.cn(cm.sp('mt', 1), cm.textColor('foreground-secondary'))}>{subtitle}</p>
      </div>
      {!loading && !error && itemCount > 0 && (
        <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }))} ref={sortRef}>
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('foreground-secondary'),
            )}
          >
            {t('wishlistPageHeader.sortBy', {}, { defaultValue: 'Sort by:' })}
          </span>
          <div className={cm.cn(cm.position('relative'))}>
            <button
              className={cm.cn(
                cm.flex({ align: 'center', gap: 2 }),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.bgColor('surface', 50),
                cm.cornerRadius('lg'),
                cm.when({ on: 'hover' }).bgColor('surface'),
                cm.transition('colors'),
              )}
              onClick={() => setSortOpen((o) => !o)}
            >
              {sortLabels[sortBy]}
              <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>
                expand_more
              </span>
            </button>
            {sortOpen && (
              <div
                className={cm.cn(
                  cm.sp('mt', 1),
                  cm.sp('py', 1),
                  cm.position('absolute'),
                  cm.offset('right', 0),
                  cm.bgColor('surface'),
                  cm.cornerRadius('lg'),
                  cm.shadow('lg'),
                  cm.zIndex(10),
                  cm.minW('full'),
                )}
              >
                {Object.keys(sortLabels).map((key) => (
                  <button
                    key={key}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 2),
                      cm.textSize('sm'),
                      cm.w('full'),
                      cm.textAlign('left'),
                      cm.when({ on: 'hover' }).bgColor('surface-secondary'),
                      sortBy === key
                        ? cm.cn(
                            cm.fontWeight('semibold'),
                            cm.textColor({ var: '--mol-color-secondary' }),
                          )
                        : cm.textColor('foreground-secondary'),
                    )}
                    onClick={() => {
                      setSortBy(key as 'date' | 'price' | 'name')
                      setSortOpen(false)
                    }}
                  >
                    {sortLabels[key]}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

export default WishlistPageHeader
export { WishlistPageHeader }
