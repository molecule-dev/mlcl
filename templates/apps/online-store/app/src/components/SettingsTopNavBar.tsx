import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { avatarUrl } from '../utils/avatar.js'

function SettingsTopNavBar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user } = useAuth() as { user?: { name?: string } }
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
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
          cm.maxW('[1280px]'),
          cm.mxAuto,
          cm.sp('px', 6),
          cm.h(16),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(8))}>
          <Link
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('black'),
              cm.textColor('foreground'),
              cm.letterSpacing('tight'),
            )}
            data-mol-id="nav-logo"
            to="/"
          >
            {t('settingsTopNavBar.brand', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
          </Link>
          <nav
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
                cm.fontFamily('sans'),
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).textColor('success'),
                cm.when({ dark: true, on: 'hover' }).textColor('green-400'),
                cm.transition('colors'),
              )}
              data-mol-id="nav-link-shop"
              to="/"
            >
              {t('settingsTopNavBar.shop', {}, { defaultValue: 'Shop' })}
            </Link>
            <Link
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.fontFamily('sans'),
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).textColor('success'),
                cm.when({ dark: true, on: 'hover' }).textColor('green-400'),
                cm.transition('colors'),
              )}
              data-mol-id="nav-link-categories"
              to="/search?q=all"
            >
              {t('settingsTopNavBar.categories', {}, { defaultValue: 'Categories' })}
            </Link>
            <Link
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.fontFamily('sans'),
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).textColor('success'),
                cm.when({ dark: true, on: 'hover' }).textColor('green-400'),
                cm.transition('colors'),
              )}
              data-mol-id="nav-link-deals"
              to="/search?q=sale"
            >
              {t('settingsTopNavBar.deals', {}, { defaultValue: 'Deals' })}
            </Link>
            <Link
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.fontFamily('sans'),
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).textColor('success'),
                cm.when({ dark: true, on: 'hover' }).textColor('green-400'),
                cm.transition('colors'),
              )}
              data-mol-id="nav-link-new-arrivals"
              to="/search?q=new"
            >
              {t('settingsTopNavBar.newArrivals', {}, { defaultValue: 'New Arrivals' })}
            </Link>
          </nav>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(4))}>
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.display('hidden'),
              cm.when({ from: 'sm' }).display('block'),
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
                cm.when({ on: 'focus' }).ringColor('primary'),
              )}
              data-mol-id="search-input"
              placeholder={t(
                'settingsTopNavBar.searchPlaceholder',
                {},
                { defaultValue: 'Search...' },
              )}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && search.trim()) {
                  navigate(`/search?q=${encodeURIComponent(search)}`)
                }
              }}
            />
          </div>
          <Link
            className={cm.cn(
              cm.position('relative'),
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).textColor('success'),
              cm.transition('colors'),
            )}
            data-mol-id="nav-favorite"
            to="/wishlist"
          >
            <span className={cm.cn('material-symbols-outlined')}>favorite</span>
          </Link>
          <Link
            className={cm.cn(
              cm.position('relative'),
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).textColor('success'),
              cm.transition('colors'),
            )}
            data-mol-id="nav-cart"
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
                cm.bgColor('primary'),
                cm.textColor('white'),
                cm.textSize({ px: 10 }),
              )}
            >
              {t('settingsTopNavBar.cartCount', { count: 3 }, { defaultValue: '{{count}}' })}
            </span>
          </Link>
          <button
            type="button"
            className={cm.cn(
              cm.h(8),
              cm.w(8),
              cm.roundedFull,
              cm.cursorPointer,
              cm.bgColor('border'),
              cm.overflow('hidden'),
              cm.borderWidth(),
              cm.borderColor('primary', undefined, 20),
            )}
            data-mol-id="nav-profile-avatar"
            onClick={() => navigate('/settings')}
          >
            <img
              alt={t(
                'settingsTopNavBar.profileImageAlt',
                { name: user?.name ?? 'Profile' },
                { defaultValue: '{{name}}' },
              )}
              className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
              src={avatarUrl(user?.name)}
            />
          </button>
        </div>
      </div>
    </header>
  )
}

export default SettingsTopNavBar
export { SettingsTopNavBar }
