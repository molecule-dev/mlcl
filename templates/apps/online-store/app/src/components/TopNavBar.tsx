import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

function TopNavBar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <header
      className={cm.cn(
        cm.w('full'),
        cm.bgColor('surface'),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('border'),
        cm.shadow('sm'),
        cm.position('fixed'),
        cm.offset('top', 0),
        cm.zIndex(50),
        cm.antialiased,
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 6),
          cm.h(16),
          cm.mxAuto,
          cm.maxW({ px: 1280 }),
        )}
      >
        <Link
          className={cm.cn(cm.textSize('2xl'), cm.fontWeight('black'), cm.textColor('foreground'))}
          data-mol-id="brand-logo"
          to="/"
        >
          {t('topNavBar.brandName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
        </Link>
        <nav
          className={cm.cn(
            cm.flex({ align: 'center', gap: 6 }),
            cm.textSize('sm'),
            cm.fontWeight('medium'),
            cm.display('hidden'),
            cm.when({ from: 'md' }).display('flex'),
            cm.fontFamily('sans'),
          )}
        >
          <Link
            className={cm.cn(
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).textColor('success'),
              cm.when({ dark: true, on: 'hover' }).textColor('green-300'),
              cm.transition('colors'),
            )}
            data-mol-id="nav-shop"
            to="/"
          >
            {t('topNavBar.shop', {}, { defaultValue: 'Shop' })}
          </Link>
          <Link
            className={cm.cn(
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).textColor('success'),
              cm.when({ dark: true, on: 'hover' }).textColor('green-300'),
              cm.transition('colors'),
            )}
            data-mol-id="nav-categories"
            to="/search?q=all"
          >
            {t('topNavBar.categories', {}, { defaultValue: 'Categories' })}
          </Link>
          <Link
            className={cm.cn(
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).textColor('success'),
              cm.when({ dark: true, on: 'hover' }).textColor('green-300'),
              cm.transition('colors'),
            )}
            data-mol-id="nav-deals"
            to="/search?q=sale"
          >
            {t('topNavBar.deals', {}, { defaultValue: 'Deals' })}
          </Link>
          <Link
            className={cm.cn(
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).textColor('success'),
              cm.when({ dark: true, on: 'hover' }).textColor('green-300'),
              cm.transition('colors'),
            )}
            data-mol-id="nav-new"
            to="/search?q=new"
          >
            {t('topNavBar.newArrivals', {}, { defaultValue: 'New Arrivals' })}
          </Link>
        </nav>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }))}>
          <Link
            className={cm.cn(
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).textColor('success'),
              cm.sp('p', 2),
              cm.transition('colors'),
            )}
            data-mol-id="nav-cart"
            to="/cart"
          >
            <span className={cm.cn('material-symbols-outlined')}>shopping_cart</span>
          </Link>
          <Link
            className={cm.cn(
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).textColor('success'),
              cm.sp('p', 2),
              cm.transition('colors'),
            )}
            data-mol-id="nav-profile"
            to="/settings"
          >
            <span className={cm.cn('material-symbols-outlined')}>account_circle</span>
          </Link>
        </div>
      </div>
    </header>
  )
}

export default TopNavBar
export { TopNavBar }
