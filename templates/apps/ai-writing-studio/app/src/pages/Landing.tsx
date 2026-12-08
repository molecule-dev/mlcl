import { Link } from 'react-router'

import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { AISuggestionCard } from '../components/AISuggestionCard.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { DocumentStatusPill } from '../components/DocumentStatusPill.js'
import { SafeLink } from '../components/SafeLink.js'
import { WritingStreakHeroCard } from '../components/WritingStreakHeroCard.js'
import { loadContent } from '../config.js'

const FEATURES = [
  {
    key: 'aiAssistant',
    defaultTitle: `${APP_NAME} Intelligence`,
    defaultBody:
      'Suggestions that respect your voice — never replace it. Imagery, pacing, and clarity refinements appear inline as quiet recommendations.',
    icon: 'auto_awesome',
    get tint() {
      return getClassMap().textColor('primary')
    },
  },
  {
    key: 'editor',
    defaultTitle: 'Distraction-free canvas',
    defaultBody:
      'Lora serif at 18px, generous line height, paragraph spacing that respects long-form rhythm. Toolbar disappears when the cursor moves.',
    icon: 'edit_note',
    get tint() {
      return getClassMap().textColor('secondary')
    },
  },
  {
    key: 'seo',
    defaultTitle: 'SEO without the noise',
    defaultBody:
      'Readability score, keyword density, and meta-description hints — all served as a single circular gauge instead of a wall of red flags.',
    icon: 'travel_explore',
    get tint() {
      return getClassMap().textColor('info')
    },
  },
  {
    key: 'templates',
    defaultTitle: 'Templates worth starting from',
    defaultBody:
      'Newsletter, essay, blog post, landing page — every template includes a sample outline and tone preset so you start mid-thought.',
    icon: 'auto_stories',
    get tint() {
      return getClassMap().textColor('success')
    },
  },
] as const

const TESTIMONIALS = [
  {
    key: 'newsletter',
    quoteDefault:
      'Plume reads like an editor who knows when to step back. I drafted my newsletter twice as fast and it still sounds like me.',
    roleDefault: 'Independent newsletter author',
  },
  {
    key: 'content-lead',
    quoteDefault:
      'The SEO panel is the first one I have ever actually trusted. It tells me what to fix in plain English.',
    roleDefault: 'Content lead, indie magazine',
  },
] as const

interface PricingTier {
  key: string
  name: string
  price: string
  cadence: string
  bullets: string[]
  featured?: boolean
}

// Mirrors the tier ladder the API actually enforces (api/src/tiers.ts) and
// the /pricing page renders — names, prices, and limits must stay in sync.
const PRICING: PricingTier[] = [
  {
    key: 'free',
    name: 'Free',
    price: '$0',
    cadence: 'free forever',
    bullets: ['5 documents', '5 AI generations', '5 cover image generations'],
  },
  {
    key: 'pro',
    name: 'Pro',
    price: '$15',
    cadence: 'per month',
    bullets: [
      '500 documents',
      '500 AI generations + cover images',
      'Full SEO + readability suite',
      'Data export + 1-year history',
    ],
    featured: true,
  },
  {
    key: 'team',
    name: 'Team',
    price: '$49',
    cadence: 'per month',
    bullets: [
      'Everything in Pro',
      'Unlimited documents',
      'Unlimited AI + image generations',
      'Unlimited history retention',
    ],
  },
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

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
            cm.mxAuto,
          )}
        >
          <SafeLink
            to="/"
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.fontFamily('serif'),
              cm.textColor('primary'),
            )}
          >
            <BrandWordmark as="span" />
          </SafeLink>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'lg' }),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('flex'),
            )}
          >
            <a
              href="#features"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('primary'),
                cm.borderWidth(2, 'bottom'),
                cm.borderColor('primary'),
                cm.sp('pb', 1),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
              )}
            >
              {t('nav.features', {}, { defaultValue: 'Features' })}
            </a>
            <a
              href="#testimonials"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textMuted,
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.transition('colors'),
              )}
            >
              {t('landing.nav.testimonials', {}, { defaultValue: 'Testimonials' })}
            </a>
            <a
              href="#pricing"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textMuted,
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.transition('colors'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </a>
          </div>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.gradientDirection('r'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('primary-light'),
                  cm.textColor('white'),
                  cm.cornerRadius('lg'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                  cm.shadow('sm'),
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
                    cm.textMuted,
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                    cm.transition('colors'),
                    cm.display('hidden'),
                    cm.when({ from: 'sm' }).display('inline'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2),
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.gradientDirection('r'),
                    cm.gradientFrom('primary'),
                    cm.gradientTo('primary-light'),
                    cm.textColor('white'),
                    cm.cornerRadius('lg'),
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.transition('opacity'),
                    cm.shadow('sm'),
                  )}
                >
                  {t('landing.startWriting', {}, { defaultValue: 'Start writing' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        {/* Hero — centered stage with a radial wash, per the Stitch design */}
        <section
          className={cm.cn(cm.position('relative'), cm.overflow('hidden'), cm.bgColor('surface'))}
        >
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.appStyle('hero-radial-glow'),
              cm.pointerEvents('none'),
            )}
            aria-hidden="true"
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
                cm.maxW('3xl'),
                cm.sp('mx', 'auto'),
                cm.textAlign('center'),
                cm.spaceBetween(8, 'vertical'),
              )}
            >
              <div>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.sp('mb', 4),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('primary'),
                  )}
                >
                  {t(
                    'landing.eyebrow',
                    {},
                    { defaultValue: 'AI writing studio for serious writers' },
                  )}
                </p>
                <h1
                  className={cm.cn(
                    cm.sp('mb', 6),
                    cm.textSize('5xl'),
                    cm.when({ from: 'md' }).textSize({ px: 60 }),
                    cm.fontWeight('medium'),
                    cm.letterSpacing('tight'),
                    cm.lineHeight('tight'),
                    cm.fontFamily('serif'),
                  )}
                >
                  {t('landing.heroTitle.intelligence', {}, { defaultValue: 'Intelligence meets ' })}
                  <span className={cm.cn(cm.italic, cm.textColor('primary'))}>
                    {t('landing.heroTitle.eloquence', {}, { defaultValue: 'eloquence' })}
                  </span>
                </h1>
                <p
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.when({ from: 'md' }).textSize('2xl'),
                    cm.fontWeight('light'),
                    cm.sp('mb', 10),
                    cm.textMuted,
                    cm.maxW('2xl'),
                    cm.sp('mx', 'auto'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(
                    'landing.heroSubtitle',
                    { appName: APP_NAME },
                    {
                      defaultValue:
                        'A studio crafted for writers who care about their prose, pacing, and precision. {{appName}} drafts beside you — never instead of you.',
                    },
                  )}
                </p>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }),
                    cm.justifyContent('center'),
                  )}
                >
                  <Link
                    to="/signup"
                    className={cm.cn(
                      cm.sp('px', 6),
                      cm.sp('py', 3),
                      cm.fontWeight('medium'),
                      cm.bgColor('accent'),
                      'text-accent-ink',
                      cm.cornerRadius('lg'),
                      cm.when({ on: 'hover' }).bgColor('accent-hover'),
                      cm.transition('colors'),
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                      cm.shadow('sm'),
                      cm.whiteSpace('nowrap'),
                    )}
                  >
                    {t('landing.heroCta', {}, { defaultValue: 'Start your free trial' })}
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                      aria-hidden="true"
                    >
                      arrow_forward
                    </span>
                  </Link>
                  <Link
                    to="/login"
                    className={cm.cn(
                      cm.sp('px', 8),
                      cm.sp('py', 3),
                      cm.fontWeight('medium'),
                      cm.cornerRadius('lg'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                      cm.transition('colors'),
                    )}
                  >
                    {t('landing.heroSecondaryCta', {}, { defaultValue: 'See it in action' })}
                  </Link>
                </div>
                <p className={cm.cn(cm.sp('mt', 4), cm.textSize('sm'), cm.textMuted)}>
                  {t(
                    'landing.heroNote',
                    {},
                    { defaultValue: 'No credit card required. 14-day free trial.' },
                  )}
                </p>
              </div>

              {/* Sample hero card mirroring the auth'd dashboard hero */}
              <div className={cm.cn(cm.sp('pt', 4), cm.maxW('xl'), cm.sp('mx', 'auto'))}>
                <WritingStreakHeroCard
                  writerName={t('nav.you', {}, { defaultValue: 'You' })}
                  wordsThisWeek={12400}
                  dayStreak={14}
                  wordsChange={2240}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Showcase: editor mock + AI panel */}
        <section className={cm.cn(cm.position('relative'), cm.bgColor('surface-secondary'))}>
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.sp('py', 16),
              cm.when({ from: 'md' }).sp('py', 24),
            )}
          >
            <div
              className={cm.cn(
                cm.grid({ gap: 'xl' }),
                cm.gridColumns(1),
                cm.when({ from: 'lg' }).gridColumns(3),
                cm.alignItems('center'),
              )}
            >
              <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(2))}>
                <div
                  className={cm.cn(
                    cm.cornerRadius({ rem: 2 }),
                    cm.bgColor('surface'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.overflow('hidden'),
                  )}
                  style={{
                    boxShadow:
                      '0 24px 60px -20px color-mix(in srgb, var(--mol-color-primary) 18%, transparent)',
                  }}
                >
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'between' }),
                      cm.sp('px', 6),
                      cm.sp('py', 4),
                      cm.borderWidth(undefined, 'bottom'),
                      cm.borderColor('outline-variant'),
                    )}
                  >
                    <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                        aria-hidden="true"
                      >
                        menu_book
                      </span>
                      <span
                        className={cm.cn(
                          cm.fontWeight('bold'),
                          cm.fontFamily('serif'),
                          cm.textSize('lg'),
                        )}
                      >
                        {t(
                          'landing.sampleDocTitle',
                          {},
                          { defaultValue: 'The Architecture of Silence' },
                        )}
                      </span>
                    </div>
                    <DocumentStatusPill status="draft" />
                  </div>
                  <div className={cm.cn(cm.sp('p', 8), cm.when({ from: 'md' }).sp('p', 12))}>
                    <div
                      className={cm.cn(
                        cm.sp('mx', 'auto'),
                        cm.maxW({ px: 640 }),
                        cm.fontFamily('serif'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      <p
                        className={cm.cn(
                          cm.textSize({ px: 18 }),
                          cm.lineHeight({ ratio: 1.8 }),
                          cm.sp('mb', 6),
                        )}
                      >
                        {t(
                          'landing.sampleParagraph1',
                          {},
                          {
                            defaultValue:
                              'The city was never truly quiet. Even in the deepest hours of the night, a low hum vibrated through the concrete foundations — a mechanical heartbeat of subway trains and ventilation shafts.',
                          },
                        )}
                      </p>
                      <p className={cm.cn(cm.textSize({ px: 18 }), cm.lineHeight({ ratio: 1.8 }))}>
                        {t('landing.sampleParagraph2.before', {}, { defaultValue: 'But ' })}
                        <span className="ai-text-selection">
                          {t(
                            'landing.sampleParagraph2.highlight',
                            {},
                            {
                              defaultValue:
                                'standing on the balcony of the 42nd floor, Elias felt a profound sense of isolation',
                            },
                          )}
                        </span>
                        {t(
                          'landing.sampleParagraph2.after',
                          {},
                          { defaultValue: ' against the glass.' },
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
              <div className={cm.stack(4)}>
                <h2
                  className={cm.cn(
                    cm.textSize('3xl'),
                    cm.when({ from: 'md' }).textSize('4xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.fontFamily('serif'),
                  )}
                >
                  {t(
                    'landing.showcaseHeading',
                    {},
                    { defaultValue: 'A second pair of eyes — never a second author.' },
                  )}
                </h2>
                <p className={cm.cn(cm.textSize('base'), cm.textMuted, cm.lineHeight('relaxed'))}>
                  {t(
                    'landing.showcaseBody',
                    { appName: APP_NAME },
                    {
                      defaultValue:
                        'Highlight a sentence and {{appName}} offers a refinement. Accept it, tweak it, or wave it off. Suggestions are always tinted purple so you know what you wrote vs what was offered.',
                    },
                  )}
                </p>
                <AISuggestionCard
                  labelKey="landing.aiSuggestionLabel"
                  labelDefault="Enhance imagery"
                  suggestion={t(
                    'landing.aiSuggestionBody',
                    {},
                    {
                      defaultValue:
                        'standing on the balcony of the 42nd floor, Elias felt the city press against him — the wind sheared away the ambient hum, leaving him suspended in a frigid, silent void above the glowing grid.',
                    },
                  )}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Feature grid */}
        <section
          id="features"
          className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 20))}
        >
          <div className={cm.cn(cm.textCenter, cm.sp('mb', 12), cm.stack(3))}>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('common.whatYouGet', {}, { defaultValue: 'What you get' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.fontFamily('serif'),
              )}
            >
              {t('landing.featuresHeading', {}, { defaultValue: 'Tools that get out of the way' })}
            </h2>
          </div>
          <div
            className={cm.cn(
              cm.grid({ gap: 'lg' }),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(4),
            )}
          >
            {FEATURES.map((f) => (
              <div
                key={f.key}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 60),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.transition('transform'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'), f.tint)}
                  aria-hidden="true"
                >
                  {f.icon}
                </span>
                <h3
                  className={cm.cn(
                    cm.sp('mt', 4),
                    cm.sp('mb', 2),
                    cm.textSize('lg'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                </h3>
                <p className={cm.cn(cm.textSize('sm'), cm.textMuted, cm.lineHeight('relaxed'))}>
                  {t(`landing.feature.${f.key}.body`, {}, { defaultValue: f.defaultBody })}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Testimonials */}
        <section id="testimonials" className={cm.cn(cm.bgColor('surface-container-low'))}>
          <div className={cm.cn(cm.maxW('5xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 20))}>
            <div
              className={cm.cn(
                cm.grid({ gap: 'xl' }),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(2),
              )}
            >
              {TESTIMONIALS.map((q) => (
                <figure
                  key={q.key}
                  className={cm.cn(
                    cm.sp('p', 8),
                    cm.cornerRadius('2xl'),
                    cm.bgColor('surface'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize('4xl'),
                      cm.textColor('primary', 80),
                    )}
                    aria-hidden="true"
                  >
                    format_quote
                  </span>
                  <blockquote
                    className={cm.cn(
                      cm.sp('mt', 4),
                      cm.textSize('lg'),
                      cm.fontFamily('serif'),
                      cm.italic,
                      cm.lineHeight('relaxed'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t(`landing.testimonial.${q.key}.quote`, {}, { defaultValue: q.quoteDefault })}
                  </blockquote>
                  <figcaption className={cm.cn(cm.sp('mt', 6), cm.textSize('sm'))}>
                    <span className={cm.cn(cm.textMuted)}>
                      {t(`landing.testimonial.${q.key}.role`, {}, { defaultValue: q.roleDefault })}
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section
          id="pricing"
          className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 20))}
        >
          <div className={cm.cn(cm.textCenter, cm.sp('mb', 12), cm.stack(3))}>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('landing.pricingEyebrow', {}, { defaultValue: 'Pricing' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.fontFamily('serif'),
              )}
            >
              {t('landing.pricingHeading', {}, { defaultValue: 'Choose what fits your practice' })}
            </h2>
          </div>
          <div
            className={cm.cn(
              cm.grid({ gap: 'lg' }),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
            )}
          >
            {PRICING.map((p) => (
              <div
                key={p.key}
                className={cm.cn(
                  cm.sp('p', 8),
                  cm.flex({ direction: 'col' }),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.transition('shadow'),
                  cm.when({ on: 'hover' }).shadow('md'),
                  p.featured
                    ? cm.cn(
                        cm.borderColor('primary'),
                        cm.shadow('lg'),
                        cm.ring(2),
                        cm.ringColor('primary', 20),
                      )
                    : cm.borderColor('outline-variant'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('mb', 4),
                  )}
                >
                  <h3
                    className={cm.cn(
                      cm.textSize('lg'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tight'),
                    )}
                  >
                    {t(`landing.plan.${p.key}.name`, {}, { defaultValue: p.name })}
                  </h3>
                  {p.featured ? (
                    <span
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 1),
                        cm.roundedFull,
                        cm.fontWeight('bold'),
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.bgColor('primary'),
                        cm.textColor('white'),
                      )}
                    >
                      {t('landing.plan.popular', {}, { defaultValue: 'Most loved' })}
                    </span>
                  ) : null}
                </div>
                <div className={cm.cn(cm.flex({ align: 'baseline', gap: 'xs' }), cm.sp('mb', 6))}>
                  <span
                    className={cm.cn(
                      cm.textSize('5xl'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tighter'),
                    )}
                  >
                    {p.price}
                  </span>
                  <span className={cm.cn(cm.textSize('sm'), cm.textMuted)}>{p.cadence}</span>
                </div>
                <ul className={cm.cn(cm.stack(3), cm.sp('mb', 8), cm.flex1)}>
                  {p.bullets.map((bullet, i) => (
                    <li
                      key={i}
                      className={cm.cn(cm.flex({ align: 'start', gap: 'sm' }), cm.textSize('sm'))}
                    >
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textColor('primary'),
                          cm.textSize('base'),
                          cm.sp('mt', 0.5),
                        )}
                        aria-hidden="true"
                      >
                        check_circle
                      </span>
                      <span>
                        {t(`landing.plan.${p.key}.bullet.${i}`, {}, { defaultValue: bullet })}
                      </span>
                    </li>
                  ))}
                </ul>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.sp('py', 3),
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.textCenter,
                    cm.cornerRadius('full'),
                    cm.transition('colors'),
                    p.featured
                      ? cm.cn(
                          cm.bgColor('primary'),
                          cm.textColor('white'),
                          cm.when({ on: 'hover' }).bgColor('primary-dark'),
                        )
                      : cm.cn(
                          cm.bgColor('surface-container'),
                          cm.textColor('on-surface'),
                          cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                        ),
                  )}
                >
                  {t('landing.plan.cta', {}, { defaultValue: 'Start with this plan' })}
                </Link>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer
        className={cm.cn(
          cm.bgColor('background'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant'),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('py', 12),
            cm.flex({ direction: 'col', align: 'center', justify: 'between', gap: 'md' }),
            cm.when({ from: 'md' }).flexDirection('row'),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', gap: 'xs' }),
              cm.when({ from: 'md' }).alignItems('start'),
            )}
          >
            <BrandWordmark as="span" footer />
            <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
              {t(
                'landing.footerCopy',
                { tagline: APP_TAGLINE, year: new Date().getFullYear() },
                { defaultValue: '© {{year}} {{tagline}}' },
              )}
            </p>
          </div>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'lg', wrap: 'wrap' }))}>
            <LegalModalLinks
              linkClassName={cm.cn(
                cm.textSize('sm'),
                cm.textMuted,
                cm.when({ on: 'hover' }).textColor('accent'),
                cm.transition('colors'),
              )}
              appName={APP_NAME}
              loadContent={loadContent}
              privacyLabel={t('nav.privacy', {}, { defaultValue: 'Privacy' })}
              termsLabel={t('nav.terms', {}, { defaultValue: 'Terms' })}
            />
            <Link
              to="/login"
              className={cm.cn(
                cm.textSize('sm'),
                cm.textMuted,
                cm.when({ on: 'hover' }).textColor('accent'),
                cm.transition('colors'),
              )}
            >
              {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default Landing
export { Landing as LandingPage }
