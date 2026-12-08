import React, { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router'

import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { avatarUrl } from '../utils/avatar.js'

function WishlistTopNavBar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user } = useAuth() as { user?: { name?: string; email?: string } }
  const navigate = useNavigate()
  const [search, setSearch] = useState('')

  const handleSearchKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && search.trim())
      navigate(`/search?q=${encodeURIComponent(search.trim())}`)
  }

  return (
    <header
      className={cm.cn(
        cm.w('full'),
        cm.position('fixed'),
        cm.offset('top', 0),
        cm.zIndex(50),
        cm.bgColor('surface'),
        cm.shadow('sm'),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('border'),
      )}
      data-mol-id="wishlist-nav-shell-01"
    >
      <nav
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 6),
          cm.h(16),
          cm.textSize('sm'),
          cm.fontWeight('medium'),
          cm.mxAuto,
          cm.maxW({ px: 1280 }),
          cm.fontFamily('sans'),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 8 }))}>
          <Link
            className={cm.cn(cm.textSize('2xl'), cm.fontWeight('black'), cm.textColor('success'))}
            data-mol-id="brand-logo-01"
            to="/"
          >
            {t(
              'wishlistTopNavBar.brandName',
              { appName: APP_NAME },
              { defaultValue: '{{appName}}' },
            )}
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
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).textColor('success'),
                cm.transition('colors'),
              )}
              to="/"
            >
              {t('wishlistTopNavBar.navShop', {}, { defaultValue: 'Shop' })}
            </Link>
            <Link
              className={cm.cn(
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).textColor('success'),
                cm.transition('colors'),
              )}
              to="/search"
            >
              {t('wishlistTopNavBar.navCategories', {}, { defaultValue: 'Categories' })}
            </Link>
            <Link
              className={cm.cn(
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).textColor('success'),
                cm.transition('colors'),
              )}
              to="/search"
            >
              {t('wishlistTopNavBar.navDeals', {}, { defaultValue: 'Deals' })}
            </Link>
            <Link
              className={cm.cn(
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).textColor('success'),
                cm.transition('colors'),
              )}
              to="/search"
            >
              {t('wishlistTopNavBar.navNewArrivals', {}, { defaultValue: 'New Arrivals' })}
            </Link>
            <NavLink
              className={({ isActive }) =>
                cm.cn(
                  cm.transition('colors'),
                  cm.borderWidth(2, 'bottom'),
                  cm.sp('pb', 0.5),
                  isActive
                    ? cm.cn(
                        cm.textColor('success'),
                        cm.borderColor('green-600'),
                        cm.fontWeight('semibold'),
                      )
                    : cm.cn(
                        cm.textColor('foreground-secondary'),
                        cm.borderColor('transparent'),
                        cm.when({ on: 'hover' }).textColor('success'),
                      ),
                )
              }
              to="/wishlist"
            >
              {t('wishlistTopNavBar.navWishlist', {}, { defaultValue: 'Wishlist' })}
            </NavLink>
          </div>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }))}>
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
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('green-600'),
                cm.borderStyle('none'),
              )}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={handleSearchKey}
              placeholder={t(
                'wishlistTopNavBar.searchPlaceholder',
                {},
                { defaultValue: 'Search curated goods...' },
              )}
              type="text"
              value={search}
            />
          </div>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }))}>
            <Link
              className={cm.cn(
                cm.sp('p', 2),
                cm.position('relative'),
                cm.scale(95),
                cm.when({ on: 'active' }).scale(100),
                cm.transition('transform'),
              )}
              to="/wishlist"
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textColor('success'))}
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                favorite
              </span>
            </Link>
            <Link
              className={cm.cn(
                cm.sp('p', 2),
                cm.position('relative'),
                cm.scale(95),
                cm.when({ on: 'active' }).scale(100),
                cm.transition('transform'),
              )}
              to="/cart"
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textColor('foreground-secondary'))}>
                shopping_cart
              </span>
              <span
                className={cm.cn(
                  cm.roundedFull,
                  cm.fontWeight('bold'),
                  cm.position('absolute'),
                  cm.offset('top', -2),
                  cm.offset('right', -2),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.textSize({ px: 10 }),
                  cm.sp('px', 1.5),
                  cm.sp('py', 0.5),
                )}
              >
                {t('wishlistTopNavBar.cartCount', { count: 3 }, { defaultValue: '{{count}}' })}
              </span>
            </Link>
            <button
              type="button"
              aria-label={t('nav.accountMenu', {}, { defaultValue: 'Account menu' })}
              onClick={() => navigate('/settings')}
              className={cm.cn(
                cm.roundedFull,
                cm.scale(95),
                cm.when({ on: 'active' }).scale(100),
                cm.transition('transform'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('green-600'),
              )}
            >
              <img
                alt={t('wishlistTopNavBar.userAvatarAlt', {}, { defaultValue: 'User Avatar' })}
                className={cm.cn(cm.w(8), cm.h(8), cm.roundedFull, cm.objectFit('cover'))}
                src={avatarUrl(user?.name || user?.email)}
              />
            </button>
          </div>
        </div>
      </nav>
    </header>
  )
}

export default WishlistTopNavBar
export { WishlistTopNavBar }
