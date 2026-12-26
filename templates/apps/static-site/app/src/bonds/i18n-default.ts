/**
 * Default i18n bond setup
 *
 * Uses setupI18nDefault from @molecule/app-i18n-default. English comes from the app's own
 * locales/en/ui.ts; every other language loads when the app switches to it, from the app's
 * locales/<code>/ui.ts and from each companion locale bond the app installs, listed below.
 * `mlcl add <package> --inject` (or `mlcl inject`) rewrites this file with the new list.
 * Swap to a different i18n provider by replacing this bond.
 */

import { setupI18nDefault as setupI18nProvider } from '@molecule/app-i18n-default'
import { loadLocaleModule as footerLocales } from '@molecule/app-locales-footer/loader.js'
import { loadLocaleModule as i18nLocales } from '@molecule/app-locales-i18n/loader.js'
import { loadLocaleModule as iconsLocales } from '@molecule/app-locales-icons/loader.js'
import { loadLocaleModule as reactLocales } from '@molecule/app-locales-react/loader.js'
import { loadLocaleModule as routingLocales } from '@molecule/app-locales-routing/loader.js'
import { loadLocaleModule as storageLocales } from '@molecule/app-locales-storage/loader.js'
import { loadLocaleModule as uiLocales } from '@molecule/app-locales-ui/loader.js'

import { ui as en } from '../locales/en/ui.js'

// A language is offered when its locales/<code>/ui.ts exists. English is imported statically above
// so exclude it from the lazy glob to avoid an ineffective-dynamic-import warning at build time.
const localeFiles = import.meta.glob<{ ui: Record<string, string> }>([
  '../locales/*/ui.ts',
  '!../locales/en/ui.ts',
])

/** `../locales/it/ui.ts` → `it`. */
const localeCode = (file: string): string => file.replace('../locales/', '').replace('/ui.ts', '')

const lazyLoadUi = async (code: string): Promise<Record<string, string>> => {
  const load = localeFiles[`../locales/${code}/ui.ts`]
  return load ? (await load()).ui : {}
}

export const i18nProvider = setupI18nProvider({
  enUi: en,
  lazyLoadUi,
  supportedLocales: ['en', ...Object.keys(localeFiles).map(localeCode)],
  packageLocaleLoaders: [
    footerLocales,
    i18nLocales,
    iconsLocales,
    reactLocales,
    routingLocales,
    storageLocales,
    uiLocales,
  ],
})

/**
 * Called from bonds/index.ts. `setupI18nProvider` above already bonded the provider, loads each
 * companion locale bond's language when the app switches to it, and persists the choice.
 */
export function setupI18nDefault(): void {
  // Nothing left to wire: see the provider above.
}
