import { Link } from 'react-router'

import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { avatarUrl } from '../utils/avatar.js'

function OrdersNavBar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user } = useAuth() as { user?: { name?: string; email?: string } }
  return (
    <nav
      className={cm.cn(
        cm.surface,
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('border'),
        cm.shadow('sm'),
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.zIndex(50),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ justify: 'between', align: 'center' }),
          cm.sp('px', 4),
          cm.h(16),
          cm.w('full'),
          cm.maxW('[1280px]'),
          cm.mxAuto,
          cm.when({ from: 'md' }).sp('px', 8),
          cm.fontFamily('sans'),
          cm.antialiased,
        )}
      >
        <Link
          to="/"
          className={cm.cn(cm.textSize('2xl'), cm.fontWeight('black'), cm.textColor('success'))}
        >
          {t('ordersNavBar.brand', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
        </Link>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 8 }),
            cm.display('hidden'),
            cm.when({ from: 'md' }).display('flex'),
          )}
        >
          <Link
            className={cm.cn(
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).textColor('success'),
              cm.when({ dark: true, on: 'hover' }).textColor('green-400'),
              cm.transition('colors'),
            )}
            to="/"
          >
            {t('ordersNavBar.shop', {}, { defaultValue: 'Shop' })}
          </Link>
          <Link
            className={cm.cn(
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).textColor('success'),
              cm.when({ dark: true, on: 'hover' }).textColor('green-400'),
              cm.transition('colors'),
            )}
            to="/search?q=all"
          >
            {t('ordersNavBar.categories', {}, { defaultValue: 'Categories' })}
          </Link>
          <Link
            className={cm.cn(
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).textColor('success'),
              cm.when({ dark: true, on: 'hover' }).textColor('green-400'),
              cm.transition('colors'),
            )}
            to="/search?q=sale"
          >
            {t('ordersNavBar.deals', {}, { defaultValue: 'Deals' })}
          </Link>
          <Link
            className={cm.cn(
              cm.textColor('success'),
              cm.fontWeight('bold'),
              cm.borderWidth(2, 'bottom'),
              cm.borderColor('green-600'),
              cm.sp('pb', 1),
            )}
            to="/orders"
          >
            {t('ordersNavBar.orders', {}, { defaultValue: 'Orders' })}
          </Link>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }))}>
          <Link
            className={cm.cn(
              cm.sp('p', 2),
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).bgColor('surface-secondary'),
              cm.cornerRadius('full'),
              cm.transition('all'),
              cm.duration(200),
              cm.when({ on: 'active' }).opacity(80),
            )}
            to="/cart"
          >
            <span className={cm.cn('material-symbols-outlined')}>shopping_cart</span>
          </Link>
          <Link to="/settings">
            <img
              alt={t('ordersNavBar.profileAlt', {}, { defaultValue: 'User profile' })}
              className={cm.cn(
                cm.w(8),
                cm.h(8),
                cm.roundedFull,
                cm.borderWidth(),
                cm.borderColor('border'),
              )}
              src={avatarUrl(user?.name || user?.email)}
            />
          </Link>
        </div>
      </div>
    </nav>
  )
}

export default OrdersNavBar
export { OrdersNavBar }
