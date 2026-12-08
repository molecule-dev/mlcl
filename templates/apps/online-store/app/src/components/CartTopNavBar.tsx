import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

function CartTopNavBar({ cartCount = 0 }: { cartCount?: number }) {
  const cm = getClassMap()
  const { t } = useTranslation()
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
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.mxAuto,
          cm.sp('px', 6),
          cm.h(16),
          cm.maxW('[1280px]'),
        )}
      >
        <Link
          className={cm.cn(
            cm.textSize('2xl'),
            cm.fontWeight('black'),
            cm.textColor('primary'),
            cm.letterSpacing('tight'),
          )}
          to="/"
        >
          {t('cartTopNavBar.brandName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
        </Link>
        <nav
          className={cm.cn(
            cm.flex({ align: 'center' }),
            cm.display('hidden'),
            cm.when({ from: 'md' }).display('flex'),
            cm.gap(6),
          )}
        >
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
            {t('cartTopNavBar.shop', {}, { defaultValue: 'Shop' })}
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
            {t('cartTopNavBar.categories', {}, { defaultValue: 'Categories' })}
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
            {t('cartTopNavBar.deals', {}, { defaultValue: 'Deals' })}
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
            {t('cartTopNavBar.newArrivals', {}, { defaultValue: 'New Arrivals' })}
          </Link>
        </nav>
        <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(4))}>
          <Link
            to="/wishlist"
            aria-label={t('cartTopNavBar.favoritesLabel', {}, { defaultValue: 'Favorites' })}
            className={cm.cn(
              cm.sp('p', 2),
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).textColor('success'),
              cm.transition('all'),
              cm.when({ on: 'active' }).opacity(80),
            )}
            data-mol-id="nav-favorite"
          >
            <span className={cm.cn('material-symbols-outlined')}>favorite</span>
          </Link>
          <Link
            to="/cart"
            aria-label={t('cartTopNavBar.cartLabel', {}, { defaultValue: 'Cart' })}
            className={cm.cn(
              cm.flex({ align: 'center' }),
              cm.sp('p', 2),
              cm.textColor('success'),
              cm.borderWidth(2, 'bottom'),
              cm.borderColor('green-600'),
              cm.transition('all'),
              cm.when({ on: 'active' }).opacity(80),
              cm.gap(2),
            )}
            data-mol-id="nav-cart"
          >
            <span className={cm.cn('material-symbols-outlined')}>shopping_cart</span>
            {cartCount > 0 && (
              <span
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('bold'),
                  cm.roundedFull,
                  cm.h(5),
                  cm.w(5),
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                )}
              >
                {cartCount}
              </span>
            )}
          </Link>
        </div>
      </div>
    </header>
  )
}

export default CartTopNavBar
export { CartTopNavBar }
