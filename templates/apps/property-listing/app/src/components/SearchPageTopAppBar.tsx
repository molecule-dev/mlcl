import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuth, useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

interface SearchPageTopAppBarProps {
  searchQuery?: string
  onSearchChange?: (value: string) => void
}

export default function SearchPageTopAppBar({
  searchQuery = '',
  onSearchChange,
}: SearchPageTopAppBarProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const notificationsRef = useRef<HTMLDivElement>(null)
  const profileRef = useRef<HTMLDivElement>(null)
  const isAuthenticated = useIsAuthenticated()
  const { logout } = useAuth()
  const cm = getClassMap()

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) {
        setNotificationsOpen(false)
      }
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <header
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'between' }),
        cm.sp('px', 6),
        cm.h(16),
        cm.position('fixed'),
        cm.offset('top', 0),
        cm.w('full'),
        cm.zIndex(50),
        cm.bgColor('surface'),
        cm.shadow('sm'),
        cm.when({ dark: true }).shadow('none'),
      )}
      data-mol-id="nav-main"
    >
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'xl' }))}>
        <span
          className={cm.cn(
            cm.textSize('2xl'),
            cm.fontWeight('extrabold'),
            cm.textColor('success'),
            cm.letterSpacing('tighter'),
            cm.fontFamily('headline'),
          )}
        >
          {t('nav.brand', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
        </span>
        {/* Desktop Search Bar Integration */}
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'md' }),
            cm.roundedFull,
            cm.sp('px', 4),
            cm.w(96),
            cm.display('hidden'),
            cm.when({ from: 'lg' }).display('flex'),
            cm.bgColor('surface-container-low'),
            cm.sp('py', 1.5),
            'group',
            cm.when({ on: 'focus-within' }).ring(1),
            cm.ringColor('primary-container'),
            cm.transition('all'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textColor('outline'))}>search</span>
          <input
            className={cm.cn(
              cm.textSize('sm'),
              cm.w('full'),
              cm.bgColor('transparent'),
              cm.borderStyle('none'),
              cm.when({ on: 'focus' }).ring(0),
              cm.when({ part: 'placeholder' }).textColor('outline-variant'),
              cm.fontFamily('body'),
            )}
            placeholder={t(
              'search.placeholder',
              {},
              { defaultValue: 'Search by city, neighborhood, or ZIP' },
            )}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange?.(e.target.value)}
          />
        </div>
      </div>
      <nav className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }))}>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'md' }),
            cm.display('hidden'),
            cm.when({ from: 'md' }).display('flex'),
          )}
        >
          <Link
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.fontWeight('medium'),
              cm.textSize('sm'),
              cm.textColor('emerald-700'),
              cm.when({ dark: true }).textColor('success'),
              cm.borderWidth(2, 'bottom'),
              cm.borderColor('emerald-700'),
            )}
            data-mol-id="nav-search"
            to="/"
          >
            {t('common.search', {}, { defaultValue: 'Search' })}
          </Link>
          <Link
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).bgColor('surface-secondary'),
              cm.when({ dark: true, on: 'hover' }).bgColor('emerald-900', 50),
              cm.transition('colors'),
              cm.cornerRadius('lg'),
            )}
            data-mol-id="nav-saved"
            to="/saved"
          >
            {t('common.saved', {}, { defaultValue: 'Saved' })}
          </Link>
          <Link
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).bgColor('surface-secondary'),
              cm.when({ dark: true, on: 'hover' }).bgColor('emerald-900', 50),
              cm.transition('colors'),
              cm.cornerRadius('lg'),
            )}
            data-mol-id="nav-pricing"
            to="/pricing"
          >
            {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
          </Link>
          {isAuthenticated && (
            <Link
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).bgColor('surface-secondary'),
                cm.when({ dark: true, on: 'hover' }).bgColor('emerald-900', 50),
                cm.transition('colors'),
                cm.cornerRadius('lg'),
              )}
              data-mol-id="nav-dashboard"
              to="/admin/dashboard"
            >
              {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
            </Link>
          )}
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
          {isAuthenticated ? (
            <>
              <button
                className={cm.cn(
                  cm.sp('px', 6),
                  cm.sp('py', 2),
                  cm.roundedFull,
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.display('hidden'),
                  cm.when({ from: 'md' }).display('block'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).bgColor('primary-container'),
                  cm.transition('all'),
                  cm.when({ on: 'active' }).scale(95),
                )}
                data-mol-id="btn-list-property"
                onClick={() => navigate('/admin/listings/new')}
              >
                {t('action.listProperty', {}, { defaultValue: 'List Property' })}
              </button>
              <div className={cm.cn(cm.position('relative'))} ref={notificationsRef}>
                <button
                  className={cm.cn(
                    cm.sp('p', 2),
                    cm.roundedFull,
                    cm.textColor('foreground-secondary'),
                    cm.when({ on: 'hover' }).bgColor('surface-secondary'),
                  )}
                  data-mol-id="btn-notifications"
                  onClick={() => setNotificationsOpen((v) => !v)}
                >
                  <span className={cm.cn('material-symbols-outlined')}>notifications</span>
                </button>
                {notificationsOpen && (
                  <div
                    className={cm.cn(
                      cm.sp('mt', 2),
                      cm.sp('p', 4),
                      cm.w(80),
                      cm.position('absolute'),
                      cm.offset('right', 0),
                      cm.bgColor('surface'),
                      cm.shadow('lg'),
                      cm.cornerRadius('lg'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.zIndex(50),
                    )}
                  >
                    <p className={cm.cn(cm.textSize('sm'), cm.textColor('foreground-secondary'))}>
                      {t('notifications.empty', {}, { defaultValue: 'No new notifications' })}
                    </p>
                  </div>
                )}
              </div>
              <div className={cm.cn(cm.position('relative'))} ref={profileRef}>
                <button
                  type="button"
                  className={cm.cn(
                    cm.roundedFull,
                    cm.cursorPointer,
                    cm.w(10),
                    cm.h(10),
                    cm.overflow('hidden'),
                    cm.bgColor('surface-container-highest'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                  )}
                  data-mol-id="btn-profile"
                  onClick={() => setProfileOpen((v) => !v)}
                  aria-expanded={profileOpen}
                >
                  <img
                    alt={t('user.avatarAlt', {}, { defaultValue: 'User Avatar' })}
                    data-alt="professional portrait of a smiling realtor in a clean white studio setting with soft lighting"
                    src="https://picsum.photos/seed/SearchPageTopAppBar-1/1200/800"
                  />
                </button>
                {profileOpen && (
                  <div
                    className={cm.cn(
                      cm.sp('mt', 2),
                      cm.sp('py', 2),
                      cm.w(48),
                      cm.position('absolute'),
                      cm.offset('right', 0),
                      cm.bgColor('surface'),
                      cm.shadow('lg'),
                      cm.cornerRadius('lg'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.zIndex(50),
                    )}
                  >
                    <button
                      onClick={() => {
                        navigate('/saved')
                        setProfileOpen(false)
                      }}
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 2),
                        cm.textSize('sm'),
                        cm.w('full'),
                        cm.textAlign('left'),
                        cm.textColor('foreground'),
                        cm.when({ on: 'hover' }).bgColor('surface-secondary'),
                        cm.when({ dark: true, on: 'hover' }).bgColor('emerald-900'),
                      )}
                    >
                      {t('nav.profile', {}, { defaultValue: 'Profile' })}
                    </button>
                    <button
                      onClick={() => {
                        navigate('/admin/settings')
                        setProfileOpen(false)
                      }}
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 2),
                        cm.textSize('sm'),
                        cm.w('full'),
                        cm.textAlign('left'),
                        cm.textColor('foreground'),
                        cm.when({ on: 'hover' }).bgColor('surface-secondary'),
                        cm.when({ dark: true, on: 'hover' }).bgColor('emerald-900'),
                      )}
                    >
                      {t('nav.settings', {}, { defaultValue: 'Settings' })}
                    </button>
                    <hr className={cm.cn(cm.sp('my', 1), cm.borderColor('outline-variant'))} />
                    <button
                      onClick={async () => {
                        setProfileOpen(false)
                        try {
                          await logout()
                        } finally {
                          navigate('/')
                        }
                      }}
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 2),
                        cm.textSize('sm'),
                        cm.w('full'),
                        cm.textAlign('left'),
                        cm.textColor('error'),
                        cm.when({ on: 'hover' }).bgColor('surface-secondary'),
                        cm.when({ dark: true, on: 'hover' }).bgColor('emerald-900'),
                      )}
                    >
                      {t('settings.logOut', {}, { defaultValue: 'Sign out' })}
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Link
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('foreground-secondary'),
                  cm.when({ on: 'hover' }).bgColor('surface-secondary'),
                  cm.when({ dark: true, on: 'hover' }).bgColor('emerald-900', 50),
                  cm.transition('colors'),
                  cm.cornerRadius('lg'),
                )}
                data-mol-id="nav-login"
                to="/login"
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
              <button
                type="button"
                className={cm.cn(
                  cm.sp('px', 6),
                  cm.sp('py', 2),
                  cm.roundedFull,
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).bgColor('primary-container'),
                  cm.transition('all'),
                  cm.when({ on: 'active' }).scale(95),
                )}
                data-mol-id="nav-signup"
                onClick={() => navigate('/signup')}
              >
                {t('common.getStarted', {}, { defaultValue: 'Get started' })}
              </button>
            </>
          )}
        </div>
      </nav>
    </header>
  )
}
export { SearchPageTopAppBar }
