import { Link, useNavigate } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BiasIndicator } from '../components/BiasIndicator.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { Footer } from '../components/Footer.js'
import { TopicChipsRow } from '../components/TopicChipsRow.js'

/** Spectrum sample cards — how three outlets frame the same story (Stitch design). */
const SPECTRUM_CARDS = [
  {
    key: 'left',
    source: 'The Guardian',
    icon: 'article',
    headlineKey: 'landing.spectrum.leftHeadline',
    defaultHeadline: 'Climate Summit Yields Urgent Pledges, But Activists Demand Action',
    excerptKey: 'landing.spectrum.leftExcerpt',
    defaultExcerpt:
      'World leaders agreed to ambitious new targets at today\u2019s summit, though frontline organizers insist the timeline remains critically inadequate.',
    bias: '20%',
    lifted: false,
  },
  {
    key: 'center',
    source: 'Reuters',
    icon: 'breaking_news_alt_1',
    headlineKey: 'landing.spectrum.centerHeadline',
    defaultHeadline: 'Nations Agree on Revised Emissions Targets at Global Summit',
    excerptKey: 'landing.spectrum.centerExcerpt',
    defaultExcerpt:
      'Delegates concluded the three-day conference with a signed agreement to reduce industrial emissions by 15% over the next decade.',
    bias: '50%',
    lifted: true,
  },
  {
    key: 'right',
    source: 'Wall Street Journal',
    icon: 'article',
    headlineKey: 'landing.spectrum.rightHeadline',
    defaultHeadline: 'New Climate Regulations Poised to Strain Industrial Sector',
    excerptKey: 'landing.spectrum.rightExcerpt',
    defaultExcerpt:
      'The latest international climate agreement introduces stringent regulatory hurdles that analysts warn could significantly impact manufacturing output.',
    bias: '80%',
    lifted: false,
  },
] as const

const SAMPLE_TOPICS = [
  { slug: 'world', label: 'World', icon: 'public', tint: 'world' as const, storyCount: 24 },
  {
    slug: 'business',
    label: 'Business',
    icon: 'trending_up',
    tint: 'business' as const,
    storyCount: 18,
  },
  { slug: 'tech', label: 'Tech', icon: 'memory', tint: 'tech' as const, storyCount: 31 },
  { slug: 'science', label: 'Science', icon: 'science', tint: 'science' as const, storyCount: 9 },
  {
    slug: 'sports',
    label: 'Sports',
    icon: 'sports_basketball',
    tint: 'sports' as const,
    storyCount: 14,
  },
  {
    slug: 'culture',
    label: 'Culture',
    icon: 'theater_comedy',
    tint: 'culture' as const,
    storyCount: 11,
  },
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()
  const navigate = useNavigate()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      {/* Top navigation */}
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
            cm.sp('px', 6),
            cm.sp('py', 4),
            cm.flex({ align: 'center', justify: 'between' }),
            cm.flexWrap('wrap'),
            cm.columnGap(4),
            cm.rowGap(2),
            cm.mxAuto,
          )}
        >
          <Link
            to="/"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.minW(0),
              cm.whiteSpace('nowrap'),
              cm.flexShrink(0),
            )}
          >
            {/* the nav Link already provides the destination — span avoids <a> inside <a> */}
            <BrandWordmark as="span" />
          </Link>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.minW(0))}>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.display('hidden'),
                cm.when({ from: 'sm' }).display('inline'),
                cm.whiteSpace('nowrap'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
              )}
            >
              {t('landing.pricingLink', {}, { defaultValue: 'Pricing' })}
            </Link>
            {isAuthenticated ? (
              <Link
                to="/home"
                data-mol-id="nav-go-to-dashboard"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontWeight('medium'),
                  cm.whiteSpace('nowrap'),
                  cm.flexShrink(0),
                  cm.cornerRadius('default'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).bgColor('primary-container'),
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
                    cm.whiteSpace('nowrap'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2),
                    cm.fontWeight('medium'),
                    cm.whiteSpace('nowrap'),
                    cm.flexShrink(0),
                    cm.cornerRadius('default'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).bgColor('primary-container'),
                  )}
                >
                  {t('landing.getStarted', {}, { defaultValue: 'Start reading' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        {/* Hero — gradient panel with editorial wordmark + sample story card */}
        <section className={cm.cn(cm.position('relative'), cm.overflow('hidden'))}>
          <div
            aria-hidden="true"
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary-container'),
              cm.gradientVia('surface'),
              cm.gradientTo('surface'),
              cm.pointerEvents('none'),
            )}
          />
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.sp('py', 20),
              cm.when({ from: 'md' }).sp('py', 28),
              cm.when({ from: 'lg' }).sp('py', 32),
              cm.position('relative'),
            )}
          >
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'lg' }).gridColumns(12),
                cm.gap(12),
                cm.alignItems('center'),
              )}
            >
              <div
                className={cm.cn(
                  cm.when({ from: 'lg' }).columnSpan(7),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.gap(8),
                )}
              >
                <h1
                  className={cm.cn(
                    cm.fontFamily('headline'),
                    cm.textSize('5xl'),
                    cm.when({ from: 'md' }).textSize({ rem: 3.5 }),
                    cm.when({ from: 'lg' }).textSize('7xl'),
                    cm.fontWeight('semibold'),
                    cm.letterSpacing({ em: -0.02 }),
                    cm.lineHeight({ ratio: 1.1 }),
                  )}
                >
                  {t(
                    'landing.heroTitle',
                    { tagline: APP_TAGLINE },
                    { defaultValue: '{{tagline}}' },
                  )}
                </h1>
                <p
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.textColor('on-surface-variant'),
                    cm.maxW('2xl'),
                    cm.lineHeight({ ratio: 1.6 }),
                  )}
                >
                  {t(
                    'landing.heroSubtitle',
                    { appName: APP_NAME },
                    {
                      defaultValue:
                        'Read every angle of every story. {{appName}} groups headlines from across the political spectrum so you know not just what happened, but how it is being told.',
                    },
                  )}
                </p>
                {/* Email capture — routes into signup with the address carried over */}
                <form
                  className={cm.cn(
                    cm.flex({ gap: 'md' }),
                    cm.maxW('md'),
                    cm.flexDirection('col'),
                    cm.when({ from: 'sm' }).flexDirection('row'),
                  )}
                  onSubmit={(e) => {
                    e.preventDefault()
                    const input = e.currentTarget.elements.namedItem('email')
                    const email = input instanceof HTMLInputElement ? input.value : ''
                    navigate(email ? `/signup?email=${encodeURIComponent(email)}` : '/signup')
                  }}
                >
                  <input
                    name="email"
                    type="email"
                    data-mol-id="landing-hero-email"
                    placeholder={t(
                      'landing.heroEmailPlaceholder',
                      {},
                      { defaultValue: 'Enter your email' },
                    )}
                    className={cm.cn(
                      cm.w('full'),
                      cm.cornerRadius('default'),
                      cm.bgColor('surface-container-low'),
                      cm.borderWidth(0),
                      cm.borderWidth(2, 'bottom'),
                      cm.borderColor('transparent'),
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.textColor('on-surface'),
                      cm.transition('colors'),
                      cm.when({ on: 'focus' }).borderColor('primary'),
                      cm.when({ on: 'focus' }).ring(0),
                      cm.when({ on: 'focus' }).outline('none'),
                    )}
                  />
                  <button
                    type="submit"
                    data-mol-id="landing-hero-submit"
                    className={cm.cn(
                      cm.sp('px', 6),
                      cm.sp('py', 3),
                      cm.fontWeight('medium'),
                      cm.cornerRadius('default'),
                      cm.bgColor('primary'),
                      cm.textColor('on-primary'),
                      cm.whiteSpace('nowrap'),
                      cm.transition('colors'),
                      cm.when({ on: 'hover' }).bgColor('primary-container'),
                    )}
                  >
                    {t('landing.heroCta', {}, { defaultValue: 'Start reading free' })}
                  </button>
                </form>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    'landing.heroSocialProof',
                    {},
                    { defaultValue: 'Join 50,000+ informed readers.' },
                  )}
                </p>
              </div>

              {/* Editorial photo — soft primary glow behind, per the Stitch design */}
              <div
                className={cm.cn(cm.when({ from: 'lg' }).columnSpan(5), cm.position('relative'))}
              >
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.inset(0),
                    cm.bgColor('primary-container', 10),
                    cm.blur({ px: 40 }),
                    cm.cornerRadius('full'),
                  )}
                  aria-hidden="true"
                />
                <img
                  src="https://picsum.photos/seed/vantage-editorial/800/1000"
                  alt={t(
                    'landing.heroImageAlt',
                    {},
                    {
                      defaultValue:
                        'High-angle view of scattered newspapers and magazines on a wooden desk in warm morning light',
                    },
                  )}
                  className={cm.cn(
                    cm.position('relative'),
                    cm.zIndex(10),
                    cm.aspectRatio([4, 5]),
                    cm.h('auto'),
                    cm.w('full'),
                    cm.cornerRadius('default'),
                    cm.objectFit('cover'),
                    cm.objectPosition('center'),
                    cm.shadow('xl'),
                    cm.shadowColor('primary', 5),
                  )}
                  loading="lazy"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Topic chips strip */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 12))}>
          <TopicChipsRow
            heading={t('landing.topicsHeading', {}, { defaultValue: 'Today across the spectrum' })}
            topics={SAMPLE_TOPICS}
          />
        </section>

        {/* Spectrum cards — three outlets, one story (Stitch design centerpiece) */}
        <section className={cm.bgColor('surface-container-low')}>
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 24))}>
            <div
              className={cm.cn(cm.sp('mb', 16), cm.textCenter, cm.maxW('2xl'), cm.sp('mx', 'auto'))}
            >
              <h2
                className={cm.cn(
                  cm.sp('mb', 4),
                  cm.fontFamily('headline'),
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('landing.spectrum.title', {}, { defaultValue: 'Read across the spectrum.' })}
              </h2>
              <p className={cm.cn(cm.textColor('on-surface-variant'), cm.lineHeight('relaxed'))}>
                {t(
                  'landing.spectrum.subtitle',
                  {},
                  {
                    defaultValue:
                      'See how different outlets cover the same breaking story. Our intelligence engine analyzes tone, facts, and omissions to present a complete picture.',
                  },
                )}
              </p>
            </div>
            <div
              className={cm.cn(
                cm.grid({ cols: 1, gap: 'lg' }),
                cm.when({ from: 'md' }).gridColumns(3),
                cm.alignItems('start'),
              )}
            >
              {SPECTRUM_CARDS.map((card) => (
                <article
                  key={card.key}
                  className={cm.cn(
                    cm.flex({ direction: 'col', gap: 'md' }),
                    cm.sp('p', 6),
                    cm.cornerRadius('default'),
                    cm.bgColor('surface-container-lowest'),
                    card.lifted &&
                      cm.cn(
                        cm.shadow({ x: 0, y: 8, blur: 32, color: 'primary', alpha: 8 }),
                        cm.position('relative'),
                        cm.zIndex(10),
                        cm.when({ from: 'md' }).translateY(-4),
                      ),
                  )}
                >
                  <div className={cm.flex({ justify: 'between', align: 'start' })}>
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.sp('px', 2),
                        cm.sp('py', 1),
                        cm.cornerRadius('default'),
                        cm.bgColor('surface-container-high'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {card.source}
                    </span>
                    <span
                      className={cm.cn(
                        'material-symbols-outlined',
                        card.lifted ? cm.textColor('tertiary') : cm.textColor('outline-variant'),
                      )}
                      aria-hidden="true"
                    >
                      {card.icon}
                    </span>
                  </div>
                  <h3
                    className={cm.cn(
                      cm.fontFamily('headline'),
                      cm.sp('mt', 2),
                      cm.textSize('xl'),
                      cm.lineHeight('snug'),
                    )}
                  >
                    {t(card.headlineKey, {}, { defaultValue: card.defaultHeadline })}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.flexGrow(),
                      cm.lineClamp(3),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(card.excerptKey, {}, { defaultValue: card.defaultExcerpt })}
                  </p>
                  <div>
                    <div
                      className={cm.cn(
                        cm.flex({ justify: 'between' }),
                        // text-on-surface-variant, NOT text-outline — the outline
                        // token is a border color (#e5e7eb on white = 1.23:1);
                        // as 12px label text it was an axe serious contrast fail.
                        cm.textSize('xs'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      <span>{t('landing.spectrum.left', {}, { defaultValue: 'Left' })}</span>
                      <span>{t('landing.spectrum.center', {}, { defaultValue: 'Center' })}</span>
                      <span>{t('landing.spectrum.right', {}, { defaultValue: 'Right' })}</span>
                    </div>
                    <div className="bias-track">
                      <div className="bias-indicator" style={{ left: card.bias }} />
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Bias spectrum demo strip — Vantage's signature feature */}
        <section
          className={cm.cn(
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 40),
            cm.bgColor('surface-container-lowest'),
          )}
        >
          <div className={cm.cn(cm.maxW('5xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 20))}>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('orange-800'),
                cm.when({ dark: true }).textColor('secondary'),
                cm.sp('mb', 3),
                cm.textAlign('center'),
              )}
            >
              {t('landing.spectrumEyebrow', {}, { defaultValue: 'Bias awareness, built in' })}
            </p>
            <h2
              className={cm.cn(
                cm.sp('mb', 6),
                cm.textCenter,
                cm.fontFamily('headline'),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t(
                'landing.spectrumHeading',
                {},
                { defaultValue: 'Every source plotted. No mystery.' },
              )}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.sp('mb', 10),
                cm.textCenter,
                cm.textColor('on-surface-variant'),
                cm.maxW('2xl'),
                cm.sp('mx', 'auto'),
              )}
            >
              {t(
                'landing.spectrumBody',
                {},
                {
                  defaultValue:
                    'A transparent left-to-right scale shows where each outlet sits. The cursor below shows the average bias for the demo headline above.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.maxW('xl'),
                cm.mxAuto,
                cm.sp('p', 6),
                cm.bgColor('surface'),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.shadow('sm'),
              )}
            >
              <BiasIndicator value={-0.2} variant="spectrum" />
            </div>
          </div>
        </section>

        {/* CTA strip */}
        <section
          className={cm.cn(
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.sp('py', 16),
              cm.textAlign('center'),
            )}
          >
            <h3
              className={cm.cn(
                cm.textSize('3xl'),
                cm.sp('mb', 4),
                cm.fontFamily('headline'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('landing.ctaHeading', {}, { defaultValue: 'See the news from every angle' })}
            </h3>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.sp('mb', 8),
                cm.textColor('on-surface-variant'),
                cm.maxW('xl'),
                cm.sp('mx', 'auto'),
              )}
            >
              {t(
                'landing.ctaBody',
                {},
                {
                  defaultValue:
                    'No paywall, no algorithm. Just transparent multi-source coverage of every story.',
                },
              )}
            </p>
            <Link
              to="/signup"
              className={cm.cn(
                cm.sp('px', 10),
                cm.sp('py', 4),
                cm.fontWeight('medium'),
                cm.cornerRadius('default'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).bgColor('primary-container'),
              )}
            >
              {t('landing.heroCta', {}, { defaultValue: 'Start reading free' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.sp('py', 8),
          cm.textCenter,
          cm.textSize('sm'),
          cm.bgColor('surface'),
          cm.textColor('on-surface-variant'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant'),
        )}
      >
        <Footer />
        <p className={cm.sp('mt', 4)}>
          {t(
            'landing.copyright',
            { year: new Date().getFullYear(), app: APP_NAME },
            { defaultValue: '© {{year}} {{app}}. Read the spectrum.' },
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
      </footer>
    </div>
  )
}
