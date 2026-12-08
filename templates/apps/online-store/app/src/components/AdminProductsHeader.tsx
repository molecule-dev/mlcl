import { useState } from 'react'
import { useNavigate } from 'react-router'

import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { avatarUrl } from '../utils/avatar.js'

interface Props {
  searchQuery: string
  onSearch: (q: string) => void
}
function AdminProductsHeader({ searchQuery, onSearch }: Props) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user } = useAuth() as { user?: { name?: string; email?: string } }
  const [, setNotificationsOpen] = useState(false)
  const navigate = useNavigate()
  return (
    <header
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'between' }),
        cm.sp('px', 8),
        cm.h(16),
        cm.position('fixed'),
        cm.offset('top', 0),
        cm.offset('right', 0),
        cm.offset('left', { px: 260 }),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('border'),
        cm.bgColor('surface', 80),
        cm.backdropBlur('md'),
        cm.zIndex(40),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }), cm.flex1)}>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('semibold'),
            cm.textColor('foreground'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('adminProductsHeader.title', {}, { defaultValue: 'Products' })}
        </h1>
        {/* Search Bar (on_left) */}
        <div
          className={cm.cn(cm.w('full'), cm.maxW('md'), cm.sp('ml', 4), cm.position('relative'))}
        >
          <span
            className={cm.cn(
              cm.textSize('xl'),
              cm.iconGlyphFont,
              cm.position('absolute'),
              cm.offset('left', 3),
              cm.offset('top', '1/2'),
              cm.translateY('-1/2'),
              cm.textColor('foreground-tertiary'),
            )}
            data-icon="search"
          >
            search
          </span>
          <input
            value={searchQuery}
            onChange={(e) => onSearch(e.target.value)}
            className={cm.cn(
              cm.w('full'),
              cm.sp('pl', 10),
              cm.sp('pr', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.bgColor('surface-secondary'),
              cm.borderStyle('none'),
              cm.cornerRadius('lg'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('green-500'),
              cm.transition('all'),
            )}
            placeholder={t(
              'adminProductsHeader.searchHint',
              {},
              { defaultValue: 'Search products...' },
            )}
            type="text"
          />
        </div>
      </div>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }))}>
        <button
          aria-label={t('settings.notifications', {}, { defaultValue: 'Notifications' })}
          className={cm.cn(
            cm.sp('p', 2),
            cm.cursorPointer,
            cm.cornerRadius('lg'),
            cm.position('relative'),
            cm.textColor('foreground-secondary'),
            cm.when({ on: 'hover' }).textColor('success'),
            cm.transition('colors'),
          )}
          onClick={() => setNotificationsOpen((v) => !v)}
        >
          <span
            className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}
            data-icon="notifications"
          >
            notifications
          </span>
          <span
            className={cm.cn(
              cm.roundedFull,
              cm.w(2),
              cm.h(2),
              cm.position('absolute'),
              cm.offset('top', 1),
              cm.offset('right', 1.5),
              cm.bgColor('red-500'),
              cm.borderWidth(2),
              cm.borderColor('surface'),
            )}
          />
        </button>
        <button
          aria-label={t('nav.profile', {}, { defaultValue: 'Profile' })}
          className={cm.cn(cm.sp('p', 1), cm.cursorPointer, cm.cornerRadius('lg'))}
          onClick={() => navigate('/admin/settings')}
        >
          <img
            alt={t('adminProductsHeader.userAvatarDescription', {}, { defaultValue: 'User' })}
            className={cm.cn(
              cm.w(8),
              cm.h(8),
              cm.roundedFull,
              cm.borderWidth(),
              cm.borderColor('border'),
            )}
            src={avatarUrl(user?.name || user?.email)}
          />
        </button>
      </div>
    </header>
  )
}
export default AdminProductsHeader
export { AdminProductsHeader }
