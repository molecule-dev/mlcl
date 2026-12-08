import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { PostCard } from '../components/PostCard.js'
import { SAMPLE_HASHTAGS, SAMPLE_POSTS, SAMPLE_STORIES, vividGradient } from '../lib/sample-feed.js'

const FEATURES = [
  {
    key: 'stories',
    defaultTitle: 'Stories that stick',
    defaultBody:
      'Conic-gradient rings, snappy transitions, and one-tap replies. Stories that feel current — not noisy.',
    icon: 'history_toggle_off',
    get cardCls() {
      return getClassMap().bgColor('primary-light')
    },
    badgeCls: 'landing-vivid-gradient text-white shadow-lg',
  },
  {
    key: 'creators',
    defaultTitle: 'A canvas for creators',
    defaultBody:
      'High-resolution media, tight typography, no ads in the feed. Your portfolio, in full color.',
    icon: 'palette',
    get cardCls() {
      return getClassMap().bgColor('secondary-container')
    },
    get badgeCls() {
      return getClassMap().cn(
        getClassMap().bgColor('vivid'),
        getClassMap().textColor('white'),
        getClassMap().shadow('lg'),
      )
    },
  },
  {
    key: 'realtime',
    defaultTitle: 'Realtime, by default',
    defaultBody:
      'Live badges that pulse, online dots, optimistic likes. The feed moves the way conversation does.',
    icon: 'bolt',
    get cardCls() {
      return getClassMap().bgColor('surface-container')
    },
    get badgeCls() {
      return getClassMap().cn(
        getClassMap().bgColor('error'),
        getClassMap().textColor('white'),
        getClassMap().shadow('lg'),
      )
    },
  },
  {
    key: 'community',
    defaultTitle: 'A kinder comments section',
    defaultBody: 'Threaded replies, human moderation, opt-in private circles. Civil-by-default.',
    icon: 'group',
    get cardCls() {
      return getClassMap().bgColor('surface-container-low')
    },
    get badgeCls() {
      return getClassMap().cn(
        getClassMap().bgColor('success'),
        getClassMap().textColor('white'),
        getClassMap().shadow('lg'),
      )
    },
  },
] as const

const STATS = [
  { key: 'creators', defaultLabel: 'Creators', value: '2.4M' },
  { key: 'posts', defaultLabel: 'Posts shared', value: '184M' },
  { key: 'stories', defaultLabel: 'Daily stories', value: '6.1M' },
  { key: 'countries', defaultLabel: 'Countries', value: '120+' },
]

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  const heroPost = SAMPLE_POSTS[0]
  const trending = SAMPLE_HASHTAGS.slice(0, 4)
  const stories = SAMPLE_STORIES.slice(0, 8)

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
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
          <Link
            to="/"
            data-mol-id="nav-brand"
            className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}
          >
            <BrandWordmark as="span" size="md" />
          </Link>
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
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
            {isAuthenticated ? (
              <Link
                to="/feed"
                data-mol-id="nav-feed-cta"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.cornerRadius('xl'),
                  'landing-vivid-gradient',
                  cm.textColor('white'),
                  cm.when({ on: 'hover' }).shadow('md'),
                  cm.transition('shadow'),
                )}
              >
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  data-mol-id="nav-signin"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                    cm.transition('colors'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  data-mol-id="nav-signup-cta"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2.5),
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.cornerRadius('xl'),
                    'landing-vivid-gradient',
                    cm.textColor('white'),
                    cm.when({ on: 'hover' }).shadow('md'),
                    cm.transition('shadow'),
                  )}
                >
                  {t(
                    'landing.getStarted',
                    { appName: APP_NAME },
                    { defaultValue: 'Join {{appName}}' },
                  )}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        {/* Hero — split copy / phone-framed live post over soft corner washes */}
        <section className={cm.cn(cm.position('relative'), cm.overflow('hidden'))}>
          <div
            aria-hidden="true"
            className={cm.cn(cm.position('absolute'), cm.inset(0), cm.pointerEvents('none'))}
          >
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('top', 0),
                cm.offset('right', 0),
                cm.w('1/2'),
                cm.h('full'),
                cm.cornerRadius('full', 'bottom-left'),
                cm.gradientDirection('bl'),
                cm.gradientFrom('primary-light', 60),
                cm.gradientTo('transparent'),
              )}
            />
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('bottom', 0),
                cm.offset('left', 0),
                cm.w('1/2'),
                cm.h('full'),
                cm.cornerRadius('full', 'top-right'),
                cm.gradientDirection('tr'),
                cm.gradientFrom('secondary-container', 60),
                cm.gradientTo('transparent'),
              )}
            />
          </div>
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.position('relative'),
              cm.sp('pt', 16),
              cm.sp('pb', 24),
              cm.when({ from: 'md' }).sp('pt', 20),
              cm.when({ from: 'lg' }).sp('pt', 24),
            )}
          >
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'lg' }).gridColumns(2),
                cm.gap(16),
                cm.alignItems('center'),
              )}
            >
              <div className={cm.cn(cm.textCenter, cm.when({ from: 'lg' }).textAlign('left'))}>
                <span
                  className={cm.cn(
                    cm.display('inline-block'),
                    cm.sp('py', 1.5),
                    cm.sp('px', 4),
                    cm.cornerRadius('full'),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('widest'),
                    cm.textTransform('uppercase'),
                    cm.bgColor('primary-light'),
                    cm.textColor('primary'),
                    cm.sp('mb', 6),
                  )}
                >
                  {t('landing.eyebrow', {}, { defaultValue: 'Share in full color' })}
                </span>
                <h1
                  className={cm.cn(
                    cm.textSize('5xl'),
                    cm.when({ from: 'md' }).textSize('6xl'),
                    cm.when({ from: 'lg' }).textSize('7xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.lineHeight('tight'),
                    cm.sp('mb', 6),
                  )}
                >
                  {t('landing.heroTitle', {}, { defaultValue: 'Life is louder' })}
                  <br />
                  <span className="landing-vivid-text">
                    {t(
                      'landing.heroTitleAccent',
                      { appName: APP_NAME },
                      { defaultValue: 'in {{appName}}.' },
                    )}
                  </span>
                </h1>
                <p
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.textColor('on-surface-variant'),
                    cm.maxW('2xl'),
                    cm.lineHeight('relaxed'),
                    cm.sp('mb', 8),
                    cm.mxAuto,
                    cm.when({ from: 'lg' }).sp('mx', 0),
                  )}
                >
                  {t(
                    'landing.heroSubtitle',
                    { app: APP_NAME },
                    {
                      defaultValue:
                        '{{app}} is a creator-first social feed — vibrant stories, gallery-grade posts, and conversations that feel human. No infinite-scroll ad rivers, no algorithmic noise.',
                    },
                  )}
                </p>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }),
                    cm.sp('pt', 4),
                    cm.textCenter,
                    cm.when({ from: 'lg' }).justifyContent('start'),
                    cm.justifyContent('center'),
                  )}
                >
                  <Link
                    to="/signup"
                    data-mol-id="landing-hero-cta"
                    className={cm.cn(
                      cm.sp('px', 8),
                      cm.sp('py', 4),
                      cm.fontWeight('bold'),
                      cm.cornerRadius('xl'),
                      'landing-vivid-gradient',
                      cm.textColor('white'),
                      cm.when({ on: 'hover' }).shadow('lg'),
                      cm.transition('all'),
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                      cm.justifyContent('center'),
                    )}
                  >
                    {t('landing.heroCta', {}, { defaultValue: 'Start sharing' })}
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
                      cm.sp('py', 4),
                      cm.fontWeight('semibold'),
                      cm.cornerRadius('xl'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                      cm.transition('colors'),
                    )}
                  >
                    {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                  </Link>
                </div>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }),
                    cm.sp('mt', 8),
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.justifyContent('center'),
                    cm.when({ from: 'lg' }).justifyContent('start'),
                  )}
                >
                  <span
                    className={cm.cn(cm.display('inline-flex'), cm.alignItems('center'), cm.gap(2))}
                  >
                    <span
                      className={cm.cn(
                        cm.w(2),
                        cm.h(2),
                        cm.cornerRadius('full'),
                        cm.bgColor('success'),
                        cm.animation('pulse'),
                      )}
                      aria-hidden="true"
                    />
                    {t('landing.online', {}, { defaultValue: '2.4M creators online today' })}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{t('landing.noAds', {}, { defaultValue: 'No ads in the feed' })}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {t(
                      'landing.noTraining',
                      {},
                      { defaultValue: 'No model training on your posts' },
                    )}
                  </span>
                </div>
              </div>

              {/* Phone-framed live post — the design's tilted product shot,
                  running the app's real PostCard instead of a static image. */}
              <div
                className={cm.cn(
                  cm.position('relative'),
                  cm.w('full'),
                  cm.maxW('md'),
                  cm.sp('mx', 'auto'),
                  cm.display('flex'),
                  cm.justifyContent('center'),
                  cm.alignItems('center'),
                  cm.sp('py', 6),
                )}
              >
                <div
                  aria-hidden="true"
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.w({ px: 260 }),
                    cm.h({ px: 440 }),
                    cm.cornerRadius({ rem: 2 }),
                    'landing-vivid-gradient',
                    cm.opacity(30),
                    cm.blur('sm'),
                    cm.offset('right', 0),
                    cm.when({ from: 'lg' }).offset('right', 6),
                    cm.offset('top', 0),
                    cm.rotate(10),
                  )}
                />
                <div
                  className={cm.cn(
                    cm.position('relative'),
                    cm.w({ px: 280 }),
                    cm.cornerRadius({ rem: 2.5 }),
                    cm.bgColor('zinc-900'),
                    cm.borderWidth(8),
                    cm.borderColor('zinc-900'),
                    cm.shadow('2xl'),
                    cm.overflow('hidden'),
                    cm.rotate(-3),
                    cm.when({ on: 'hover' }).rotate(0),
                    cm.transition('transform'),
                    cm.duration(500),
                    cm.zIndex(10),
                  )}
                >
                  <PostCard post={heroPost} compact />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Stories row — conic rainbow rings over gradient avatars */}
        <section
          data-mol-id="landing-stories-row"
          className={cm.cn(
            cm.sp('py', 12),
            cm.bgColor('surface-container-low'),
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('outline-variant', undefined, 40),
            cm.overflow('auto', 'x'),
          )}
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6))}>
            <ul className={cm.cn(cm.flex({ gap: 'md' }), cm.w('max'))}>
              {stories.map((story) => (
                <li
                  key={story.id}
                  className={cm.cn(
                    cm.flex({ direction: 'col', align: 'center', gap: 'xs' }),
                    'group',
                  )}
                >
                  <div
                    className={cm.cn(
                      story.unread
                        ? 'story-ring'
                        : cm.cn(cm.bgColor('outline-variant'), cm.sp('p', { px: 3 })),
                      cm.cornerRadius('full'),
                      cm.w({ px: 86 }),
                      cm.h({ px: 86 }),
                      cm.when({ group: 'hover' }).scale(105),
                      cm.transition('transform'),
                      cm.duration(200),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.w('full'),
                        cm.h('full'),
                        cm.cornerRadius('full'),
                        cm.borderWidth(4),
                        cm.borderColor('surface'),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                        cm.fontWeight('bold'),
                        cm.textColor('white'),
                        cm.textSize('xl'),
                      )}
                      style={{ background: vividGradient(story.cover_index) }}
                      aria-hidden="true"
                    >
                      {story.author.display_name.slice(0, 1)}
                    </div>
                  </div>
                  <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                    {story.author.handle}
                  </span>
                </li>
              ))}
              <li className={cm.cn(cm.flex({ direction: 'col', align: 'center', gap: 'xs' }))}>
                <div
                  className={cm.cn(
                    cm.cornerRadius('full'),
                    cm.w({ px: 86 }),
                    cm.h({ px: 86 }),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.borderWidth(4),
                    cm.borderColor('surface'),
                    cm.bgColor('surface-container-high'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textColor('on-surface-variant'),
                      cm.textSize('3xl'),
                    )}
                    aria-hidden="true"
                  >
                    add
                  </span>
                </div>
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('landing.storiesMore', {}, { defaultValue: 'More' })}
                </span>
              </li>
            </ul>
          </div>
        </section>

        {/* Stats — app content the design lacks; kept in the design's flat tone */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 12))}>
          <div
            className={cm.cn(
              cm.grid({ gap: 'md' }),
              cm.gridColumns(2),
              cm.when({ from: 'md' }).gridColumns(4),
            )}
          >
            {STATS.map((s) => (
              <div
                key={s.key}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                  cm.textAlign('center'),
                  cm.when({ on: 'hover' }).shadow('lg'),
                  cm.transition('shadow'),
                )}
              >
                <p
                  className={cm.cn(
                    cm.textSize('3xl'),
                    cm.when({ from: 'md' }).textSize('4xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.textColor('primary'),
                    cm.tabularNumbers,
                  )}
                >
                  {s.value}
                </p>
                <p
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mt', 2),
                  )}
                >
                  {t(`landing.stat.${s.key}`, {}, { defaultValue: s.defaultLabel })}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Feature grid — design's tinted cards with circular icon badges */}
        <section
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('py', 16),
            cm.when({ from: 'md' }).sp('py', 20),
          )}
        >
          <h2
            className={cm.cn(
              cm.sp('mb', 3),
              cm.textAlign('center'),
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('landing.featuresHeading', {}, { defaultValue: 'Express yourself fully' })}
          </h2>
          <p
            className={cm.cn(
              cm.sp('mb', 12),
              cm.textAlign('center'),
              cm.textSize('base'),
              cm.textColor('on-surface-variant'),
              cm.maxW('2xl'),
              cm.sp('mx', 'auto'),
            )}
          >
            {t(
              'landing.featuresSubheading',
              {},
              {
                defaultValue:
                  "A creator-first feed with the polish of a magazine and the speed of a chat. Make things, share them, talk to people — that's it.",
              },
            )}
          </p>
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
                  cm.sp('p', 8),
                  cm.flex({ direction: 'col', align: 'center' }),
                  cm.textCenter,
                  cm.cornerRadius('xl'),
                  cm.when({ on: 'hover' }).translateY(-2),
                  cm.transition('transform'),
                  cm.duration(300),
                  f.cardCls,
                )}
              >
                {/* Icon badge: circular tile element with a bare glyph child. */}
                <div
                  className={cm.cn(
                    cm.w(16),
                    cm.h(16),
                    cm.cornerRadius('full'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.sp('mb', 6),
                    f.badgeCls,
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))} aria-hidden="true">
                    {f.icon}
                  </span>
                </div>
                <h3 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.sp('mb', 3))}>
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

        {/* Trending — app content the design lacks; kept */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 12))}>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'sm' }),
              cm.sp('mb', 6),
            )}
          >
            <div>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary'),
                  cm.sp('mb', 1),
                )}
              >
                {t('landing.trendingEyebrow', {}, { defaultValue: 'Trending right now' })}
              </p>
              <h2
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.when({ from: 'md' }).textSize('3xl'),
                )}
              >
                {t('landing.trendingHeading', {}, { defaultValue: 'Hashtags surging today' })}
              </h2>
            </div>
            <Link
              to="/explore"
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('landing.exploreCta', {}, { defaultValue: 'Open Explore' })} →
            </Link>
          </div>
          <ul
            className={cm.cn(
              cm.grid({ gap: 'md' }),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(4),
            )}
          >
            {trending.map((h) => (
              <li
                key={h.tag}
                className={cm.cn(
                  cm.sp('p', 5),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.when({ on: 'hover' }).shadow('md'),
                  cm.transition('shadow'),
                )}
              >
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  #{h.tag}
                </p>
                <p
                  className={cm.cn(
                    cm.textSize('3xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.textColor('primary'),
                    cm.sp('mt', 2),
                    cm.tabularNumbers,
                  )}
                >
                  {h.post_count.toLocaleString()}
                </p>
                <p
                  className={cm.cn(
                    cm.textSize({ px: 11 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('success'),
                    cm.sp('mt', 1),
                    cm.tabularNumbers,
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(1),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                    aria-hidden="true"
                  >
                    trending_up
                  </span>
                  +{h.delta_pct}%
                </p>
              </li>
            ))}
          </ul>
        </section>

        {/* Download band — gradient wash + dot texture + white CTA */}
        <section
          className={cm.cn(
            cm.sp('py', 24),
            cm.sp('px', 6),
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
        >
          <div
            aria-hidden="true"
            className={cm.cn('landing-download-band', cm.position('absolute'), cm.inset(0))}
          />
          <div
            aria-hidden="true"
            className={cm.cn(
              'landing-dot-texture',
              cm.position('absolute'),
              cm.inset(0),
              cm.opacity(20),
            )}
          />
          <div
            className={cm.cn(
              cm.maxW('4xl'),
              cm.mxAuto,
              cm.position('relative'),
              cm.zIndex(10),
              cm.textAlign('center'),
              cm.textColor('white'),
            )}
          >
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.sp('mb', 6),
              )}
            >
              {t('landing.ctaHeading', {}, { defaultValue: 'Ready to turn up the volume?' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('xl'),
                cm.sp('mb', 10),
                cm.maxW('2xl'),
                cm.mxAuto,
                cm.textColor('white', 90),
              )}
            >
              {t(
                'landing.ctaBody',
                { appName: APP_NAME },
                {
                  defaultValue:
                    'Join thousands of creators sharing their world in full color on {{appName}}.',
                },
              )}
            </p>
            <Link
              to="/signup"
              data-mol-id="landing-cta-band-button"
              className={cm.cn(
                cm.sp('px', 8),
                cm.sp('py', 4),
                cm.cornerRadius('xl'),
                cm.bgColor('surface'),
                cm.textColor('on-surface'),
                cm.fontWeight('bold'),
                cm.when({ on: 'hover' }).shadow('xl'),
                cm.transition('all'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.justifyContent('center'),
              )}
            >
              {t('auth.signup.createYourAccount', {}, { defaultValue: 'Create your account' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </section>
      </main>

      <footer
        className={cm.cn(
          cm.bgColor('surface-container-low'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 40),
          cm.sp('py', 12),
          cm.sp('px', 6),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.flex({ direction: 'col', align: 'center', gap: 'lg' }),
            cm.when({ from: 'md' }).flexDirection('row'),
            cm.when({ from: 'md' }).justifyContent('between'),
            cm.when({ from: 'md' }).alignItems('start'),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', gap: 'sm' }),
              cm.when({ from: 'md' }).alignItems('start'),
            )}
          >
            {/* footer lockup: shared BrandWordmark (footer variant keeps the
                per-page brand-wordmark e2e contract header-scoped) */}
            <BrandWordmark as="span" size="md" footer />
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t(
                'landing.copyright',
                { year: new Date().getFullYear(), app: APP_NAME },
                { defaultValue: '© {{year}} {{app}}. Expressive, vibrant, creator-centric.' },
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
          {/* div, not nav — the footer landmark already covers these legal
              links; a second <nav> makes page.locator('nav') ambiguous. */}
          <div className={cm.cn(cm.flex({ gap: 'md', wrap: 'wrap' }), cm.textSize('sm'))}>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
            <Link
              to="/privacy"
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
              )}
            >
              {t('landing.privacyLink', {}, { defaultValue: 'Privacy' })}
            </Link>
            <Link
              to="/terms"
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
              )}
            >
              {t('landing.termsLink', {}, { defaultValue: 'Terms' })}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
