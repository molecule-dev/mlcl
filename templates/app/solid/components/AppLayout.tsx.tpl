import type { RouteSectionProps } from '@solidjs/router'

import { AppShellLayout } from '@molecule/app-shell-layout-solid'
import { useTranslation } from '@molecule/app-solid'

{{#feature footer}}
import { Footer } from './Footer.js'
{{/feature}}
import { Header } from './Header.js'

/**
 * This component is used as a nested Route element: render the routed content where the
 * page belongs — Solid Router hands a layout route its nested pages as `props.children`.
 */
export function AppLayout(props: RouteSectionProps) {
  const { t } = useTranslation()
{{#feature footer}}
  return (
    <>
      <a href="#main-content" class="mol-skip-link">
        {t('common.skipToContent', undefined, { defaultValue: 'Skip to content' })}
      </a>
      <AppShellLayout header={<Header />} footer={<Footer />}>
        <div id="main-content" tabIndex={-1}>
          {props.children}
        </div>
      </AppShellLayout>
    </>
  )
{{/feature}}
{{^feature footer}}
  return (
    <>
      <a href="#main-content" class="mol-skip-link">
        {t('common.skipToContent', undefined, { defaultValue: 'Skip to content' })}
      </a>
      <AppShellLayout header={<Header />}>
        <div id="main-content" tabIndex={-1}>
          {props.children}
        </div>
      </AppShellLayout>
    </>
  )
{{/feature}}
}
