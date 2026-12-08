import { useEffect } from 'react'
import { Navigate } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import AuthFooter from '../components/AuthFooter.js'
import LoginCard from '../components/LoginCard.js'

/**
 * Sign-in page. The card is the product; the aside is the design's
 * "jobsite terminal" context panel — the live-project showcase (sample
 * jobsite stats, the same demo jobsite the landing page features) that
 * shows the field what they are signing into.
 *
 * @returns The rendered login page.
 */
function Login() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()
  const pageTitle = t('login.pageTitle', {}, { defaultValue: 'Sign In' })

  useEffect(() => {
    document.title = pageTitle
  }, [pageTitle])

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />
  }

  const siteStats = [
    {
      icon: 'wb_sunny',
      key: 'login.site.weather',
      def: 'Site weather',
      valueKey: 'login.site.weatherValue',
      valueDef: '68°F / Clear',
    },
    {
      icon: 'groups',
      key: 'login.site.headcount',
      def: 'Headcount',
      valueKey: 'login.site.headcountValue',
      valueDef: '46 on the deck',
    },
    {
      icon: 'foundation',
      key: 'login.site.pour',
      def: 'Pour status',
      valueKey: 'login.site.pourValue',
      valueDef: 'P4 slab — pour active',
    },
    {
      icon: 'schedule',
      key: 'login.site.shift',
      def: 'Shift',
      valueKey: 'login.site.shiftValue',
      valueDef: 'Shift 02 · 15:00–23:00',
    },
  ]

  return (
    <div
      aria-label={pageTitle}
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.sp('p', 6),
        cm.sp('py', 16),
        cm.bgColor('background'),
        cm.textColor('on-background'),
        cm.when({ part: 'selection' }).bgColor('primary-fixed'),
        cm.when({ part: 'selection' }).textColor('primary'),
      )}
    >
      <main
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.flex1,
          cm.w('full'),
          cm.maxW('full'),
        )}
      >
        <div
          className={cm.cn(
            cm.grid({ cols: 1, gap: 'xl' }),
            cm.when({ from: 'lg' }).gridColumns(2),
            cm.w('full'),
            cm.maxW('5xl'),
            cm.alignItems('center'),
          )}
        >
          <div className={cm.flex({ direction: 'col', align: 'center' })}>
            <LoginCard />
          </div>

          {/* Jobsite terminal context panel (sample showcase data) */}
          <aside
            data-mol-id="login-jobsite-panel"
            aria-label={t(
              'login.site.panelLabel',
              {},
              { defaultValue: 'Example jobsite terminal preview' },
            )}
            className={cm.cn(
              cm.sp('p', 8),
              cm.cornerRadius('2xl'),
              cm.bgColor('inverse-surface'),
              cm.textColor('inverse-on-surface'),
              cm.spaceBetween(5, 'vertical'),
              cm.maxW({ px: 540 }),
              cm.w('full'),
              cm.sp('mx', 'auto'),
            )}
          >
            <div className={cm.flex({ align: 'center', gap: 'sm' })}>
              <span
                aria-hidden="true"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.w(9),
                  cm.h(9),
                  cm.cornerRadius('lg'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.flexShrink(0),
                )}
              >
                <span
                  className="material-symbols-outlined"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  login
                </span>
              </span>
              <h2
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('login.site.heading', {}, { defaultValue: 'Sign in to Jobsite Terminal' })}
              </h2>
            </div>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('inverse-on-surface'))}>
              {t(
                'login.site.sub',
                {},
                {
                  defaultValue:
                    'Access active projects, hyperlinked drawings, daily crew logs, and field-to-office sync from the trailer or the slab deck.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-lowest'),
                cm.textColor('on-surface'),
                cm.sp('p', 5),
                cm.spaceBetween(3, 'vertical'),
              )}
            >
              <div>
                <h3 className={cm.cn(cm.textSize('base'), cm.fontWeight('bold'))}>
                  {t(
                    'login.site.project',
                    {},
                    { defaultValue: '740 Pacific Tower — Phase 2 Substructure' },
                  )}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.sp('mt', 1),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    'login.site.projectMeta',
                    {},
                    {
                      defaultValue:
                        'PROJECT ID: #SFO-2024-884 · GENERAL CONTRACTOR: APEX BUILT INC.',
                    },
                  )}
                </p>
              </div>
              <div
                className={cm.cn(
                  cm.grid({ cols: 2, gap: 'md' }),
                  cm.sp('pt', 2),
                  cm.borderWidth(undefined, 'top'),
                  cm.borderColor('outline-variant'),
                )}
              >
                {siteStats.map((s) => (
                  <div key={s.key} className={cm.flex({ gap: 'sm', align: 'center' })}>
                    <span
                      aria-hidden="true"
                      className={cm.cn(
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                        cm.w(7),
                        cm.h(7),
                        cm.cornerRadius('md'),
                        cm.bgColor('primary-container'),
                        cm.textColor('on-primary-container'),
                        cm.flexShrink(0),
                      )}
                    >
                      <span className={cm.cn('material-symbols-outlined', cm.textSize('xs'))}>
                        {s.icon}
                      </span>
                    </span>
                    <div className={cm.minW(0)}>
                      {/* Plain label/value pairs — a <dl> here nested the terms
                          one level too deep for the axe definition-list rule. */}
                      <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                        {t(s.key, {}, { defaultValue: s.def })}
                      </p>
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontWeight('semibold'),
                          cm.textTruncate,
                        )}
                      >
                        {t(s.valueKey, {}, { defaultValue: s.valueDef })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                  cm.sp('pt', 1),
                  cm.borderWidth(undefined, 'top'),
                  cm.borderColor('outline-variant'),
                )}
              >
                {t(
                  'login.site.sampleNote',
                  {},
                  { defaultValue: 'Sample jobsite — sign in to see your own projects.' },
                )}
              </p>
            </div>
          </aside>
        </div>
      </main>
      <AuthFooter />
    </div>
  )
}

export default Login
export { Login, Login as LoginPage }
