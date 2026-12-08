import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { UserMenu } from './UserMenu.js'
interface SettingsTopNavBarProps {
  onSave: () => void
  loading: boolean
}
function SettingsTopNavBar({ onSave, loading }: SettingsTopNavBarProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <header
      className={cm.cn(
        cm.flex({ justify: 'between', align: 'center' }),
        cm.sp('px', 8),
        cm.h(16),
        cm.w('full'),
        cm.position('fixed'),
        cm.offset('top', 0),
        cm.offset('right', 0),
        cm.when({ from: 'lg' }).w('[calc(100%-240px)]'),
        cm.zIndex(50),
        'glass-nav',
        cm.shadow({ x: 0, y: 12, blur: 32, color: { rgb: [27, 28, 28], alpha: 0.04 } }),
        cm.when({ from: 'lg' }).sp('ml', { px: 240 }),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'xl' }))}>
        <span
          className={cm.cn(
            cm.textSize('2xl'),
            cm.fontFamily('serif'),
            cm.italic,
            cm.textColor('foreground'),
          )}
        >
          {t('settingsTopNavBar.brandName', {}, { defaultValue: 'Account Settings' })}
        </span>
      </div>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }))}>
        <Link
          to="/notifications"
          className={cm.fv0581ce11}
          data-mol-id="nav-notifications"
          aria-label={t('settings.notifications', {}, { defaultValue: 'Notifications' })}
        >
          <span className={cm.fv5b245ffa}>notifications</span>
        </Link>
        <button
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 2),
            cm.roundedFull,
            cm.textSize('xs'),
            cm.fontWeight('semibold'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.fontFamily('label'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.when({ on: 'hover' }).scale(95),
            cm.when({ on: 'active' }).scale(90),
            cm.transition('transform'),
          )}
          data-mol-id="save-settings-top"
          onClick={onSave}
          disabled={loading}
        >
          {loading
            ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
            : t('common.saveChanges', {}, { defaultValue: 'Save Changes' })}
        </button>
        <UserMenu />
      </div>
    </header>
  )
}

export default SettingsTopNavBar
export { SettingsTopNavBar }
