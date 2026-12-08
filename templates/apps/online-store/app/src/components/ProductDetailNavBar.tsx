import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { avatarUrl } from '../utils/avatar.js'

function ProductDetailNavBar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user } = useAuth() as { user?: { name?: string; email?: string } }
  const [search, setSearch] = useState('')

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && search.trim()) {
      navigate(`/search?q=${encodeURIComponent(search.trim())}`)
    }
  }

  return (
    <header
      className={cm.cn(
        cm.w('full'),
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.zIndex(50),
        cm.bgColor('surface'),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('border'),
        cm.shadow('sm'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ justify: 'between', align: 'center' }),
          cm.sp('px', 6),
          cm.sp('py', 4),
          cm.mxAuto,
          cm.maxW({ px: 1280 }),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(8))}>
          <Link
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('black'),
              cm.textColor('foreground'),
            )}
            data-mol-id="logo"
            to="/"
          >
            {t(
              'productDetailNavBar.brandName',
              { appName: APP_NAME },
              { defaultValue: '{{appName}}' },
            )}
          </Link>
          <nav
            className={cm.cn(
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('flex'),
              cm.alignItems('center'),
              cm.gap(6),
            )}
          >
            <Link
              className={cm.cn(
                cm.fontWeight('medium'),
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).textColor('success'),
                cm.when({ dark: true, on: 'hover' }).textColor('green-400'),
                cm.transition('colors'),
              )}
              data-mol-id="nav-shop"
              to="/"
            >
              {t('productDetailNavBar.navShop', {}, { defaultValue: 'Shop' })}
            </Link>
            <Link
              className={cm.cn(
                cm.fontWeight('medium'),
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).textColor('success'),
                cm.when({ dark: true, on: 'hover' }).textColor('green-400'),
                cm.transition('colors'),
              )}
              data-mol-id="nav-deals"
              to="/search?q=sale"
            >
              {t('productDetailNavBar.navDeals', {}, { defaultValue: 'Deals' })}
            </Link>
            <Link
              className={cm.cn(
                cm.fontWeight('medium'),
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).textColor('success'),
                cm.when({ dark: true, on: 'hover' }).textColor('green-400'),
                cm.transition('colors'),
              )}
              data-mol-id="nav-new-arrivals"
              to="/search?q=new"
            >
              {t('productDetailNavBar.navNewArrivals', {}, { defaultValue: 'New Arrivals' })}
            </Link>
            <Link
              className={cm.cn(
                cm.fontWeight('medium'),
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).textColor('success'),
                cm.when({ dark: true, on: 'hover' }).textColor('green-400'),
                cm.transition('colors'),
              )}
              data-mol-id="nav-collections"
              to="/search?q=all"
            >
              {t('productDetailNavBar.navCollections', {}, { defaultValue: 'Collections' })}
            </Link>
          </nav>
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center' }),
            cm.flex1,
            cm.maxW('md'),
            cm.sp('mx', 8),
            cm.gap(4),
          )}
        >
          <div className={cm.cn(cm.w('full'), cm.position('relative'))}>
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
                cm.w('full'),
                cm.sp('py', 2),
                cm.sp('pr', 4),
                cm.textSize('sm'),
                cm.roundedFull,
                cm.sp('pl', 10),
                cm.bgColor('surface-secondary'),
                cm.borderStyle('none'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('green-500'),
              )}
              data-mol-id="search-input"
              placeholder={t(
                'productDetailNavBar.searchPlaceholder',
                {},
                { defaultValue: 'Search products...' },
              )}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={handleSearchKeyDown}
            />
          </div>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(5))}>
          <Link
            className={cm.cn(
              cm.position('relative'),
              cm.sp('p', 2),
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).textColor('success'),
              cm.transition('colors'),
            )}
            data-mol-id="wishlist-btn"
            to="/wishlist"
          >
            <span className={cm.cn('material-symbols-outlined')}>favorite</span>
          </Link>
          <Link
            className={cm.cn(
              cm.position('relative'),
              cm.sp('p', 2),
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).textColor('success'),
              cm.transition('colors'),
            )}
            data-mol-id="cart-btn"
            to="/cart"
          >
            <span className={cm.cn('material-symbols-outlined')}>shopping_cart</span>
          </Link>
          <Link
            className={cm.cn(
              cm.w(8),
              cm.h(8),
              cm.roundedFull,
              cm.overflow('hidden'),
              cm.borderWidth(),
              cm.borderColor('border'),
            )}
            data-mol-id="user-profile"
            to="/settings"
          >
            <img
              className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
              alt={t('productDetailNavBar.profileAvatarAlt', {}, { defaultValue: 'Your profile' })}
              src={avatarUrl(user?.name || user?.email)}
            />
          </Link>
        </div>
      </div>
    </header>
  )
}
export default ProductDetailNavBar
export { ProductDetailNavBar }
