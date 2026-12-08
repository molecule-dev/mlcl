import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useHttpClient, useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandLogo } from '../components/BrandLogo.js'
import { type Generation, GenerationCard } from '../components/GenerationCard.js'
import { PromptComposer } from '../components/PromptComposer.js'
import { adaptGeneration } from '../lib/api-adapters.js'

const FEATURES = [
  {
    icon: 'brush',
    titleKey: 'landing.features.studio.title',
    title: 'Studio-grade models',
    bodyKey: 'landing.features.studio.body',
    body: 'Diffusion models trained on millions of high-resolution professional images — portraiture, illustration, product, concept art.',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('primary-container'),
        getClassMap().textColor('primary'),
      )
    },
  },
  {
    icon: 'tune',
    titleKey: 'landing.features.controls.title',
    title: 'Total prompt control',
    bodyKey: 'landing.features.controls.body',
    body: 'Style chips, aspect-ratio dial, seed lock and CFG slider — all the levers you expect, none of the friction.',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('secondary-container'),
        getClassMap().textColor('secondary'),
      )
    },
  },
  {
    icon: 'auto_stories',
    titleKey: 'landing.features.collections.title',
    title: 'Living collections',
    bodyKey: 'landing.features.collections.body',
    body: 'Group runs into mood-boards, share them, iterate as a team. {{appName}} remembers your seeds and your taste.',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('tertiary-container'),
        getClassMap().textColor('tertiary'),
      )
    },
  },
]

const PLAN_TIERS = [
  {
    id: 'starter',
    name: 'Starter',
    price: '$0',
    period: '/mo',
    blurb: '120 credits to play, ideal for sketchpad ideation.',
    features: [
      '120 credits / month',
      `${APP_NAME} Flash drafts`,
      'Public gallery',
      'Community styles',
    ],
    cta: 'Start free',
    highlighted: false,
  },
  {
    id: 'creator',
    name: 'Creator',
    price: '$24',
    period: '/mo',
    blurb: 'For working artists shipping client work weekly.',
    features: [
      '4,000 credits / month',
      `${APP_NAME} XL v3 + Print`,
      'Private collections',
      'Upscale 4× included',
      'Priority queue',
    ],
    cta: 'Try Creator',
    highlighted: true,
  },
  {
    id: 'studio',
    name: 'Studio',
    price: '$96',
    period: '/mo',
    blurb: 'Shared library, brand styles and dedicated throughput.',
    features: [
      '20,000 credits / seat',
      'Team collections',
      'Custom style fine-tunes',
      'API access',
      'SLA support',
    ],
    cta: 'Talk to sales',
    highlighted: false,
  },
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const isAuthenticated = useIsAuthenticated()
  const [galleryItems, setGalleryItems] = useState<Generation[]>([])
  const [galleryItemsReady, setGalleryItemsReady] = useState(false)

  const mountedRef = useRef(true)

  useEffect(() => {
    setGalleryItemsReady(false)

    mountedRef.current = true
    http
      .get<Record<string, unknown>[]>('/api/gallery/public?limit=8')
      .then((res) => {
        if (!mountedRef.current) return
        const arr = Array.isArray(res.data) ? res.data : []
        setGalleryItems(arr.map(adaptGeneration))
        setGalleryItemsReady(true)
      })
      .catch(() => {
        if (!mountedRef.current) return
        setGalleryItems([])
        setGalleryItemsReady(true)
      })
    return () => {
      mountedRef.current = false
    }
  }, [http])

  const navigate = useNavigate()
  const submitPrompt = useCallback(
    (prompt: string) => {
      // Sending visitors to signup is the right CTA for the marketing prompt-bar;
      // we forward the prompt so the signed-up user lands in /generate primed
      // with their original idea.
      const params = new URLSearchParams()
      if (prompt.trim()) params.set('prompt', prompt.trim())
      navigate(`/signup${params.toString() ? `?${params.toString()}` : ''}`)
    },
    [navigate],
  )

  return (
    <div
      className={cm.cn(
        cm.position('relative'),
        cm.overflow('hidden', 'x'),
        cm.bgColor('background'),
        cm.textColor('on-background'),
        cm.antialiased,
      )}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
          cm.sp('px', 8),
          cm.sp('py', 4),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(40),
          cm.bgColor('surface', 80),
          cm.backdropBlur('xl'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 10),
        )}
      >
        <BrandLogo showTagline={false} />
        <nav
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'lg' }),
            cm.display('hidden'),
            cm.when({ from: 'md' }).display('flex'),
            cm.fontWeight('medium'),
          )}
          aria-label={t('landing.nav', {}, { defaultValue: 'Marketing navigation' })}
        >
          <a
            href="#features"
            className={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('nav.features', {}, { defaultValue: 'Features' })}
          </a>
          <a
            href="#gallery"
            className={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('landing.menu.gallery', {}, { defaultValue: 'Gallery' })}
          </a>
          <a
            href="#pricing"
            className={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
          </a>
        </nav>
        <div className={cm.flex({ align: 'center', gap: 'sm' })}>
          {isAuthenticated ? (
            <Link
              to="/dashboard"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.gradientDirection('r'),
                cm.gradientFrom('primary'),
                cm.gradientTo('secondary'),
                cm.textColor('white'),
                cm.shadow('lg'),
                cm.shadowColor('primary', 30),
                cm.when({ on: 'hover' }).shadowColor('primary', 50),
                cm.transition('shadow'),
              )}
            >
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                dashboard
              </span>
              {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
            </Link>
          ) : (
            <>
              <Link
                to="/login"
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
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
              <Link
                to="/signup"
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.cornerRadius('xl'),
                  cm.gradientDirection('r'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('secondary'),
                  cm.textColor('white'),
                  cm.shadow('lg'),
                  cm.shadowColor('primary', 30),
                  cm.when({ on: 'hover' }).shadowColor('primary', 50),
                  cm.transition('shadow'),
                )}
              >
                <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                  auto_awesome
                </span>
                {t('landing.cta', {}, { defaultValue: 'Start creating' })}
              </Link>
            </>
          )}
        </div>
      </header>

      <main>
        <section
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', justify: 'center', gap: 'lg' }),
            cm.sp('px', 6),
            cm.sp('py', 16),
            cm.position('relative'),
            cm.textAlign('center'),
            cm.minH({ px: 640 }),
            cm.justifyContent('center'),
          )}
        >
          <div
            className={cm.cn(
              cm.pointerEvents('none'),
              cm.position('absolute'),
              cm.inset(0),
              cm.overflow('hidden'),
              cm.zIndex(-10),
            )}
          >
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('top', '1/3'),
                cm.offset('left', '1/2'),
                cm.translateX('-1/2'),
                cm.w({ px: 900 }),
                cm.h({ px: 900 }),
                cm.cornerRadius('full'),
                cm.gradientDirection('tr'),
                cm.gradientFrom('primary', 30),
                cm.gradientTo('secondary', 30),
                cm.blur({ px: 140 }),
              )}
            />
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('top', 0),
                cm.offset('right', 0),
                cm.w({ px: 420 }),
                cm.h({ px: 420 }),
                cm.cornerRadius('full'),
                cm.bgColor('primary-container', 40),
                cm.blur({ px: 100 }),
              )}
            />
          </div>
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.fontWeight('bold'),
              cm.textSize('xs'),
              cm.cornerRadius('full'),
              cm.bgColor('primary-container', 40),
              cm.textColor('primary'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.borderWidth(),
              cm.borderColor('primary', undefined, 20),
            )}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 14 }}>
              bolt
            </span>
            {t(
              'landing.eyebrow',
              { appName: APP_NAME },
              { defaultValue: 'Now serving {{appName}} XL v3' },
            )}
          </span>
          <h1
            className={cm.cn(
              cm.fontWeight('black'),
              cm.maxW('4xl'),
              cm.textSize('5xl'),
              cm.when({ from: 'md' }).textSize('7xl'),
              cm.letterSpacing({ em: -0.03 }),
              cm.lineHeight({ ratio: 1.1 }),
              cm.textColor('transparent'),
              cm.bgClip('text'),
              cm.gradientDirection('r'),
              cm.gradientFrom('primary'),
              cm.gradientVia('gradient-mid'),
              cm.gradientTo('secondary'),
            )}
          >
            {t('landing.heroTitle', {}, { defaultValue: APP_TAGLINE })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('lg'),
              cm.maxW('2xl'),
              cm.textColor('on-surface-variant'),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'landing.heroBody',
              {},
              {
                defaultValue:
                  'Transform your imagination into stunning visual reality. The next generation of generative AI built for creators, dreamers, and visionaries.',
              },
            )}
          </p>
          <div className={cm.cn(cm.w('full'), cm.maxW('3xl'), cm.sp('pt', 4))}>
            <PromptComposer onSubmit={submitPrompt} />
          </div>
        </section>

        <section
          id="features"
          className={cm.cn(cm.sp('px', 6), cm.sp('py', 16), cm.bgColor('surface-container-low'))}
        >
          <div className={cm.cn(cm.sp('mx', 'auto'), cm.maxW('6xl'))}>
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'sm' }),
                cm.textCenter,
                cm.sp('mb', 12),
              )}
            >
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('xs'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary'),
                )}
              >
                {t(
                  'landing.featuresEyebrow',
                  { appName: APP_NAME },
                  { defaultValue: 'Why {{appName}}' },
                )}
              </span>
              <h2
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t(
                  'landing.featuresTitle',
                  {},
                  { defaultValue: 'Everything you need to render the impossible' },
                )}
              </h2>
            </div>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gap(6),
                cm.when({ from: 'md' }).gridColumns(3),
              )}
            >
              {FEATURES.map((feature) => (
                <article
                  key={feature.icon}
                  className={cm.cn(
                    cm.flex({ direction: 'col', gap: 'sm' }),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-lowest'),
                    cm.sp('p', 8),
                    cm.shadow({
                      x: 0,
                      y: 10,
                      blur: 30,
                      color: { rgb: [116, 47, 229], alpha: 0.03 },
                    }),
                    cm.transition('shadow'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      [cm.h(12), cm.w(12), cm.cornerRadius('lg'), feature.tile].join(' '),
                    )}
                  >
                    <span className="material-symbols-outlined">{feature.icon}</span>
                  </span>
                  <h3
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('xl'),
                      cm.letterSpacing('tight'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t(feature.titleKey, {}, { defaultValue: feature.title })}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {t(feature.bodyKey, { appName: APP_NAME }, { defaultValue: feature.body })}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="gallery" className={cm.cn(cm.sp('px', 6), cm.sp('py', 16))}>
          <div className={cm.cn(cm.sp('mx', 'auto'), cm.maxW('6xl'))}>
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'sm' }),
                cm.textCenter,
                cm.sp('mb', 12),
              )}
            >
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('xs'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary'),
                )}
              >
                {t('landing.galleryEyebrow', {}, { defaultValue: 'From the dreamscape' })}
              </span>
              <h2
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('landing.galleryTitle', {}, { defaultValue: 'Real prompts, real renders' })}
              </h2>
            </div>
            {galleryItemsReady && galleryItems.length === 0 ? (
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.textAlign('center'),
                  cm.maxW('2xl'),
                  cm.sp('mx', 'auto'),
                )}
              >
                {t(
                  'landing.galleryEmpty',
                  {},
                  {
                    defaultValue:
                      'Public gallery is filling up — sign up to be among the first creators showcased here.',
                  },
                )}
              </p>
            ) : (
              <div
                className={cm.cn(
                  cm.display('grid'),
                  cm.gridColumns(2),
                  cm.gap(4),
                  cm.when({ from: 'md' }).gridColumns(3),
                  cm.when({ from: 'lg' }).gridColumns(4),
                )}
              >
                {galleryItems.slice(0, 8).map((g) => (
                  <GenerationCard key={g.id} generation={g} />
                ))}
              </div>
            )}
          </div>
        </section>

        <section
          id="pricing"
          className={cm.cn(cm.sp('px', 6), cm.sp('py', 16), cm.bgColor('surface-container-low'))}
        >
          <div className={cm.cn(cm.sp('mx', 'auto'), cm.maxW('6xl'))}>
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'sm' }),
                cm.textCenter,
                cm.sp('mb', 12),
              )}
            >
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('xs'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary'),
                )}
              >
                {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
              </span>
              <h2
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {t(
                  'landing.pricingTitle',
                  {},
                  { defaultValue: 'Plans that scale with your imagination' },
                )}
              </h2>
            </div>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gap(6),
                cm.when({ from: 'md' }).gridColumns(3),
              )}
            >
              {PLAN_TIERS.map((tier) => (
                <article
                  key={tier.id}
                  className={cm.cn(
                    cm.flex({ direction: 'col', gap: 'md' }),
                    cm.sp('p', 6),
                    cm.cornerRadius('3xl'),
                    cm.borderWidth(),
                    cm.bgColor('surface-container-lowest'),
                    cm.shadow('sm'),
                    cm.transition('all'),
                    tier.highlighted
                      ? cm.cn(
                          cm.borderColor('primary'),
                          cm.ring(2),
                          cm.ringColor('primary', 20),
                          cm.shadowColor('primary', 15),
                        )
                      : cm.borderColor('outline-variant', undefined, 15),
                  )}
                >
                  <div className={cm.flex({ direction: 'col', gap: 'xs' })}>
                    <span
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.textSize('xs'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        tier.highlighted
                          ? cm.textColor('primary')
                          : cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t(`landing.tiers.${tier.id}.name`, {}, { defaultValue: tier.name })}
                    </span>
                    <div className={cm.flex({ align: 'baseline', gap: 'xs' })}>
                      <span
                        className={cm.cn(
                          cm.fontWeight('bold'),
                          cm.textSize('4xl'),
                          cm.letterSpacing('tighter'),
                          cm.textColor('on-surface'),
                          cm.fontFamily('mono'),
                        )}
                      >
                        {tier.price}
                      </span>
                      <span
                        className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}
                      >
                        {tier.period}
                      </span>
                    </div>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                        cm.lineHeight('relaxed'),
                      )}
                    >
                      {t(`landing.tiers.${tier.id}.blurb`, {}, { defaultValue: tier.blurb })}
                    </p>
                  </div>
                  <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), cm.flexFactor(1))}>
                    {tier.features.map((feature) => (
                      <li
                        key={feature}
                        className={cm.cn(
                          cm.flex({ align: 'center', gap: 'xs' }),
                          cm.textSize('sm'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        <span
                          className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                          style={{ fontSize: 18 }}
                        >
                          check_circle
                        </span>
                        {feature}
                      </li>
                    ))}
                  </ul>
                  <Link
                    to="/signup"
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                      cm.sp('py', 3),
                      cm.fontWeight('bold'),
                      cm.cornerRadius('xl'),
                      cm.transition('all'),
                      tier.highlighted
                        ? cm.cn(
                            cm.gradientDirection('r'),
                            cm.gradientFrom('primary'),
                            cm.gradientTo('secondary'),
                            cm.textColor('white'),
                            cm.shadow('lg'),
                            cm.shadowColor('primary', 30),
                            cm.when({ on: 'hover' }).shadowColor('primary', 50),
                          )
                        : cm.cn(
                            cm.bgColor('surface-container'),
                            cm.textColor('primary'),
                            cm.when({ on: 'hover' }).bgColor('primary', 10),
                          ),
                    )}
                  >
                    {t(`landing.tiers.${tier.id}.cta`, {}, { defaultValue: tier.cta })}
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className={cm.cn(cm.sp('px', 6), cm.sp('py', 16), cm.textCenter)}>
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', gap: 'md' }),
              cm.sp('p', 12),
              cm.sp('mx', 'auto'),
              cm.maxW('4xl'),
              cm.cornerRadius({ rem: 2 }),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('secondary'),
              cm.textColor('white'),
              cm.shadow('xl'),
              cm.shadowColor('primary', 40),
              cm.position('relative'),
              cm.overflow('hidden'),
            )}
          >
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('right', -10),
                cm.offset('bottom', -10),
                cm.w(72),
                cm.h(72),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 15),
                cm.blur('3xl'),
                cm.pointerEvents('none'),
              )}
            />
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.letterSpacing('tighter'),
              )}
            >
              {t('landing.finalCtaTitle', {}, { defaultValue: 'Ready to dream out loud?' })}
            </h2>
            <p className={cm.cn(cm.textSize('lg'), cm.maxW('xl'), cm.textColor('white', 85))}>
              {t(
                'landing.finalCtaBody',
                {},
                {
                  defaultValue:
                    'Generate your first 120 credits worth of imagery free. No card required.',
                },
              )}
            </p>
            <Link
              to="/signup"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 6),
                cm.sp('py', 3),
                cm.fontWeight('bold'),
                cm.whiteSpace('nowrap'),
                cm.maxW('full'),
                cm.cornerRadius('full'),
                cm.bgColor('surface'),
                cm.textColor('primary'),
                cm.shadow('lg'),
                cm.when({ on: 'hover' }).shadow('xl'),
                cm.transition('all'),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.flexShrink(0))}
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                auto_awesome
              </span>
              {t('landing.finalCta', {}, { defaultValue: 'Create your first dream' })}
            </Link>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
          cm.sp('px', 8),
          cm.bgColor('surface-container-low'),
          cm.w('full'),
          cm.sp('py', 12),
          cm.flexDirection('col'),
          cm.when({ from: 'md' }).flexDirection('row'),
        )}
      >
        <BrandLogo showTagline={false} />
        <nav
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'lg' }),
            cm.flexWrap('wrap'),
            cm.justifyContent('center'),
            cm.fontWeight('semibold'),
            cm.sp('mb', 6),
            cm.when({ from: 'md' }).sp('mb', 0),
          )}
          aria-label={t('footer.legalNav', {}, { defaultValue: 'Footer' })}
        >
          <Link
            to="/terms"
            className={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('footer.termsOfService', {}, { defaultValue: 'Terms' })}
          </Link>
          <Link
            to="/privacy"
            className={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('footer.privacyPolicy', {}, { defaultValue: 'Privacy' })}
          </Link>
        </nav>
        <p className={cm.cn(cm.textColor('primary'), cm.textSize('sm'))}>
          {t(
            'landing.copyright',
            { year: new Date().getFullYear(), appName: APP_NAME },
            { defaultValue: '© {{year}} {{appName}} Labs.' },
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

export default Landing
