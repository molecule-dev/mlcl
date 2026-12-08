import { useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ResponsiveAppShell } from '@molecule/app-ui-react'

/**
 * Reports top bar — the shared `ResponsiveAppShell.TopBar` (the mobile menu
 * trigger is the shell's). Title + reporting-period chip are the brand slot;
 * the notifications button the actions slot.
 */
export default function TopAppBar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  return (
    <ResponsiveAppShell.TopBar
      className={cm.cn(
        cm.w('full'),
        cm.h(16),
        cm.sp('px', 4),
        cm.when({ from: 'md' }).sp('px', 8),
        cm.bgColor('surface', 80),
        cm.backdropBlur('md'),
      )}
      brand={
        <div
          className={cm.cn(
            cm.flex({ align: 'center' }),
            cm.gap(2),
            cm.when({ from: 'md' }).gap(5),
            cm.minW(0),
          )}
        >
          <h1
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
              cm.textTruncate,
            )}
          >
            {t('topAppBar.title', {}, { defaultValue: 'Support Reports' })}
          </h1>
          <div
            className={cm.cn(
              cm.h(4),
              cm.w('px'),
              cm.bgColor('outline-variant', 30),
              cm.display('hidden'),
              cm.when({ from: 'sm' }).display('block'),
            )}
          ></div>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 3 }),
              cm.sp('px', 3),
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.sp('py', 1.5),
              cm.cornerRadius('md'),
              cm.bgColor('surface-container-low'),
              cm.textColor('on-surface-variant'),
              cm.whiteSpace('nowrap'),
            )}
            aria-label={t('topAppBar.reportingPeriod', {}, { defaultValue: 'Reporting period' })}
          >
            <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>
              calendar_today
            </span>
            <span>{t('topAppBar.last7Days', {}, { defaultValue: 'Last 30 Days' })}</span>
          </div>
        </div>
      }
      actions={
        <div className={cm.flex({ align: 'center', gap: 5 })}>
          <button
            type="button"
            aria-label={t('settings.notifications', {}, { defaultValue: 'Notifications' })}
            className={cm.cn(
              cm.sp('p', 2),
              cm.cursorPointer,
              cm.iconGlyphFont,
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
            onClick={() => navigate('/notifications')}
          >
            notifications
          </button>
        </div>
      }
    />
  )
}
export { TopAppBar }
