import { AppHeader } from '@molecule/app-header-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, LOGO_SIZE } from '../branding.js'
import { ThemeToggle } from './ThemeToggle.js'
import { UserMenu } from './UserMenu.js'

export function Header() {
  const cm = getClassMap()
  return (
    <AppHeader
      appName={APP_NAME}
      logoSize={LOGO_SIZE}
      themeToggle={<ThemeToggle />}
      // Nudge the shared UserMenu trigger to a 36px+ tap target (fleet QA:
      // the bare trigger is ~24px — under the 40px mobile target floor).
      userMenu={
        <span
          className={cm.cn(
            cm.display('inline-flex'),
            cm.when({ descendants: 'button' }).minH({ px: 36 }),
            cm.when({ descendants: 'button' }).minW({ px: 36 }),
          )}
        >
          <UserMenu />
        </span>
      }
    />
  )
}
