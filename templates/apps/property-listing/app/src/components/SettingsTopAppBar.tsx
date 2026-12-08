import { useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function SettingsTopAppBar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [searchQuery, setSearchQuery] = useState('')
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false)
  const [isMailOpen, setIsMailOpen] = useState(false)
  return (
    <>
      {/* Top AppBar Shell */}
      <header
        className={cm.cn(
          cm.flex({ justify: 'between', align: 'center' }),
          cm.sp('pr', 12),
          cm.sp('py', 6),
          // Anchored to the content column (left-64 = the shell sidebar's
          // 256px) so the fixed bar never overlays the sidebar — the old
          // z-50 sidebar used to paint over its left 256px.
          cm.position('fixed'),
          cm.offset('top', 0),
          cm.offset('right', 0),
          cm.offset('left', 64),
          cm.zIndex(30),
          cm.bgColor('background', 80),
          cm.backdropBlur('xl'),
          cm.display('hidden'),
          cm.when({ from: 'md' }).display('flex'),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
          <div className={cm.cn(cm.position('relative'))}>
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.position('absolute'),
                cm.offset('left', 4),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.textColor('outline'),
              )}
            >
              search
            </span>
            <input
              className={cm.cn(
                cm.sp('pl', 12),
                cm.sp('pr', 6),
                cm.sp('py', 3),
                cm.w(80),
                cm.textSize('sm'),
                cm.bgColor('surface-container-low'),
                cm.borderStyle('none'),
                cm.cornerRadius('xl'),
                cm.when({ on: 'focus' }).ring(1),
                cm.when({ on: 'focus' }).ringColor('surface-tint', 20),
              )}
              placeholder={t('settingsTopAppBar.search', {}, { defaultValue: 'Search portal...' })}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }))}>
          <button
            aria-label={t('settings.notifications', {}, { defaultValue: 'Notifications' })}
            aria-expanded={isNotificationsOpen}
            className={cm.cn(
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).opacity(70),
              cm.transition('opacity'),
            )}
            onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
          >
            <span className={cm.cn('material-symbols-outlined')}>notifications</span>
          </button>
          <button
            aria-label={t('nav.messages', {}, { defaultValue: 'Messages' })}
            aria-expanded={isMailOpen}
            className={cm.cn(
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).opacity(70),
              cm.transition('opacity'),
            )}
            onClick={() => setIsMailOpen(!isMailOpen)}
          >
            <span className={cm.cn('material-symbols-outlined')}>mail</span>
          </button>
        </div>
      </header>
    </>
  )
}

export { SettingsTopAppBar }
export default SettingsTopAppBar
