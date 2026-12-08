import { Link, useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ResponsiveAppShell } from '@molecule/app-ui-react'

import { UserMenu } from './UserMenu.js'

/**
 * Knowledge-base top bar — the shared `ResponsiveAppShell.TopBar` (the
 * mobile menu trigger is the shell's). Title + Articles tab are the brand
 * slot; notifications/user/create the actions slot.
 */
function KnowledgeTopNavBar() {
  const cm = getClassMap()
  const navigate = useNavigate()
  const { t } = useTranslation()
  return (
    <ResponsiveAppShell.TopBar
      className={cm.cn(
        cm.w('full'),
        cm.h(16),
        cm.sp('px', 4),
        cm.when({ from: 'md' }).sp('px', 8),
        cm.bgColor('surface', 80),
        cm.backdropBlur('xl'),
        cm.shadow('sm'),
        cm.when({ dark: true }).shadow('none'),
      )}
      dataMolId="top-nav-1"
      brand={
        <div
          className={cm.cn(
            cm.flex({ align: 'center' }),
            cm.gap(3),
            cm.when({ from: 'md' }).gap(8),
            cm.minW(0),
          )}
          data-mol-id="top-nav-left"
        >
          <span
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('semibold'),
              cm.textColor('foreground'),
              cm.textTruncate,
            )}
            data-mol-id="top-nav-title"
          >
            {t('knowledgeTopNavBar.title', {}, { defaultValue: 'Knowledge Base' })}
          </span>
          {/*
           * The original design had `/knowledge-base/categories` and
           * `/knowledge-base/drafts` tabs — both of which routed nowhere in
           * the actual SPA, so clicking them would fall through to the
           * catch-all redirect. Until those views actually exist, ship a
           * single Articles tab so every clickable affordance navigates to
           * something real.
           */}
          <nav
            className={cm.cn(
              cm.flex({ align: 'center', gap: 6 }),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('flex'),
            )}
            data-mol-id="top-nav-links"
          >
            <Link
              className={cm.cn(
                cm.sp('pb', 5),
                cm.textColor('sky-600'),
                cm.when({ dark: true }).textColor('sky-400'),
                cm.borderWidth(2, 'bottom'),
                cm.borderColor('sky-600'),
                cm.when({ dark: true }).borderColor('sky-400'),
              )}
              data-mol-id="top-link-articles"
              to="/knowledge-base"
            >
              {t('knowledgeTopNavBar.articles', {}, { defaultValue: 'Articles' })}
            </Link>
          </nav>
        </div>
      }
      actions={
        <div
          className={cm.cn(cm.flex({ align: 'center', gap: 4 }), cm.position('relative'))}
          data-mol-id="top-nav-right"
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
            <button
              className={cm.cn(
                cm.sp('p', 2),
                cm.roundedFull,
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).bgColor('surface-secondary'),
                cm.transition('colors'),
              )}
              data-mol-id="icon-notif"
              onClick={() => navigate('/notifications')}
              aria-label={t('settings.notifications', {}, { defaultValue: 'Notifications' })}
            >
              <span className={cm.cn('material-symbols-outlined')} data-icon="notifications">
                notifications
              </span>
            </button>
            <UserMenu />
          </div>
          <button
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-container'),
              cm.textColor('on-primary'),
              cm.cornerRadius('xl'),
              cm.shadow('md'),
              cm.when({ on: 'hover' }).shadow('lg'),
              cm.transition('all'),
              cm.when({ on: 'active' }).scale(95),
            )}
            data-mol-id="cta-create-top"
            onClick={() => navigate('/knowledge-base/new')}
          >
            {t('knowledgeTopNavBar.createArticle', {}, { defaultValue: 'Create Article' })}
          </button>
        </div>
      }
    />
  )
}

export default KnowledgeTopNavBar
export { KnowledgeTopNavBar }
