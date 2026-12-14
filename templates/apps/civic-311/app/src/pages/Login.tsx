// Login page — split municipal resident portal (Stitch design
// design-civic-311-login): the civic-transparency promo column (banner,
// account benefits, operations ticker) beside the sign-in card.
import { useEffect } from 'react'
import { useNavigate } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import LoginCard from '../components/LoginCard.js'
import LoginFooter from '../components/LoginFooter.js'
import LoginLogo from '../components/LoginLogo.js'

/** Resident account benefit bullet. */
const BENEFITS: Array<{ id: string; icon: string; title: string; body: string }> = [
  {
    id: 'sms',
    icon: 'sms',
    title: 'Real-Time SMS Dispatch Alerts',
    body: 'Receive verified technician status changes when DPW crews arrive on your street.',
  },
  {
    id: 'ward',
    icon: 'map',
    title: 'Ward-Level Council Notices',
    body: 'Automated advisory alerts for road resurfacing, tree limb pickup, and utility shutdowns in your district.',
  },
  {
    id: 'priority',
    icon: 'fact_check',
    title: 'Priority Scheduling & Photo Logs',
    body: 'Direct upload verification to provide municipal inspectors before-and-after work confirmation.',
  },
]

function Login() {
  const isAuthenticated = useIsAuthenticated()
  const navigate = useNavigate()
  useEffect(() => {
    if (isAuthenticated) navigate('/', { replace: true })
  }, [isAuthenticated, navigate])
  const cm = getClassMap()
  const { t } = useTranslation()
  useEffect(() => {
    document.title = t(
      'login.pageTitle',
      { appName: APP_NAME },
      { defaultValue: 'Sign in — {{appName}}' },
    )
  }, [t])
  return (
    <div
      className={cm.cn(
        cm.bgColor('background'),
        cm.when({ part: 'selection' }).bgColor('primary-fixed'),
        cm.when({ part: 'selection' }).textColor('on-primary-fixed'),
        cm.minH('screen'),
      )}
    >
      <main
        className={cm.cn(
          cm.mxAuto,
          cm.w('full'),
          cm.maxW('6xl'),
          cm.sp('px', 6),
          cm.sp('py', 10),
          cm.flex({ direction: 'col', justify: 'center', gap: 'lg' }),
        )}
      >
        <LoginLogo />
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.alignItems('start'),
            cm.gap(8),
            cm.when({ from: 'lg' }).gridColumns(12),
            cm.when({ from: 'lg' }).gap(12),
          )}
        >
          {/* Right column first on mobile (the card), per the design order */}
          <section
            className={cm.cn(
              cm.order(1),
              cm.when({ from: 'lg' }).order(2),
              cm.when({ from: 'lg' }).columnSpan(7),
            )}
          >
            <LoginCard />
          </section>

          {/* Civic transparency promo column (design: left 5 cols) */}
          <section
            className={cm.cn(
              cm.stack(6),
              cm.order(2),
              cm.when({ from: 'lg' }).order(1),
              cm.when({ from: 'lg' }).columnSpan(5),
            )}
          >
            {/* Rich municipal header banner */}
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.overflow('hidden'),
                cm.cornerRadius('xl'),
                'bg-civic-gradient',
                cm.sp('p', 7),
                cm.textColor('white'),
                cm.shadow('sm'),
              )}
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.pointerEvents('none'),
                  cm.position('absolute'),
                  cm.offset('bottom', -10),
                  cm.offset('right', -8),
                  cm.textSize({ px: 160 }),
                  cm.textColor('white', 10),
                )}
                aria-hidden
              >
                verified_user
              </span>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 2 }),
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.sp('mb', 4),
                  cm.textSize('xs'),
                  cm.display('inline-flex'),
                  cm.cornerRadius('full'),
                  cm.borderWidth(),
                  cm.borderColor('white', undefined, 20),
                  cm.bgColor('white', 15),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 15 }))} aria-hidden>
                  policy
                </span>
                {t('login.portalBadge', {}, { defaultValue: 'City of Riverton Citizen Portal' })}
              </div>
              <h1
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('bold'),
                  cm.sp('mb', 3),
                  cm.lineHeight('tight'),
                )}
              >
                {t(
                  'login.heroTitle',
                  {},
                  { defaultValue: 'Civic Transparency & Resident Services Access' },
                )}
              </h1>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.lineHeight('relaxed'),
                  cm.textColor('white', 85),
                )}
              >
                {t(
                  'login.heroBody',
                  {},
                  {
                    defaultValue:
                      'Directly connect with the Department of Public Works, Code Enforcement, and City Council. Track repairs in real time with high-integrity municipal logs.',
                  },
                )}
              </p>
            </div>

            {/* Verified account advantages */}
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.gap(4),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.bgColor('surface-container-lowest'),
                cm.sp('p', 6),
                cm.shadow('sm'),
              )}
            >
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 2 }),
                  cm.borderWidth(undefined, 'bottom'),
                  cm.borderColor('surface-container'),
                  cm.sp('pb', 3),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))} aria-hidden>
                  verified
                </span>
                <h2
                  className={cm.cn(
                    cm.textSize('base'),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(
                    'login.benefitsTitle',
                    {},
                    { defaultValue: 'Riverton Resident Account Benefits' },
                  )}
                </h2>
              </div>
              <ul className={cm.stack(4)}>
                {BENEFITS.map((benefit) => (
                  <li
                    key={benefit.id}
                    className={cm.cn(
                      cm.flex({ align: 'start', gap: 3 }),
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.sp('mt', 0.5),
                        cm.flexShrink(0),
                        cm.textSize({ px: 20 }),
                        cm.textColor('primary'),
                      )}
                      aria-hidden
                    >
                      {benefit.icon}
                    </span>
                    <div>
                      <strong
                        className={
                          cm.fontWeight('medium') +
                          ' ' +
                          cm.cn(cm.display('block'), cm.textColor('on-surface'))
                        }
                      >
                        {t(
                          `login.benefit.${benefit.id}.title`,
                          {},
                          { defaultValue: benefit.title },
                        )}
                      </strong>
                      {t(`login.benefit.${benefit.id}.body`, {}, { defaultValue: benefit.body })}
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            {/* Live status ticker */}
            <div
              data-mol-id="login-ops-ticker"
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between', gap: 4 }),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.bgColor('surface-container-low'),
                cm.sp('p', 4),
              )}
            >
              <div className={cm.flex({ align: 'center', gap: 3 })}>
                <div
                  className={cm.cn(
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface-container-highest'),
                    cm.sp('p', 2),
                    cm.textColor('primary'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))} aria-hidden>
                    query_stats
                  </span>
                </div>
                <div>
                  <div className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {t('login.opsLabel', {}, { defaultValue: 'City Operations Health' })}
                  </div>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 2, wrap: 'wrap' }),
                      cm.sp('mt', 1),
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    <span>
                      {t('login.opsSla', {}, { defaultValue: 'Response SLA:' })}{' '}
                      <span
                        className={cm.cn(
                          cm.fontFamily('mono'),
                          cm.fontWeight('bold'),
                          cm.textColor('primary'),
                        )}
                      >
                        96.4%
                      </span>
                    </span>
                    <span className={cm.textColor('outline-variant')}>•</span>
                    <span>
                      {t('login.opsCrews', {}, { defaultValue: 'DPW Crews:' })}{' '}
                      <span className={cm.cn(cm.fontFamily('mono'), cm.fontWeight('bold'))}>
                        28
                      </span>
                    </span>
                  </div>
                </div>
              </div>
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 1 }),
                  cm.textSize('xs'),
                  cm.fontWeight('medium'),
                  cm.textColor('primary'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.h(1.5),
                    cm.w(1.5),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary'),
                  )}
                  aria-hidden
                />
                {t('login.opsLive', {}, { defaultValue: 'Open Data Live' })}
              </span>
            </div>

            {/* Charter compliance note */}
            <div
              className={cm.cn(
                cm.flex({ align: 'start', gap: 3 }),
                cm.sp('px', 2),
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.sp('mt', 0.5),
                  cm.flexShrink(0),
                  cm.textSize({ px: 18 }),
                  cm.textColor('outline'),
                )}
                aria-hidden
              >
                shield
              </span>
              <p>
                {t(
                  'login.charterNote',
                  {},
                  {
                    defaultValue:
                      'Governed under Riverton Municipal Charter § 4-112 (Public Accessibility & Record Integrity). Submissions are subject to Riverton Open Records & Sunshine Compliance guidelines.',
                  },
                )}
              </p>
            </div>
          </section>
        </div>
        <LoginFooter />
      </main>
    </div>
  )
}

export default Login
export { Login, Login as LoginPage }
