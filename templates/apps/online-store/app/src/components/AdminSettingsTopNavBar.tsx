import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { avatarUrl } from '../utils/avatar.js'

function AdminSettingsTopNavBar() {
  const cm = getClassMap()
  const [search, setSearch] = useState('')
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user } = useAuth() as { user?: { name?: string; email?: string } }

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && search.trim()) {
      navigate(`/search?q=${encodeURIComponent(search.trim())}`)
    }
  }

  return (
    <header
      className={cm.cn(
        // In-flow page header (AdminLayout's shared shell owns the sticky
        // chrome) — was `sticky top-0 z-50`, which would cover the shell's
        // own top bar when scrolled.
        cm.bgColor('surface'),
        cm.fontFamily('sans'),
        cm.antialiased,
        cm.shadow('sm'),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('border'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ justify: 'between', align: 'center' }),
          cm.sp('px', 6),
          cm.h(16),
          cm.w('full'),
          cm.maxW('[1280px]'),
          cm.mxAuto,
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(8))}>
          <Link
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('black'),
              cm.textColor('foreground'),
            )}
            to="/"
          >
            {t(
              'adminSettingsTopNavBar.brandName',
              { appName: APP_NAME },
              { defaultValue: '{{appName}}' },
            )}
          </Link>
          <nav
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('flex'),
              cm.alignItems('center'),
              cm.gap(6),
            )}
          >
            <Link
              className={cm.cn(
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).textColor('success'),
                cm.when({ dark: true, on: 'hover' }).textColor('green-300'),
                cm.transition('colors'),
              )}
              to="/"
            >
              {t('adminSettingsTopNavBar.navShop', {}, { defaultValue: 'Shop' })}
            </Link>
          </nav>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(4))}>
          <div className={cm.cn(cm.w(64), cm.position('relative'))}>
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.position('absolute'),
                cm.offset('left', 3),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.textColor('foreground-tertiary'),
              )}
            >
              search
            </span>
            <input
              className={cm.cn(
                cm.w('full'),
                cm.sp('py', 2),
                cm.sp('pl', 10),
                cm.sp('pr', 4),
                cm.textSize('sm'),
                cm.bgColor('surface-secondary'),
                cm.borderStyle('none'),
                cm.cornerRadius('full'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('green-500'),
                cm.transition('all'),
              )}
              placeholder={t(
                'adminSettingsTopNavBar.searchPlaceholder',
                {},
                { defaultValue: 'Search settings...' },
              )}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={handleSearchKeyDown}
            />
          </div>
          <div
            className={cm.cn(
              cm.flex({ align: 'center' }),
              cm.gap(4),
              cm.textColor('foreground-secondary'),
            )}
          >
            <Link
              className={cm.cn(
                cm.h(8),
                cm.w(8),
                cm.roundedFull,
                cm.cursorPointer,
                cm.overflow('hidden'),
                cm.borderWidth(),
                cm.borderColor('border'),
              )}
              to="/settings"
            >
              <img
                alt={t(
                  'adminSettingsTopNavBar.adminProfileAlt',
                  {},
                  { defaultValue: 'Admin Profile' },
                )}
                className={cm.cn(cm.h('full'), cm.w('full'), cm.objectFit('cover'))}
                src={avatarUrl(user?.name || user?.email)}
              />
            </Link>
          </div>
        </div>
      </div>
    </header>
  )
}

export default AdminSettingsTopNavBar
export { AdminSettingsTopNavBar }
