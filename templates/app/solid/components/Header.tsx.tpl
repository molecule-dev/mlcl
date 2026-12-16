import { AppHeader } from '@molecule/app-header-solid'

import { APP_NAME, LOGO_SIZE } from '../branding.js'
{{#feature auth}}
import { UserMenu } from './UserMenu.js'
{{/feature}}

export function Header() {
{{#feature auth}}
  return <AppHeader appName={APP_NAME} logoSize={LOGO_SIZE} userMenu={<UserMenu />} />
{{/feature}}
{{^feature auth}}
  return <AppHeader appName={APP_NAME} logoSize={LOGO_SIZE} />
{{/feature}}
}
