import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'

interface FeatureCard {
  icon: string
  titleKey: string
  defaultTitle: string
  bodyKey: string
  defaultBody: string
}

const FEATURES: FeatureCard[] = [
  {
    icon: 'fitness_center',
    titleKey: 'forja.landing.features.sets.title',
    defaultTitle: 'Set-by-set logging',
    bodyKey: 'forja.landing.features.sets.body',
    defaultBody: 'Log every weight × reps with auto-suggested next-session targets.',
  },
  {
    icon: 'show_chart',
    titleKey: 'forja.landing.features.progression.title',
    defaultTitle: 'Progressive overload',
    bodyKey: 'forja.landing.features.progression.body',
    defaultBody: 'Per-exercise progression charts and 1RM estimates without spreadsheets.',
  },
  {
    icon: 'list_alt',
    titleKey: 'forja.landing.features.templates.title',
    defaultTitle: 'Templates that adapt',
    bodyKey: 'forja.landing.features.templates.body',
    defaultBody: 'Push/Pull/Legs, Upper/Lower, and custom splits with per-set rep schemas.',
  },
]

const FOOTER_LINKS = [
  { to: '/pricing', key: 'nav.pricing', defaultLabel: 'Pricing' },
  { to: '/about', key: 'nav.about', defaultLabel: 'About' },
  { to: '/privacy', key: 'nav.privacy', defaultLabel: 'Privacy Policy' },
  { to: '/terms', key: 'nav.terms', defaultLabel: 'Terms of Service' },
  { to: '/login', key: 'auth.login.signInButton', defaultLabel: 'Sign in' },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  const ctaClass = cm.cn(
    cm.bgColor('primary'),
    cm.textColor('on-primary'),
    cm.cornerRadius('default'),
    cm.when({ on: 'hover' }).bgColor('primary-hover'),
    cm.transition('colors'),
  )

  return (
    <div
      className={cm.cn(
        cm.bgColor('surface-muted'),
        cm.textColor('on-surface'),
        cm.antialiased,
        cm.when({ part: 'selection' }).bgColor('primary'),
        cm.when({ part: 'selection' }).textColor('on-primary'),
      )}
    >
      <nav
        className={cm.cn(
          cm.sp('px', 6),
          cm.sp('py', 4),
          cm.position('fixed'),
          cm.offset('top', 0),
          cm.inset(0, 'x'),
          cm.zIndex(50),
          cm.bgColor('surface', 90),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('surface-divider'),
          cm.shadow('sm'),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
          )}
        >
          <BrandWordmark size="md" />
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'md' }),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('flex'),
              cm.gap(6),
            )}
          >
            <a
              href="#features"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.features', {}, { defaultValue: 'Features' })}
            </a>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
            <Link
              to="/about"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.about', {}, { defaultValue: 'About' })}
            </Link>
          </div>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'md' }),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(4),
            )}
          >
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                data-mol-id="nav-go-to-dashboard"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  ctaClass,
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
                    cm.display('hidden'),
                    cm.when({ from: 'md' }).display('block'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    ctaClass,
                  )}
                >
                  {t('common.startFree', {}, { defaultValue: 'Get started' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main className={cm.cn(cm.sp('pt', 24), cm.sp('pb', 20))}>
        {/* Hero */}
        <section
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 12),
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
            cm.when({ from: 'md' }).sp('py', 24),
            cm.display('grid'),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.gap(12),
            cm.alignItems('center'),
          )}
        >
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }), cm.maxW('xl'))}>
            <h1
              className={cm.cn(
                cm.textSize('5xl'),
                cm.when({ from: 'md' }).textSize('6xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('forja.landing.hero.title1', {}, { defaultValue: 'Forge your' })}{' '}
              <span className={cm.cn(cm.textColor('primary'))}>
                {t('forja.landing.hero.title2', {}, { defaultValue: 'strongest' })}
              </span>{' '}
              {t('forja.landing.hero.title3', {}, { defaultValue: 'self.' })}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 8),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'forja.landing.hero.body',
                {},
                {
                  defaultValue:
                    'A pure strength-training tracker built around sets, reps, and PRs — no calorie tracking, no social feed, just the lift.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'md' }),
                cm.flexDirection('col'),
                cm.when({ from: 'sm' }).flexDirection('row'),
                cm.gap(4),
              )}
            >
              <Link
                to="/signup"
                className={cm.cn(
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.fontWeight('semibold'),
                  cm.textSize('base'),
                  ctaClass,
                  cm.textAlign('center'),
                )}
              >
                {t('forja.landing.hero.primary', {}, { defaultValue: 'Start your first workout' })}
              </Link>
              <a
                href="#features"
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.fontWeight('medium'),
                  cm.textSize('base'),
                  cm.cornerRadius('default'),
                  cm.textAlign('center'),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline'),
                  cm.when({ on: 'hover' }).borderColor('on-surface-variant'),
                  cm.textColor('on-surface'),
                  cm.transition('colors'),
                )}
              >
                {t('forja.landing.hero.secondary', {}, { defaultValue: 'See a sample workout' })}
              </a>
            </div>
          </div>

          {/* Phone mockup — the design's live-workout frame */}
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.display('flex'),
              cm.justifyContent('center'),
            )}
          >
            <div
              className={cm.cn(
                cm.w('full'),
                cm.maxW('sm'),
                cm.bgColor('surface'),
                cm.cornerRadius({ rem: 2 }),
                cm.shadow('2xl'),
                cm.borderWidth(8),
                cm.borderColor('on-surface'),
                cm.overflow('hidden'),
                cm.position('relative'),
              )}
              style={{ aspectRatio: '9 / 19', maxHeight: 640 }}
              data-mol-id="landing-hero-mockup"
            >
              <div
                className={cm.cn(
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.sp('p', 4),
                  cm.display('flex'),
                  cm.justifyContent('between'),
                  cm.alignItems('center'),
                )}
              >
                <span className={cm.fontWeight('semibold')}>
                  {t('forja.landing.mock.title', {}, { defaultValue: 'Squat Day' })}
                </span>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.tabularNumbers,
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                    timer
                  </span>
                  <span>{t('forja.landing.mock.timer', {}, { defaultValue: '01:45' })}</span>
                </div>
              </div>
              <div className={cm.cn(cm.sp('p', 4), cm.bgColor('surface-muted'))}>
                <h3 className={cm.cn(cm.fontWeight('bold'), cm.textSize('lg'), cm.sp('mb', 2))}>
                  {t('forja.landing.mock.exercise', {}, { defaultValue: 'Barbell Back Squat' })}
                </h3>
                <div className={cm.cn(cm.spaceBetween(2, 'vertical'), cm.sp('mb', 6))}>
                  {[
                    { set: '1', weight: '315', reps: '5', done: true, pr: false },
                    { set: '2', weight: '315', reps: '5', done: true, pr: false },
                    { set: '3', weight: '325', reps: '3', done: false, pr: true },
                  ].map((s) => (
                    <div
                      key={s.set}
                      className={cm.cn(
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('between'),
                        cm.bgColor('surface'),
                        cm.sp('p', 3),
                        cm.cornerRadius('lg'),
                        cm.shadow('sm'),
                        s.pr
                          ? cm.cn(
                              cm.borderWidth(),
                              cm.borderColor('primary'),
                              cm.position('relative'),
                              cm.overflow('hidden'),
                            )
                          : cm.cn(cm.borderWidth(), cm.borderColor('surface-divider')),
                      )}
                    >
                      {s.pr ? (
                        <span
                          className={cm.cn(
                            cm.position('absolute'),
                            cm.offset('top', 0),
                            cm.offset('right', 0),
                            cm.bgColor('primary'),
                            cm.textColor('on-primary'),
                            cm.textSize({ px: 10 }),
                            cm.fontWeight('bold'),
                            cm.sp('px', 2),
                            cm.sp('py', 0.5),
                            cm.cornerRadius('default', 'bottom-left'),
                          )}
                        >
                          {t('forja.landing.mock.pr', {}, { defaultValue: 'PR' })}
                        </span>
                      ) : null}
                      <span
                        className={cm.cn(
                          cm.textColor('on-surface-variant'),
                          cm.fontWeight('medium'),
                          cm.w(6),
                          cm.textAlign('center'),
                        )}
                      >
                        {s.set}
                      </span>
                      <span
                        className={cm.cn(
                          cm.tabularNumbers,
                          cm.w(12),
                          cm.textAlign('right'),
                          cm.fontWeight(s.pr ? 'bold' : 'semibold'),
                          // text-safe primary — raw #e05030 is 3.92:1 on white
                          s.pr ? cm.textColor('primary-text') : '',
                        )}
                      >
                        {s.weight}
                      </span>
                      <span
                        className={cm.cn(cm.textColor('on-surface-variant'), cm.textSize('sm'))}
                      >
                        {t('forja.landing.mock.lbs', {}, { defaultValue: 'lbs' })}
                      </span>
                      <span
                        className={cm.cn(
                          cm.tabularNumbers,
                          cm.fontWeight('semibold'),
                          cm.w(8),
                          cm.textAlign('right'),
                        )}
                      >
                        {s.reps}
                      </span>
                      <span
                        className={cm.cn(cm.textColor('on-surface-variant'), cm.textSize('sm'))}
                      >
                        {t('forja.landing.mock.reps', {}, { defaultValue: 'reps' })}
                      </span>
                      {s.done ? (
                        <div
                          className={cm.cn(
                            cm.w(6),
                            cm.h(6),
                            cm.cornerRadius('default'),
                            cm.bgColor('primary', 20),
                            cm.display('flex'),
                            cm.alignItems('center'),
                            cm.justifyContent('center'),
                          )}
                        >
                          <span
                            className={cm.cn(
                              cm.iconGlyphFont,
                              cm.textColor('primary'),
                              cm.textSize('sm'),
                            )}
                            style={{ fontVariationSettings: "'FILL' 1" }}
                            aria-hidden="true"
                          >
                            check
                          </span>
                        </div>
                      ) : (
                        <div
                          className={cm.cn(
                            cm.w(6),
                            cm.h(6),
                            cm.cornerRadius('default'),
                            cm.borderWidth(),
                            cm.borderColor('outline'),
                          )}
                          aria-hidden="true"
                        />
                      )}
                    </div>
                  ))}
                </div>
                <div
                  className={cm.cn(
                    cm.w('full'),
                    cm.textAlign('center'),
                    cm.bgColor('surface-container-high'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-highest'),
                    cm.textColor('on-surface'),
                    cm.fontWeight('medium'),
                    cm.sp('py', 2),
                    cm.cornerRadius('default'),
                    cm.textSize('sm'),
                    cm.transition('colors'),
                  )}
                >
                  {t('forja.landing.mock.addSet', {}, { defaultValue: 'Add Set' })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Stat band */}
        <section
          className={cm.cn(
            cm.bgColor('accent'),
            cm.textColor('on-accent'),
            cm.w('full'),
            cm.sp('py', 12),
            cm.sp('mb', 20),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.sp('mx', 'auto'),
              cm.sp('px', 6),
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.gap(8),
              cm.textAlign('center'),
            )}
          >
            {[
              { value: '3.2M', key: 'sets', defaultLabel: 'sets logged' },
              { value: '47k', key: 'prs', defaultLabel: 'PRs broken' },
              { value: '128k', key: 'streaks', defaultLabel: 'streaks active' },
            ].map((s) => (
              <div
                key={s.key}
                className={cm.cn(
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.alignItems('center'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.fontWeight('extrabold'),
                    cm.textSize('4xl'),
                    cm.sp('mb', 2),
                    cm.tabularNumbers,
                  )}
                >
                  {s.value}
                </span>
                <span
                  className={cm.cn(
                    cm.textColor('on-accent', 70),
                    cm.fontWeight('medium'),
                    cm.textSize('lg'),
                  )}
                >
                  {t(`forja.landing.proof.${s.key}`, {}, { defaultValue: s.defaultLabel })}
                </span>
                <div
                  className={cm.cn(
                    cm.w(8),
                    cm.h(1),
                    cm.bgColor('primary'),
                    cm.cornerRadius('full'),
                    cm.sp('mt', 3),
                  )}
                  aria-hidden="true"
                />
              </div>
            ))}
          </div>
        </section>

        {/* Features */}
        <section
          id="features"
          className={cm.cn(cm.sp('px', 6), cm.sp('py', 16), cm.bgColor('surface-muted'))}
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.sp('mx', 'auto'))}>
            <div
              className={cm.cn(
                cm.textCenter,
                cm.sp('mb', 12),
                cm.flex({ direction: 'col', gap: 'sm' }),
                cm.maxW('2xl'),
                cm.sp('mx', 'auto'),
              )}
            >
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  // text-safe primary — #e05030 on #fafafa is 3.75:1 (axe fail)
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing({ em: 0.32 }),
                  cm.textColor('primary-text'),
                )}
              >
                {t('forja.landing.features.eyebrow', {}, { defaultValue: 'The toolkit' })}
              </span>
              <h2
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('4xl'),
                  cm.when({ from: 'md' }).textSize('5xl'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t(
                  'forja.landing.features.heading',
                  {},
                  { defaultValue: 'Strength data, no spreadsheets.' },
                )}
              </h2>
              <p className={cm.cn(cm.textSize('lg'), cm.textColor('on-surface-variant'))}>
                {t(
                  'forja.landing.features.body',
                  {},
                  {
                    defaultValue:
                      'Three tools you actually use: log sets, see progress, plan the next session.',
                  },
                )}
              </p>
            </div>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(3),
                cm.gap(6),
              )}
            >
              {FEATURES.map((f) => (
                <div
                  key={f.icon}
                  className={cm.cn(
                    cm.sp('p', 8),
                    cm.bgColor('surface'),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('surface-divider'),
                    cm.shadow('sm'),
                    cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
                    cm.transition('colors'),
                    'group',
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.sp('mb', 6),
                      cm.w(14),
                      cm.h(14),
                      cm.bgColor('primary', 15),
                      cm.cornerRadius('full'),
                      cm.textColor('primary'),
                      cm.when({ group: 'hover' }).scale(110),
                      cm.transition('transform'),
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))}
                    >
                      {f.icon}
                    </span>
                  </div>
                  <h3
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('bold'),
                      cm.sp('mb', 2),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t(f.titleKey, {}, { defaultValue: f.defaultTitle })}
                  </h3>
                  <p
                    className={cm.cn(cm.textColor('on-surface-variant'), cm.lineHeight('relaxed'))}
                  >
                    {t(f.bodyKey, {}, { defaultValue: f.defaultBody })}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Closing CTA */}
        <section
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 16),
            cm.maxW('4xl'),
            cm.sp('mx', 'auto'),
            cm.textAlign('center'),
          )}
        >
          <div
            className={cm.cn(
              cm.sp('p', 12),
              cm.bgColor('accent'),
              cm.textColor('on-accent'),
              cm.cornerRadius('xl'),
              cm.shadow('xl'),
              cm.position('relative'),
              cm.overflow('hidden'),
            )}
          >
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('top', -24),
                cm.offset('right', -24),
                cm.w(64),
                cm.h(64),
                cm.bgColor('primary', 20),
                cm.cornerRadius('full'),
                cm.blur('3xl'),
              )}
              aria-hidden="true"
            />
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'lg' }),
                cm.position('relative'),
                cm.zIndex(10),
              )}
            >
              <h2
                className={cm.cn(
                  cm.fontWeight('extrabold'),
                  cm.textSize('4xl'),
                  cm.when({ from: 'md' }).textSize('5xl'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('forja.landing.cta.title', {}, { defaultValue: 'Pick the bar up.' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.textColor('on-accent', 80),
                  cm.maxW('xl'),
                  cm.sp('mx', 'auto'),
                )}
              >
                {t(
                  'forja.landing.cta.body',
                  {},
                  {
                    defaultValue:
                      'Free forever for lifters tracking up to 5 templates. Pro unlocks 500 workouts, advanced progression, and CSV export.',
                  },
                )}
              </p>
              <div className={cm.flex({ justify: 'center', gap: 'sm' })}>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.sp('px', 8),
                    cm.sp('py', 3),
                    cm.fontWeight('semibold'),
                    ctaClass,
                    cm.shadow('lg'),
                  )}
                >
                  {t('forja.landing.cta.primary', {}, { defaultValue: 'Create free account' })}
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer
        className={cm.cn(
          cm.bgColor('accent'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('on-accent', undefined, 5),
        )}
      >
        <div
          className={cm.cn(
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.alignItems('center'),
            cm.sp('py', 16),
            cm.sp('px', 8),
            cm.textAlign('center'),
            cm.w('full'),
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
          )}
        >
          <span
            className={cm.cn(
              'wordmark-outline',
              cm.textSize('8xl'),
              cm.fontWeight('black'),
              cm.letterSpacing('tighter'),
              cm.sp('mb', 8),
              cm.display('block'),
              cm.userSelect('none'),
            )}
            aria-hidden="true"
          >
            {APP_NAME.toUpperCase()}
          </span>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(2),
              cm.when({ from: 'md' }).gridColumns(5),
              cm.gap(8),
              cm.sp('mb', 12),
              cm.w('full'),
              cm.textAlign('left'),
              cm.when({ from: 'md' }).textAlign('center'),
              cm.justifyItems('center'),
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            {FOOTER_LINKS.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                className={cm.cn(
                  cm.textColor('on-accent', 60),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t(l.key, {}, { defaultValue: l.defaultLabel })}
              </Link>
            ))}
          </div>
          <p className={cm.cn(cm.textColor('on-accent', 50), cm.sp('mt', 8), cm.textSize('xs'))}>
            {t(
              'forja.landing.footer.tagline',
              { appName: APP_NAME, tagline: APP_TAGLINE },
              { defaultValue: '© {{appName}} — {{tagline}}.' },
            )}
            {' — Built with '}
            <a
              href="https://molecule.dev"
              target="_blank"
              rel="noopener noreferrer"
              className={cm.cn(
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.fontWeight('medium'),
              )}
            >
              Molecule.dev
            </a>
          </p>
        </div>
      </footer>
    </div>
  )
}
