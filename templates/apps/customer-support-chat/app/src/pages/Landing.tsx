import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'

/** Grayscale wordmarks for the "trusted by" band (design shows partner logos). */
const TRUSTED_LOGOS = ['TechFlow', 'Nova', 'RetailHub', 'Brightline', 'Corelink']

/** Compact feature strip under the hero (icon tile + title + one-liner). */
const FEATURE_STRIP = [
  {
    icon: 'inbox',
    key: 'landing.strip.inbox',
    title: 'Unified inbox',
    body: 'Bring email, chat, and social into one cohesive workspace.',
  },
  {
    icon: 'route',
    key: 'landing.strip.routing',
    title: 'AI-powered routing',
    body: 'Automatically assign complex issues to the right expert immediately.',
  },
  {
    icon: 'monitoring',
    key: 'landing.strip.csat',
    title: 'CSAT-first reporting',
    body: 'Measure success by customer sentiment, not just handle times.',
  },
] as const

/** Wide capability grid near the footer (cyan icon + label tiles). */
const CAPABILITY_GRID = [
  { icon: 'hub', key: 'landing.grid.omnichannel', label: 'Omnichannel' },
  { icon: 'smart_toy', key: 'landing.grid.botHandoff', label: 'Bot Handoff' },
  { icon: 'flash_on', key: 'landing.grid.macros', label: 'Smart Macros' },
  { icon: 'alt_route', key: 'landing.grid.skillsRouting', label: 'Skills Routing' },
  { icon: 'insights', key: 'landing.grid.analytics', label: 'Deep Analytics' },
  { icon: 'extension', key: 'landing.grid.integrations', label: '100+ Integrations' },
  { icon: 'translate', key: 'landing.grid.multilingual', label: 'Multilingual' },
  { icon: 'shield', key: 'landing.grid.security', label: 'Enterprise Security' },
] as const

/** Testimonial cards (design: five violet stars + italic quote + avatar). */
const TESTIMONIALS = [
  {
    key: 'landing.testimonial.one',
    quote:
      'Parlance completely changed how our team handles volume. The contextual notes feel like a superpower during escalations.',
    name: 'Sarah Jenkins',
    role: 'CX Lead, TechFlow',
    initials: 'SJ',
  },
  {
    key: 'landing.testimonial.two',
    quote:
      'Finally, a tool that focuses on the human element. Our CSAT scores jumped 15% in the first quarter of using the platform.',
    name: 'Marcus Wright',
    role: 'Support Director, Nova',
    initials: 'MW',
  },
  {
    key: 'landing.testimonial.three',
    quote:
      'The UI is clean, fast, and the AI routing actually works. It gets issues to the right tier-2 agent almost instantly.',
    name: 'Elena Rostova',
    role: 'VP Operations, RetailHub',
    initials: 'ER',
  },
] as const

function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <div className={cm.cn(cm.bgColor('surface'), cm.textColor('on-surface'))}>
      {/* Top nav — fixed, blurred white, hairline bottom border */}
      <header
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(40),
          cm.bgColor('white', 90),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor({ var: '--color-border' }),
          cm.shadow('sm'),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.h(16),
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 12),
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 8 }))}>
            <Link to="/">
              <BrandWordmark as="span" />
            </Link>
            <nav
              className={cm.cn(
                cm.flex({ align: 'center', gap: 6 }),
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('flex'),
              )}
            >
              <a
                href="#product"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('primary'),
                  cm.borderWidth(2, 'bottom'),
                  cm.borderColor('primary'),
                  cm.sp('pb', 1),
                )}
              >
                {t('nav.product', {}, { defaultValue: 'Product' })}
              </a>
              <a
                href="#solutions"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('landing.nav.solutions', {}, { defaultValue: 'Solutions' })}
              </a>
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
              <a
                href="#features"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('landing.nav.resources', {}, { defaultValue: 'Resources' })}
              </a>
            </nav>
          </div>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }))}>
            {isAuthenticated ? (
              <Link
                to="/inbox"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.fontWeight('medium'),
                  cm.textSize('sm'),
                  cm.cornerRadius('default'),
                  cm.bgColor('primary'),
                  cm.textColor('white'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).bgColor({ var: '--color-bot-accent' }),
                  cm.transition('all'),
                  cm.when({ on: 'active' }).scale(95),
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
                    cm.display('hidden'),
                    cm.when({ from: 'sm' }).display('block'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Log in' })}
                </Link>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.fontWeight('medium'),
                    cm.textSize('sm'),
                    cm.cornerRadius('default'),
                    cm.bgColor('primary'),
                    cm.textColor('white'),
                    cm.shadow('sm'),
                    cm.when({ on: 'hover' }).bgColor({ var: '--color-bot-accent' }),
                    cm.transition('all'),
                    cm.when({ on: 'active' }).scale(95),
                  )}
                >
                  {t('common.startFreeTrial', {}, { defaultValue: 'Start free trial' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero — 55/45 split: copy + CTAs + trust band left, chat mockup right */}
      <section
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center', gap: 12 }),
          cm.sp('pt', 32),
          cm.sp('pb', 20),
          cm.sp('px', 6),
          cm.when({ from: 'md' }).sp('px', 12),
          cm.maxW('7xl'),
          cm.sp('mx', 'auto'),
          cm.minH({ px: 560 }),
          cm.when({ from: 'lg' }).flexDirection('row'),
          cm.when({ from: 'lg' }).alignItems('center'),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'start', gap: 8 }),
            cm.w('full'),
            cm.when({ from: 'lg' }).w({ percent: 55 }),
            cm.zIndex(10),
          )}
        >
          <h1
            className={cm.cn(
              cm.textSize('5xl'),
              cm.fontWeight('bold'),
              cm.letterSpacing('tight'),
              cm.lineHeight({ ratio: 1.1 }),
              cm.textSize('5xl'),
              cm.when({ from: 'md' }).textSize({ px: 64 }),
            )}
          >
            {t('landing.hero.title', {}, { defaultValue: 'Every message matters' })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('xl'),
              cm.maxW('xl'),
              cm.textColor('on-surface-variant'),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'landing.hero.subtitle',
              {},
              {
                defaultValue:
                  'The empathetic support workspace built for modern teams. Connect with your customers like humans, not tickets.',
              },
            )}
          </p>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 4 }),
              cm.flexDirection('col'),
              cm.when({ from: 'sm' }).flexDirection('row'),
              cm.w('full'),
              cm.when({ from: 'sm' }).w('auto'),
            )}
          >
            <Link
              to="/signup"
              className={cm.cn(
                cm.sp('px', 8),
                cm.sp('py', 4),
                cm.fontWeight('medium'),
                cm.textSize('lg'),
                cm.cornerRadius('default'),
                cm.bgColor('primary'),
                cm.textColor('white'),
                cm.shadow('md'),
                cm.when({ on: 'hover' }).bgColor({ var: '--color-bot-accent' }),
                cm.transition('all'),
                cm.textAlign('center'),
                cm.w('full'),
                cm.when({ from: 'sm' }).w('auto'),
                cm.when({ on: 'active' }).scale(95),
              )}
            >
              {t('common.startFreeTrial', {}, { defaultValue: 'Start free trial' })}
            </Link>
            <a
              href="#product"
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 2 }),
                cm.sp('px', 8),
                cm.sp('py', 4),
                cm.fontWeight('medium'),
                cm.textSize('lg'),
                'group',
                cm.cornerRadius('default'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).bgColor('primary-light'),
                cm.transition('all'),
                cm.textAlign('center'),
                cm.w('full'),
                cm.when({ from: 'sm' }).w('auto'),
              )}
            >
              {t('landing.hero.secondary', {}, { defaultValue: 'Book a demo' })}
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.transition('transform'),
                  cm.when({ group: 'hover' }).translateX(1),
                )}
                style={{ fontSize: 20 }}
              >
                arrow_forward
              </span>
            </a>
          </div>
          <div
            className={cm.cn(
              cm.sp('pt', 8),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor({ var: '--color-border-secondary' }),
              cm.w('full'),
              cm.sp('mt', 4),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('text-secondary'),
                cm.sp('mb', 4),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
              )}
            >
              {t('landing.trustedBy', { count: 2400 }, { defaultValue: 'Trusted by 2,400+ teams' })}
            </p>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 6 }),
                // No opacity-* on text: at 60% the slate-500 wordmarks drop to
                // ~2.3:1 contrast (axe color-contrast serious). `grayscale`
                // alone carries the muted treatment and passes AA.
                cm.when({ from: 'sm' }).gap(10),
                cm.grayscale(),
                cm.flexWrap('wrap'),
              )}
            >
              {TRUSTED_LOGOS.map((logo) => (
                <span
                  key={logo}
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize('lg'),
                    cm.letterSpacing('tight'),
                    cm.textColor('slate-500'),
                    cm.whiteSpace('nowrap'),
                  )}
                >
                  {logo}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Right 45% — chat mockup card with floating launcher */}
        <div
          className={cm.cn(
            cm.w('full'),
            cm.when({ from: 'lg' }).w({ percent: 45 }),
            cm.position('relative'),
            cm.sp('mt', 12),
            cm.when({ from: 'lg' }).sp('mt', 0),
          )}
        >
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.bgColor('primary-light'),
              cm.cornerRadius('full'),
              cm.blur('3xl'),
              cm.opacity(70),
              cm.zIndex(-10),
              cm.translateX(10),
              cm.translateY(-10),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.flex({ direction: 'col' }),
              cm.bgColor('surface'),
              cm.cornerRadius('lg'),
              cm.shadow('lg'),
              cm.borderWidth(),
              cm.borderColor({ var: '--color-border-secondary' }),
              cm.overflow('hidden'),
              cm.h({ px: 400 }),
              cm.w('full'),
              cm.maxW('md'),
              cm.sp('mx', 'auto'),
              cm.position('relative'),
            )}
          >
            {/* Mockup header */}
            <div
              className={cm.cn(
                cm.h(12),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor({ var: '--color-border-secondary' }),
                cm.bgColor('surface-secondary'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.sp('px', 4),
                cm.justifyContent('between'),
              )}
            >
              <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }))}>
                <div
                  className={cm.cn(
                    cm.w(8),
                    cm.h(8),
                    cm.roundedFull,
                    cm.fontWeight('bold'),
                    cm.textSize('sm'),
                    cm.bgColor('primary'),
                    cm.textColor('white'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                  )}
                >
                  {t('landing.mockup.initials', {}, { defaultValue: 'JS' })}
                </div>
                <div>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textColor('text'),
                      cm.lineHeight('tight'),
                    )}
                  >
                    {t('landing.mockup.customerName', {}, { defaultValue: 'Jane Smith' })}
                  </p>
                  <div className={cm.cn(cm.flex({ align: 'center', gap: 1 }))}>
                    <div
                      className={cm.cn(
                        cm.w(2),
                        cm.h(2),
                        cm.cornerRadius('full'),
                        cm.bgColor('success'),
                        cm.borderWidth(),
                        cm.borderColor('white'),
                      )}
                    />
                    <span className={cm.cn(cm.textSize('xs'), cm.textColor('text-secondary'))}>
                      {t('landing.mockup.activeNow', {}, { defaultValue: 'Active now' })}
                    </span>
                  </div>
                </div>
              </div>
              <div className={cm.cn(cm.flex({ gap: 2 }), cm.textColor('text-secondary'))}>
                <span className="material-symbols-outlined" style={{ fontSize: 14 }}>
                  star
                </span>
                <span className="material-symbols-outlined" style={{ fontSize: 14 }}>
                  more_vert
                </span>
              </div>
            </div>
            {/* Mockup chat area */}
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 3 }),
                cm.flexFactor(1),
                cm.sp('p', 4),
                cm.overflow('hidden'),
                cm.bgColor('surface'),
              )}
            >
              <div
                className={cm.cn(
                  cm.alignSelf('end'),
                  cm.bgColor('surface-hover'),
                  cm.textColor('text'),
                  cm.sp('px', 4),
                  cm.sp('py', 2.5),
                  cm.cornerRadii({
                    'top-left': { px: 12 },
                    'top-right': { px: 4 },
                    'bottom-right': { px: 12 },
                    'bottom-left': { px: 12 },
                  }),
                  cm.maxW({ percent: 85 }),
                  cm.textSize('sm'),
                  cm.shadow('sm'),
                )}
              >
                {t(
                  'landing.mockup.agentOne',
                  {},
                  {
                    defaultValue:
                      "Hi Jane! I see you're having trouble with the billing page. Let me take a look.",
                  },
                )}
              </div>
              <div
                className={cm.cn(
                  cm.flex({ gap: 2 }),
                  cm.alignSelf('start'),
                  cm.bgColor({ var: '--color-border-secondary' }),
                  cm.textColor('text'),
                  cm.sp('px', 4),
                  cm.sp('py', 2.5),
                  cm.cornerRadii({
                    'top-left': { px: 4 },
                    'top-right': { px: 12 },
                    'bottom-right': { px: 12 },
                    'bottom-left': { px: 12 },
                  }),
                  cm.maxW({ percent: 85 }),
                  cm.textSize('sm'),
                  cm.shadow('sm'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.w(6),
                    cm.h(6),
                    cm.cornerRadius('full'),
                    cm.bgColor({ var: '--color-border' }),
                    cm.flexShrink(0),
                    cm.sp('mt', 0.5),
                  )}
                />
                <div>
                  {t(
                    'landing.mockup.customer',
                    {},
                    {
                      defaultValue:
                        'Yes, it keeps showing a loading spinner when I try to update my card.',
                    },
                  )}
                </div>
              </div>
              <div
                className={cm.cn(
                  cm.flex({ align: 'start', gap: 2 }),
                  cm.alignSelf('center'),
                  cm.w('full'),
                  cm.bgColor({ var: '--color-note-bg' }),
                  cm.borderWidth(),
                  cm.borderStyle('dashed'),
                  cm.borderColor({ var: '--color-note-border' }),
                  cm.textColor({ var: '--color-note-text' }),
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.cornerRadius('default'),
                  cm.textSize('xs'),
                  cm.italic,
                  cm.shadow('sm'),
                )}
              >
                <span className="material-symbols-outlined" style={{ fontSize: 14 }}>
                  lock
                </span>
                <span>
                  {t(
                    'landing.mockup.note',
                    {},
                    {
                      defaultValue:
                        'Checking her account status. Looks like a stuck API call. Escalating quietly.',
                    },
                  )}
                </span>
              </div>
              <div
                className={cm.cn(
                  cm.alignSelf('end'),
                  cm.bgColor('primary'),
                  cm.textColor('white'),
                  cm.sp('px', 4),
                  cm.sp('py', 2.5),
                  cm.cornerRadii({
                    'top-left': { px: 12 },
                    'top-right': { px: 4 },
                    'bottom-right': { px: 12 },
                    'bottom-left': { px: 12 },
                  }),
                  cm.maxW({ percent: 85 }),
                  cm.textSize('sm'),
                  cm.shadow('sm'),
                  cm.position('relative'),
                )}
              >
                {t(
                  'landing.mockup.agentTwo',
                  {},
                  {
                    defaultValue:
                      "Got it! I've just refreshed the connection on our end. Could you try reloading the page?",
                  },
                )}
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.position('absolute'),
                    cm.offset('bottom', -2),
                    cm.offset('right', -1),
                    cm.w(4),
                    cm.h(4),
                    cm.bgColor('secondary'),
                    cm.cornerRadius('full'),
                    cm.borderWidth(2),
                    cm.borderColor('white'),
                    cm.shadow('sm'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textColor('white'),
                      cm.fontWeight('bold'),
                    )}
                    style={{ fontSize: 8, fontVariationSettings: "'FILL' 1" }}
                  >
                    check
                  </span>
                </div>
              </div>
            </div>
            {/* Floating launcher */}
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.position('absolute'),
                cm.offset('bottom', -4),
                cm.offset('right', -4),
                cm.w(14),
                cm.h(14),
                cm.bgColor('primary'),
                cm.cornerRadius('full'),
                cm.shadow('lg'),
                cm.borderWidth(4),
                cm.borderColor('white'),
                cm.zIndex(20),
                cm.when({ on: 'hover' }).scale(105),
                cm.transition('transform'),
              )}
              aria-hidden="true"
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textColor('white'))}
                style={{ fontSize: 24 }}
              >
                chat_bubble
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Feature strip — three icon tiles on a banded white strip */}
      <section
        className={cm.cn(
          cm.sp('py', 16),
          cm.bgColor('surface'),
          cm.borderWidth(undefined, 'y'),
          cm.borderColor({ var: '--color-border-secondary' }),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 12),
          )}
        >
          <div
            className={cm.cn(cm.grid({ cols: 1, gap: 8 }), cm.when({ from: 'md' }).gridColumns(3))}
          >
            {FEATURE_STRIP.map((feature) => (
              <div key={feature.key} className={cm.cn(cm.flex({ align: 'start', gap: 4 }))}>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(12),
                    cm.h(12),
                    cm.cornerRadius('default'),
                    cm.bgColor('primary-light'),
                    cm.textColor('primary'),
                    cm.flexShrink(0),
                  )}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 24 }}>
                    {feature.icon}
                  </span>
                </div>
                <div>
                  <h3
                    className={cm.cn(
                      cm.fontWeight('semibold'),
                      cm.textSize('lg'),
                      cm.textColor('text'),
                      cm.sp('mb', 1),
                    )}
                  >
                    {t(feature.key, {}, { defaultValue: feature.title })}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {t(`${feature.key}Body`, {}, { defaultValue: feature.body })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Showcase — centered heading + product UI mockup (rail, list, thread) */}
      <section id="solutions" className={cm.cn(cm.sp('py', 24), cm.bgColor('surface-secondary'))}>
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 12),
            cm.textAlign('center'),
            cm.sp('mb', 16),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('bold'),
              cm.textColor('text'),
              cm.sp('mb', 4),
              cm.letterSpacing('tight'),
            )}
          >
            {t(
              'landing.showcase.title',
              {},
              { defaultValue: 'See what your customers feel, not just what they say.' },
            )}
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
              'landing.showcase.subtitle',
              {},
              {
                defaultValue:
                  'Our interface is designed to highlight empathy and context, empowering agents to deliver exceptional support experiences.',
              },
            )}
          </p>
        </div>
        <div id="product" className={cm.cn(cm.maxW('5xl'), cm.sp('mx', 'auto'), cm.sp('px', 6))}>
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.bgColor('surface'),
              cm.cornerRadius('lg'),
              cm.shadow('xl'),
              cm.borderWidth(),
              cm.borderColor({ var: '--color-border' }),
              cm.sp('p', 2),
              cm.overflow('hidden'),
            )}
          >
            <div
              className={cm.cn(
                cm.flex({}),
                cm.bgColor('surface-secondary'),
                cm.h({ px: 500 }),
                cm.borderWidth(),
                cm.borderColor({ var: '--color-border-secondary' }),
                cm.overflow('hidden'),
              )}
            >
              {/* Icon rail */}
              <div
                className={cm.cn(
                  cm.flex({ direction: 'col', align: 'center', gap: 4 }),
                  cm.w(16),
                  cm.bgColor('surface'),
                  cm.borderWidth(undefined, 'right'),
                  cm.borderColor({ var: '--color-border' }),
                  cm.sp('py', 4),
                  cm.flexShrink(0),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(8),
                    cm.h(8),
                    cm.cornerRadius('default'),
                    cm.bgColor('primary-light'),
                    cm.textColor('primary'),
                    cm.sp('mb', 4),
                  )}
                >
                  <span
                    className="material-symbols-outlined"
                    style={{ fontSize: 18, fontVariationSettings: "'FILL' 1" }}
                  >
                    home
                  </span>
                </div>
                {['inbox', 'group', 'bar_chart'].map((icon, index) => (
                  <div
                    key={icon}
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(8),
                      cm.h(8),
                      cm.position('relative'),
                      cm.cornerRadius('default'),
                      cm.textColor('text-secondary'),
                      cm.when({ on: 'hover' }).bgColor({ var: '--color-border-secondary' }),
                    )}
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                      {icon}
                    </span>
                    {index === 1 && (
                      <div
                        className={cm.cn(
                          cm.position('absolute'),
                          cm.offset('top', 1),
                          cm.offset('right', 1),
                          cm.w(2),
                          cm.h(2),
                          cm.bgColor({ var: '--color-status-error-text' }),
                          cm.cornerRadius('full'),
                        )}
                      />
                    )}
                  </div>
                ))}
              </div>
              {/* Conversation list */}
              <div
                className={cm.cn(
                  cm.flex({ direction: 'col' }),
                  cm.w(64),
                  cm.bgColor('surface'),
                  cm.borderWidth(undefined, 'right'),
                  cm.borderColor({ var: '--color-border' }),
                  cm.flexShrink(0),
                  cm.display('hidden'),
                  cm.when({ from: 'md' }).display('flex'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.sp('p', 4),
                    cm.borderWidth(undefined, 'bottom'),
                    cm.borderColor({ var: '--color-border-secondary' }),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.h(8),
                      cm.bgColor('surface-hover'),
                      cm.cornerRadius('default'),
                      cm.w('full'),
                    )}
                  />
                </div>
                <div
                  className={cm.cn(
                    cm.flex({ direction: 'col', gap: 2 }),
                    cm.sp('p', 4),
                    cm.borderWidth(2, 'left'),
                    cm.borderColor('primary'),
                    cm.bgColor('surface-secondary'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.h(4),
                      cm.bgColor('slate-800'),
                      cm.cornerRadius('default'),
                      cm.w(24),
                    )}
                  />
                  <div
                    className={cm.cn(
                      cm.h(3),
                      cm.bgColor('slate-400'),
                      cm.cornerRadius('default'),
                      cm.w('full'),
                    )}
                  />
                </div>
                {[32, 20].map((width) => (
                  <div
                    key={width}
                    className={cm.cn(
                      cm.flex({ direction: 'col', gap: 2 }),
                      cm.sp('p', 4),
                      cm.borderWidth(undefined, 'bottom'),
                      cm.borderColor({ var: '--color-border-secondary' }),
                      cm.opacity(50),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.h(4),
                        cm.bgColor('slate-800'),
                        cm.cornerRadius('default'),
                      )}
                      style={{ width }}
                    />
                    <div
                      className={cm.cn(
                        cm.h(3),
                        cm.bgColor('slate-400'),
                        cm.cornerRadius('default'),
                        cm.w('3/4'),
                      )}
                    />
                  </div>
                ))}
              </div>
              {/* Thread pane */}
              <div
                className={cm.cn(
                  cm.flex({ direction: 'col' }),
                  cm.flexFactor(1),
                  cm.bgColor('surface-secondary'),
                  cm.position('relative'),
                  cm.minW(0),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.h(14),
                    cm.bgColor('surface'),
                    cm.borderWidth(undefined, 'bottom'),
                    cm.borderColor({ var: '--color-border' }),
                    cm.sp('px', 6),
                    cm.flexShrink(0),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.w(32),
                      cm.h(4),
                      cm.bgColor({ var: '--color-border' }),
                      cm.cornerRadius('default'),
                    )}
                  />
                  <div
                    className={cm.cn(
                      cm.w(16),
                      cm.h(6),
                      cm.bgColor('primary-light'),
                      cm.cornerRadius('full'),
                    )}
                  />
                </div>
                <div
                  className={cm.cn(
                    cm.flex({ direction: 'col', gap: 4 }),
                    cm.flexFactor(1),
                    cm.sp('p', 6),
                    cm.overflow('hidden'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.alignSelf('start'),
                      cm.bgColor('surface'),
                      cm.shadow('sm'),
                      cm.sp('p', 3),
                      cm.cornerRadii({
                        'top-left': { px: 4 },
                        'top-right': { px: 12 },
                        'bottom-right': { px: 12 },
                        'bottom-left': { px: 12 },
                      }),
                      cm.w('3/4'),
                      cm.h(16),
                      cm.position('relative'),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.position('absolute'),
                        cm.offset('left', -3),
                        cm.offset('top', 3),
                        cm.w(8),
                        cm.h(8),
                        cm.cornerRadius('full'),
                        cm.bgColor({ var: '--color-status-warning-bg' }),
                        cm.borderWidth(2),
                        cm.borderColor('white'),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textColor({ var: '--color-status-warning-text' }),
                        )}
                        style={{ fontSize: 14 }}
                      >
                        mood_bad
                      </span>
                    </div>
                  </div>
                  <div
                    className={cm.cn(
                      cm.alignSelf('end'),
                      cm.bgColor('surface-hover'),
                      cm.shadow('sm'),
                      cm.sp('p', 3),
                      cm.cornerRadii({
                        'top-left': { px: 12 },
                        'top-right': { px: 4 },
                        'bottom-right': { px: 12 },
                        'bottom-left': { px: 12 },
                      }),
                      cm.w('2/3'),
                      cm.h(20),
                    )}
                  />
                  <div
                    className={cm.cn(
                      cm.alignSelf('start'),
                      cm.bgColor('surface'),
                      cm.shadow('sm'),
                      cm.sp('p', 3),
                      cm.cornerRadii({
                        'top-left': { px: 4 },
                        'top-right': { px: 12 },
                        'bottom-right': { px: 12 },
                        'bottom-left': { px: 12 },
                      }),
                      cm.w('1/2'),
                      cm.h(12),
                    )}
                  />
                </div>
                <div
                  className={cm.cn(
                    cm.h(20),
                    cm.bgColor('surface'),
                    cm.borderWidth(undefined, 'top'),
                    cm.borderColor({ var: '--color-border' }),
                    cm.sp('p', 4),
                    cm.flexShrink(0),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center' }),
                      cm.w('full'),
                      cm.h('full'),
                      cm.borderWidth(),
                      cm.borderColor({ var: '--color-border' }),
                      cm.cornerRadius('default'),
                      cm.bgColor('surface-secondary'),
                      cm.sp('px', 4),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.w(4),
                        cm.h(4),
                        cm.bgColor('slate-300'),
                        cm.cornerRadius('sm'),
                      )}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className={cm.cn(cm.sp('py', 24), cm.bgColor('surface'))}>
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 12),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('bold'),
              cm.textColor('text'),
              cm.textAlign('center'),
              cm.sp('mb', 12),
              cm.letterSpacing('tight'),
            )}
          >
            {t('landing.testimonials.title', {}, { defaultValue: 'Beloved by support heroes' })}
          </h2>
          <div
            className={cm.cn(cm.grid({ cols: 1, gap: 8 }), cm.when({ from: 'md' }).gridColumns(3))}
          >
            {TESTIMONIALS.map((item) => (
              <div
                key={item.key}
                className={cm.cn(
                  cm.flex({ direction: 'col' }),
                  cm.bgColor('surface-secondary'),
                  cm.cornerRadius('lg'),
                  cm.sp('p', 8),
                  cm.borderWidth(),
                  cm.borderColor({ var: '--color-border-secondary' }),
                  cm.shadow('sm'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ gap: 0 }),
                    cm.textColor({ var: '--color-bot-accent' }),
                    cm.sp('mb', 4),
                  )}
                >
                  {[0, 1, 2, 3, 4].map((star) => (
                    <span
                      key={star}
                      className="material-symbols-outlined"
                      style={{ fontSize: 20, fontVariationSettings: "'FILL' 1" }}
                    >
                      star
                    </span>
                  ))}
                </div>
                <p
                  className={cm.cn(
                    cm.textSize('base'),
                    cm.textColor('text-secondary'),
                    cm.italic,
                    cm.sp('mb', 6),
                  )}
                >
                  “{t(item.key, {}, { defaultValue: item.quote })}”
                </p>
                <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }))}>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(10),
                      cm.h(10),
                      cm.roundedFull,
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.bgColor({ var: '--color-border' }),
                      cm.textColor('text-secondary'),
                    )}
                  >
                    {item.initials}
                  </div>
                  <div>
                    <div
                      className={cm.cn(
                        cm.fontWeight('semibold'),
                        cm.textSize('sm'),
                        cm.textColor('text'),
                      )}
                    >
                      {item.name}
                    </div>
                    <div className={cm.cn(cm.textSize('xs'), cm.textColor('text-secondary'))}>
                      {item.role}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Capability grid */}
      <section
        id="features"
        className={cm.cn(
          cm.sp('py', 20),
          cm.bgColor('surface-secondary'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor({ var: '--color-border' }),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 12),
          )}
        >
          <h2 className={cm.srOnly}>
            {t('landing.grid.title', {}, { defaultValue: 'Comprehensive Features' })}
          </h2>
          <div
            className={cm.cn(cm.grid({ cols: 2, gap: 4 }), cm.when({ from: 'md' }).gridColumns(4))}
          >
            {CAPABILITY_GRID.map((item) => (
              <div
                key={item.key}
                className={cm.cn(
                  cm.bgColor('surface'),
                  cm.sp('p', 6),
                  cm.cornerRadius('default'),
                  cm.shadow('sm'),
                  cm.borderWidth(),
                  cm.borderColor({ var: '--color-border-secondary' }),
                  cm.when({ on: 'hover' }).borderColor('primary'),
                  cm.transition('colors'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textColor('secondary'),
                    cm.sp('mb', 3),
                    cm.display('block'),
                  )}
                >
                  {' '}
                  {item.icon}
                </span>
                <h4
                  className={cm.cn(
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.textColor('text'),
                  )}
                >
                  {t(item.key, {}, { defaultValue: item.label })}
                </h4>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA band — violet-to-cyan gradient */}
      <section className={cm.cn(cm.sp('py', 24), cm.position('relative'), cm.overflow('hidden'))}>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.inset(0),
            cm.gradientDirection('r'),
            cm.gradientFrom('primary'),
            cm.gradientTo('secondary'),
            cm.opacity(90),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.maxW('4xl'),
            cm.sp('mx', 'auto'),
            cm.sp('px', 6),
            cm.textAlign('center'),
            cm.position('relative'),
            cm.zIndex(10),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.alignItems('center'),
            cm.gap(8),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('5xl'),
              cm.fontWeight('bold'),
              cm.textColor('white'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('landing.cta.title', {}, { defaultValue: 'Ready to make every message matter?' })}
          </h2>
          <Link
            to="/signup"
            className={cm.cn(
              cm.sp('px', 10),
              cm.sp('py', 4),
              cm.fontWeight('bold'),
              cm.textSize('lg'),
              cm.bgColor('surface'),
              cm.textColor('primary'),
              cm.cornerRadius('default'),
              cm.when({ on: 'hover' }).bgColor('surface-secondary'),
              cm.transition('colors'),
              cm.shadow('xl'),
              cm.when({ on: 'active' }).scale(95),
            )}
          >
            {t('common.startFreeTrial', {}, { defaultValue: 'Start free trial' })}
          </Link>
        </div>
      </section>

      {/* Footer — dark four-column band */}
      <footer
        className={cm.cn(
          // footer-muted (not text-secondary): the footer band is dark in BOTH
          // themes, and the surface-tuned secondary (#71717a) lands at 3.5:1
          // on it (axe color-contrast serious). footer-muted is tuned per
          // theme for the band and passes AA.
          cm.bgColor({ var: '--color-footer' }),
          cm.textColor({ var: '--color-footer-muted' }),
          cm.sp('py', 12),
          cm.w('full'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor({ var: '--color-border' }),
        )}
      >
        <div
          className={cm.cn(
            cm.grid({ cols: 1, gap: 8 }),
            cm.sp('px', 6),
            cm.when({ from: 'md' }).sp('px', 12),
            cm.maxW('7xl'),
            cm.sp('mx', 'auto'),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(4),
          )}
        >
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 4 }))}>
            <BrandWordmark as="span" footer invert />
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('slate-400'), cm.maxW('xs'))}>
              {t(
                'landing.footer.tagline',
                { year: new Date().getFullYear(), appName: APP_NAME },
                { defaultValue: '© {{year}} {{appName}}. Human-centric customer support.' },
              )}
            </p>
          </div>
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 3 }))}>
            <h4
              className={cm.cn(
                cm.textColor('white'),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.sp('mb', 2),
              )}
            >
              {t('landing.footer.product', {}, { defaultValue: 'Product' })}
            </h4>
            <a
              href="#product"
              className={cm.cn(
                cm.textSize('sm'),
                cm.when({ on: 'hover' }).textColor('secondary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.features', {}, { defaultValue: 'Features' })}
            </a>
            <a
              href="#solutions"
              className={cm.cn(
                cm.textSize('sm'),
                cm.when({ on: 'hover' }).textColor('secondary'),
                cm.transition('colors'),
              )}
            >
              {t('landing.nav.solutions', {}, { defaultValue: 'Solutions' })}
            </a>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.textSize('sm'),
                cm.when({ on: 'hover' }).textColor('secondary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.pricing', {}, { defaultValue: 'Pricing' })}
            </Link>
          </div>
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 3 }))}>
            <h4
              className={cm.cn(
                cm.textColor('white'),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.sp('mb', 2),
              )}
            >
              {t('landing.footer.legal', {}, { defaultValue: 'Legal' })}
            </h4>
            <Link
              to="/privacy"
              className={cm.cn(
                cm.textSize('sm'),
                cm.when({ on: 'hover' }).textColor('secondary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.privacy', {}, { defaultValue: 'Privacy Policy' })}
            </Link>
            <Link
              to="/terms"
              className={cm.cn(
                cm.textSize('sm'),
                cm.when({ on: 'hover' }).textColor('secondary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.terms', {}, { defaultValue: 'Terms of Service' })}
            </Link>
            <Link
              to="/about"
              className={cm.cn(
                cm.textSize('sm'),
                cm.when({ on: 'hover' }).textColor('secondary'),
                cm.transition('colors'),
              )}
            >
              {t('landing.footer.status', {}, { defaultValue: 'Status' })}
            </Link>
          </div>
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 3 }))}>
            <h4
              className={cm.cn(
                cm.textColor('white'),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.sp('mb', 2),
              )}
            >
              {t('landing.footer.connect', {}, { defaultValue: 'Connect' })}
            </h4>
            <div className={cm.cn(cm.flex({ gap: 4 }))}>
              <a
                href="#top"
                aria-label={t('landing.footer.share', {}, { defaultValue: 'Share' })}
                className={cm.cn(
                  cm.textColor('slate-400'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                <span className="material-symbols-outlined">share</span>
              </a>
              <a
                href="#top"
                aria-label={t('landing.footer.email', {}, { defaultValue: 'Email' })}
                className={cm.cn(
                  cm.textColor('slate-400'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                <span className="material-symbols-outlined">mail</span>
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default Landing
export { Landing, Landing as LandingPage }
