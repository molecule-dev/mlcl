import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { Footer } from '../components/Footer.js'
import { PublicNav } from '../components/PublicNav.js'

const FEATURES = [
  {
    key: 'gentle',
    defaultTitle: 'Gentle daily prompts',
    defaultBody: 'Start each entry with a thoughtful prompt — never a blank page.',
    icon: 'lightbulb',
  },
  {
    key: 'mood',
    defaultTitle: 'Mood-aware patterns',
    defaultBody: 'Track how you feel over time and surface what helps you thrive.',
    icon: 'monitoring',
  },
  {
    key: 'private',
    defaultTitle: 'Private and encrypted',
    defaultBody: 'End-to-end encryption and passcode lock. Your words stay yours.',
    icon: 'lock',
  },
  {
    key: 'insights',
    defaultTitle: 'AI-powered reflections',
    defaultBody: 'Discover triggers, themes, and gratitudes — without losing your voice.',
    icon: 'auto_awesome',
  },
] as const

/**
 * Reflect / Feel / Notice — the Stitch design's three-step flow.
 */
const STEPS = [
  {
    key: 'reflect',
    icon: 'edit_document',
    defaultTitle: 'Reflect',
    defaultBody: 'Take a moment to write down your thoughts in a safe, guided space.',
  },
  {
    key: 'feel',
    icon: 'favorite',
    defaultTitle: 'Feel',
    defaultBody: 'Log your daily mood and emotions to see the bigger picture.',
  },
  {
    key: 'notice',
    icon: 'insights',
    defaultTitle: 'Notice',
    defaultBody: 'Uncover gentle insights and patterns in your wellness journey over time.',
  },
] as const

const STATS = [
  { key: 'entries', defaultLabel: 'Entries this month', value: '24' },
  { key: 'streak', defaultLabel: 'Longest streak', value: '52 days' },
  { key: 'mood', defaultLabel: 'Average mood', value: 'Good' },
  { key: 'mindful', defaultLabel: 'Mindful minutes', value: '410' },
]

const SOCIAL_PROOF = [
  { value: '38k+', label: 'Quiet reflections daily' },
  { value: '4.9★', label: 'iOS App Store rating' },
  { value: '94%', label: 'Feel calmer after a week' },
]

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
        {/* Hero — centered over the blob wash (Stitch bg-blobs). */}
        <section
          className={cm.cn(
            'bg-blobs',
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.sp('py', 20),
            cm.sp('px', 6),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('5xl'),
              cm.sp('px', 6),
              cm.mxAuto,
              cm.textCenter,
              cm.position('relative'),
              cm.zIndex(10),
            )}
          >
            <span
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.sp('mb', 6),
                cm.fontWeight('bold'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.cornerRadius('full'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
              style={{
                backgroundColor: 'color-mix(in oklab, var(--mol-color-primary) 12%, transparent)',
                color: 'var(--mol-color-primary)',
              }}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                spa
              </span>
              {t('landing.eyebrow', {}, { defaultValue: 'A gentle daily practice' })}
            </span>
            <h1
              className={cm.cn(
                cm.textSize('5xl'),
                cm.when({ from: 'md' }).textSize('7xl'),
                cm.letterSpacing('tight'),
                cm.lineHeight('tight'),
                cm.fontWeight('bold'),
              )}
            >
              {t('landing.heroTitle', { tagline: APP_TAGLINE }, { defaultValue: '{{tagline}}' })}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('xl'),
                cm.sp('mt', 6),
                cm.sp('mb', 8),
                cm.textColor('on-surface-variant'),
                cm.maxW('2xl'),
                cm.mxAuto,
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'landing.heroSubtitle',
                { app: APP_NAME },
                {
                  defaultValue:
                    'Daily journaling that helps you notice patterns, celebrate progress, and be kind to yourself.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', align: 'center', justify: 'center', gap: 'md' }),
                cm.when({ from: 'sm' }).flexDirection('row'),
                cm.flexWrap('wrap'),
                cm.rowGap(3),
              )}
            >
              <Link
                to="/signup"
                data-mol-id="landing-hero-cta"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.fontWeight('medium'),
                  cm.textSize('lg'),
                  'btn-gradient',
                  cm.textColor('white'),
                  cm.cornerRadius('lg'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('all'),
                  cm.whiteSpace('nowrap'),
                  cm.flexShrink(0),
                  cm.w('full'),
                  cm.when({ from: 'sm' }).w('auto'),
                )}
              >
                {t('landing.heroCta', {}, { defaultValue: 'Begin your first entry' })}
              </Link>
              <Link
                to="/login"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.fontWeight('medium'),
                  cm.textSize('lg'),
                  cm.whiteSpace('nowrap'),
                  cm.flexShrink(0),
                  cm.w('full'),
                  cm.when({ from: 'sm' }).w('auto'),
                  cm.cornerRadius('lg'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).bgColor('primary', 5),
                  cm.transition('colors'),
                )}
              >
                {t('landing.heroCtaSecondary', {}, { defaultValue: 'See it in action' })}
              </Link>
            </div>
            <div
              className={cm.cn(
                cm.sp('mt', 12),
                cm.flex({ align: 'center', justify: 'center', gap: 'lg' }),
                cm.flexWrap('wrap'),
              )}
            >
              {SOCIAL_PROOF.map((s) => (
                <div key={s.label} className={cm.cn(cm.flex({ align: 'baseline', gap: 'xs' }))}>
                  <span className={cm.cn(cm.textSize('xl'), cm.fontWeight('extrabold'))}>
                    {s.value}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('medium'),
                      cm.textColor('on-surface-variant'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                  >
                    {t(`landing.proof.${s.label}`, {}, { defaultValue: s.label })}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Journal preview mockup — tilted entry card with a floating streak
             chip (Stitch design). Static content; Lora italic journal voice. */}
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.sp('mt', 16),
              cm.w('full'),
              cm.maxW('4xl'),
              cm.sp('mx', 'auto'),
              cm.zIndex(10),
              cm.sp('px', 6),
            )}
          >
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.shadow('2xl'),
                cm.cornerRadius('xl'),
                cm.transition('transform'),
                cm.duration(700),
                cm.when({ on: 'hover' }).appStyle('transform-none-flat'),
                cm.when({ from: 'md' }).appStyle('tilt-preview-card'),
              )}
            >
              <div
                className={cm.cn(
                  cm.sp('p', 8),
                  cm.when({ from: 'md' }).sp('p', 12),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 15),
                  cm.bgColor({ var: '--color-journal-bg', fallback: 'surface' }),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ justify: 'between', align: 'start' }),
                    cm.sp('mb', 6),
                    cm.gap(4),
                    cm.flexWrap('wrap'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textSize('lg'),
                      cm.textColor('on-surface-variant'),
                      'font-journal',
                    )}
                  >
                    {t('landing.preview.date', {}, { defaultValue: 'Thursday, Oct 24' })}
                  </span>
                  <div className={cm.flex({ gap: 'xs' })}>
                    {['gratitude', 'morning'].map((tag) => (
                      <span
                        key={tag}
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.sp('py', 1),
                          cm.textSize('xs'),
                          cm.fontWeight('medium'),
                          cm.bgColor('surface-variant'),
                          cm.textColor('on-surface-variant'),
                          cm.cornerRadius('full'),
                        )}
                      >
                        {t(`landing.preview.tag.${tag}`, {}, { defaultValue: tag })}
                      </span>
                    ))}
                  </div>
                </div>
                <p
                  className={cm.cn(
                    cm.textSize('2xl'),
                    cm.when({ from: 'md' }).textSize('3xl'),
                    cm.textColor('on-surface'),
                    cm.lineHeight('relaxed'),
                    'font-journal',
                    cm.sp('mb', 10),
                  )}
                >
                  {t(
                    'landing.preview.quote',
                    {},
                    {
                      defaultValue:
                        '“Three small moments... a warm cup of tea before anyone else woke up, the sound of rain against the window, and finishing that project that was stressing me out.”',
                    },
                  )}
                </p>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'md' }),
                    cm.borderWidth(undefined, 'top'),
                    cm.borderColor('surface-variant', undefined, 30),
                    cm.sp('pt', 6),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('landing.preview.moodLabel', {}, { defaultValue: 'Mood' })}
                  </span>
                  <div className={cm.flex({ gap: 'xs' })}>
                    {[0, 1, 2, 3, 4].map((i) => (
                      <div
                        key={i}
                        aria-hidden="true"
                        className={cm.cn(
                          cm.w(6),
                          cm.h(6),
                          cm.cornerRadius('full'),
                          i === 2
                            ? cm.cn(
                                cm.bgColor({ var: '--color-mood-good-dot' }),
                                cm.shadow({
                                  x: 0,
                                  y: 0,
                                  blur: 12,
                                  color: { var: '--color-mood-good-dot' },
                                  alpha: 40,
                                }),
                              )
                            : cm.cn(cm.bgColor('surface-variant'), cm.opacity(50)),
                        )}
                      />
                    ))}
                  </div>
                </div>
              </div>
              {/* Floating streak chip */}
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.position('absolute'),
                  cm.offset('right', -4),
                  cm.offset('top', -6),
                  cm.when({ from: 'md' }).offset('right', -8),
                  cm.when({ from: 'md' }).offset('top', -8),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('xl'),
                  cm.sp('p', 4),
                  cm.shadow('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 15),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textColor({ var: '--color-mood-5' }))}
                  style={{ fontVariationSettings: "'FILL' 1" }}
                  aria-hidden="true"
                >
                  local_fire_department
                </span>
                <div>
                  <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'))}>
                    {t('landing.preview.streak', {}, { defaultValue: '12 day streak' })}
                  </p>
                  <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {t('landing.preview.streakNote', {}, { defaultValue: "You're doing great" })}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Reflect / Feel / Notice — three-step flow (Stitch). */}
        <section id="how" className={cm.cn(cm.bgColor('surface'), cm.sp('py', 20), cm.sp('px', 6))}>
          <div className={cm.cn(cm.maxW('5xl'), cm.mxAuto)}>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(3),
                cm.gap(12),
                cm.textAlign('center'),
              )}
            >
              {STEPS.map((s) => (
                <div key={s.key} className={cm.cn(cm.flex({ direction: 'col', align: 'center' }))}>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(20),
                      cm.h(20),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary-light'),
                      cm.sp('mb', 6),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize('3xl'),
                        cm.textColor('primary'),
                      )}
                      aria-hidden="true"
                    >
                      {s.icon}
                    </span>
                  </div>
                  <h3 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.sp('mb', 3))}>
                    {t(`landing.step.${s.key}.title`, {}, { defaultValue: s.defaultTitle })}
                  </h3>
                  <p
                    className={cm.cn(cm.textColor('on-surface-variant'), cm.lineHeight('relaxed'))}
                  >
                    {t(`landing.step.${s.key}.body`, {}, { defaultValue: s.defaultBody })}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Feature bento — green left-border cards (Stitch). */}
        <section
          id="features"
          className={cm.cn(cm.bgColor('surface-container-low'), cm.sp('py', 20), cm.sp('px', 6))}
        >
          <div className={cm.cn(cm.maxW('6xl'), cm.mxAuto)}>
            <div className={cm.cn(cm.textCenter, cm.sp('mb', 12))}>
              <h2
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('landing.featuresTitle', {}, { defaultValue: 'Built for honest reflection' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.sp('mt', 3),
                  cm.textColor('on-surface-variant'),
                  cm.maxW('2xl'),
                  cm.mxAuto,
                )}
              >
                {t(
                  'landing.featuresBody',
                  {},
                  {
                    defaultValue:
                      'Gentle prompts, private encryption, and quiet pattern-finding — designed to help, not nag.',
                  },
                )}
              </p>
            </div>
            <div className={cm.grid({ cols: 2, gap: 'md' })}>
              {FEATURES.map((f) => (
                <div
                  key={f.key}
                  className={cm.cn(
                    cm.sp('p', 8),
                    cm.accentCard({ tone: 'custom' }),
                    cm.bgColor('surface-container-lowest'),
                    cm.cornerRadius('xl'),
                    cm.shadow('sm'),
                  )}
                  style={{ ['--mol-accent' as string]: 'var(--color-mood-5)' }}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize('3xl'),
                      cm.textColor({ var: '--color-mood-5' }),
                    )}
                    aria-hidden="true"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    {f.icon}
                  </span>
                  <h3
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('bold'),
                      cm.sp('mt', 4),
                      cm.sp('mb', 2),
                    )}
                  >
                    {t(`landing.feature.${f.key}.title`, {}, { defaultValue: f.defaultTitle })}
                  </h3>
                  <p className={cm.cn(cm.textColor('on-surface-variant'))}>
                    {t(`landing.feature.${f.key}.body`, {}, { defaultValue: f.defaultBody })}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Stats strip (app-specific — kept from the previous landing). */}
        <section className={cm.cn(cm.maxW('7xl'), cm.sp('px', 6), cm.sp('py', 12), cm.mxAuto)}>
          <div className={cm.grid({ cols: 4, gap: 'md' })}>
            {STATS.map((s) => (
              <div
                key={s.key}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.accentCard({ tone: 'primary' }),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                  cm.shadow('sm'),
                  cm.textAlign('center'),
                )}
              >
                <p
                  className={cm.cn(
                    cm.textSize('4xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                  )}
                  style={{ color: 'var(--mol-color-primary)' }}
                >
                  {s.value}
                </p>
                <p className={cm.cn(cm.accentCardLabel({ tone: 'primary' }), cm.sp('mt', 2))}>
                  {t(`landing.stat.${s.key}`, {}, { defaultValue: s.defaultLabel })}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Testimonial + privacy promise (Stitch). */}
        <section className={cm.cn(cm.bgColor('surface'), cm.sp('py', 16), cm.sp('px', 6))}>
          <div className={cm.cn(cm.maxW('4xl'), cm.mxAuto, cm.textCenter)}>
            <p
              className={cm.cn(
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.textColor('on-surface'),
                'font-journal',
                cm.lineHeight('relaxed'),
                cm.sp('mb', 8),
              )}
            >
              {t(
                'landing.testimonial.quote',
                { app: APP_NAME },
                {
                  defaultValue:
                    "I finally understand my patterns. {{app}} gave me the clarity I didn't know I needed.",
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'md' }),
                cm.sp('mb', 16),
              )}
            >
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.w(12),
                  cm.h(12),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary-light'),
                  cm.textColor('primary'),
                  cm.fontWeight('bold'),
                )}
              >
                SJ
              </div>
              <div className={cm.cn(cm.textAlign('left'))}>
                <p className={cm.cn(cm.fontWeight('bold'))}>
                  {t('landing.testimonial.name', {}, { defaultValue: 'Sarah J.' })}
                </p>
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t('landing.testimonial.role', {}, { defaultValue: 'Creative Director' })}
                </p>
              </div>
            </div>
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', align: 'center', gap: 'lg' }),
                cm.when({ from: 'md' }).flexDirection('row'),
                cm.when({ from: 'md' }).justifyContent('center'),
                cm.bgColor('primary-light', 30),
                cm.cornerRadius('xl'),
                cm.sp('p', 8),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.maxW('2xl'),
                cm.sp('mx', 'auto'),
                cm.textAlign('left'),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'), cm.textSize('4xl'))}
                aria-hidden="true"
              >
                lock
              </span>
              <div>
                <h4 className={cm.cn(cm.fontWeight('bold'), cm.sp('mb', 1))}>
                  {t('landing.privacy.title', {}, { defaultValue: 'Your entries stay yours' })}
                </h4>
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'landing.privacy.body',
                    { app: APP_NAME },
                    {
                      defaultValue:
                        'Everything is end-to-end encrypted. We can never read your journal.',
                    },
                  )}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Final CTA — blob wash + gradient button (Stitch). */}
        <section
          className={cm.cn('bg-blobs', cm.textAlign('center'), cm.sp('py', 24), cm.sp('px', 6))}
        >
          <div className={cm.cn(cm.maxW('3xl'), cm.mxAuto)}>
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
                cm.sp('mb', 8),
              )}
            >
              {t(
                'landing.ctaTitle',
                {},
                { defaultValue: 'A few quiet minutes a day. That’s all.' },
              )}
            </h2>
            <Link
              to="/signup"
              data-mol-id="landing-cta-signup"
              className={cm.cn(
                cm.sp('px', 10),
                cm.sp('py', 5),
                cm.fontWeight('medium'),
                cm.textSize('xl'),
                'btn-gradient',
                cm.textColor('white'),
                cm.cornerRadius('lg'),
                cm.shadow('lg'),
                cm.when({ on: 'hover' }).shadow('xl'),
                cm.when({ on: 'hover' }).translateY(-0.5),
                cm.transition('all'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
              )}
            >
              {t('landing.ctaButton', {}, { defaultValue: 'Begin your first entry' })}
              <span className="material-symbols-outlined" aria-hidden="true">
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
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant'),
          cm.textColor('on-surface-variant'),
        )}
      >
        <p>
          {t(
            'common.copyrightBuiltWithMolecule',
            { year: new Date().getFullYear(), app: APP_NAME },
            { defaultValue: '© {{year}} {{app}}' },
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
        {/* Shared public-page footer: About link + Privacy/Terms + language picker,
            identical chrome to the About/Privacy/Terms pages. */}
        <Footer />
      </footer>
    </div>
  )
}

export default Landing
