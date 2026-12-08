// Phase 1 baseline — verbatim JSX of design-ai-chatbot-builder-integrations.html
// Do not hand-edit; Phase 2 will extract sections one at a time.
import { useState } from 'react'
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AppShell } from '../components/AppShell.js'
import IntegrationsAnalyticsSection from '../components/IntegrationsAnalyticsSection.js'
import IntegrationsCategoryFilters from '../components/IntegrationsCategoryFilters.js'
import IntegrationsCRMSection from '../components/IntegrationsCrmSection.js'
import IntegrationsCustomSection from '../components/IntegrationsCustomSection.js'
import IntegrationsMessagingSection from '../components/IntegrationsMessagingSection.js'
import IntegrationsPageHeader from '../components/IntegrationsPageHeader.js'
import UserMenu from '../components/UserMenu.js'

type Category = 'all' | 'messaging' | 'crm' | 'analytics' | 'developer'

function Integrations() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [activeCategory, setActiveCategory] = useState<Category>('all')
  const [search, setSearch] = useState('')
  // The former IntegrationsTopBar, folded into the shared shell's top bar:
  // docs/support/API links + the Deploy Bot CTA beside the user menu.
  const shellActions = (
    <>
      <div
        className={cm.cn(
          cm.textSize('sm'),
          cm.fontWeight('medium'),
          cm.display('hidden'),
          cm.when({ from: 'lg' }).display('flex'),
          cm.alignItems('center'),
          cm.gap(6),
        )}
      >
        <Link
          className={cm.cn(
            cm.textColor('foreground-secondary'),
            cm.when({ on: 'hover' }).textColor('primary'),
            cm.transition('colors'),
          )}
          to="/help"
        >
          {t('integrationsTopBar.documentation', {}, { defaultValue: 'Documentation' })}
        </Link>
        <Link
          className={cm.cn(
            cm.textColor('foreground-secondary'),
            cm.when({ on: 'hover' }).textColor('primary'),
            cm.transition('colors'),
          )}
          to="/settings"
        >
          {t('integrationsTopBar.support', {}, { defaultValue: 'Support' })}
        </Link>
        <Link
          className={cm.cn(
            cm.textColor('foreground-secondary'),
            cm.when({ on: 'hover' }).textColor('primary'),
            cm.transition('colors'),
          )}
          to="/help#api"
        >
          {t('integrationsTopBar.api', {}, { defaultValue: 'API' })}
        </Link>
      </div>
      <div className={cm.cn(cm.w('px'), cm.h(6), cm.bgColor('outline-variant', 30))}></div>
      <Link
        className={cm.cn(
          'ai-gradient-bg',
          cm.textColor('white'),
          cm.sp('px', 5),
          cm.sp('py', 2),
          cm.cornerRadius('full'),
          cm.textSize('sm'),
          cm.fontWeight('bold'),
          cm.shadow('lg'),
          cm.shadowColor('primary', 20),
          cm.when({ on: 'hover' }).scale(105),
          cm.when({ on: 'active' }).scale(95),
          cm.transition('all'),
        )}
        to="/bots"
      >
        {t('integrationsTopBar.deployBot', {}, { defaultValue: 'Deploy Bot' })}
      </Link>
      <UserMenu />
    </>
  )

  return (
    <AppShell
      className={cm.cn(
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.when({ part: 'selection' }).bgColor('primary-fixed'),
        cm.when({ part: 'selection' }).textColor('on-primary-fixed'),
      )}
      leading={
        <h1
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('bold'),
            cm.textColor('on-surface'),
            cm.fontFamily('headline'),
          )}
        >
          {t('nav.integrations', {}, { defaultValue: 'Integrations' })}
        </h1>
      }
      actions={shellActions}
    >
      {/* Main Content Canvas */}
      <main className={cm.cn(cm.sp('p', 4), cm.when({ from: 'md' }).sp('p', 8))}>
        <div className={cm.stack(8)}>
          {/* Header & Search Section */}
          <IntegrationsPageHeader search={search} onSearchChange={setSearch} />
          {/* Category Filters */}
          <IntegrationsCategoryFilters
            activeCategory={activeCategory}
            onCategoryChange={setActiveCategory}
          />
          {/* Messaging Section */}
          {(activeCategory === 'all' || activeCategory === 'messaging') && (
            <IntegrationsMessagingSection />
          )}
          {/* CRM Section */}
          {(activeCategory === 'all' || activeCategory === 'crm') && <IntegrationsCRMSection />}
          {/* Analytics Section */}
          {(activeCategory === 'all' || activeCategory === 'analytics') && (
            <IntegrationsAnalyticsSection />
          )}
          {/* Custom / Dev Tools Section */}
          {(activeCategory === 'all' || activeCategory === 'developer') && (
            <IntegrationsCustomSection />
          )}
        </div>
      </main>
      {/* Contextual "Help" Floating Action suppressed as per shell rules for focus */}
      {/* Decorative Ambient Glow */}
      <div
        className={cm.cn(
          cm.roundedFull,
          cm.position('fixed'),
          cm.offset('top', 0),
          cm.offset('right', 0),
          cm.zIndex(-10),
          cm.w({ px: 500 }),
          cm.h({ px: 500 }),
          cm.bgColor('primary', 5),
          cm.blur({ px: 120 }),
          cm.pointerEvents('none'),
        )}
      ></div>
      <div
        className={cm.cn(
          cm.w({ px: 400 }),
          cm.h({ px: 400 }),
          cm.roundedFull,
          cm.position('fixed'),
          cm.offset('bottom', 0),
          cm.offset('left', 64),
          cm.zIndex(-10),
          cm.bgColor('tertiary', 5),
          cm.blur({ px: 100 }),
          cm.pointerEvents('none'),
        )}
      ></div>
    </AppShell>
  )
}

export default Integrations
export { Integrations, Integrations as IntegrationsPage }
