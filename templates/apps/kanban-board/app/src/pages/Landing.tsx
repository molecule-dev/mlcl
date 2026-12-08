import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { ThemeToggle } from '../components/ThemeToggle.js'

// Design feature set (Stitch "Driftboard" landing): six capability cards in a
// 2/3-column grid. Copy mirrors the design's cards.
const FEATURES = [
  {
    icon: 'drag_pan',
    titleKey: 'landing.features.drag.title',
    titleDefault: 'Drag-and-drop boards',
    bodyKey: 'landing.features.drag.body',
    bodyDefault:
      'Intuitive interfaces that let you move work across stages with a fluid, satisfying click-and-drag motion.',
  },
  {
    icon: 'view_column_2',
    titleKey: 'landing.features.swimlanes.title',
    titleDefault: 'Swim lanes',
    bodyKey: 'landing.features.swimlanes.body',
    bodyDefault:
      'Organize complex projects horizontally and vertically. Keep different streams of work distinct but aligned.',
  },
  {
    icon: 'group',
    titleKey: 'landing.features.presence.title',
    titleDefault: 'Real-time presence',
    bodyKey: 'landing.features.presence.body',
    bodyDefault:
      'See exactly who is looking at what. Collaborate on cards simultaneously without stepping on toes.',
  },
  {
    icon: 'filter_list',
    titleKey: 'landing.features.filters.title',
    titleDefault: 'Powerful filters',
    bodyKey: 'landing.features.filters.body',
    bodyDefault:
      'Cut through the noise. Instantly find tasks by assignee, label, due date, or custom fields.',
  },
  {
    icon: 'bolt',
    titleKey: 'landing.features.automations.title',
    titleDefault: 'Card automations',
    bodyKey: 'landing.features.automations.body',
    bodyDefault:
      'Set up rules to move cards, assign team members, or change statuses automatically based on triggers.',
  },
  {
    icon: 'sync',
    titleKey: 'landing.features.sync.title',
    titleDefault: 'Slack/GitHub sync',
    bodyKey: 'landing.features.sync.body',
    bodyDefault:
      'Keep discussions and code linked to tasks. Updates in connected tools reflect directly on your board.',
  },
] as const

// Fictional team wordmarks for the trusted-by strip (design copy).
const TRUSTED_BY = [
  { key: 'acme', defaultLabel: 'AcmeCorp' },
  { key: 'globex', defaultLabel: 'Globex' },
  { key: 'initech', defaultLabel: 'Initech' },
  { key: 'soylent', defaultLabel: 'Soylent' },
  { key: 'massive', defaultLabel: 'Massive Dynamic' },
] as const

// Mini board preview inside the glass panel (design composition:
// "To Do 3" + "In Progress 1" columns, color bars, avatar initials).
const PREVIEW_TODO = [
  {
    key: 'hero',
    bars: ['error-container', 'tertiary-container'] as const,
    titleKey: 'landing.preview.cardHero',
    titleDefault: 'Redesign landing page hero',
    commentIcon: 'subject',
    initials: 'JD',
    get avatarTone() {
      return getClassMap().cn(
        getClassMap().bgColor('primary-container'),
        getClassMap().textColor('on-primary-container'),
      )
    },
    highlighted: false,
  },
  {
    key: 'pricing',
    bars: [] as const,
    titleKey: 'landing.preview.cardPricing',
    titleDefault: 'Update pricing tiers',
    commentIcon: 'chat_bubble',
    initials: 'AS',
    get avatarTone() {
      return getClassMap().cn(
        getClassMap().bgColor('secondary-container'),
        getClassMap().textColor('on-secondary-container'),
      )
    },
    highlighted: false,
  },
] as const

const PREVIEW_PROGRESS = [
  {
    key: 'ai',
    bars: ['tertiary-container'] as const,
    titleKey: 'landing.preview.cardAi',
    titleDefault: 'Integrate AI sprint suggestions',
    commentIcon: 'auto_awesome',
    initials: 'MK',
    get avatarTone() {
      return getClassMap().cn(
        getClassMap().bgColor('tertiary'),
        getClassMap().textColor('on-tertiary'),
      )
    },
    highlighted: true,
  },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  const ctaPrimary = cm.cn(
    cm.sp('px', 6),
    cm.sp('py', 3),
    cm.textSize('base'),
    cm.fontWeight('bold'),
    cm.display('inline-flex'),
    cm.alignItems('center'),
    cm.justifyContent('center'),
    cm.gap(2),
    cm.cornerRadius('lg'),
    cm.textColor('on-primary'),
    cm.gradientDirection('br'),
    cm.gradientFrom('primary'),
    cm.gradientTo('primary-container'),
    cm.shadow('md'),
    cm.transition('opacity'),
    cm.when({ on: 'hover' }).opacity(90),
    cm.when({ on: 'active' }).scale(95),
  )
  const navLink = cm.cn(
    cm.textSize('sm'),
    cm.fontWeight('medium'),
    cm.textColor('on-surface-variant'),
    cm.transition('colors'),
    cm.when({ on: 'hover' }).textColor('primary'),
  )

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.display('flex'),
        cm.flexDirection('col'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
      )}
    >
      {/* Fixed nav — frosted white bar (design: bg-white/80 blur, h-64px) */}
      <header
        className={cm.cn(
          cm.position('fixed'),
          cm.offset('top', 0),
          cm.zIndex(50),
          cm.w('full'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 15),
          cm.bgColor('surface', 80),
          cm.backdropBlur('xl'),
          cm.shadow('sm'),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.flex({ align: 'center', justify: 'between' }),
            cm.h(16),
            cm.w('full'),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }))}>
            <BrandWordmark />
            <nav
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'md' }),
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('flex'),
              )}
            >
              <a href="#features" className={navLink}>
                {t('nav.features', {}, { defaultValue: 'Features' })}
              </a>
              <Link to="/pricing" className={navLink}>
                {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
              </Link>
              <Link to="/about" className={navLink}>
                {t('nav.about', {}, { defaultValue: 'About' })}
              </Link>
            </nav>
          </div>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
            <span
              className={cm.cn(
                cm.display('hidden'),
                cm.when({ from: 'sm' }).display('inline-flex'),
              )}
            >
              <ThemeToggle />
            </span>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                data-mol-id="nav-go-to-dashboard"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('lg'),
                  cm.textColor('on-primary'),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('primary-container'),
                  cm.transition('opacity'),
                  cm.when({ on: 'hover' }).opacity(90),
                )}
              >
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className={cm.cn(
                    navLink,
                    cm.display('hidden'),
                    cm.when({ from: 'sm' }).display('inline-flex'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  data-mol-id="nav-get-started"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.cornerRadius('lg'),
                    cm.textColor('on-primary'),
                    cm.gradientDirection('br'),
                    cm.gradientFrom('primary'),
                    cm.gradientTo('primary-container'),
                    cm.transition('transform'),
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.when({ on: 'active' }).scale(95),
                  )}
                >
                  {t('common.getStarted', {}, { defaultValue: 'Get started' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main
        className={cm.cn(cm.flex1, cm.display('flex'), cm.flexDirection('col'), cm.sp('pt', 16))}
      >
        {/* Hero — split panel on surface-container-low with glass board preview */}
        <section
          className={cm.cn(
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.bgColor('surface-container-low'),
          )}
        >
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.sp('pt', 20),
              cm.sp('pb', 24),
              cm.display('grid'),
              cm.gridColumns(1),
              cm.alignItems('center'),
              cm.gap(12),
              cm.when({ from: 'lg' }).gridColumns(2),
              cm.when({ from: 'lg' }).gap(16),
            )}
          >
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.zIndex(10),
                cm.flex({ direction: 'col', gap: 'lg' }),
              )}
            >
              <div>
                <span
                  className={cm.cn(
                    cm.sp('mb', 6),
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.cornerRadius('full'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 25),
                    cm.bgColor('surface-container-highest'),
                    cm.textSize({ px: 13 }),
                    cm.fontWeight('medium'),
                    cm.textColor('primary-text'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.h(2),
                      cm.w(2),
                      cm.cornerRadius('full'),
                      cm.bgColor('success'),
                    )}
                    aria-hidden="true"
                  />
                  {t('landing.hero.eyebrow', {}, { defaultValue: 'New: AI sprint suggestions' })}
                </span>
                <h1
                  className={cm.cn(
                    cm.sp('mb', 6),
                    cm.textSize('5xl'),
                    cm.fontWeight('black'),
                    cm.lineHeight({ ratio: 1.1 }),
                    cm.letterSpacing('tighter'),
                    cm.textColor('on-surface'),
                    cm.when({ from: 'lg' }).textSize({ px: 64 }),
                  )}
                >
                  {t('landing.hero.headlineLeading', {}, { defaultValue: 'Move work forward,' })}{' '}
                  {t('landing.hero.headlineAccent', {}, { defaultValue: 'effortlessly' })}
                </h1>
                <p
                  className={cm.cn(
                    cm.maxW('xl'),
                    cm.textSize('xl'),
                    cm.fontWeight('medium'),
                    cm.lineHeight('relaxed'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    'landing.hero.subline',
                    {},
                    {
                      defaultValue:
                        'The visual collaboration platform that helps teams align, execute, and deliver faster. Stop managing tools and start moving work.',
                    },
                  )}
                </p>
              </div>
              <div className={cm.cn(cm.flex({ wrap: 'wrap', align: 'center', gap: 'md' }))}>
                <Link to="/signup" data-mol-id="hero-start-free" className={ctaPrimary}>
                  {t('landing.hero.primaryCta', {}, { defaultValue: 'Start free' })}
                </Link>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.sp('px', 6),
                    cm.sp('py', 3),
                    cm.textSize('base'),
                    cm.fontWeight('bold'),
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface-container-highest'),
                    cm.textColor('primary-text'),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).opacity(80),
                  )}
                >
                  <span className={cm.cn('material-symbols-outlined')} aria-hidden="true">
                    play_circle
                  </span>
                  {t(
                    'landing.hero.secondaryCta',
                    {},
                    { defaultValue: 'I already have an account' },
                  )}
                </Link>
              </div>
              <div className={cm.cn(cm.sp('pt', 8))}>
                <p
                  className={cm.cn(
                    cm.sp('mb', 4),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('landing.hero.trustedBy', {}, { defaultValue: 'Trusted by innovative teams' })}
                </p>
                <div
                  className={cm.cn(
                    cm.flex({ wrap: 'wrap', align: 'center', gap: 'lg' }),
                    cm.opacity(60),
                    cm.grayscale(),
                    cm.transition('all'),
                    cm.duration(300),
                    cm.when({ on: 'hover' }).grayscale(0),
                  )}
                >
                  {TRUSTED_BY.map((brand) => (
                    <span
                      key={brand.key}
                      className={cm.cn(
                        cm.textSize('xl'),
                        cm.fontWeight('bold'),
                        cm.letterSpacing('tight'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {t(
                        `landing.hero.trusted.${brand.key}`,
                        {},
                        { defaultValue: brand.defaultLabel },
                      )}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Floating glass kanban preview, tilted -2deg until hover */}
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.zIndex(10),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.when({ from: 'lg' }).minH({ px: 600 }),
              )}
            >
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('top', '1/2'),
                  cm.offset('left', '1/2'),
                  cm.zIndex(-10),
                  cm.h({ percent: 120 }),
                  cm.w({ percent: 120 }),
                  cm.translateX('-1/2'),
                  cm.translateY('-1/2'),
                  cm.cornerRadius('full'),
                  cm.opacity(30),
                  cm.blur('3xl'),
                  cm.gradientDirection('tr'),
                  cm.gradientFrom('surface-variant'),
                  cm.gradientTo('primary-fixed-dim'),
                )}
                aria-hidden="true"
              />
              <div
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.w('full'),
                  cm.maxW('lg'),
                  cm.rotate(-2),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 25),
                  cm.bgColor('surface', 70),
                  cm.shadow('2xl'),
                  cm.backdropBlur('xl'),
                  cm.transition('transform'),
                  cm.duration(500),
                  cm.when({ on: 'hover' }).rotate(0),
                )}
                aria-hidden="true"
              >
                <div className={cm.cn(cm.flex({ align: 'start', gap: 'md' }))}>
                  <div
                    className={cm.cn(
                      cm.flex1,
                      cm.flex({ direction: 'col', gap: 'sm' }),
                      cm.sp('p', 3),
                      cm.cornerRadius('lg'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 15),
                      cm.bgColor('surface', 50),
                    )}
                  >
                    <h3
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.flex({ justify: 'between' }),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {t('landing.preview.todo', {}, { defaultValue: 'To Do' })}
                      <span
                        className={cm.cn(
                          cm.fontWeight('normal'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        3
                      </span>
                    </h3>
                    {PREVIEW_TODO.map((card) => (
                      <div
                        key={card.key}
                        className={cm.cn(
                          cm.sp('p', 3),
                          cm.cornerRadius('default'),
                          cm.borderWidth(),
                          cm.borderColor('outline-variant', undefined, 15),
                          cm.bgColor('surface-container-lowest'),
                          cm.shadow('sm'),
                        )}
                      >
                        {card.bars.length ? (
                          <div className={cm.cn(cm.sp('mb', 2), cm.flex({ gap: 'xs' }))}>
                            {card.bars.map((bar) => (
                              <span
                                key={bar}
                                className={cm.cn(
                                  cm.h(2),
                                  cm.w(8),
                                  cm.cornerRadius('full'),
                                  cm.bgColor(bar),
                                )}
                              />
                            ))}
                          </div>
                        ) : null}
                        <p
                          className={cm.cn(
                            cm.sp('mb', 3),
                            cm.textSize('sm'),
                            cm.fontWeight('medium'),
                          )}
                        >
                          {t(
                            `landing.preview.card.${card.key}`,
                            {},
                            { defaultValue: card.titleDefault },
                          )}
                        </p>
                        <div className={cm.cn(cm.flex({ justify: 'between', align: 'center' }))}>
                          <span
                            className={cm.cn(
                              cm.iconGlyphFont,
                              cm.textSize('sm'),
                              cm.textColor('on-surface-variant'),
                            )}
                          >
                            {card.commentIcon}
                          </span>
                          <span
                            className={cm.cn(
                              cm.flex({ align: 'center', justify: 'center' }),
                              cm.h(6),
                              cm.w(6),
                              cm.cornerRadius('full'),
                              cm.textSize({ px: 10 }),
                              cm.fontWeight('bold'),
                              card.avatarTone,
                            )}
                          >
                            {card.initials}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div
                    className={cm.cn(
                      cm.flex1,
                      cm.flex({ direction: 'col', gap: 'sm' }),
                      cm.sp('p', 3),
                      cm.cornerRadius('lg'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 15),
                      cm.bgColor('surface', 50),
                    )}
                  >
                    <h3
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.flex({ justify: 'between' }),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {t('landing.preview.progress', {}, { defaultValue: 'In Progress' })}
                      <span
                        className={cm.cn(
                          cm.fontWeight('normal'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        1
                      </span>
                    </h3>
                    {PREVIEW_PROGRESS.map((card) => (
                      <div
                        key={card.key}
                        className={cm.cn(
                          cm.sp('p', 3),
                          cm.cornerRadius('default'),
                          cm.borderWidth(),
                          cm.bgColor('surface-container-lowest'),
                          cm.shadow('sm'),
                          card.highlighted
                            ? [
                                cm.borderColor('primary', undefined, 40),
                                cm.outline(),
                                cm.outline(2),
                                cm.outlineColor('primary', 20),
                              ].join(' ')
                            : cm.borderColor('outline-variant', undefined, 15),
                        )}
                      >
                        {card.bars.length ? (
                          <div className={cm.cn(cm.sp('mb', 2), cm.flex({ gap: 'xs' }))}>
                            {card.bars.map((bar) => (
                              <span
                                key={bar}
                                className={cm.cn(
                                  cm.h(2),
                                  cm.w(8),
                                  cm.cornerRadius('full'),
                                  cm.bgColor(bar),
                                )}
                              />
                            ))}
                          </div>
                        ) : null}
                        <p
                          className={cm.cn(
                            cm.sp('mb', 3),
                            cm.textSize('sm'),
                            cm.fontWeight('medium'),
                          )}
                        >
                          {t(
                            `landing.preview.card.${card.key}`,
                            {},
                            { defaultValue: card.titleDefault },
                          )}
                        </p>
                        <div className={cm.cn(cm.flex({ justify: 'between', align: 'center' }))}>
                          <span
                            className={cm.cn(
                              cm.iconGlyphFont,
                              cm.textSize('sm'),
                              cm.textColor('primary-text'),
                            )}
                          >
                            {card.commentIcon}
                          </span>
                          <span
                            className={cm.cn(
                              cm.flex({ align: 'center', justify: 'center' }),
                              cm.h(6),
                              cm.w(6),
                              cm.cornerRadius('full'),
                              cm.textSize({ px: 10 }),
                              cm.fontWeight('bold'),
                              card.avatarTone,
                            )}
                          >
                            {card.initials}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features grid — six capability cards on surface */}
        <section
          id="features"
          className={cm.cn(
            cm.position('relative'),
            cm.bgColor('surface'),
            cm.sp('px', 6),
            cm.sp('py', 24),
          )}
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto)}>
            <div className={cm.cn(cm.textCenter, cm.sp('mb', 16))}>
              <p
                className={cm.cn(
                  cm.sp('mb', 4),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.display('block'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary-text'),
                )}
              >
                {t('landing.features.eyebrow', {}, { defaultValue: 'Capabilities' })}
              </p>
              <h2
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.fontWeight('black'),
                  cm.letterSpacing('tighter'),
                  cm.textColor('on-surface'),
                )}
              >
                {t(
                  'landing.features.heading',
                  {},
                  { defaultValue: 'Everything your team needs to ship' },
                )}
              </h2>
            </div>
            <div className={cm.grid({ cols: 3, gap: 'lg' })}>
              {FEATURES.map((feature) => (
                <div
                  key={feature.titleKey}
                  className={cm.cn(
                    cm.sp('p', 8),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 25),
                    cm.bgColor('surface-container-low'),
                    cm.transition('transform'),
                    cm.duration(300),
                    cm.when({ on: 'hover' }).translateY(-1),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.sp('mb', 6),
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.h(12),
                      cm.w(12),
                      cm.cornerRadius('lg'),
                      cm.bgColor('surface-container-highest'),
                      cm.textColor('primary-text'),
                    )}
                  >
                    <span className={cm.cn('material-symbols-outlined')} aria-hidden="true">
                      {feature.icon}
                    </span>
                  </div>
                  <h3
                    className={cm.cn(
                      cm.sp('mb', 3),
                      cm.textSize('xl'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t(feature.titleKey, {}, { defaultValue: feature.titleDefault })}
                  </h3>
                  <p className={cm.cn(cm.fontWeight('medium'), cm.textColor('on-surface-variant'))}>
                    {t(feature.bodyKey, {}, { defaultValue: feature.bodyDefault })}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA banner — inverse-surface card on surface-container-low */}
        <section
          className={cm.cn(cm.bgColor('surface-container-low'), cm.sp('px', 6), cm.sp('py', 24))}
        >
          <div className={cm.cn(cm.maxW('5xl'), cm.mxAuto)}>
            <div
              className={cm.cn(
                cm.sp('p', 12),
                cm.textCenter,
                cm.position('relative'),
                cm.overflow('hidden'),
                cm.cornerRadius('2xl'),
                cm.bgColor('inverse-surface'),
              )}
            >
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('top', 0),
                  cm.offset('right', 0),
                  cm.h(64),
                  cm.w(64),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary-container'),
                  cm.opacity(20),
                  cm.blur({ px: 100 }),
                )}
                aria-hidden="true"
              />
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('bottom', 0),
                  cm.offset('left', 0),
                  cm.h(64),
                  cm.w(64),
                  cm.cornerRadius('full'),
                  cm.bgColor('tertiary-container'),
                  cm.opacity(20),
                  cm.blur({ px: 100 }),
                )}
                aria-hidden="true"
              />
              <h2
                className={cm.cn(
                  cm.sp('mb', 6),
                  cm.textSize('4xl'),
                  cm.position('relative'),
                  cm.zIndex(10),
                  cm.fontWeight('black'),
                  cm.letterSpacing('tighter'),
                  cm.textColor('inverse-on-surface'),
                )}
              >
                {t('landing.cta.heading', {}, { defaultValue: 'Start moving work forward today' })}
              </h2>
              <p
                className={cm.cn(
                  cm.sp('mb', 10),
                  cm.mxAuto,
                  cm.maxW('2xl'),
                  cm.textSize('lg'),
                  cm.fontWeight('medium'),
                  cm.position('relative'),
                  cm.zIndex(10),
                  cm.textColor('surface-variant'),
                )}
              >
                {t(
                  'landing.cta.body',
                  { app: APP_NAME },
                  {
                    defaultValue:
                      'Join thousands of teams already using {{app}} to align, execute, and deliver faster.',
                  },
                )}
              </p>
              <div
                className={cm.cn(
                  cm.flex({ wrap: 'wrap', justify: 'center', gap: 'md' }),
                  cm.position('relative'),
                  cm.zIndex(10),
                )}
              >
                <Link to="/signup" data-mol-id="cta-start-free-trial" className={ctaPrimary}>
                  {t('landing.cta.button', {}, { defaultValue: 'Start free trial' })}
                </Link>
                <Link
                  to="/about"
                  className={cm.cn(
                    cm.sp('px', 6),
                    cm.sp('py', 3),
                    cm.textSize('base'),
                    cm.fontWeight('bold'),
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface-container', 10),
                    cm.textColor('inverse-on-surface'),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).bgColor('surface-container', 20),
                  )}
                >
                  {t('landing.cta.secondary', {}, { defaultValue: 'Talk to sales' })}
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer — brand column + link columns (design's 5-column grid) */}
      <footer
        className={cm.cn(
          cm.w('full'),
          cm.bgColor('surface-container-low'),
          cm.sp('px', 6),
          cm.sp('py', 16),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.display('grid'),
            cm.gridColumns(2),
            cm.gap(12),
            cm.when({ from: 'md' }).gridColumns(4),
          )}
        >
          <div className={cm.cn(cm.columnSpan(2), cm.when({ from: 'md' }).columnSpan(1))}>
            <BrandWordmark as="span" footer withTagline />
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t(
                'landing.copyright',
                { year: new Date().getFullYear(), app: APP_NAME },
                { defaultValue: '\u00a9 {{year}} {{app}}. All rights reserved.' },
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
          <div>
            <h4
              className={cm.cn(
                cm.sp('mb', 6),
                cm.textSize('sm'),
                cm.fontWeight('extrabold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.footer.product', {}, { defaultValue: 'Product' })}
            </h4>
            <ul className={cm.cn(cm.stack(4))}>
              <li>
                <a
                  href="#features"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                    cm.underlineOffset(4),
                  )}
                >
                  {t('nav.features', {}, { defaultValue: 'Features' })}
                </a>
              </li>
              <li>
                <Link
                  to="/pricing"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                    cm.underlineOffset(4),
                  )}
                >
                  {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h4
              className={cm.cn(
                cm.sp('mb', 6),
                cm.textSize('sm'),
                cm.fontWeight('extrabold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.footer.company', {}, { defaultValue: 'Company' })}
            </h4>
            <ul className={cm.cn(cm.stack(4))}>
              <li>
                <Link
                  to="/about"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                    cm.underlineOffset(4),
                  )}
                >
                  {t('nav.about', {}, { defaultValue: 'About' })}
                </Link>
              </li>
              <li>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                    cm.underlineOffset(4),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h4
              className={cm.cn(
                cm.sp('mb', 6),
                cm.textSize('sm'),
                cm.fontWeight('extrabold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface'),
              )}
            >
              {t('landing.footer.legal', {}, { defaultValue: 'Legal' })}
            </h4>
            <ul className={cm.cn(cm.stack(4))}>
              <li>
                <Link
                  to="/privacy"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                    cm.underlineOffset(4),
                  )}
                >
                  {t('landing.footer.privacy', {}, { defaultValue: 'Privacy Policy' })}
                </Link>
              </li>
              <li>
                <Link
                  to="/terms"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                    cm.underlineOffset(4),
                  )}
                >
                  {t('landing.footer.terms', {}, { defaultValue: 'Terms of Service' })}
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default Landing
