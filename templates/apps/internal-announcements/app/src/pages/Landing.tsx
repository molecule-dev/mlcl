/**
 * Landing — Herald public marketing home.
 *
 * Trio: gradient hero (with sample auth'd-feed mirror) → why-Herald triad
 * → embedded sample announcement (logged-out preview of the feed) → CTA
 * strip + footer.
 *
 * Translated from forum/Landing.tsx using the Herald indigo + cyan
 * palette and "signal above the noise" voice from DESIGN.md.
 */
import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { AnnouncementCard } from '../components/AnnouncementCard.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { Footer } from '../components/Footer.js'
import { SAMPLE_FEED } from '../components/SampleData.js'
import { ThemeToggle } from '../components/ThemeToggle.js'

const HERO_PREVIEW = SAMPLE_FEED[0]!

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <div
      className={cm.cn(cm.flex({ direction: 'col' }), cm.minH('screen'), cm.bgColor('background'))}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 6),
          cm.sp('py', 4),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 30),
          cm.bgColor('surface'),
        )}
      >
        <Link to="/" className={cm.cn(cm.flex({ direction: 'col' }))}>
          <BrandWordmark as="span" withTagline />
        </Link>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
          <Link
            to="/pricing"
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('inline'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
          </Link>
          <ThemeToggle />
          {isAuthenticated ? (
            <Link
              to="/feed"
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.cornerRadius('full'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.when({ on: 'hover' }).bgColor('primary-active'),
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
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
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
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).bgColor('primary-active'),
                  cm.transition('colors'),
                )}
              >
                {t('common.startFree', {}, { defaultValue: 'Start free' })}
              </Link>
            </>
          )}
        </div>
      </header>

      <main className={cm.cn(cm.flex1, cm.overflow('hidden'))}>
        <section
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 16),
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', justify: 'between' }),
              cm.sp('p', 10),
              cm.position('relative'),
              cm.maxW({ px: 1120 }),
              cm.sp('mx', 'auto'),
              cm.cornerRadius({ rem: 2 }),
              cm.overflow('hidden'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-container'),
              cm.textColor('white'),
            )}
            style={{ minHeight: 360 }}
          >
            <div className={cm.cn(cm.position('relative'), cm.zIndex(10), cm.maxW('3xl'))}>
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.sp('mb', 4),
                  cm.display('inline-block'),
                  cm.textSize({ px: 11 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary-fixed', 80),
                )}
              >
                {t(
                  'landing.heroEyebrow',
                  { tagline: APP_TAGLINE },
                  { defaultValue: 'Internal comms — {{tagline}}' },
                )}
              </span>
              <h1
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.sp('mb', 6),
                  cm.textSize('5xl'),
                  cm.when({ from: 'md' }).textSize('6xl'),
                  cm.when({ from: 'lg' }).textSize('7xl'),
                  cm.letterSpacing('tight'),
                  cm.lineHeight({ ratio: 0.95 }),
                  cm.fontWeight('extrabold'),
                )}
              >
                {t(
                  'landing.heroHeadline',
                  {},
                  { defaultValue: 'The announcements that have to land — actually do.' },
                )}
              </h1>
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.sp('mb', 8),
                  cm.maxW('xl'),
                  cm.lineHeight('relaxed'),
                  cm.textColor('primary-fixed', 90),
                )}
              >
                {t(
                  'landing.heroLede',
                  { appName: APP_NAME },
                  {
                    defaultValue:
                      '{{appName}} is the announcement layer for mid-to-large companies. Priority levels, explicit acknowledgments, and threaded discussion — so signal stops drowning in chat noise.',
                  },
                )}
              </p>
              <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.flexWrap('wrap'))}>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.fontWeight('bold'),
                    cm.sp('px', 6),
                    cm.sp('py', 3),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface'),
                    cm.textColor('primary'),
                    cm.when({ on: 'hover' }).translateY(-0.5),
                    cm.transition('transform'),
                    cm.shadow('sm'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
                    arrow_forward
                  </span>
                  {t('landing.heroCtaPrimary', {}, { defaultValue: 'Start your workspace' })}
                </Link>
                <Link
                  to="/pricing"
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.fontWeight('semibold'),
                    cm.sp('px', 6),
                    cm.sp('py', 3),
                    cm.cornerRadius('full'),
                    cm.borderWidth(),
                    cm.borderColor('surface', undefined, 40),
                    cm.textColor('white'),
                    cm.when({ on: 'hover' }).bgColor('surface', 10),
                    cm.backdropBlur('md'),
                    cm.transition('colors'),
                  )}
                >
                  {t('landing.heroCtaSecondary', {}, { defaultValue: 'Compare plans' })}
                </Link>
              </div>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'lg' }),
                  cm.sp('mt', 10),
                  cm.textSize('sm'),
                  cm.flexWrap('wrap'),
                  cm.textColor('primary-fixed', 80),
                )}
              >
                <div className={cm.cn(cm.flex({ direction: 'col' }))}>
                  <span
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('3xl'),
                      cm.textColor('white'),
                    )}
                  >
                    {t('landing.heroStat1', {}, { defaultValue: '94%' })}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textSize('xs'),
                    )}
                  >
                    {t('landing.heroStat1Label', {}, { defaultValue: 'Median ack rate' })}
                  </span>
                </div>
                <div className={cm.cn(cm.flex({ direction: 'col' }))}>
                  <span
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('3xl'),
                      cm.textColor('white'),
                    )}
                  >
                    {t('landing.heroStat2', {}, { defaultValue: '4h' })}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textSize('xs'),
                    )}
                  >
                    {t('landing.heroStat2Label', {}, { defaultValue: 'Median time to ack' })}
                  </span>
                </div>
                <div className={cm.cn(cm.flex({ direction: 'col' }))}>
                  <span
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('3xl'),
                      cm.textColor('white'),
                    )}
                  >
                    {t('landing.heroStat3', {}, { defaultValue: '1,200+' })}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textSize('xs'),
                    )}
                  >
                    {t(
                      'landing.heroStat3Label',
                      { appName: APP_NAME },
                      { defaultValue: 'Teams using {{appName}}' },
                    )}
                  </span>
                </div>
              </div>
            </div>
            <div
              className={cm.cn(
                cm.w(80),
                cm.h(80),
                cm.roundedFull,
                cm.position('absolute'),
                cm.offset('right', -24),
                cm.offset('bottom', -24),
                cm.bgColor('surface', 10),
                cm.blur('3xl'),
              )}
              aria-hidden="true"
            />
            <div
              className={cm.cn(
                cm.w(20),
                cm.h(20),
                cm.roundedFull,
                cm.position('absolute'),
                cm.offset('right', 16),
                cm.offset('top', 12),
                cm.bgColor('secondary', 40),
                cm.blur('xl'),
              )}
              aria-hidden="true"
            />
          </div>
        </section>

        <section
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('pb', 16),
            cm.maxW({ px: 1120 }),
            cm.sp('mx', 'auto'),
          )}
        >
          <div className={cm.cn(cm.sp('mb', 6), cm.textAlign('center'))}>
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 11 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t(
                'landing.featuresEyebrow',
                { appName: APP_NAME },
                { defaultValue: 'How {{appName}} works' },
              )}
            </span>
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.sp('mt', 2),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.featuresTitle', {}, { defaultValue: 'Three jobs, on the same page.' })}
            </h2>
          </div>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gap(4),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
            )}
          >
            {[
              {
                icon: 'flag',
                title: t('landing.feature1Title', {}, { defaultValue: 'Priority that survives' }),
                body: t(
                  'landing.feature1Body',
                  {},
                  {
                    defaultValue:
                      'Urgent, Pinned, Normal, FYI — colored left-borders and pills make priority readable at a glance, never by color alone.',
                  },
                ),
                accent: 'var(--color-priority-urgent, #dc2626)',
              },
              {
                icon: 'task_alt',
                title: t('landing.feature2Title', {}, { defaultValue: 'Acks as first-class' }),
                body: t(
                  'landing.feature2Body',
                  {},
                  {
                    defaultValue:
                      'Visible progress bar, audit trail, and ack-only digests for the people who never opened the post — no more "did you see it?".',
                  },
                ),
                accent: 'var(--color-acknowledged, #059669)',
              },
              {
                icon: 'forum',
                title: t(
                  'landing.feature3Title',
                  {},
                  { defaultValue: 'Discussion that compounds' },
                ),
                body: t(
                  'landing.feature3Body',
                  {},
                  {
                    defaultValue:
                      'Threaded comments live next to the post — context stays attached, instead of scattered across chat backchannels.',
                  },
                ),
                accent: 'var(--mol-color-primary, #4f46e5)',
              },
            ].map((feature) => (
              <div
                key={feature.title}
                className={cm.cn(
                  cm.flex({ direction: 'col', gap: 'sm' }),
                  cm.sp('p', 6),
                  cm.accentCard({ tone: 'custom' }),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.bgColor('surface'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.when({ on: 'hover' }).shadow('sm'),
                  cm.transition('all'),
                )}
                style={{ ['--mol-accent' as string]: feature.accent }}
              >
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(10),
                    cm.h(10),
                    cm.roundedFull,
                  )}
                  style={{ backgroundColor: `${feature.accent}1f`, color: feature.accent }}
                  aria-hidden="true"
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}>{feature.icon}</span>
                </span>
                <h3
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize('lg'),
                    cm.letterSpacing('tight'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {feature.title}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {feature.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('pb', 16),
            cm.maxW({ px: 920 }),
            cm.sp('mx', 'auto'),
          )}
        >
          <div className={cm.cn(cm.sp('mb', 6))}>
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 11 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('landing.previewEyebrow', {}, { defaultValue: 'A peek inside' })}
            </span>
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.sp('mt', 2),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.previewTitle', {}, { defaultValue: 'What teams see in the feed.' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('mt', 1),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'landing.previewSubtitle',
                {},
                {
                  defaultValue:
                    'A live sample card. Same component your team will see — gradient priority border, ack progress, and threaded comments one tap away.',
                },
              )}
            </p>
          </div>
          <AnnouncementCard announcement={HERO_PREVIEW} />
        </section>

        <section
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('pb', 20),
            cm.maxW({ px: 1120 }),
            cm.sp('mx', 'auto'),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', gap: 'md' }),
              cm.sp('p', 10),
              cm.cornerRadius('2xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
              cm.bgColor('surface'),
              cm.textAlign('center'),
            )}
          >
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 11 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('landing.ctaEyebrow', {}, { defaultValue: 'Ready when you are' })}
            </span>
            <h3
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'landing.ctaHeadline',
                {},
                { defaultValue: 'Stop drowning your important messages.' },
              )}
            </h3>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.maxW('xl'),
                cm.textColor('on-surface-variant'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'landing.ctaBody',
                { appName: APP_NAME },
                {
                  defaultValue:
                    'Spin up a {{appName}} workspace in two minutes. Start on the Free plan — no card required.',
                },
              )}
            </p>
            <Link
              to="/signup"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.fontWeight('bold'),
                cm.sp('px', 8),
                cm.sp('py', 3),
                cm.cornerRadius('full'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.when({ on: 'hover' }).bgColor('primary-active'),
                cm.transition('colors'),
              )}
            >
              {t('auth.signup.createYourWorkspace', {}, { defaultValue: 'Create your workspace' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>arrow_forward</span>
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}

export default Landing
