import { Link } from 'react-router'

import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Button, SidebarUserCard, usePanelClose } from '@molecule/app-ui-react'

export function UserMenu() {
  return (
    <SidebarUserCard ariaLabelKey="userMenu.open">
      <UserMenuPanel />
    </SidebarUserCard>
  )
}

interface AccountUser {
  name?: string | null
  email?: string | null
}

function UserMenuPanel() {
  const onClose = usePanelClose()
  const cm = getClassMap()
  const { t } = useTranslation()
  const auth = useAuth<AccountUser>()
  const user = auth.user

  return (
    <div className={cm.cn(cm.sp('p', 5), cm.spaceBetween(4, 'vertical'), cm.w(72))}>
      <header
        className={cm.cn(
          cm.sp('pb', 4),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant'),
        )}
      >
        <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
          {user?.name ?? t('userMenu.guestName', {}, { defaultValue: 'Trader' })}
        </p>
        {user?.email ? (
          <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {user.email}
          </p>
        ) : null}
      </header>
      <nav
        className={cm.cn(cm.spaceBetween(1, 'vertical'))}
        aria-label={t('nav.accountMenu', {}, { defaultValue: 'Account menu' })}
      >
        <Link
          to="/settings"
          onClick={onClose}
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.display('block'),
            cm.cornerRadius('md'),
            cm.when({ on: 'hover' }).bgColor('surface-container'),
          )}
        >
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </Link>
        <Link
          to="/alerts"
          onClick={onClose}
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.display('block'),
            cm.cornerRadius('md'),
            cm.when({ on: 'hover' }).bgColor('surface-container'),
          )}
        >
          {t('nav.alerts', {}, { defaultValue: 'Alerts' })}
        </Link>
        <Link
          to="/pricing"
          onClick={onClose}
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.display('block'),
            cm.cornerRadius('md'),
            cm.when({ on: 'hover' }).bgColor('surface-container'),
          )}
        >
          {t('nav.pricing', {}, { defaultValue: 'Pricing & plans' })}
        </Link>
        <Link
          to="/about"
          onClick={onClose}
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.display('block'),
            cm.cornerRadius('md'),
            cm.when({ on: 'hover' }).bgColor('surface-container'),
          )}
        >
          {t('nav.about', {}, { defaultValue: 'About' })}
        </Link>
      </nav>
      <Button
        variant="outline"
        size="sm"
        onClick={async () => {
          await auth.logout()
          onClose()
        }}
      >
        {t('settings.logOut', {}, { defaultValue: 'Sign out' })}
      </Button>
    </div>
  )
}
