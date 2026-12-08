import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { ThemeToggle } from '../components/ThemeToggle.js'

/**
 * Landing — translated from reference/flagship-apps-designs/design-presentation-builder-landing.html
 * ("Overture"): violet/pink on white with a stage-navy slide tableau. Sticky
 * nav with an icon brand tile, hero badge pill, an extrabold Plus Jakarta
 * Sans headline with the gradient-clip "stage." span, glow CTA + "See sample
 * deck", a grayscale "trusted by" logo strip, and a 3D-perspective stage
 * slide with skeleton text bars, a "Confidential" chip and a thumbnail rail;
 * a features bento (three chrome cards + a wide AI-assist card with a
 * "Generating outline…" stage panel); and a near-black footer with the
 * italic brand. The palette (violet #7c3aed / pink #ec4899 / stage navy)
 * was already the app's brand tokens — this rebuild adopts the design's
 * composition, type, and shape language.
 */

const BENTO = [
  {
    key: 'templates',
    icon: 'auto_awesome',
    get iconTint() {
      return getClassMap().textColor('secondary')
    },
    titleDefault: 'Beautiful templates',
    bodyDefault: 'Start with layouts designed by experts, tailored for impact and clarity.',
  },
  {
    key: 'collab',
    icon: null,
    iconTint: '',
    titleDefault: 'Live collaboration',
    bodyDefault: 'Work together in real-time. See exactly what your team is crafting.',
  },
  {
    key: 'presenter',
    icon: 'speaker_notes',
    get iconTint() {
      return getClassMap().textColor('on-surface')
    },
    titleDefault: 'Presenter mode',
    bodyDefault: 'Command the room with private notes, timers, and next-slide previews.',
  },
] as const

const cnTextCenter = () =>
  getClassMap().cn(
    getClassMap().textAlign('center'),
    getClassMap().maxW('2xl'),
    getClassMap().sp('mx', 'auto'),
    getClassMap().sp('mb', 16),
  )
const cnH2 = () =>
  getClassMap().cn(
    getClassMap().textSize('3xl'),
    getClassMap().when({ from: 'md' }).textSize('4xl'),
    getClassMap().fontWeight('bold'),
    getClassMap().textColor('on-surface'),
    getClassMap().sp('mb', 4),
  )
const cnSub = () =>
  getClassMap().cn(getClassMap().textColor('on-surface-variant'), getClassMap().textSize('lg'))
const cnH3 = () =>
  getClassMap().cn(
    getClassMap().textSize('xl'),
    getClassMap().fontWeight('bold'),
    getClassMap().textColor('on-surface'),
    getClassMap().sp('mb', 2),
  )
const cnBody = () =>
  getClassMap().cn(
    getClassMap().textColor('on-surface-variant'),
    getClassMap().lineHeight('relaxed'),
    getClassMap().flexFactor(1),
  )
const cnTextLink = () =>
  getClassMap().cn(
    getClassMap().textColor('primary'),
    getClassMap().fontWeight('semibold'),
    getClassMap().when({ on: 'hover' }).textColor('primary-hover'),
    getClassMap().display('inline-flex'),
    getClassMap().alignItems('center'),
    getClassMap().gap(1),
    getClassMap().transition('colors'),
  )
const cnFooter = () =>
  getClassMap().cn(
    getClassMap().bgColor('stage'),
    getClassMap().sp('py', 16),
    getClassMap().borderWidth(undefined, 'top'),
    getClassMap().borderColor('white', undefined, 10),
    getClassMap().w('full'),
  )
const cnFooterBrand = () =>
  getClassMap().cn(
    getClassMap().textSize('xl'),
    getClassMap().fontWeight('bold'),
    getClassMap().italic,
    getClassMap().textColor('white'),
    getClassMap().opacity(90),
    getClassMap().when({ on: 'hover' }).opacity(100),
    getClassMap().transition('opacity'),
  )
const cnFooterMuted = () =>
  getClassMap().cn(
    getClassMap().textSize('sm'),
    getClassMap().letterSpacing('wide'),
    getClassMap().textColor('white', 60),
  )
const cnFooterLink = () =>
  getClassMap().cn(
    getClassMap().textSize('sm'),
    getClassMap().letterSpacing('wide'),
    getClassMap().textColor('white', 60),
    getClassMap().when({ on: 'hover' }).textColor('secondary'),
    getClassMap().transition('colors'),
  )
const cnFooterIcon = () =>
  getClassMap().cn(
    getClassMap().textColor('white', 60),
    getClassMap().when({ on: 'hover' }).textColor('secondary'),
    getClassMap().transition('colors'),
  )
const cnMonoMuted = () =>
  getClassMap().cn(
    getClassMap().textColor('white', 60),
    getClassMap().textSize('sm'),
    getClassMap().fontFamily('mono'),
  )

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()
  const year = new Date().getFullYear()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      {/* TopNavBar */}
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 6),
          cm.sp('py', 4),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(30),
          cm.bgColor('surface', 95),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 60),
          cm.shadow('sm'),
        )}
      >
        <BrandWordmark size="lg" />
        <nav
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'lg' }),
            cm.display('hidden'),
            cm.when({ from: 'md' }).display('flex'),
          )}
        >
          <Link
            to="/templates"
            className={cm.cn(
              cm.fontWeight('medium'),
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('secondary'),
              cm.transition('colors'),
            )}
          >
            {t('nav.templates', {}, { defaultValue: 'Templates' })}
          </Link>
          <Link
            to="/pricing"
            className={cm.cn(
              cm.fontWeight('medium'),
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('secondary'),
              cm.transition('colors'),
            )}
          >
            {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
          </Link>
          <Link
            to="/shared"
            className={cm.cn(
              cm.fontWeight('medium'),
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('secondary'),
              cm.transition('colors'),
            )}
          >
            {t('nav.gallery', {}, { defaultValue: 'Gallery' })}
          </Link>
          <ThemeToggle />
          {isAuthenticated ? (
            <Link
              to="/decks"
              data-mol-id="nav-go-to-dashboard"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 5),
                cm.sp('py', 2.5),
                cm.fontWeight('medium'),
                cm.textSize('sm'),
                cm.bgColor('primary'),
                cm.when({ on: 'hover' }).bgColor('primary-hover'),
                cm.textColor('white'),
                cm.cornerRadius('lg'),
                cm.shadow('sm'),
                cm.shadowColor('primary', 20),
                cm.when({ on: 'active' }).scale(95),
                cm.transition('all'),
              )}
            >
              {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>
                arrow_forward
              </span>
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.fontWeight('medium'),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('secondary'),
                  cm.transition('colors'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
              <Link
                to="/signup"
                data-mol-id="nav-cta"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.fontWeight('medium'),
                  cm.textSize('sm'),
                  cm.bgColor('primary'),
                  cm.when({ on: 'hover' }).bgColor('primary-hover'),
                  cm.textColor('white'),
                  cm.cornerRadius('lg'),
                  cm.shadow('sm'),
                  cm.shadowColor('primary', 20),
                  cm.when({ on: 'active' }).scale(95),
                  cm.transition('all'),
                )}
              >
                {/* Landing-scoped key: the shared `common.startFree` packs
                    "Start free", and the design's nav CTA is "Take the Stage". */}
                {t('landing.navCta', {}, { defaultValue: 'Take the Stage' })}
              </Link>
            </>
          )}
        </nav>
      </header>

      <main>
        {/* Hero — badge, gradient-clip headline, glow CTA, 3D stage tableau */}
        <section
          className={cm.cn(
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.sp('pt', 16),
            cm.sp('pb', 24),
            cm.when({ from: 'lg' }).sp('pt', 28),
            cm.when({ from: 'lg' }).sp('pb', 32),
          )}
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6))}>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'lg' }).gridColumns(2),
                cm.gap(16),
                cm.alignItems('center'),
              )}
            >
              <div className={cm.cn(cm.maxW('xl'), cm.position('relative'), cm.zIndex(10))}>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.sp('px', 3),
                    cm.sp('py', 1.5),
                    cm.display('inline-flex'),
                    cm.w('fit'),
                    cm.cornerRadius('full'),
                    cm.bgColor('background'),
                    cm.borderWidth(),
                    cm.borderColor('primary', undefined, 20),
                    cm.textColor('primary'),
                    cm.fontWeight('medium'),
                    cm.textSize('sm'),
                    cm.sp('mb', 8),
                    cm.shadow('sm'),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                    aria-hidden="true"
                  >
                    star
                  </span>
                  {t('landing.heroBadge', {}, { defaultValue: 'Spotlight-ready decks in minutes' })}
                </div>
                <h1
                  className={cm.cn(
                    cm.textSize('5xl'),
                    cm.when({ from: 'lg' }).textSize({ px: 72 }),
                    cm.when({ from: 'xl' }).textSize({ px: 88 }),
                    cm.fontWeight('extrabold'),
                    cm.lineHeight({ ratio: 1.05 }),
                    cm.letterSpacing({ em: -0.03 }),
                    cm.sp('mb', 6),
                    cm.textColor('on-surface'),
                  )}
                  style={{ fontFamily: 'var(--font-headline)' }}
                >
                  {t('landing.hero.heading', {}, { defaultValue: 'Command the' })}{' '}
                  <span
                    className={cm.cn(
                      cm.textColor('transparent'),
                      cm.bgClip('text'),
                      cm.gradientDirection('r'),
                      cm.gradientFrom('primary'),
                      cm.gradientTo('secondary'),
                    )}
                  >
                    {t('landing.hero.headingAccent', {}, { defaultValue: 'stage.' })}
                  </span>
                </h1>
                <p
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mb', 10),
                    cm.lineHeight('relaxed'),
                    cm.maxW('lg'),
                  )}
                >
                  {t(
                    'landing.hero.body',
                    { appName: APP_NAME },
                    {
                      defaultValue:
                        '{{appName}} is the presentation builder for those who demand attention. Craft theatrical, polished slides that leave a lasting impression, without spending hours designing.',
                    },
                  )}
                </p>
                <div
                  className={cm.cn(
                    cm.flex({ gap: 'md' }),
                    cm.flexDirection('col'),
                    cm.when({ from: 'sm' }).flexDirection('row'),
                    cm.gap(4),
                    cm.sp('mb', 12),
                  )}
                >
                  <Link
                    to="/signup"
                    data-mol-id="hero-cta"
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                      cm.sp('px', 8),
                      cm.sp('py', 4),
                      cm.fontWeight('semibold'),
                      cm.bgColor('primary'),
                      cm.when({ on: 'hover' }).bgColor('primary-hover'),
                      cm.textColor('white'),
                      cm.cornerRadius('lg'),
                      cm.shadow({ x: 0, y: 0, blur: 20, color: { var: '--glow-primary' } }),
                      cm
                        .when({ on: 'hover' })
                        .shadow({ x: 0, y: 0, blur: 28, color: { var: '--glow-primary-strong' } }),
                      cm.transition('all'),
                      cm.when({ on: 'active' }).scale(95),
                    )}
                  >
                    {t('common.startFree', {}, { defaultValue: 'Start free' })}
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>
                      arrow_forward
                    </span>
                  </Link>
                  <Link
                    to="/templates"
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                      cm.sp('px', 8),
                      cm.sp('py', 4),
                      cm.fontWeight('semibold'),
                      cm.bgColor('surface'),
                      cm.when({ on: 'hover' }).bgColor('surface-container', 60),
                      cm.textColor('on-surface'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.cornerRadius('lg'),
                      cm.shadow('sm'),
                      cm.transition('colors'),
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>
                      play_circle
                    </span>
                    {t('landing.seeSampleDeck', {}, { defaultValue: 'See sample deck' })}
                  </Link>
                </div>
                <div className={cm.stack(4)}>
                  <p
                    className={cm.cn(
                      cm.fontWeight('medium'),
                      // #4a4560 on #ffffff = 9.09:1 (was /70: blends to
                      // #807d90 = 4.00:1, axe serious).
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wider'),
                    )}
                  >
                    {t('landing.trustedBy', {}, { defaultValue: 'Trusted by visionary teams' })}
                  </p>
                  <div className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }), cm.opacity(50))}>
                    {[0, 1, 2].map((i) => (
                      <span
                        key={i}
                        className={cm.cn(
                          cm.h(8),
                          cm.w(24),
                          cm.cornerRadius('default'),
                          cm.bgColor('on-surface', 20),
                        )}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* 3D stage tableau — main slide + thumbnail rail */}
              <div
                className={cm.cn(
                  cm.position('relative'),
                  cm.h({ px: 600 }),
                  cm.display('hidden'),
                  cm.when({ from: 'lg' }).display('block'),
                )}
                aria-hidden="true"
              >
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.inset(0),
                    cm.bgColor('primary', 20),
                    cm.blur('3xl'),
                    cm.cornerRadius('full'),
                    cm.opacity(50),
                    cm.translateY(-20),
                    cm.scale(150),
                  )}
                />
                <div
                  className={cm.cn(
                    'group',
                    cm.position('absolute'),
                    cm.offset('top', '1/2'),
                    cm.offset('left', '1/2'),
                    cm.translateX('-1/2'),
                    cm.translateY('-1/2'),
                    cm.w({ px: 560 }),
                    cm.maxW('none'),
                    cm.aspectRatio('video'),
                    cm.bgColor('stage'),
                    cm.cornerRadius('xl'),
                    cm.shadow('2xl'),
                    cm.borderWidth(),
                    cm.borderColor('white', undefined, 10),
                    cm.overflow('hidden'),
                    cm.display('flex'),
                    cm.flexDirection('col'),
                    cm.transition('transform'),
                    cm.duration(500),
                    cm.when({ on: 'hover' }).rotate(0),
                    cm.rotate(-2),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.sp('p', 8),
                      cm.flexFactor(1),
                      cm.position('relative'),
                      cm.zIndex(10),
                      cm.display('flex'),
                      cm.flexDirection('col'),
                      cm.justifyContent('center'),
                    )}
                  >
                    <span
                      className={
                        // White on the chip's effective bg (secondary/20 over the
                        // dark stage, glow bleed → #44234f) = 13.13:1 (was
                        // text-secondary #ec4899 = 3.72:1, axe serious; the pink
                        // accent stays on the chip tint + stage glows).
                        cm.cn(
                          cm.display('inline-block'),
                          cm.sp('px', 3),
                          cm.sp('py', 1),
                          cm.bgColor('secondary', 20),
                          cm.textColor('white'),
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.cornerRadius('default'),
                          cm.sp('mb', 4),
                          cm.w('max'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('wider'),
                        )
                      }
                    >
                      {t('landing.slide.confidential', {}, { defaultValue: 'Confidential' })}
                    </span>
                    <h3
                      className={cm.cn(
                        cm.textSize('4xl'),
                        cm.fontWeight('bold'),
                        cm.textColor('white'),
                        cm.sp('mb', 4),
                      )}
                      style={{ fontFamily: 'var(--font-headline)' }}
                    >
                      {t('landing.slide.q1Roadmap', {}, { defaultValue: 'Q1 Roadmap' })}
                    </h3>
                    <div
                      className={cm.cn(
                        cm.w('3/4'),
                        cm.h(2),
                        cm.bgColor('white', 10),
                        cm.cornerRadius('full'),
                        cm.sp('mb', 2),
                        cm.overflow('hidden'),
                      )}
                    >
                      <div
                        className={cm.cn(
                          cm.h('full'),
                          cm.gradientDirection('r'),
                          cm.gradientFrom('primary'),
                          cm.gradientTo('secondary'),
                          cm.w('2/3'),
                        )}
                      />
                    </div>
                    <div
                      className={cm.cn(
                        cm.w('1/2'),
                        cm.h(2),
                        cm.bgColor('white', 10),
                        cm.cornerRadius('full'),
                        cm.sp('mb', 2),
                      )}
                    />
                    <div
                      className={cm.cn(
                        cm.w('2/3'),
                        cm.h(2),
                        cm.bgColor('white', 10),
                        cm.cornerRadius('full'),
                      )}
                    />
                  </div>
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('bottom', -20),
                      cm.offset('right', -20),
                      cm.w(64),
                      cm.h(64),
                      cm.bgColor('secondary'),
                      cm.opacity(30),
                      cm.blur({ px: 60 }),
                      cm.cornerRadius('full'),
                    )}
                  />
                </div>
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('top', { percent: 8 }),
                    cm.offset('right', { percent: 2 }),
                    cm.display('flex'),
                    cm.flexDirection('col'),
                    cm.gap(4),
                    cm.rotate(-2),
                    cm.translateY({ px: -40 }),
                  )}
                >
                  {[0, 1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className={cm.cn(
                        cm.w(32),
                        cm.aspectRatio('video'),
                        cm.bgColor('stage'),
                        cm.cornerRadius('lg'),
                        cm.shadow('lg'),
                        i === 1
                          ? cm.cn(
                              cm.borderWidth(2),
                              cm.borderColor('primary'),
                              cm.shadow({ x: 0, y: 0, blur: 15, color: { var: '--glow-primary' } }),
                            )
                          : cm.cn(
                              cm.borderWidth(),
                              cm.borderColor('white', undefined, 5),
                              cm.opacity(70),
                            ),
                      )}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features bento */}
        <section className={cm.cn(cm.sp('py', 24), cm.bgColor('surface'))}>
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6))}>
            <div className={cnTextCenter()}>
              <h2 className={cnH2()} style={{ fontFamily: 'var(--font-headline)' }}>
                {t(
                  'landing.features.heading',
                  {},
                  { defaultValue: 'Everything you need for a standing ovation.' },
                )}
              </h2>
              <p className={cnSub()}>
                {t(
                  'landing.features.sub',
                  {},
                  { defaultValue: 'Powerful tools disguised as simple interfaces.' },
                )}
              </p>
            </div>
            <div
              className={cm.cn(
                cm.grid({ gap: 'md' }),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(3),
              )}
            >
              {BENTO.map((card) => (
                <div
                  key={card.key}
                  className={cm.cn(
                    cm.flex({ direction: 'col' }),
                    cm.sp('p', 8),
                    cm.bgColor('background'),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 60),
                    cm.shadow('sm'),
                    cm.minH({ px: 280 }),
                  )}
                >
                  {card.icon ? (
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.w(12),
                        cm.h(12),
                        cm.bgColor('surface'),
                        cm.cornerRadius('lg'),
                        cm.sp('mb', 6),
                        cm.shadow('sm'),
                      )}
                      aria-hidden="true"
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 24 }), card.iconTint)}
                      >
                        {card.icon}
                      </span>
                    </span>
                  ) : (
                    <div
                      className={cm.cn(
                        cm.flex({ gap: 'xs' }),
                        cm.spaceBetween(-2, 'horizontal'),
                        cm.sp('mb', 6),
                      )}
                      aria-hidden="true"
                    >
                      <span
                        className={cm.cn(
                          cm.w(10),
                          cm.h(10),
                          cm.cornerRadius('full'),
                          cm.bgColor('primary'),
                          cm.textColor('on-primary'),
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.display('flex'),
                          cm.alignItems('center'),
                          cm.justifyContent('center'),
                          cm.borderWidth(2),
                          cm.borderColor('background'),
                          cm.zIndex(20),
                        )}
                      >
                        JD
                      </span>
                      <span
                        className={cm.cn(
                          cm.w(10),
                          cm.h(10),
                          cm.cornerRadius('full'),
                          cm.bgColor('secondary'),
                          cm.textColor('on-secondary'),
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.display('flex'),
                          cm.alignItems('center'),
                          cm.justifyContent('center'),
                          cm.borderWidth(2),
                          cm.borderColor('background'),
                          cm.zIndex(10),
                        )}
                      >
                        AK
                      </span>
                      <span
                        className={cm.cn(
                          cm.w(10),
                          cm.h(10),
                          cm.cornerRadius('full'),
                          cm.bgColor('on-surface'),
                          cm.textColor('background'),
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.display('flex'),
                          cm.alignItems('center'),
                          cm.justifyContent('center'),
                          cm.borderWidth(2),
                          cm.borderColor('background'),
                          cm.zIndex(0),
                        )}
                      >
                        +3
                      </span>
                    </div>
                  )}
                  <h3 className={cnH3()} style={{ fontFamily: 'var(--font-headline)' }}>
                    {t(`landing.bento.${card.key}.title`, {}, { defaultValue: card.titleDefault })}
                  </h3>
                  <p className={cnBody()}>
                    {t(`landing.bento.${card.key}.body`, {}, { defaultValue: card.bodyDefault })}
                  </p>
                </div>
              ))}

              {/* Wide AI-assist card */}
              <div
                className={cm.cn(
                  cm.flex({ direction: 'col' }),
                  cm.when({ from: 'md' }).columnSpan(3),
                  cm.when({ from: 'md' }).flexDirection('row'),
                  cm.alignItems('center'),
                  cm.bgColor('background'),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 60),
                  cm.shadow('sm'),
                  cm.overflow('hidden'),
                  cm.position('relative'),
                  cm.minH({ px: 380 }),
                )}
              >
                <div
                  className={cm.cn(
                    cm.sp('p', 8),
                    cm.when({ from: 'md' }).w('1/2'),
                    cm.zIndex(10),
                    cm.sp('pb', 8),
                    cm.when({ from: 'md' }).sp('pb', 0),
                    cm.when({ from: 'md' }).sp('pr', 8),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.display('inline-block'),
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.bgColor('surface'),
                      cm.textColor('primary'),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.cornerRadius('default'),
                      cm.sp('mb', 4),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wider'),
                      cm.shadow('sm'),
                    )}
                  >
                    {t('landing.ai.newBadge', {}, { defaultValue: 'New' })}
                  </span>
                  <h3 className={cnH2()} style={{ fontFamily: 'var(--font-headline)' }}>
                    {t('landing.ai.heading', {}, { defaultValue: 'AI-assisted slide generation' })}
                  </h3>
                  <p className={cnBody()}>
                    {t(
                      'landing.ai.body',
                      { appName: APP_NAME },
                      {
                        defaultValue:
                          'Type an outline. Watch {{appName}} instantly generate a polished, structured deck ready for refinement.',
                      },
                    )}
                  </p>
                  <Link to="/decks" className={cnTextLink()}>
                    {t('landing.ai.tryIt', {}, { defaultValue: 'Try it out' })}
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}>
                      arrow_forward
                    </span>
                  </Link>
                </div>
                <div
                  className={cm.cn(
                    cm.when({ from: 'md' }).w('1/2'),
                    cm.w('full'),
                    cm.h({ px: 300 }),
                    cm.when({ from: 'md' }).h('full'),
                    cm.position('relative'),
                    cm.when({ from: 'md' }).offset('right', -6),
                    cm.bgColor('stage'),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('white', undefined, 10),
                    cm.shadow('2xl'),
                    cm.sp('p', 6),
                    cm.display('flex'),
                    cm.flexDirection('col'),
                    cm.overflow('hidden'),
                  )}
                  aria-hidden="true"
                >
                  <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mb', 4))}>
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textColor('secondary'),
                        cm.textSize('sm'),
                      )}
                    >
                      auto_awesome
                    </span>
                    <span className={cnMonoMuted()}>
                      {t('landing.ai.generating', {}, { defaultValue: 'Generating outline...' })}
                    </span>
                  </div>
                  <div className={cm.cn(cm.spaceBetween(3, 'vertical'), cm.opacity(70))}>
                    <div
                      className={cm.cn(
                        cm.h(4),
                        cm.bgColor('white', 10),
                        cm.cornerRadius('default'),
                        cm.w('3/4'),
                      )}
                    />
                    <div
                      className={cm.cn(
                        cm.h(4),
                        cm.bgColor('white', 10),
                        cm.cornerRadius('default'),
                        cm.w('1/2'),
                      )}
                    />
                    <div
                      className={cm.cn(
                        cm.h(4),
                        cm.bgColor('white', 10),
                        cm.cornerRadius('default'),
                        cm.w('5/6'),
                      )}
                    />
                  </div>
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('bottom', 0),
                      cm.offset('left', 0),
                      cm.offset('right', 0),
                      cm.h(32),
                      cm.gradientDirection('t'),
                      cm.gradientFrom('stage'),
                      cm.gradientTo('transparent'),
                    )}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer — near-black stage footer */}
      <footer className={cnFooter()}>
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.flex({ justify: 'between', align: 'center' }),
            cm.flexDirection('col'),
            cm.when({ from: 'md' }).flexDirection('row'),
            cm.gap(6),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'sm' }),
              cm.alignItems('center'),
              cm.when({ from: 'md' }).alignItems('start'),
            )}
          >
            <Link to="/" className={cnFooterBrand()}>
              <BrandWordmark as="span" size="sm" footer invert />
            </Link>
            {/* App-scoped key: the shared `common.copyrightBuiltWithMolecule`
                already contains ". Built with Molecule.dev", which duplicated
                the sibling link below. */}
            <p className={cnFooterMuted()}>
              {t(
                'landing.copyright',
                { year, app: APP_NAME },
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
          </div>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'md' }),
              cm.flexWrap('wrap'),
              cm.justifyContent('center'),
              cm.gap(6),
            )}
          >
            <Link to="/privacy" className={cnFooterLink()}>
              {t('footer.privacyPolicy', {}, { defaultValue: 'Privacy Policy' })}
            </Link>
            <Link to="/terms" className={cnFooterLink()}>
              {t('footer.termsOfService', {}, { defaultValue: 'Terms of Service' })}
            </Link>
            <Link to="/about" className={cnFooterLink()}>
              {t('nav.about', {}, { defaultValue: 'About' })}
            </Link>
            <Link to="/pricing" className={cnFooterLink()}>
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
          </div>
          <span className={cnFooterIcon()} aria-hidden="true">
            <span className="material-symbols-outlined">language</span>
          </span>
        </div>
      </footer>
    </div>
  )
}

export default Landing
