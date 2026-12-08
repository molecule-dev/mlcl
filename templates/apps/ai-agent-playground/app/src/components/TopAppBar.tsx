// Neuron's top-bar action cluster — search popover, theme toggle,
// notifications, user menu, and the page CTA ("New Agent"). Formerly its own
// fixed-position header; now rendered INSIDE the shared shell's TopBar
// `actions` slot (NeuronLayout), so the shell owns the header landmark.
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { ThemeToggle } from './ThemeToggle.js'
import { UserMenu } from './UserMenu.js'

interface TopBarActionsProps {
  ctaLabel?: string
  ctaTo?: string
  onCta?: () => void
}

interface SearchTarget {
  labelKey: string
  defaultLabel: string
  to: string
}

const SEARCH_TARGETS: SearchTarget[] = [
  { labelKey: 'topAppBar.searchTo.dashboard', defaultLabel: 'Dashboard', to: '/dashboard' },
  { labelKey: 'topAppBar.searchTo.agents', defaultLabel: 'Agents', to: '/agents' },
  { labelKey: 'topAppBar.searchTo.tools', defaultLabel: 'Tools', to: '/tools' },
  { labelKey: 'topAppBar.searchTo.runs', defaultLabel: 'Run history', to: '/runs' },
  { labelKey: 'topAppBar.searchTo.datasets', defaultLabel: 'Datasets', to: '/datasets' },
  {
    labelKey: 'topAppBar.searchTo.knowledgeBases',
    defaultLabel: 'Knowledge bases',
    to: '/knowledge-bases',
  },
  { labelKey: 'topAppBar.searchTo.models', defaultLabel: 'Models', to: '/models' },
  { labelKey: 'topAppBar.searchTo.settings', defaultLabel: 'Settings', to: '/settings' },
  { labelKey: 'topAppBar.searchTo.profile', defaultLabel: 'Profile', to: '/profile' },
]

export function TopBarActions({ ctaLabel, ctaTo, onCta }: TopBarActionsProps) {
  const cm = getClassMap()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [searchOpen, setSearchOpen] = useState(false)

  function handleCta() {
    if (onCta) onCta()
    else if (ctaTo) navigate(ctaTo)
  }

  return (
    <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
      <div className={cm.position('relative')}>
        <button
          aria-expanded={searchOpen}
          aria-label={t('common.search', {}, { defaultValue: 'Search' })}
          className={cm.cn(
            cm.textColor('foreground-tertiary'),
            cm.when({ on: 'hover' }).bgColor('surface', 10),
            cm.transition('all'),
            cm.h(9),
            cm.w(9),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.cornerRadius('default'),
          )}
          data-mol-id="top-app-bar-search-toggle"
          onClick={() => setSearchOpen((open) => !open)}
          type="button"
        >
          <span
            className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}
            aria-hidden="true"
          >
            search
          </span>
        </button>
        {searchOpen && (
          <ul
            className={cm.cn(
              cm.sp('py', 2),
              cm.position('absolute'),
              cm.offset('right', 0),
              cm.offset('top', 9),
              cm.zIndex(50),
              cm.minW({ px: 220 }),
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 20),
              cm.bgColor('surface-container-high'),
              cm.shadow('xl'),
            )}
            data-mol-id="top-app-bar-search-popover"
          >
            {SEARCH_TARGETS.map((target) => (
              <li key={target.to}>
                <Link
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.display('block'),
                    cm.fontFamily('headline'),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-highest'),
                  )}
                  onClick={() => setSearchOpen(false)}
                  to={target.to}
                >
                  {t(target.labelKey, {}, { defaultValue: target.defaultLabel })}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      {/* Styled hosts for the shared controls — bare, they read as
          unstyled browser widgets bolted onto the styled bar. */}
      <div
        className={cm.cn(
          cm.textColor('foreground-tertiary'),
          cm.cornerRadius('default'),
          cm.transition('colors'),
          cm.when({ on: 'hover' }).bgColor('surface', 10),
        )}
      >
        <ThemeToggle />
      </div>
      <button
        aria-label={t('settings.notifications', {}, { defaultValue: 'Notifications' })}
        className={cm.cn(
          cm.textColor('foreground-tertiary'),
          cm.when({ on: 'hover' }).bgColor('surface', 10),
          cm.transition('all'),
          cm.h(9),
          cm.w(9),
          cm.display('inline-flex'),
          cm.alignItems('center'),
          cm.justifyContent('center'),
          cm.cornerRadius('default'),
        )}
        onClick={() => navigate('/notifications')}
        type="button"
      >
        <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')} aria-hidden="true">
          notifications
        </span>
      </button>
      <div
        className={cm.cn(
          cm.textColor('foreground-tertiary'),
          cm.cornerRadius('default'),
          cm.transition('colors'),
          cm.when({ on: 'hover' }).bgColor('surface', 10),
        )}
      >
        <UserMenu />
      </div>
      {ctaLabel && (
        <button
          disabled={!ctaTo}
          className={cm.cn(
            cm.sp('px', 3),
            cm.fontWeight('medium'),
            cm.textSize('xs'),
            'btn-primary-gradient',
            cm.h(9),
            cm.cornerRadius('default'),
            cm.textColor('on-primary-fixed'),
            cm.fontFamily('mono'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wider'),
          )}
          data-mol-id="top-bar-cta"
          onClick={handleCta}
          type="button"
        >
          {ctaLabel}
        </button>
      )}
    </div>
  )
}

export default TopBarActions
