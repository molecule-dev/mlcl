import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'

const FEATURES = [
  {
    key: 'discover',
    defaultTitle: 'Endless discovery',
    defaultBody:
      'Curated trending feeds, channel recommendations, and rabbit-hole rails that learn what you love.',
    icon: 'movie',
    get tone() {
      return getClassMap().cn(
        getClassMap().textColor({ var: '--spool-cta-from' }),
        getClassMap().bgColor({ var: '--spool-cta-from' }, 12),
      )
    },
  },
  {
    key: 'create',
    defaultTitle: 'Built for creators',
    defaultBody:
      'Upload, generate captions, mark chapters, and publish — everything a channel needs in one studio.',
    icon: 'videocam',
    get tone() {
      return getClassMap().cn(
        getClassMap().textColor({ var: '--spool-cta-to' }),
        getClassMap().bgColor({ var: '--spool-cta-to' }, 12),
      )
    },
  },
  {
    key: 'live',
    defaultTitle: 'Live, premieres, replays',
    defaultBody:
      'Tune in to live streams with chat, schedule premieres, and rewatch anything on demand.',
    icon: 'sensors',
    get tone() {
      return getClassMap().cn(
        getClassMap().textColor({ var: '--mol-color-warning' }),
        getClassMap().bgColor({ var: '--mol-color-warning' }, 12),
      )
    },
  },
  {
    key: 'social',
    defaultTitle: 'Watch with friends',
    defaultBody:
      'Comments, reactions, and shared playlists keep the conversation alive long after the credits.',
    icon: 'forum',
    get tone() {
      return getClassMap().cn(
        getClassMap().textColor({ var: '--mol-color-info' }),
        getClassMap().bgColor({ var: '--mol-color-info' }, 12),
      )
    },
  },
] as const

const STATS = [
  { key: 'videos', defaultLabel: 'Videos', value: '120M+' },
  { key: 'creators', defaultLabel: 'Active creators', value: '4.8M' },
  { key: 'watching', defaultLabel: 'Hours watched', value: '2.3B' },
  { key: 'languages', defaultLabel: 'Languages', value: '90+' },
]

/** Hero mosaic tiles — decorative gradient thumbnails in the design's
 *  rotated 2×2 collage (LIVE badge, duration chips, progress bar). */
const MOSAIC = [
  {
    icon: 'sports_esports',
    live: true,
    duration: undefined as string | undefined,
    progress: undefined as number | undefined,
  },
  { icon: 'graphic_eq', live: false, duration: '14:20', progress: undefined },
  { icon: 'keyboard', live: false, duration: undefined, progress: 66 },
  { icon: 'travel_explore', live: false, duration: '08:45', progress: undefined },
]

const TRENDING = [
  {
    key: 'film',
    icon: 'movie_filter',
    get gradient() {
      return getClassMap().cn(
        getClassMap().gradientFrom({ var: '--spool-cta-from' }, 50),
        getClassMap().gradientVia({ var: '--spool-cta-to' }, 30),
        getClassMap().gradientTo({ var: '--mol-color-info' }, 40),
      )
    },
    titleKey: 'landing.sampleTitle',
    defaultTitle: 'How a film label fell in love with reels again',
    channelKey: 'landing.sampleChannel',
    defaultChannel: 'Northern Field Studio',
    viewsKey: 'landing.sampleViews',
    defaultViews: '{{count}} views',
    viewsValues: { count: '482K' },
    duration: '24:18',
    live: false,
    progress: 48,
  },
  {
    key: 'esports',
    icon: 'sports_esports',
    get gradient() {
      return getClassMap().cn(
        getClassMap().gradientFrom({ var: '--mol-color-info' }, 40),
        getClassMap().gradientTo({ var: '--spool-cta-from' }, 50),
      )
    },
    titleKey: 'landing.trending.esports.title',
    defaultTitle: 'The Ultimate Championship Finals — Live',
    channelKey: 'landing.trending.esports.channel',
    defaultChannel: 'ProGamer Channel',
    viewsKey: 'landing.trending.esports.views',
    defaultViews: '{{count}} watching now',
    viewsValues: { count: '24K' },
    duration: 'LIVE',
    live: true,
    progress: undefined,
  },
  {
    key: 'dance',
    icon: 'music_note',
    get gradient() {
      return getClassMap().cn(
        getClassMap().gradientFrom({ var: '--spool-cta-to' }, 50),
        getClassMap().gradientTo({ var: '--mol-color-warning' }, 40),
      )
    },
    titleKey: 'landing.trending.dance.title',
    defaultTitle: 'Neon Nights Choreography | Official Video',
    channelKey: 'landing.trending.dance.channel',
    defaultChannel: 'UrbanMoves',
    viewsKey: 'landing.trending.dance.views',
    defaultViews: '{{count}} views',
    viewsValues: { count: '8.4M' },
    duration: '03:45',
    live: false,
    progress: undefined,
  },
  {
    key: 'tokyo',
    icon: 'ramen_dining',
    get gradient() {
      return getClassMap().cn(
        getClassMap().gradientFrom({ var: '--mol-color-success' }, 40),
        getClassMap().gradientTo({ var: '--spool-cta-to' }, 40),
      )
    },
    titleKey: 'landing.trending.tokyo.title',
    defaultTitle: 'Finding the Best Late Night Street Food in Tokyo',
    channelKey: 'landing.trending.tokyo.channel',
    defaultChannel: 'BiteSizedTravel',
    viewsKey: 'landing.trending.tokyo.views',
    defaultViews: '{{count}} views',
    viewsValues: { count: '2.1M' },
    duration: '18:30',
    live: false,
    progress: 80,
  },
] as const

/** Renders the tagline with every word on its own line, the last word carrying
 *  the violet→rose gradient — matching the Stitch hero ("Unwind. / Watch. /
 *  Create.") while staying fully translatable. */
function StackedHeadline({ text }: { text: string }) {
  const cm = getClassMap()
  const words = text.trim().split(/\s+/)
  return (
    <>
      {words.map((w, i) =>
        i === words.length - 1 ? (
          <span
            key={i}
            className={cm.cn(
              cm.display('block'),
              cm.bgClip('text'),
              cm.textColor('transparent'),
              cm.gradientDirection('r'),
              cm.gradientFrom({ var: '--spool-cta-to' }),
              cm.gradientTo({ var: '--spool-cta-from' }),
            )}
          >
            {w}
          </span>
        ) : (
          <span key={i} className={cm.display('block')}>
            {w}
          </span>
        ),
      )}
    </>
  )
}

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  const ctaGradient = cm.cn(
    cm.gradientDirection('r'),
    cm.gradientFrom({ var: '--spool-cta-from' }),
    cm.gradientTo({ var: '--spool-cta-to' }),
    cm.textColor('white'),
    cm.cornerRadius('full'),
    cm.when({ on: 'hover' }).opacity(90),
    cm.transition('opacity'),
  )

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
        cm.when({ part: 'selection' }).bgColor({ var: '--spool-cta-from' }),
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
          cm.borderColor('outline-variant'),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.sp('py', 3),
            cm.flex({ align: 'center', justify: 'between' }),
            cm.mxAuto,
          )}
        >
          <BrandWordmark size="lg" />
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            {isAuthenticated ? (
              <Link
                to="/home"
                data-mol-id="landing-nav-dashboard"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontWeight('bold'),
                  ctaGradient,
                )}
              >
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  data-mol-id="landing-nav-login"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor({ var: '--spool-cta-from' }),
                    cm.transition('colors'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  data-mol-id="landing-nav-signup"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2),
                    cm.fontWeight('bold'),
                    cm.textSize('sm'),
                    ctaGradient,
                  )}
                >
                  {t('landing.getStarted', {}, { defaultValue: 'Start watching' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        {/* Hero — text left, rotated thumbnail mosaic right (Stitch layout) */}
        <section
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('py', 16),
            cm.when({ from: 'lg' }).sp('py', 24),
          )}
        >
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'lg' }).gridColumns(2),
              cm.gap(12),
              cm.when({ from: 'lg' }).gap(16),
              cm.alignItems('center'),
            )}
          >
            <div className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
              <h1
                className={cm.cn(
                  cm.textSize('5xl'),
                  cm.when({ from: 'lg' }).textSize('7xl'),
                  cm.fontWeight('black'),
                  cm.letterSpacing('tighter'),
                  cm.lineHeight({ ratio: 1.05 }),
                  '[font-family:var(--font-headline)]',
                )}
              >
                <StackedHeadline
                  text={t(
                    'landing.heroTitle',
                    { tagline: APP_TAGLINE },
                    { defaultValue: '{{tagline}}' },
                  )}
                />
              </h1>
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.textColor('on-surface-variant'),
                  cm.maxW('md'),
                  cm.lineHeight('relaxed'),
                )}
              >
                {t(
                  'landing.heroSubtitle',
                  {},
                  {
                    defaultValue:
                      'A streaming home for the people you actually watch. No bot-fueled feeds, no autoplay rabbit traps — just videos worth your time.',
                  },
                )}
              </p>
              <div className={cm.cn(cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }))}>
                <Link
                  to="/signup"
                  data-mol-id="landing-hero-cta"
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 2 }),
                    cm.sp('px', 7),
                    cm.sp('py', 3),
                    cm.fontWeight('bold'),
                    cm.shadow({
                      x: 0,
                      y: 0,
                      blur: 20,
                      color: { var: '--spool-cta-from' },
                      alpha: 40,
                    }),
                    ctaGradient,
                  )}
                >
                  {t(
                    'landing.heroCta',
                    { appName: APP_NAME },
                    { defaultValue: 'Get a free {{appName}} account' },
                  )}
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                    arrow_forward
                  </span>
                </Link>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.sp('px', 7),
                    cm.sp('py', 3),
                    cm.fontWeight('bold'),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface-container-high'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-highest'),
                    cm.transition('colors'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
              </div>

              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }),
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                <span
                  className={cm.cn(cm.display('inline-flex'), cm.alignItems('center'), cm.gap(1.5))}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize('base'),
                      cm.textColor('success'),
                    )}
                    aria-hidden="true"
                  >
                    verified
                  </span>
                  {t('landing.proofAdFree', {}, { defaultValue: 'No ads on every plan' })}
                </span>
                <span aria-hidden="true">·</span>
                <span
                  className={cm.cn(cm.display('inline-flex'), cm.alignItems('center'), cm.gap(1.5))}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize('base'),
                      cm.textColor('success'),
                    )}
                    aria-hidden="true"
                  >
                    cancel
                  </span>
                  {t('landing.proofCancelAnytime', {}, { defaultValue: 'Cancel anytime' })}
                </span>
              </div>
            </div>

            {/* Rotated 2×2 thumbnail collage */}
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.w('full'),
                cm.maxW({ px: 520 }),
                cm.sp('mx', 'auto'),
                cm.when({ from: 'lg' }).sp('mx', 0),
              )}
            >
              <div
                className={cm.cn(
                  cm.display('grid'),
                  cm.gridColumns(2),
                  cm.gap(4),
                  cm.rotate(-3),
                  cm.when({ on: 'hover' }).rotate(0),
                  cm.transition('transform'),
                  cm.duration(700),
                  cm.ease('out'),
                )}
              >
                {MOSAIC.map((tile, i) => (
                  <div
                    key={tile.icon}
                    className={cm.cn(
                      cm.position('relative'),
                      cm.cornerRadius('xl'),
                      cm.overflow('hidden'),
                      cm.bgColor('surface'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.aspectRatio('square'),
                      i === 1 && cm.sp('mt', 8),
                      i === 2 && cm.sp('mt', -4),
                      i === 3 && cm.sp('mt', 4),
                    )}
                    aria-hidden="true"
                  >
                    <div
                      className={cm.cn(
                        cm.display('flex'),
                        cm.h('full'),
                        cm.w('full'),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                        cm.gradientDirection('br'),
                        i === 0 &&
                          cm.cn(
                            cm.gradientFrom({ var: '--spool-cta-from' }, 50),
                            cm.gradientTo({ var: '--spool-cta-to' }, 40),
                          ),
                        i === 1 &&
                          cm.cn(
                            cm.gradientFrom({ var: '--mol-color-info' }, 40),
                            cm.gradientTo({ var: '--spool-cta-from' }, 40),
                          ),
                        i === 2 &&
                          cm.cn(
                            cm.gradientFrom({ var: '--spool-cta-to' }, 40),
                            cm.gradientTo({ var: '--mol-color-warning' }, 40),
                          ),
                        i === 3 &&
                          cm.cn(
                            cm.gradientFrom({ var: '--mol-color-success' }, 40),
                            cm.gradientTo({ var: '--spool-cta-from' }, 40),
                          ),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textSize('5xl'),
                          cm.textColor('white', 80),
                        )}
                        style={{ fontVariationSettings: "'FILL' 1" }}
                      >
                        {tile.icon}
                      </span>
                    </div>
                    {tile.live && (
                      <div
                        className={cm.cn(
                          cm.position('absolute'),
                          cm.offset('top', 2),
                          cm.offset('left', 2),
                          cm.display('flex'),
                          cm.alignItems('center'),
                          cm.gap(1),
                          cm.cornerRadius('default'),
                          cm.sp('px', 2),
                          cm.sp('py', 0.5),
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('bold'),
                          cm.textTransform('uppercase'),
                          cm.textColor('white'),
                          cm.bgColor({ var: '--spool-live-badge' }),
                        )}
                      >
                        <span
                          className={cm.cn(
                            cm.h(1.5),
                            cm.w(1.5),
                            cm.cornerRadius('full'),
                            cm.bgColor('white'),
                            cm.animation('pulse'),
                          )}
                        />
                        {t('landing.mosaic.live', {}, { defaultValue: 'Live' })}
                      </div>
                    )}
                    {tile.duration && (
                      <div
                        className={cm.cn(
                          cm.position('absolute'),
                          cm.offset('bottom', 2),
                          cm.offset('right', 2),
                          cm.cornerRadius('default'),
                          cm.sp('px', 1.5),
                          cm.sp('py', 0.5),
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('medium'),
                          cm.tabularNumbers,
                          cm.textColor('white'),
                          cm.bgColor('black', 80),
                        )}
                      >
                        {tile.duration}
                      </div>
                    )}
                    {typeof tile.progress === 'number' && (
                      <div
                        className={cm.cn(
                          cm.position('absolute'),
                          cm.offset('bottom', 0),
                          cm.offset('left', 0),
                          cm.h({ px: 3 }),
                          cm.w('full'),
                          cm.bgColor('white', 20),
                        )}
                      >
                        <div
                          className={cm.cn(cm.h('full'), cm.bgColor({ var: '--spool-cta-from' }))}
                          style={{ width: `${tile.progress}%` }}
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Trending row (Stitch section) */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 12))}>
          <h2
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('bold'),
              cm.flex({ gap: 2, align: 'center' }),
              cm.sp('mb', 8),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor({ var: '--spool-cta-to' }))}
              aria-hidden="true"
            >
              local_fire_department
            </span>
            {t('landing.trending.heading', {}, { defaultValue: 'Trending this week' })}
          </h2>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(4),
              cm.columnGap(4),
              cm.rowGap(10),
            )}
          >
            {TRENDING.map((card) => (
              <div key={card.key} className={cm.cn('group')}>
                <div
                  className={cm.cn(
                    cm.position('relative'),
                    cm.aspectRatio('video'),
                    cm.cornerRadius('xl'),
                    cm.overflow('hidden'),
                    cm.bgColor('surface'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.sp('mb', 3),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.h('full'),
                      cm.w('full'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.gradientDirection('br'),
                      cm.transition('transform'),
                      cm.duration(500),
                      cm.when({ group: 'hover' }).scale(105),
                      card.gradient,
                    )}
                    aria-hidden="true"
                  >
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize('5xl'),
                        cm.textColor('white', 80),
                      )}
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      {card.icon}
                    </span>
                  </div>
                  {card.live ? (
                    <div
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.offset('top', 2),
                        cm.offset('left', 2),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.gap(1),
                        cm.cornerRadius('default'),
                        cm.sp('px', 2),
                        cm.sp('py', 0.5),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('bold'),
                        cm.textTransform('uppercase'),
                        cm.textColor('white'),
                        cm.bgColor({ var: '--spool-live-badge' }),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.h(1.5),
                          cm.w(1.5),
                          cm.cornerRadius('full'),
                          cm.bgColor('white'),
                          cm.animation('pulse'),
                        )}
                      />
                      {t('landing.mosaic.live', {}, { defaultValue: 'Live' })}
                    </div>
                  ) : (
                    <div
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.offset('bottom', 2),
                        cm.offset('right', 2),
                        cm.cornerRadius('default'),
                        cm.sp('px', 1.5),
                        cm.sp('py', 0.5),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('medium'),
                        cm.tabularNumbers,
                        cm.textColor('white'),
                        cm.bgColor('black', 80),
                      )}
                    >
                      {card.duration}
                    </div>
                  )}
                  {typeof card.progress === 'number' && (
                    <div
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.offset('bottom', 0),
                        cm.offset('left', 0),
                        cm.h({ px: 3 }),
                        cm.w('full'),
                        cm.bgColor('white', 20),
                      )}
                    >
                      <div
                        className={cm.cn(cm.h('full'), cm.bgColor({ var: '--spool-cta-from' }))}
                        style={{ width: `${card.progress}%` }}
                      />
                    </div>
                  )}
                </div>
                <div className={cm.cn(cm.flex({ gap: 'sm' }))}>
                  <span
                    className={cm.cn(
                      cm.h(9),
                      cm.w(9),
                      cm.flexShrink(0),
                      cm.cornerRadius('full'),
                      cm.gradientDirection('br'),
                      cm.gradientFrom({ var: '--spool-cta-from' }),
                      cm.gradientTo({ var: '--spool-cta-to' }),
                      cm.textColor('white'),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                    )}
                    aria-hidden="true"
                  >
                    {t(card.channelKey, {}, { defaultValue: card.defaultChannel })
                      .trim()
                      .charAt(0)
                      .toUpperCase()}
                  </span>
                  <div>
                    <h3
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.lineHeight('tight'),
                        cm.lineClamp(2),
                        cm.when({ group: 'hover' }).textColor({ var: '--spool-cta-from' }),
                        cm.transition('colors'),
                      )}
                    >
                      {t(card.titleKey, {}, { defaultValue: card.defaultTitle })}
                    </h3>
                    <p
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor('on-surface-variant'),
                        cm.sp('mt', 1),
                      )}
                    >
                      {t(card.channelKey, {}, { defaultValue: card.defaultChannel })}
                    </p>
                    <p
                      className={cm.cn(
                        cm.textSize({ px: 11 }),
                        cm.textColor('on-surface-variant', 80),
                        cm.tabularNumbers,
                        cm.sp('mt', 0.5),
                        card.live &&
                          cm.cn(cm.fontWeight('medium'), cm.textColor({ var: '--spool-live' })),
                      )}
                    >
                      {t(card.viewsKey, card.viewsValues, { defaultValue: card.defaultViews })}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 12))}>
          <div
            className={cm.cn(
              cm.grid({ gap: 'md' }),
              cm.gridColumns(2),
              cm.when({ from: 'md' }).gridColumns(4),
            )}
          >
            {STATS.map((s) => (
              // stat accent, NOT --spool-cta-from: the 11px eyebrow label reads it as text and
              // #7c3aed on the black tile is 3.68:1 (axe fail); this token is 4.96:1 dark / 7.1:1 light
              <div
                key={s.key}
                className={cm.cn(
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                  cm.sp('p', 6),
                  cm.textAlign('center'),
                  cm.when({ on: 'hover' }).shadow('lg'),
                  cm.transition('shadow'),
                  cm.accentCard({ tone: 'custom' }),
                )}
                style={{ ['--mol-accent' as string]: 'var(--spool-stat-accent)' }}
              >
                <p
                  className={cm.cn(
                    cm.textSize('3xl'),
                    cm.when({ from: 'md' }).textSize('4xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.tabularNumbers,
                    cm.textColor({ var: '--spool-stat-accent' }),
                  )}
                >
                  {s.value}
                </p>
                <p className={cm.cn(cm.accentCardLabel({ tone: 'custom' }), cm.sp('mt', 2))}>
                  {t(`landing.stat.${s.key}`, {}, { defaultValue: s.defaultLabel })}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 20))}>
          <h2
            className={cm.cn(
              cm.sp('mb', 12),
              cm.textAlign('center'),
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t(
              'landing.featuresHeading',
              {},
              { defaultValue: 'Built for the way you actually watch' },
            )}
          </h2>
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
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                  cm.sp('p', 6),
                  cm.when({ on: 'hover' }).shadow('2xl'),
                  cm.when({ on: 'hover' }).shadowColor('on-surface', 5),
                  cm.transition('all'),
                  'group',
                )}
              >
                <div
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.sp('p', 3),
                    cm.cornerRadius('xl'),
                    cm.when({ group: 'hover' }).scale(110),
                    cm.transition('transform'),
                    f.tone,
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))} aria-hidden="true">
                    {f.icon}
                  </span>
                </div>
                <h3
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('bold'),
                    cm.sp('mt', 5),
                    cm.sp('mb', 2),
                  )}
                >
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
              </div>
            ))}
          </div>
        </section>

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
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.sp('mb', 4),
              )}
            >
              {t('landing.ctaHeading', {}, { defaultValue: 'Press play on something better' })}
            </h3>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.textColor('on-surface-variant'),
                cm.maxW('xl'),
                cm.sp('mx', 'auto'),
                cm.sp('mb', 8),
              )}
            >
              {t(
                'landing.ctaBody',
                {},
                {
                  defaultValue:
                    'Free forever. No ads. Pro plan unlocks 4K, captions, and creator analytics.',
                },
              )}
            </p>
            <Link
              to="/signup"
              data-mol-id="landing-footer-cta"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 2 }),
                cm.sp('px', 8),
                cm.sp('py', 3),
                cm.fontWeight('semibold'),
                cm.display('inline-flex'),
                cm.shadow('lg'),
                ctaGradient,
              )}
            >
              {t('landing.ctaCta', {}, { defaultValue: 'Get started — it\u2019s free' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.sp('py', 10),
          cm.textSize('sm'),
          cm.bgColor('background'),
          cm.textColor('on-surface-variant'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant'),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.flex({ direction: 'col', align: 'center', gap: 'md' }),
          )}
        >
          <BrandWordmark as="span" footer />
          <div className={cm.cn(cm.flex({ gap: 'lg', wrap: 'wrap' }), cm.textSize('sm'))}>
            <Link
              to="/about"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor({ var: '--spool-cta-to' }),
                cm.transition('colors'),
              )}
            >
              {t('footer.about', { appName: APP_NAME }, { defaultValue: 'About {{appName}}' })}
            </Link>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor({ var: '--spool-cta-to' }),
                cm.transition('colors'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
            <Link
              to="/privacy"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor({ var: '--spool-cta-to' }),
                cm.transition('colors'),
              )}
            >
              {t('landing.footer.privacy', {}, { defaultValue: 'Privacy' })}
            </Link>
            <Link
              to="/terms"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor({ var: '--spool-cta-to' }),
                cm.transition('colors'),
              )}
            >
              {t('landing.footer.terms', {}, { defaultValue: 'Terms' })}
            </Link>
          </div>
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
        </div>
      </footer>
    </div>
  )
}

export default Landing
