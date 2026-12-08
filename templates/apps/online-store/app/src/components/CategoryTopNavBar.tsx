import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

function CategoryTopNavBar() {
  const cm = getClassMap()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [search, setSearch] = useState('')
  return (
    <header
      className={cm.cn(
        cm.w('full'),
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.zIndex(50),
        cm.bgColor('surface'),
        cm.shadow('sm'),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('border'),
      )}
      data-mol-id="nav-shell-01"
    >
      <div
        className={cm.cn(
          cm.flex({ justify: 'between', align: 'center' }),
          cm.h(16),
          cm.sp('px', 6),
          cm.maxW('[1280px]'),
          cm.mxAuto,
          cm.fontFamily('sans'),
          cm.antialiased,
        )}
      >
        <div className={cm.flex({ align: 'center', gap: 8 })}>
          <Link
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('black'),
              cm.textColor('foreground'),
            )}
            to="/"
          >
            {t('nav.brandName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
          </Link>
          <nav
            className={cm.cn(
              cm.flex({ gap: 6 }),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('flex'),
            )}
          >
            {/* Categories is Active based on Route /category/electronics */}
            <Link
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.fontFamily('sans'),
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).textColor('success'),
                cm.when({ dark: true, on: 'hover' }).textColor('green-300'),
                cm.transition('colors'),
              )}
              to="/"
            >
              {t('nav.shop', {}, { defaultValue: 'Shop' })}
            </Link>
            <Link
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.fontFamily('sans'),
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).textColor('success'),
                cm.when({ dark: true, on: 'hover' }).textColor('green-300'),
                cm.transition('colors'),
              )}
              to="/search?q=all"
            >
              {t('nav.categories', {}, { defaultValue: 'Categories' })}
            </Link>
            <Link
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.fontFamily('sans'),
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).textColor('success'),
                cm.when({ dark: true, on: 'hover' }).textColor('green-300'),
                cm.transition('colors'),
              )}
              to="/search?q=sale"
            >
              {t('nav.deals', {}, { defaultValue: 'Deals' })}
            </Link>
            <Link
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.fontFamily('sans'),
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).textColor('success'),
                cm.when({ dark: true, on: 'hover' }).textColor('green-300'),
                cm.transition('colors'),
              )}
              to="/search?q=new"
            >
              {t('nav.newArrivals', {}, { defaultValue: 'New Arrivals' })}
            </Link>
          </nav>
        </div>
        <div className={cm.flex({ align: 'center', gap: 4 })}>
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.display('hidden'),
              cm.when({ from: 'lg' }).display('block'),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.position('absolute'),
                cm.offset('left', 3),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.textColor('foreground-tertiary'),
              )}
            >
              search
            </span>
            <input
              className={cm.cn(
                cm.sp('pl', 10),
                cm.sp('pr', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.w(64),
                cm.roundedFull,
                cm.bgColor('surface-secondary'),
                cm.borderStyle('none'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('green-500'),
              )}
              placeholder={t('nav.searchPlaceholder', {}, { defaultValue: 'Search products...' })}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && search.trim())
                  navigate(`/search?q=${encodeURIComponent(search.trim())}`)
              }}
            />
          </div>
          <Link
            className={cm.cn(
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).textColor('success'),
              cm.transition('all'),
              cm.when({ on: 'active' }).opacity(80),
              cm.when({ on: 'active' }).scale(95),
            )}
            to="/wishlist"
          >
            <span className={cm.cn('material-symbols-outlined')}>favorite</span>
          </Link>
          <Link
            className={cm.cn(
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).textColor('success'),
              cm.transition('all'),
              cm.when({ on: 'active' }).opacity(80),
              cm.when({ on: 'active' }).scale(95),
              cm.position('relative'),
            )}
            to="/cart"
          >
            <span className={cm.cn('material-symbols-outlined')}>shopping_cart</span>
            <span
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.h(4),
                cm.w(4),
                cm.fontWeight('bold'),
                cm.roundedFull,
                cm.position('absolute'),
                cm.offset('top', -2),
                cm.offset('right', -2),
                'bg-sale',
                cm.textColor('white'),
                cm.textSize({ px: 10 }),
              )}
            >
              {t('nav.cartCount', { count: 3 }, { defaultValue: '{{count}}' })}
            </span>
          </Link>
          <Link
            className={cm.cn(
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).textColor('success'),
              cm.transition('all'),
              cm.when({ on: 'active' }).opacity(80),
              cm.when({ on: 'active' }).scale(95),
            )}
            to="/settings"
          >
            <span className={cm.cn('material-symbols-outlined')}>person</span>
          </Link>
        </div>
      </div>
    </header>
  )
}

export default CategoryTopNavBar
export { CategoryTopNavBar }
