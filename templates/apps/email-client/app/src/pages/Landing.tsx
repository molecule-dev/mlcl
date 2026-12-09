import { Link } from 'react-router'

import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { MeridianHeroPreview } from '../components/MeridianHeroPreview.js'
import { loadContent } from '../config.js'

const FEATURES = [
  {
    key: 'smart_filters',
    icon: 'filter_list',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('primary', 10),
        getClassMap().textColor('primary-dark'),
      )
    },
    defaultTitle: 'Smart filters',
    defaultBody:
      'Newsletters, receipts, and notifications route themselves out of your primary view automatically.',
  },
  {
    key: 'unified_inbox',
    icon: 'all_inbox',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('secondary', 10),
        getClassMap().textColor('secondary'),
      )
    },
    defaultTitle: 'Unified inbox',
    defaultBody:
      'Bring every account into one calm interface — without mixing work and personal contexts.',
  },
  {
    key: 'send_later',
    icon: 'schedule_send',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('primary-100'),
        getClassMap().textColor('primary-dark'),
      )
    },
    defaultTitle: 'Schedule send',
    defaultBody:
      'Respect boundaries — write now and deliver during the recipient\u2019s working hours.',
  },
  {
    key: 'keyboard',
    icon: 'keyboard',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('secondary', 10),
        getClassMap().textColor('secondary'),
      )
    },
    defaultTitle: 'Keyboard-native',
    defaultBody:
      'Triage thousands of threads a week with single-key shortcuts, designed for muscle memory.',
  },
] as const

const SOCIAL_PROOF = [
  { name: 'Acme Corp', icon: 'change_history' },
  { name: 'Globex', icon: 'interests' },
  { name: 'Initech', icon: 'hive' },
  { name: 'Soylent', icon: 'spa' },
  { name: 'Massive Dynamic', icon: 'widgets' },
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()
  const legalLinkClass = cm.cn(
    cm.textSize('sm'),
    cm.textColor('on-surface-variant'),
    cm.when({ on: 'hover' }).textColor('on-surface'),
    cm.transition('colors'),
  )

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <nav
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(50),
          cm.bgColor('surface', 80),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('py', 4),
            cm.flex({ align: 'center', justify: 'between' }),
          )}
        >
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label={t('landing.brand.scrollTop', {}, { defaultValue: 'Back to top' })}
            className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.cursorPointer)}
          >
            <span
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('bold'),
                cm.textColor('primary'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('meridian.brand.appName', {}, { defaultValue: APP_NAME })}
            </span>
          </button>
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            {isAuthenticated ? (
              <Link
                to="/inbox"
                data-mol-id="landing-nav-dashboard"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontWeight('medium'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).bgColor('primary', 90),
                  cm.transition('colors'),
                )}
              >
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.signIn', {}, { defaultValue: 'Log In' })}
                </Link>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2),
                    cm.fontWeight('medium'),
                    cm.cornerRadius('lg'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.shadow('sm'),
                    cm.when({ on: 'hover' }).bgColor('primary', 90),
                    cm.transition('colors'),
                  )}
                >
                  {t('common.getStarted', {}, { defaultValue: 'Get Started' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        <section className={cm.cn(cm.position('relative'), cm.overflow('hidden'))}>
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.sp('py', 20),
              cm.when({ from: 'md' }).sp('py', 28),
              cm.position('relative'),
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'lg' }).gridColumns(12),
              cm.gap(12),
              cm.alignItems('center'),
            )}
          >
            <div className={cm.when({ from: 'lg' }).columnSpan(6)}>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.sp('mb', 4),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary'),
                )}
              >
                {t('landing.eyebrow', {}, { defaultValue: 'Email for focused work' })}
              </p>
              <h1
                className={cm.cn(
                  cm.sp('mb', 6),
                  cm.textSize('5xl'),
                  cm.when({ from: 'md' }).textSize('6xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.lineHeight('tight'),
                )}
              >
                {t('landing.heroTitle', { tagline: APP_TAGLINE }, { defaultValue: '{{tagline}}' })}
              </h1>
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.sp('mb', 10),
                  cm.textColor('on-surface-variant'),
                  cm.maxW('xl'),
                  cm.lineHeight('relaxed'),
                )}
              >
                {t(
                  'landing.heroSubtitle',
                  { appName: APP_NAME },
                  {
                    defaultValue:
                      '{{appName}} is a calm three-pane inbox built for knowledge workers who want to process information, not react to it.',
                  },
                )}
              </p>
              <div className={cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' })}>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.sp('px', 6),
                    cm.sp('py', 3),
                    cm.textSize('lg'),
                    cm.fontWeight('semibold'),
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.cornerRadius('lg'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.shadow('sm'),
                    cm.when({ on: 'hover' }).bgColor('primary', 90),
                    cm.transition('colors'),
                  )}
                >
                  {t('common.startFree', {}, { defaultValue: 'Start free' })}
                </Link>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.sp('px', 6),
                    cm.sp('py', 3),
                    cm.fontWeight('medium'),
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.textColor('on-surface'),
                    cm.bgColor('surface'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    cm.transition('colors'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                    play_circle
                  </span>
                  {t('landing.heroDemo', {}, { defaultValue: 'Watch demo' })}
                </Link>
              </div>
            </div>
            <div className={cm.when({ from: 'lg' }).columnSpan(6)}>
              <MeridianHeroPreview />
            </div>
          </div>
        </section>

        <section
          className={cm.cn(
            cm.sp('py', 12),
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('outline-variant', undefined, 40),
            cm.bgColor('surface-container-lowest'),
          )}
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.textCenter)}>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.sp('mb', 6),
                cm.letterSpacing('widest'),
                cm.textTransform('uppercase'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('landing.proof', {}, { defaultValue: 'Trusted by focused teams worldwide' })}
            </p>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'lg', wrap: 'wrap' }),
                // muted by token color, not opacity — opacity-50 on text fails
                // the axe contrast gate (wordmarks are text, not images)
                cm.grayscale(),
                cm.textColor('on-surface-variant'),
              )}
            >
              {SOCIAL_PROOF.map((s) => (
                <span
                  key={s.name}
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'sm' }),
                    cm.fontWeight('bold'),
                    cm.textSize('lg'),
                  )}
                >
                  <span className="material-symbols-outlined" aria-hidden="true">
                    {s.icon}
                  </span>
                  {s.name}
                </span>
              ))}
            </div>
          </div>
        </section>

        <section className={cm.cn(cm.sp('py', 16), cm.bgColor('surface'))}>
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6))}>
            <div className={cm.cn(cm.maxW('2xl'), cm.mxAuto, cm.sp('mb', 12), cm.textCenter)}>
              <h2
                className={cm.cn(
                  cm.sp('mb', 4),
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('landing.featuresTitle', {}, { defaultValue: 'Designed for deep work' })}
              </h2>
              <p className={cm.cn(cm.textSize('lg'), cm.textColor('on-surface-variant'))}>
                {t(
                  'landing.featuresBody',
                  {},
                  { defaultValue: 'Stop managing your inbox and start getting work done.' },
                )}
              </p>
            </div>
            <div
              className={cm.cn(
                cm.grid({ gap: 'lg' }),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(2),
                cm.when({ from: 'lg' }).gridColumns(4),
              )}
            >
              {FEATURES.map((f) => (
                <article
                  key={f.key}
                  className={cm.cn(
                    cm.sp('p', 6),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-low'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.shadow('sm'),
                    cm.when({ on: 'hover' }).shadow('md'),
                    cm.transition('shadow'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.w(12),
                      cm.h(12),
                      cm.sp('mb', 4),
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.cornerRadius('xl'),
                      f.tone,
                    )}
                  >
                    <span className="material-symbols-outlined" aria-hidden="true">
                      {f.icon}
                    </span>
                  </div>
                  <h3 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.sp('mb', 2))}>
                    {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {t(`landing.feature.${f.key}.body`, {}, { defaultValue: f.defaultBody })}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className={cm.cn(cm.sp('py', 20), cm.bgColor('surface-container-lowest'))}>
          <div className={cm.cn(cm.maxW('4xl'), cm.mxAuto, cm.sp('px', 6), cm.textCenter)}>
            <h2
              className={cm.cn(
                cm.sp('mb', 4),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('landing.ctaTitle', {}, { defaultValue: 'Process more, react less.' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.sp('mb', 10),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'landing.ctaBody',
                {},
                {
                  defaultValue:
                    'Join thousands of professionals who finished their inbox before lunch.',
                },
              )}
            </p>
            <Link
              to="/signup"
              className={cm.cn(
                cm.sp('px', 10),
                cm.sp('py', 5),
                cm.fontWeight('semibold'),
                cm.textSize('lg'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.cornerRadius('lg'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.shadow('md'),
                cm.when({ on: 'hover' }).bgColor('primary', 90),
                cm.transition('colors'),
              )}
            >
              {t(
                'landing.ctaButton',
                { appName: APP_NAME },
                { defaultValue: 'Open your {{appName}} inbox' },
              )}
              <span className="material-symbols-outlined" aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 40),
          cm.bgColor('surface'),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('py', 12),
            cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'md' }),
          )}
        >
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'landing.copyright',
              { year: new Date().getFullYear(), appName: APP_NAME },
              { defaultValue: '© {{year}} {{appName}} — Built for focus.' },
            )}
          </p>
          <nav className={cm.flex({ align: 'center', gap: 'lg' })}>
            <LegalModalLinks
              linkClassName={legalLinkClass}
              appName={APP_NAME}
              loadContent={loadContent}
              privacyLabel={t('nav.privacy', {}, { defaultValue: 'Privacy' })}
              termsLabel={t('nav.terms', {}, { defaultValue: 'Terms' })}
            />
            <Link
              to="/help"
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.transition('colors'),
              )}
            >
              {t('landing.help', {}, { defaultValue: 'Help' })}
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}

export default Landing
