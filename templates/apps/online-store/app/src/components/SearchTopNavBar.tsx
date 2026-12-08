import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

function SearchTopNavBar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  return (
    <header
      className={cm.cn(
        cm.w('full'),
        cm.position('fixed'),
        cm.offset('top', 0),
        cm.zIndex(50),
        cm.bgColor('surface'),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('border'),
        cm.shadow('sm'),
      )}
    >
      <nav
        className={cm.cn(
          cm.mxAuto,
          cm.flex({ align: 'center', justify: 'between' }),
          cm.h(16),
          cm.sp('px', 6),
          cm.maxW({ px: 1280 }),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 8 }))}>
          <Link
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('black'),
              cm.textColor('primary'),
              cm.letterSpacing('tight'),
            )}
            data-mol-id="nav-logo"
            to="/"
          >
            {t('searchTopNavBar.brandName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
          </Link>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 6 }),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('flex'),
            )}
          >
            <Link
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).textColor('success'),
                cm.when({ dark: true, on: 'hover' }).textColor('green-400'),
                cm.transition('colors'),
              )}
              data-mol-id="nav-link-shop"
              to="/"
            >
              {t('nav.shop', {}, { defaultValue: 'Shop' })}
            </Link>
            <Link
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).textColor('success'),
                cm.when({ dark: true, on: 'hover' }).textColor('green-400'),
                cm.transition('colors'),
              )}
              data-mol-id="nav-link-categories"
              to="/search?q=all"
            >
              {t('nav.categories', {}, { defaultValue: 'Categories' })}
            </Link>
            <Link
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).textColor('success'),
                cm.when({ dark: true, on: 'hover' }).textColor('green-400'),
                cm.transition('colors'),
              )}
              data-mol-id="nav-link-deals"
              to="/search?q=sale"
            >
              {t('nav.deals', {}, { defaultValue: 'Deals' })}
            </Link>
          </div>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }))}>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 1 }))}>
            <button
              className={cm.cn(
                cm.sp('p', 2),
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).bgColor('surface-secondary'),
                cm.transition('all'),
                cm.when({ on: 'active' }).scale(95),
              )}
              data-mol-id="nav-search-trigger"
              onClick={() => setSearchOpen((o) => !o)}
            >
              <span className={cm.cn('material-symbols-outlined')}>search</span>
            </button>
            {searchOpen && (
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={cm.cn(
                  cm.sp('ml', 2),
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.textSize('sm'),
                  cm.roundedFull,
                  cm.bgColor('surface-secondary'),
                  cm.borderStyle('none'),
                  cm.when({ on: 'focus' }).outline('none'),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('green-500'),
                )}
                placeholder={t('nav.searchPlaceholder', {}, { defaultValue: 'Search…' })}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setSearchOpen(false)
                  }
                  if (e.key === 'Enter') {
                    navigate(`/search?q=${encodeURIComponent(searchQuery)}`)
                    setSearchOpen(false)
                  }
                }}
              />
            )}
            <Link
              to="/cart"
              className={cm.cn(
                cm.sp('p', 2),
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).bgColor('surface-secondary'),
                cm.transition('all'),
                cm.when({ on: 'active' }).scale(95),
                cm.position('relative'),
              )}
              data-mol-id="nav-cart"
            >
              <span className={cm.cn('material-symbols-outlined')}>shopping_cart</span>
              <span
                className={cm.cn(
                  cm.w(2),
                  cm.h(2),
                  cm.roundedFull,
                  cm.position('absolute'),
                  cm.offset('top', 1),
                  cm.offset('right', 1),
                  cm.bgColor('accent'),
                  cm.borderWidth(),
                  cm.borderColor('surface'),
                )}
              ></span>
            </Link>
            <Link
              to="/wishlist"
              className={cm.cn(
                cm.sp('p', 2),
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).bgColor('surface-secondary'),
                cm.transition('all'),
                cm.when({ on: 'active' }).scale(95),
              )}
              data-mol-id="nav-wishlist"
            >
              <span className={cm.cn('material-symbols-outlined')}>favorite</span>
            </Link>
            <Link
              to="/settings"
              className={cm.cn(
                cm.sp('p', 2),
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).bgColor('surface-secondary'),
                cm.transition('all'),
                cm.when({ on: 'active' }).scale(95),
              )}
              data-mol-id="nav-profile"
            >
              <span className={cm.cn('material-symbols-outlined')}>person</span>
            </Link>
          </div>
        </div>
      </nav>
    </header>
  )
}

export default SearchTopNavBar
export { SearchTopNavBar }
