import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { Footer } from '../components/Footer.js'
import { PublicNav } from '../components/PublicNav.js'

// The three design feature cards — titles/copy mirror the Stitch design
// ("AI Tone Tuning" / "Smart Templates" / "Performance Analytics").
const FEATURES = [
  {
    key: 'tone',
    defaultTitle: 'AI Tone Tuning',
    defaultBody: `Adjust the nuance of your message. From Assertive to Empathetic, ensure your intent is perfectly captured.`,
    icon: 'tune',
    accent: 'primary' as const,
  },
  {
    key: 'templates',
    defaultTitle: 'Smart Templates',
    defaultBody:
      'Access a library of high-converting structures for sales, recruiting, and internal communications.',
    icon: 'article',
    accent: 'secondary' as const,
  },
  {
    key: 'analytics',
    defaultTitle: 'Performance Analytics',
    defaultBody: `Gain insights into readability, clarity, and engagement metrics before you hit send.`,
    icon: 'insights',
    accent: 'primary' as const,
  },
] as const

const ACCENT_BG = {
  get primary() {
    return getClassMap().cn(
      getClassMap().bgColor('primary', 10),
      getClassMap().textColor('primary'),
    )
  },
  get secondary() {
    return getClassMap().cn(
      getClassMap().bgColor('secondary', 10),
      getClassMap().textColor('secondary'),
    )
  },
}

/* Decorative wordmarks for the social-proof band (stand-ins for the design's
   grayscale logo strip — no external images so the page renders offline). */
const LOGOS = [
  { key: 'atlas', name: 'Atlas & Co' },
  { key: 'northwind', name: 'Northwind' },
  { key: 'helios', name: 'Helios Labs' },
  { key: 'meridian', name: 'Meridian' },
  { key: 'cobalt', name: 'Cobalt Partners' },
] as const

const CTA_GRADIENT = {
  background: 'linear-gradient(90deg, var(--color-primary-hover) 0%, var(--color-primary) 100%)',
}

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <PublicNav />

      <main>
        {/* Hero — centered headline + subcopy, CTA pair, then the product
            mockup card (editor + AI panel) floating on a soft brand glow. */}
        <section className={cm.cn(cm.position('relative'), cm.overflow('hidden'))}>
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.sp('mx', 'auto'),
              cm.sp('px', 6),
              cm.sp('pt', 16),
              cm.sp('pb', 24),
              cm.textAlign('center'),
              cm.position('relative'),
            )}
          >
            <h1
              className={cm.cn(
                cm.sp('mb', 6),
                cm.textSize('5xl'),
                cm.when({ from: 'md' }).textSize('7xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tighter'),
                cm.lineHeight('tight'),
              )}
              style={{ letterSpacing: '-0.02em' }}
            >
              {t('landing.heroTitle', {}, { defaultValue: 'Every word, perfected.' })}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('xl'),
                cm.when({ from: 'md' }).textSize('2xl'),
                cm.textColor('on-surface-variant'),
                cm.maxW('3xl'),
                cm.sp('mx', 'auto'),
                cm.sp('mb', 10),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'landing.heroSubtitle',
                { tagline: APP_TAGLINE, app: APP_NAME },
                {
                  defaultValue: `${APP_NAME} writes high-stakes emails with you — sales outreach, recruiting, executive intros — in the tone you want, the moment you need it.`,
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'md', wrap: 'wrap' }),
              )}
            >
              <Link
                to="/signup"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.fontWeight('medium'),
                  cm.display('inline-flex'),
                  cm.w('full'),
                  cm.when({ from: 'sm' }).w('auto'),
                  cm.textColor('white'),
                  cm.cornerRadius('xl'),
                  cm.transition('opacity'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.textSize('lg'),
                )}
                style={{
                  background: CTA_GRADIENT.background,
                  boxShadow:
                    '0 12px 40px color-mix(in srgb, var(--color-primary) 15%, transparent)',
                }}
              >
                {t('landing.heroCta', {}, { defaultValue: 'Start writing' })}
              </Link>
              <Link
                to="/login"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.fontWeight('medium'),
                  cm.display('inline-flex'),
                  cm.w('full'),
                  cm.when({ from: 'sm' }).w('auto'),
                  cm.bgColor('surface-container-high'),
                  cm.textColor('primary'),
                  cm.cornerRadius('xl'),
                  cm.fontWeight('medium'),
                  cm.textSize('lg'),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-highest'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
            </div>

            {/* Stylized product mockup */}
            <div
              className={cm.cn(
                cm.sp('mt', 20),
                cm.position('relative'),
                cm.maxW('5xl'),
                cm.sp('mx', 'auto'),
                cm.textAlign('left'),
              )}
            >
              <div
                aria-hidden="true"
                className={cm.cn(
                  cm.position('absolute'),
                  cm.inset(0),
                  cm.cornerRadius('full'),
                  cm.blur('3xl'),
                )}
                style={{
                  background: 'color-mix(in srgb, var(--color-primary) 5%, transparent)',
                }}
              />
              <div
                className={cm.cn(
                  cm.position('relative'),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('xl'),
                  cm.overflow('hidden'),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.when({ from: 'md' }).flexDirection('row'),
                  cm.borderWidth(),
                  cm.borderColor('surface-container-low'),
                )}
                style={{
                  boxShadow:
                    '0 20px 60px color-mix(in srgb, var(--color-primary) 10%, transparent)',
                }}
              >
                {/* Editor pane */}
                <div
                  className={cm.cn(
                    cm.flexFactor(1),
                    cm.sp('p', 8),
                    cm.when({ from: 'md' }).sp('p', 12),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.sp('mb', 6),
                      cm.borderWidth(undefined, 'bottom'),
                      cm.borderColor('surface-container-low'),
                      cm.sp('pb', 4),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.textColor('on-surface-variant'),
                        cm.textSize('sm'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('wider'),
                      )}
                    >
                      {t('landing.mockup.toLabel', {}, { defaultValue: 'To:' })}
                    </span>
                    <span
                      className={cm.cn(
                        cm.bgColor('surface-container-low'),
                        cm.sp('px', 3),
                        cm.sp('py', 1),
                        cm.cornerRadius('full'),
                        cm.textSize('sm'),
                        cm.fontWeight('medium'),
                      )}
                    >
                      {t(
                        'landing.mockup.toValue',
                        {},
                        { defaultValue: 'executive.team@company.com' },
                      )}
                    </span>
                  </div>
                  <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.sp('mb', 8))}>
                    <span
                      className={cm.cn(
                        cm.textColor('on-surface-variant'),
                        cm.textSize('sm'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('wider'),
                      )}
                    >
                      {t('landing.mockup.subjectLabel', {}, { defaultValue: 'Subject:' })}
                    </span>
                    <span className={cm.cn(cm.textSize('lg'), cm.fontWeight('medium'))}>
                      {t(
                        'landing.mockup.subjectValue',
                        {},
                        { defaultValue: 'Q3 Strategy Alignment & Key Deliverables' },
                      )}
                    </span>
                  </div>
                  <div
                    className={cm.cn(
                      'font-georgia',
                      cm.textSize('lg'),
                      cm.lineHeight('relaxed'),
                      cm.textColor('on-surface'),
                      cm.spaceBetween(6, 'vertical'),
                    )}
                  >
                    <p>{t('landing.mockup.letterSalutation', {}, { defaultValue: 'Team,' })}</p>
                    <p>
                      {t(
                        'landing.mockup.letterBody',
                        {},
                        {
                          defaultValue:
                            'As we close out a successful quarter, I want to pivot our focus to the upcoming deliverables. Our primary objective remains accelerating market penetration in the EMEA region.',
                        },
                      )}
                    </p>
                    <p>
                      {t(
                        'landing.mockup.letterAsk',
                        {},
                        {
                          defaultValue:
                            'Please review the attached brief and come prepared with initial resource allocations by Thursday.',
                        },
                      )}
                    </p>
                    <p>
                      {t('landing.mockup.letterSignoff', {}, { defaultValue: 'Best regards,' })}
                      <br />
                      {t(
                        'landing.mockup.letterSignature',
                        {},
                        { defaultValue: 'Director of Strategy' },
                      )}
                    </p>
                  </div>
                </div>

                {/* AI suggestions pane */}
                <div
                  className={cm.cn(
                    cm.w('full'),
                    cm.when({ from: 'md' }).w(80),
                    cm.bgColor('surface-container-low'),
                    cm.borderWidth(undefined, 'top'),
                    cm.when({ from: 'md' }).borderWidth(0, 'top'),
                    cm.when({ from: 'md' }).borderWidth(undefined, 'left'),
                    cm.borderColor('surface-container'),
                    cm.sp('p', 6),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.sp('mb', 6),
                      cm.textColor('primary'),
                    )}
                  >
                    <span
                      className={cm.cn('material-symbols-outlined')}
                      style={{ fontVariationSettings: "'FILL' 1" }}
                      aria-hidden="true"
                    >
                      auto_awesome
                    </span>
                    <span className={cm.fontWeight('medium')}>
                      {t(
                        'landing.mockup.assistantName',
                        { app: APP_NAME },
                        { defaultValue: `${APP_NAME} Assistant` },
                      )}
                    </span>
                  </div>
                  <div className={cm.cn(cm.spaceBetween(4, 'vertical'))}>
                    <div
                      className={cm.cn(
                        cm.bgColor('surface-container-lowest'),
                        cm.sp('p', 4),
                        cm.cornerRadius('xl'),
                        cm.shadow('sm'),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.bgColor('secondary-container'),
                          cm.textColor('on-secondary-container'),
                          cm.sp('px', 2),
                          cm.sp('py', 0.5),
                          cm.cornerRadius('full'),
                          cm.textSize('xs'),
                          cm.fontWeight('semibold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('wider'),
                        )}
                      >
                        {t('landing.mockup.badgeRefineTone', {}, { defaultValue: 'Refine Tone' })}
                      </span>
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.textColor('on-surface-variant'),
                          cm.sp('mt', 2),
                          cm.sp('mb', 3),
                        )}
                      >
                        {t(
                          'landing.mockup.suggestionTone',
                          {},
                          {
                            defaultValue:
                              'Make the objective sound more authoritative and action-oriented.',
                          },
                        )}
                      </p>
                      <span
                        className={cm.cn(
                          cm.textColor('primary'),
                          cm.textSize('sm'),
                          cm.fontWeight('medium'),
                          cm.when({ on: 'hover' }).textDecoration('underline'),
                          cm.cursor('default'),
                        )}
                      >
                        {t(
                          'landing.mockup.applySuggestion',
                          {},
                          { defaultValue: 'Apply Suggestion' },
                        )}
                      </span>
                    </div>
                    <div
                      className={cm.cn(
                        cm.bgColor('surface-container-lowest'),
                        cm.sp('p', 4),
                        cm.cornerRadius('xl'),
                        cm.shadow('sm'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant', undefined, 15),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.bgColor('surface-container-highest'),
                          cm.textColor('on-surface'),
                          cm.sp('px', 2),
                          cm.sp('py', 0.5),
                          cm.cornerRadius('full'),
                          cm.textSize('xs'),
                          cm.fontWeight('semibold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('wider'),
                        )}
                      >
                        {t('landing.mockup.badgeClarity', {}, { defaultValue: 'Clarity Check' })}
                      </span>
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.textColor('on-surface-variant'),
                          cm.sp('mt', 2),
                        )}
                      >
                        {t(
                          'landing.mockup.suggestionClarity',
                          {},
                          {
                            defaultValue:
                              'Specify the exact time on Thursday for the resource allocations.',
                          },
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Social-proof band */}
        <section
          className={cm.cn(
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('surface-container-low'),
            cm.bgColor('surface-container-lowest'),
            cm.sp('py', 10),
          )}
        >
          <div
            className={cm.cn(cm.maxW('7xl'), cm.sp('mx', 'auto'), cm.sp('px', 6), cm.textCenter)}
          >
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 6),
              )}
            >
              {t('landing.trustedLabel', {}, { defaultValue: 'Trusted by professionals at' })}
            </p>
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.flexWrap('wrap'),
                cm.justifyContent('center'),
                cm.alignItems('center'),
                cm.gap(8),
                cm.when({ from: 'md' }).gap(16),
                cm.opacity(50),
                cm.grayscale(),
              )}
            >
              {LOGOS.map((logo) => (
                <span
                  key={logo.key}
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('tight'),
                    cm.textColor('on-surface'),
                    cm.whiteSpace('nowrap'),
                  )}
                >
                  {t(`landing.logo.${logo.key}`, {}, { defaultValue: logo.name })}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Feature grid */}
        <section
          id="features"
          className={cm.cn(cm.maxW('7xl'), cm.sp('mx', 'auto'), cm.sp('px', 6), cm.sp('py', 24))}
        >
          <div className={cm.cn(cm.textCenter, cm.sp('mb', 16))}>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
                cm.sp('mb', 4),
              )}
            >
              {t('landing.featuresHeading', {}, { defaultValue: 'Precision in every paragraph.' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.textColor('on-surface-variant'),
                cm.maxW('2xl'),
                cm.sp('mx', 'auto'),
              )}
            >
              {t(
                'landing.featuresSubheading',
                { app: APP_NAME },
                {
                  defaultValue:
                    'Elevate your communication with tools designed for the modern professional.',
                },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.grid({ gap: 'lg' }),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(3),
            )}
          >
            {FEATURES.map((f) => (
              <div
                key={f.key}
                className={cm.cn(
                  cm.sp('p', 8),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('xl'),
                  cm.transition('colors'),
                  cm.duration(300),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.w(12),
                    cm.h(12),
                    cm.cornerRadius('full'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.sp('mb', 6),
                    ACCENT_BG[f.accent],
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))} aria-hidden="true">
                    {f.icon}
                  </span>
                </span>
                <h3 className={cm.cn(cm.textSize('xl'), cm.sp('mb', 3), cm.fontWeight('semibold'))}>
                  {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                </h3>
                <p className={cm.cn(cm.textColor('on-surface-variant'), cm.lineHeight('relaxed'))}>
                  {t(`landing.feature.${f.key}.body`, {}, { defaultValue: f.defaultBody })}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Final CTA — full-bleed brand gradient band */}
        <section
          className={cm.cn(cm.sp('py', 24), cm.textAlign('center'), cm.sp('px', 6))}
          style={CTA_GRADIENT}
        >
          <h2
            className={cm.cn(
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('bold'),
              cm.letterSpacing('tight'),
              cm.sp('mb', 6),
            )}
            style={{ color: 'var(--color-on-primary)' }}
          >
            {t('landing.ctaHeading', {}, { defaultValue: 'Ready to perfect every word?' })}
          </h2>
          <p
            className={cm.cn(
              cm.textSize('lg'),
              cm.sp('mb', 10),
              cm.maxW('2xl'),
              cm.sp('mx', 'auto'),
            )}
            style={{
              color: 'color-mix(in srgb, var(--color-on-primary) 72%, var(--color-primary))',
            }}
          >
            {t(
              'landing.ctaBody',
              { app: APP_NAME },
              {
                defaultValue: `Join thousands of professionals who have elevated their communication with ${APP_NAME}.`,
              },
            )}
          </p>
          <Link
            to="/signup"
            className={cm.cn(
              cm.sp('px', 8),
              cm.sp('py', 4),
              cm.fontWeight('medium'),
              cm.display('inline-flex'),
              cm.bgColor('surface-container-lowest'),
              cm.textColor('primary'),
              cm.cornerRadius('xl'),
              cm.textSize('lg'),
              cm.transition('colors'),
              cm.when({ on: 'hover' }).bgColor('surface-container-high'),
              cm.shadow('lg'),
            )}
          >
            {t('landing.heroCta', {}, { defaultValue: 'Start writing' })}
          </Link>
        </section>
      </main>

      {/* Footer — 4-column Stitch layout with the shared AppFooter strip
          (language picker, legal surfaces, version) preserved underneath. */}
      <footer
        className={cm.cn(
          cm.bgColor('surface-container-low'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('surface-container'),
        )}
      >
        <div
          className={cm.cn(cm.maxW('7xl'), cm.sp('mx', 'auto'), cm.sp('px', 6), cm.sp('py', 16))}
        >
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(2),
              cm.when({ from: 'md' }).gridColumns(4),
              cm.gap(12),
            )}
          >
            <div className={cm.cn(cm.columnSpan(2), cm.when({ from: 'md' }).columnSpan(1))}>
              <div className={cm.cn(cm.display('block'), cm.sp('mb', 4))}>
                <BrandWordmark as="span" size="sm" footer />
              </div>
              <p className={cm.cn(cm.textColor('on-surface-variant'), cm.textSize('sm'))}>
                {t(
                  'landing.copyright',
                  { year: new Date().getFullYear(), app: APP_NAME },
                  { defaultValue: '© {{year}} {{app}}. Composed with care.' },
                )}
              </p>
            </div>
            <FooterColumn
              title={t('landing.footer.product', {}, { defaultValue: 'Product' })}
              links={[
                {
                  label: t('landing.footer.features', {}, { defaultValue: 'Features' }),
                  href: '#features',
                },
                {
                  label: t('landing.footer.pricing', {}, { defaultValue: 'Pricing' }),
                  href: '/pricing',
                },
              ]}
            />
            <FooterColumn
              title={t('landing.footer.company', {}, { defaultValue: 'Company' })}
              links={[
                {
                  label: t('landing.footer.about', {}, { defaultValue: 'About Us' }),
                  href: '/about',
                },
              ]}
            />
            <FooterColumn
              title={t('landing.footer.legal', {}, { defaultValue: 'Legal' })}
              links={[
                {
                  label: t('landing.footer.privacy', {}, { defaultValue: 'Privacy Policy' }),
                  href: '/privacy',
                },
                {
                  label: t('landing.footer.terms', {}, { defaultValue: 'Terms of Service' }),
                  href: '/terms',
                },
              ]}
            />
          </div>
          <div
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('outline-variant', undefined, 40),
              cm.sp('mt', 12),
              cm.sp('pt', 8),
            )}
          >
            <Footer />
          </div>
        </div>
      </footer>
    </div>
  )
}

function FooterColumn({
  title,
  links,
}: {
  title: string
  links: { label: string; href: string }[]
}) {
  const cm = getClassMap()
  return (
    <div>
      <h4 className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'), cm.sp('mb', 4))}>
        {title}
      </h4>
      <ul
        className={cm.cn(
          cm.spaceBetween(3, 'vertical'),
          cm.textSize('sm'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {links.map((link) => (
          <li key={link.href}>
            {link.href.startsWith('#') ? (
              <a
                href={link.href}
                className={cm.cn(
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {link.label}
              </a>
            ) : (
              <Link
                to={link.href}
                className={cm.cn(
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {link.label}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

export default Landing
export { Landing as LandingPage }
