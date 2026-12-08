import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { SafeLink } from './SafeLink.js'

interface AccountUser {
  name?: string | null
  email?: string | null
}

export function UserMenu() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const auth = useAuth<AccountUser>()
  const user = auth.user

  return (
    <div data-mol-id="user-menu" className={cm.cn(cm.sp('p', 2), cm.spaceBetween(2, 'vertical'))}>
      <div className={cm.cn(cm.sp('px', 3), cm.sp('py', 2), cm.textSize('sm'))}>
        <span className={cm.cn(cm.fontWeight('semibold'), cm.display('block'), cm.textTruncate)}>
          {user?.name ??
            user?.email ??
            t('userMenu.guestName', {}, { defaultValue: 'Account holder' })}
        </span>
        {user?.email ? (
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.display('block'),
              cm.textTruncate,
              cm.textColor('on-surface-variant'),
            )}
          >
            {user.email}
          </span>
        ) : null}
      </div>
      <nav
        className={cm.cn(cm.spaceBetween(1, 'vertical'))}
        aria-label={t('nav.accountMenu', {}, { defaultValue: 'Account menu' })}
      >
        <SafeLink
          to="/notifications"
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.display('block'),
            cm.cornerRadius('md'),
            cm.when({ on: 'hover' }).bgColor('surface-container'),
          )}
        >
          {t('settings.notifications', {}, { defaultValue: 'Notifications' })}
        </SafeLink>
        <button
          type="button"
          onClick={() => {
            void auth.logout()
          }}
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.display('block'),
            cm.w('full'),
            cm.textAlign('left'),
            cm.cornerRadius('md'),
            cm.when({ on: 'hover' }).bgColor('surface-container'),
            cm.textColor('error'),
          )}
        >
          {t('settings.logOut', {}, { defaultValue: 'Sign out' })}
        </button>
      </nav>
    </div>
  )
}
