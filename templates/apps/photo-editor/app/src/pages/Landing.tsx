import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { PresetTile } from '../components/PresetTile.js'
import { PublicFooter } from '../components/PublicFooter.js'
import { PublicNav } from '../components/PublicNav.js'
import { SAMPLE_PRESETS } from '../lib/sample-photos.js'

interface FeatureBlock {
  icon: string
  titleKey: string
  defaultTitle: string
  bodyKey: string
  defaultBody: string
}

const FEATURES: FeatureBlock[] = [
  {
    icon: 'tune',
    titleKey: 'landing.feature1Title',
    defaultTitle: 'Adjust with intent',
    bodyKey: 'landing.feature1Body',
    defaultBody:
      'Per-channel curves, parametric HSL, and tonal contrast — every slider is keyboard-bindable and shows its exact numeric value in JetBrains Mono.',
  },
  {
    icon: 'layers',
    titleKey: 'landing.feature2Title',
    defaultTitle: 'Non-destructive layers',
    bodyKey: 'landing.feature2Body',
    defaultBody:
      'Stack adjustments, masks, and presets without touching the original frame. Walk back any edit, any session, any year.',
  },
  {
    icon: 'palette',
    titleKey: 'landing.feature3Title',
    defaultTitle: 'A library of looks',
    bodyKey: 'landing.feature3Body',
    defaultBody:
      'Hand-tuned LUTs across mood, cinema, studio, and street. Or roll your own — {{appName}} exports preset packs ready for clients.',
  },
]

const STATS = [
  {
    value: '0.4ms',
    labelKey: 'landing.stat1Label',
    defaultLabel: 'Per-pixel adjust',
    accent: 'var(--photo-panel-text-accent)',
  },
  {
    value: '32-bit',
    labelKey: 'landing.stat2Label',
    defaultLabel: 'Float pipeline',
    accent: 'var(--photo-danger)',
  },
  {
    value: '400+',
    labelKey: 'landing.stat3Label',
    defaultLabel: 'Curated presets',
    accent: 'var(--photo-panel-text-cyan)',
  },
  {
    value: '∞',
    labelKey: 'landing.stat4Label',
    defaultLabel: 'Undo history',
    accent: 'var(--color-success, #34d399)',
  },
]

/* Design logo strip — invented studio wordmarks (the mock's VOGUE/Wired
   real-brand marks are deliberately not replicated). */
const TRUST_MARKS = [
  {
    label: 'APERTURE',
    get className() {
      return getClassMap().cn(
        getClassMap().fontWeight('black'),
        getClassMap().letterSpacing('widest'),
      )
    },
  },
  {
    label: 'Chroma',
    get className() {
      return getClassMap().cn(getClassMap().fontWeight('bold'), getClassMap().italic)
    },
  },
  {
    label: 'STUDIO.X',
    get className() {
      return getClassMap().fontWeight('black')
    },
  },
  {
    label: 'Lumina',
    get className() {
      return getClassMap().fontWeight('bold')
    },
  },
  {
    label: 'GRAIN',
    get className() {
      return getClassMap().cn(
        getClassMap().fontWeight('black'),
        getClassMap().letterSpacing({ em: 0.2 }),
      )
    },
  },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const featuredPresets = SAMPLE_PRESETS.slice(0, 4)

  return (
    // The Stitch landing design is dark-only: force the dark token set on
    // this subtree regardless of the user's app theme (marketing surfaces
    // are brand-controlled; the authed app keeps the user's mode).
    <div
      data-mol-mode="dark"
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.bgColor({ var: '--photo-background' }),
        cm.textColor({ var: '--photo-text' }),
        cm.fontFamily('body'),
      )}
    >
      <PublicNav />

      <main>
        <section
          className={cm.cn(
            cm.sp('py', 20),
            cm.sp('px', 6),
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
        >
          <div
            aria-hidden="true"
            className={cm.cn(cm.position('absolute'), cm.inset(0), cm.pointerEvents('none'))}
          >
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('top', -40),
                cm.offset('right', '1/4'),
                cm.w({ px: 600 }),
                cm.h({ px: 600 }),
                cm.cornerRadius('full'),
                cm.bgColor({ var: '--photo-accent' }, 25),
                cm.blur({ px: 140 }),
              )}
            />
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('top', 40),
                cm.offset('left', -40),
                cm.w({ px: 500 }),
                cm.h({ px: 500 }),
                cm.cornerRadius('full'),
                cm.bgColor({ var: '--photo-danger' }, 20),
                cm.blur({ px: 140 }),
              )}
            />
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('bottom', -20),
                cm.offset('right', 10),
                cm.w({ px: 420 }),
                cm.h({ px: 420 }),
                cm.cornerRadius('full'),
                cm.bgColor({ var: '--photo-secondary' }, 15),
                cm.blur({ px: 120 }),
              )}
            />
          </div>
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center' }),
              cm.maxW({ px: 1100 }),
              cm.sp('mx', 'auto'),
              cm.position('relative'),
              cm.zIndex(10),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mb', 5),
                cm.fontFamily('mono'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor({ var: '--photo-panel-text-accent' }),
              )}
            >
              {t('landing.eyebrow', {}, { defaultValue: '// the precision photo editor' })}
            </p>
            <h1
              className={cm.cn(
                cm.textCenter,
                cm.fontWeight('black'),
                cm.letterSpacing('tighter'),
                cm.textSize('5xl'),
                cm.when({ from: 'md' }).textSize('6xl'),
                cm.when({ from: 'lg' }).textSize('7xl'),
                cm.lineHeight({ ratio: 0.95 }),
                cm.maxW({ px: 920 }),
              )}
            >
              <span className={cm.cn(cm.textColor({ var: '--photo-text' }))}>
                {t('landing.headline.start', {}, { defaultValue: 'Light bends to' })}
              </span>{' '}
              <span
                className={cm.cn(
                  cm.bgClip('text'),
                  cm.textColor('transparent'),
                  cm.gradientDirection('r'),
                  cm.gradientFrom({ var: '--photo-accent' }),
                  cm.gradientVia({ var: '--photo-panel-text-highlight' }),
                  cm.gradientTo({ var: '--photo-danger' }),
                )}
              >
                {t('landing.headline.brand', { brand: APP_NAME }, { defaultValue: 'your will.' })}
              </span>
            </h1>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.sp('mt', 6),
                cm.textCenter,
                cm.textColor({ var: '--photo-text-muted' }),
                cm.maxW({ px: 640 }),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'landing.subhead',
                {},
                {
                  defaultValue:
                    'A keyboard-first photo editor for creators who care about the third decimal — adjustments, masks, and LUTs in a dark chrome that never color-casts the canvas.',
                },
              )}
            </p>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.sp('mt', 8))}>
              <Link
                to="/signup"
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.cornerRadius('lg'),
                  cm.gradientDirection('r'),
                  cm.gradientFrom({ var: '--photo-accent' }),
                  cm.gradientTo({ var: '--photo-danger' }),
                  cm.textColor('white'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                  cm.shadow({ x: 0, y: 0, blur: 20, color: { var: '--photo-glow-pink' } }),
                )}
              >
                <span>{t('landing.ctaPrimary', {}, { defaultValue: 'Start editing free' })}</span>
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                  aria-hidden="true"
                >
                  arrow_forward
                </span>
              </Link>
              <Link
                to="/login"
                className={cm.cn(
                  cm.fontWeight('medium'),
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor({ var: '--photo-border' }),
                  cm.when({ on: 'hover' }).borderColor({ var: '--photo-accent' }, undefined, 50),
                  cm.textColor({ var: '--photo-text' }),
                  cm.transition('colors'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
            </div>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mt', 6),
                cm.fontFamily('mono'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor({ var: '--photo-text-muted' }),
              )}
            >
              {APP_TAGLINE}
            </p>
          </div>
        </section>

        {/* Logo strip — "Trusted by visual pioneers", per design */}
        <section
          className={cm.cn(
            cm.sp('py', 10),
            cm.sp('px', 6),
            cm.borderWidth(undefined, 'y'),
            cm.borderColor({ var: '--photo-border' }),
            cm.bgColor({ var: '--photo-surface' }, 30),
          )}
        >
          <div
            className={cm.cn(cm.maxW({ px: 1100 }), cm.sp('mx', 'auto'), cm.textAlign('center'))}
          >
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.sp('mb', 6),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor({ var: '--photo-text-muted' }),
              )}
            >
              {t('landing.trustMarks', {}, { defaultValue: 'Trusted by visual pioneers' })}
            </p>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'lg', wrap: 'wrap' }),
                cm.opacity(50),
                cm.grayscale(),
              )}
            >
              {TRUST_MARKS.map((mark) => (
                <span key={mark.label} className={cm.cn(cm.textSize('xl'), mark.className)}>
                  {mark.label}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Sample editor card mirroring the auth'd hero */}
        <section
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('pb', 20),
            cm.maxW({ px: 1100 }),
            cm.sp('mx', 'auto'),
          )}
        >
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.overflow('hidden'),
              cm.cornerRadius({ rem: 2 }),
              cm.shadow('2xl'),
              cm.shadowColor('black', 40),
              cm.borderWidth(),
              cm.borderColor({ var: '--photo-showcase-border' }),
            )}
            style={{
              background:
                'linear-gradient(135deg, var(--photo-showcase-bg) 0%, var(--photo-showcase-elevated) 50%, var(--photo-showcase-violet) 130%)',
            }}
          >
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('right', -20),
                cm.offset('bottom', -20),
                cm.w(72),
                cm.h(72),
                cm.cornerRadius('full'),
                cm.bgColor({ var: '--photo-accent' }, 25),
                cm.blur('3xl'),
              )}
              aria-hidden="true"
            />
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('left', -10),
                cm.offset('top', -10),
                cm.w(48),
                cm.h(48),
                cm.cornerRadius('full'),
                cm.bgColor({ var: '--photo-danger' }, 20),
                cm.blur('3xl'),
              )}
              aria-hidden="true"
            />
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.zIndex(10),
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'lg' }).gridColumns(12),
                cm.gap(8),
                cm.sp('p', 8),
                cm.when({ from: 'lg' }).sp('p', 12),
                cm.alignItems('center'),
              )}
            >
              <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(7))}>
                <span
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.cornerRadius('full'),
                    cm.textSize({ px: 10 }),
                    cm.fontFamily('mono'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.bgColor('surface', 15),
                    cm.backdropBlur('md'),
                    cm.textColor('white', 95),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                    style={{ fontVariationSettings: "'FILL' 1" }}
                    aria-hidden="true"
                  >
                    image
                  </span>
                  {t('landing.sample.eyebrow', {}, { defaultValue: 'Inside the editor' })}
                </span>
                <h2
                  className={cm.cn(
                    cm.textSize('4xl'),
                    cm.when({ from: 'md' }).textSize('5xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tighter'),
                    cm.sp('mt', 5),
                    cm.lineHeight({ ratio: 1.02 }),
                    cm.textColor('white'),
                  )}
                >
                  {t(
                    'landing.sample.headline',
                    {},
                    { defaultValue: 'Velvet Dusk on Blue Hour over Reykjavík' },
                  )}
                </h2>
                <p
                  className={cm.cn(
                    cm.textSize('base'),
                    cm.when({ from: 'md' }).textSize('lg'),
                    cm.textColor('white', 80),
                    cm.lineHeight('relaxed'),
                    cm.sp('mt', 4),
                    cm.maxW('xl'),
                  )}
                >
                  {t(
                    'landing.sample.body',
                    {},
                    {
                      defaultValue:
                        'A two-second roundtrip from RAW to delivery — one preset, three sliders, zero color cast on the canvas. Every keystroke is undoable, every adjustment is reversible.',
                    },
                  )}
                </p>
                <div
                  className={cm.cn(
                    cm.display('grid'),
                    cm.gridColumns(2),
                    cm.when({ from: 'sm' }).gridColumns(4),
                    cm.gap(3),
                    cm.sp('mt', 7),
                  )}
                >
                  {STATS.map((s) => (
                    <div
                      key={s.value}
                      className={cm.cn(
                        cm.cornerRadius('xl'),
                        cm.bgColor('surface', 5),
                        cm.backdropBlur(),
                        cm.borderWidth(),
                        cm.borderColor('surface', undefined, 10),
                        cm.sp('p', 4),
                        cm.when({ on: 'hover' }).translateY(-0.5),
                        cm.transition('transform'),
                      )}
                    >
                      <p
                        className={cm.cn(
                          cm.textSize('2xl'),
                          cm.fontWeight('extrabold'),
                          cm.tabularNumbers,
                          cm.letterSpacing('tight'),
                        )}
                        style={{ color: s.accent }}
                      >
                        {s.value}
                      </p>
                      <p
                        className={cm.cn(
                          cm.textSize({ px: 10 }),
                          cm.fontFamily('mono'),
                          cm.fontWeight('bold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.textColor('white', 70),
                          cm.sp('mt', 1),
                        )}
                      >
                        {t(s.labelKey, {}, { defaultValue: s.defaultLabel })}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
              <div
                className={cm.cn(
                  cm.when({ from: 'lg' }).columnSpan(5),
                  cm.display('flex'),
                  cm.justifyContent('center'),
                  cm.when({ from: 'lg' }).justifyContent('end'),
                )}
              >
                <div className={cm.cn(cm.position('relative'))}>
                  <div
                    className={cm.cn(
                      cm.w(56),
                      cm.h(56),
                      cm.when({ from: 'lg' }).w(72),
                      cm.when({ from: 'lg' }).h(72),
                      cm.cornerRadius('3xl'),
                      cm.shadow('2xl'),
                      cm.shadowColor('black', 40),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.overflow('hidden'),
                    )}
                    style={{
                      background:
                        'linear-gradient(135deg, var(--photo-hero-from) 0%, var(--photo-hero-via) 50%, var(--photo-hero-to) 100%)',
                    }}
                    aria-hidden="true"
                  >
                    <div
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.inset(0),
                        cm.appStyle('photo-dot-grid-18'),
                        cm.opacity(50),
                      )}
                    />
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize({ px: 140 }),
                        cm.textColor('white', 85),
                      )}
                    >
                      photo_camera
                    </span>
                  </div>
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('bottom', -3),
                      cm.offset('right', -3),
                      cm.w(16),
                      cm.h(16),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface'),
                      cm.shadow('xl'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize({ px: 32 }),
                        cm.textColor({ var: '--photo-accent' }),
                      )}
                      style={{ fontVariationSettings: "'FILL' 1" }}
                      aria-hidden="true"
                    >
                      auto_fix_high
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          className={cm.cn(
            cm.sp('py', 16),
            cm.sp('px', 6),
            cm.bgColor({ var: '--photo-panel-bg' }),
            cm.borderWidth(undefined, 'y'),
            cm.borderColor({ var: '--photo-border' }),
          )}
        >
          <div className={cm.cn(cm.maxW({ px: 1100 }), cm.sp('mx', 'auto'))}>
            <div className={cm.cn(cm.textCenter, cm.sp('mb', 12))}>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.sp('mb', 3),
                  cm.fontFamily('mono'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor({ var: '--photo-panel-text-accent' }),
                )}
              >
                {t('landing.featuresEyebrow', {}, { defaultValue: '// what makes it sing' })}
              </p>
              <h2
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                  cm.textColor({ var: '--photo-text' }),
                )}
              >
                {t('landing.featuresTitle', {}, { defaultValue: 'A power tool, in the browser' })}
              </h2>
            </div>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(3),
                cm.gap(4),
              )}
            >
              {FEATURES.map((f, i) => (
                <article
                  key={f.titleKey}
                  className={cm.cn(
                    cm.sp('p', 8),
                    'group',
                    cm.position('relative'),
                    cm.overflow('hidden'),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor({ var: '--photo-border' }),
                    cm.bgColor({ var: '--photo-surface' }),
                    cm.when({ on: 'hover' }).borderColor({ var: '--photo-accent' }, undefined, 50),
                    cm.when({ on: 'hover' }).translateY(-0.5),
                    cm.transition('all'),
                    // Alternate the hover edge purple/pink per design
                    i % 2 === 1 &&
                      cm
                        .when({ on: 'hover' })
                        .borderColor({ var: '--photo-danger' }, undefined, 50),
                  )}
                >
                  {/* Corner blur orb, per design */}
                  <div
                    aria-hidden="true"
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('right', -10),
                      cm.offset('top', -10),
                      cm.w(32),
                      cm.h(32),
                      cm.cornerRadius('full'),
                      cm.blur('2xl'),
                      cm.bgColor({ var: '--photo-accent' }, 10),
                      cm.when({ group: 'hover' }).bgColor({ var: '--photo-accent' }, 20),
                      cm.transition('all'),
                      i % 2 === 1 &&
                        cm.cn(
                          cm.bgColor({ var: '--photo-danger' }, 10),
                          cm.when({ group: 'hover' }).bgColor({ var: '--photo-danger' }, 20),
                        ),
                    )}
                  />
                  <div
                    className={cm.cn(
                      cm.w(10),
                      cm.h(10),
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.sp('mb', 4),
                      cm.cornerRadius('lg'),
                      cm.gradientDirection('br'),
                      cm.gradientFrom({ var: '--photo-accent' }, 25),
                      cm.gradientTo({ var: '--photo-danger' }, 25),
                      cm.textColor({ var: '--photo-panel-text-accent' }),
                    )}
                  >
                    <span className={cm.cn('material-symbols-outlined')} aria-hidden="true">
                      {f.icon}
                    </span>
                  </div>
                  <h3
                    className={cm.cn(
                      cm.fontWeight('semibold'),
                      cm.textSize('lg'),
                      cm.sp('mb', 2),
                      cm.textColor({ var: '--photo-text' }),
                    )}
                  >
                    {t(f.titleKey, {}, { defaultValue: f.defaultTitle })}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor({ var: '--photo-text-muted' }),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {t(f.bodyKey, { appName: APP_NAME }, { defaultValue: f.defaultBody })}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className={cm.cn(cm.sp('py', 16), cm.sp('px', 6))}>
          <div className={cm.cn(cm.maxW({ px: 1100 }), cm.sp('mx', 'auto'))}>
            <div
              className={cm.cn(
                cm.flex({ align: 'end', justify: 'between', gap: 'md' }),
                cm.sp('mb', 8),
              )}
            >
              <div>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.sp('mb', 2),
                    cm.fontFamily('mono'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor({ var: '--photo-panel-text-accent' }),
                  )}
                >
                  {t('landing.presetsEyebrow', {}, { defaultValue: '// from the preset library' })}
                </p>
                <h2
                  className={cm.cn(
                    cm.textSize('3xl'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('tight'),
                    cm.textColor({ var: '--photo-text' }),
                  )}
                >
                  {t(
                    'landing.presetsTitle',
                    {},
                    { defaultValue: 'Looks ready for tonight\u2019s shoot' },
                  )}
                </h2>
              </div>
              <Link
                to="/presets"
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 11 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor({ var: '--photo-panel-text-accent' }),
                  cm.when({ on: 'hover' }).textColor({ var: '--photo-danger' }),
                  cm.transition('colors'),
                )}
              >
                {t('landing.viewAll', {}, { defaultValue: 'See more →' })}
              </Link>
            </div>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(2),
                cm.when({ from: 'md' }).gridColumns(4),
                cm.gap(4),
              )}
            >
              {featuredPresets.map((p) => (
                <PresetTile key={p.id} preset={p} />
              ))}
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  )
}

export default Landing
