import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export default function TopNavBar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user, logout } = useAuth<{ id?: string; name?: string; email?: string }>()
  const navigate = useNavigate()
  const [searchQuery, setSearchQuery] = useState('')
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const profileRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const displayName =
    typeof user?.name === 'string' && user.name.trim().length > 0
      ? user.name
      : t('nav.profile', {}, { defaultValue: 'Profile' })

  const handleSubmitSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (searchQuery.trim()) {
      navigate(`/channels?q=${encodeURIComponent(searchQuery.trim())}`)
    }
  }

  const handleLogout = async () => {
    setProfileMenuOpen(false)
    try {
      await logout()
    } finally {
      navigate('/login')
    }
  }

  return (
    <header
      data-mol-id="top-nav-bar"
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'between' }),
        cm.sp('px', 6),
        cm.h(14),
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.zIndex(40),
        cm.w('full'),
        'glass-header',
        cm.shadow({ x: 0, y: 1, blur: 0, spread: 0, color: { rgb: [0, 0, 0], alpha: 0.05 } }),
        // <768px the shared shell's drawer + TopBar own navigation; the
        // desktop utility bar would duplicate them and overflow 390px.
        cm.hiddenBelow('md'),
      )}
    >
      <div className={cm.flex({ align: 'center', gap: 6 })}>
        <form
          onSubmit={handleSubmitSearch}
          data-mol-id="top-nav-search-form"
          className={cm.cn(cm.flex({ align: 'center' }), cm.position('relative'))}
        >
          <fieldset style={{ display: 'contents' }} disabled={!searchQuery.trim()}>
            <span
              className={cm.cn(
                cm.textSize('xl'),
                cm.iconGlyphFont,
                cm.position('absolute'),
                cm.offset('left', 3),
                cm.textColor('on-surface-variant', 50),
              )}
            >
              search
            </span>
            <input
              data-mol-id="top-nav-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={cm.cn(
                cm.sp('pl', 10),
                cm.sp('pr', 4),
                cm.textSize('sm'),
                cm.w(80),
                cm.sp('py', 1.5),
                cm.bgColor('surface-container-low'),
                cm.borderStyle('none'),
                cm.cornerRadius('lg'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 30),
                cm.transition('all'),
              )}
              placeholder={t('topNavBar.search', {}, { defaultValue: 'Search messages' })}
              type="text"
            />
          </fieldset>
        </form>
        <nav
          className={cm.cn(
            cm.flex({ align: 'center', gap: 6 }),
            cm.display('hidden'),
            cm.when({ from: 'lg' }).display('flex'),
          )}
        >
          <Link
            data-mol-id="top-nav-link-channels"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.sp('py', 4),
              cm.textColor('primary'),
              cm.borderWidth(2, 'bottom'),
              cm.borderColor('primary'),
            )}
            to="/"
          >
            {t('topNavBar.threads', {}, { defaultValue: 'Threads' })}
          </Link>
          <Link
            data-mol-id="top-nav-link-mentions"
            to="/notifications"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.sp('py', 4),
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).textColor('foreground'),
              cm.transition('colors'),
            )}
          >
            {t('topNavBar.mentions', {}, { defaultValue: 'Mentions' })}
          </Link>
          <Link
            data-mol-id="top-nav-link-pricing"
            to="/pricing"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.sp('py', 4),
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).textColor('foreground'),
              cm.transition('colors'),
            )}
          >
            {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
          </Link>
        </nav>
      </div>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }))}>
        <Link
          data-mol-id="top-nav-notifications"
          to="/notifications"
          aria-label={t('settings.notifications', {}, { defaultValue: 'Notifications' })}
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.h(9),
            cm.w(9),
            cm.flexShrink(0),
            cm.cornerRadius('md'),
            cm.textColor('on-surface-variant'),
            cm.transition('colors'),
            cm.when({ on: 'hover' }).bgColor('surface-container-high'),
            cm.when({ on: 'hover' }).textColor('primary'),
          )}
        >
          {/* glyph is a child so the tile keeps its flex display — the icon font
              class sets display:inline-block and overrides utility displays on
              the same element (it loads after the utility stylesheet) */}
          <span className="material-symbols-outlined" aria-hidden="true">
            notifications
          </span>
        </Link>
        <div
          ref={profileRef}
          className={cm.cn(
            cm.flex({ align: 'center', gap: 2 }),
            cm.sp('pl', 4),
            cm.cursorPointer,
            cm.position('relative'),
            cm.borderWidth(undefined, 'left'),
            cm.borderColor('outline-variant', undefined, 20),
          )}
        >
          <button
            type="button"
            data-mol-id="top-nav-profile"
            onClick={() => setProfileMenuOpen((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={profileMenuOpen}
            className={cm.cn(
              cm.flex({ align: 'center', gap: 2 }),
              cm.bgColor('transparent'),
              cm.borderWidth(0),
              cm.sp('p', 0),
            )}
          >
            <span
              data-mol-id="top-nav-profile-name"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('foreground'),
              )}
            >
              {displayName}
            </span>
            <span
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.w(8),
                cm.h(8),
                cm.cornerRadius('lg'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
              )}
            >
              {(user?.name || user?.email || '?').charAt(0).toUpperCase()}
            </span>
          </button>
          {profileMenuOpen && (
            <div
              role="menu"
              data-mol-id="top-nav-profile-menu"
              className={cm.cn(
                cm.sp('p', 1),
                cm.position('absolute'),
                cm.offset('right', 0),
                cm.offset('top', 'full'),
                cm.sp('mt', 1),
                cm.w(48),
                cm.bgColor('surface'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 20),
                cm.cornerRadius('lg'),
                cm.shadow('lg'),
                cm.zIndex(50),
              )}
            >
              <Link
                to="/settings"
                data-mol-id="top-nav-profile-settings"
                onClick={() => setProfileMenuOpen(false)}
                className={cm.cn(
                  cm.display('block'),
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.cornerRadius('default'),
                  cm.textColor('foreground'),
                  cm.when({ on: 'hover' }).bgColor('surface-secondary'),
                )}
              >
                {t('nav.settings', {}, { defaultValue: 'Settings' })}
              </Link>
              <button
                type="button"
                data-mol-id="top-nav-profile-logout"
                onClick={handleLogout}
                className={cm.cn(
                  cm.display('block'),
                  cm.w('full'),
                  cm.textAlign('left'),
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.cornerRadius('default'),
                  cm.textColor('error'),
                  cm.when({ on: 'hover' }).bgColor('error-light'),
                  cm.when({ dark: true, on: 'hover' }).bgColor('red-950', 30),
                )}
              >
                {t('common.logOut', {}, { defaultValue: 'Log out' })}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
export { TopNavBar }
