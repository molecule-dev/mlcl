import type { ReactNode } from 'react'

import { AppHeader } from '@molecule/app-header-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, LOGO_SIZE } from '../branding.js'
import { ThemeToggle } from './ThemeToggle.js'
import { UserMenu } from './UserMenu.js'

interface HeaderProps {
  /**
   * Extra actions rendered between the theme toggle and the user menu.
   * The layout passes its mobile hamburger here — it self-hides ≥768px
   * so it never shows on desktop.
   */
  extraActions?: ReactNode
}

export function Header({ extraActions }: HeaderProps) {
  const cm = getClassMap()
  return (
    <AppHeader
      appName={APP_NAME}
      logoSize={LOGO_SIZE}
      themeToggle={
        <div
          className={cm.cn(
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('on-surface'),
            cm.transition('colors'),
            cm.cornerRadius('lg'),
            cm.when({ on: 'hover' }).bgColor('surface-container'),
          )}
        >
          <ThemeToggle />
        </div>
      }
      extraActions={extraActions}
      userMenu={
        <div
          className={cm.cn(
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('on-surface'),
            cm.transition('colors'),
          )}
        >
          <UserMenu />
        </div>
      }
    />
  )
}
