import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from '../components/BrandWordmark.js'
import { Footer } from '../components/Footer.js'

const STEPS = [
  {
    key: 'add',
    defaultTitle: 'Add your guests',
    defaultBody: 'Names, sides, groups, contact details, plus-one allowances — in one calm list.',
    icon: 'person_add',
  },
  {
    key: 'share',
    defaultTitle: 'Share your RSVP code',
    defaultBody:
      'Put the code on your invitations. Guests open the link, find their name, and answer once.',
    icon: 'share',
  },
  {
    key: 'watch',
    defaultTitle: 'Watch the tally fill in',
    defaultBody:
      'Yes / no / maybe counts, meals, and confirmed headcount update on your dashboard.',
    icon: 'insights',
  },
  {
    key: 'seat',
    defaultTitle: 'Seat everyone',
    defaultBody:
      'Assign confirmed guests to tables with live capacity checks — no overbooked tables.',
    icon: 'event_seat',
  },
] as const

/* Day-of timeline rows for the workspace preview snapshot. */
const PREVIEW_TIMELINE = [
  {
    key: 'firstLook',
    defaultTitle: 'First Look & Private Vows',
    defaultBody: 'Photographer ready · florals set',
    icon: 'photo_camera',
  },
  {
    key: 'arrival',
    defaultTitle: 'Guest Arrival & Prosecco Welcome',
    defaultBody: 'String quartet acoustic set begins',
    icon: 'wine_bar',
  },
  {
    key: 'ceremony',
    defaultTitle: 'Ceremony & Ring Exchange',
    defaultBody: 'Live streaming for family abroad',
    icon: 'favorite',
  },
  {
    key: 'dinner',
    defaultTitle: 'Candlelight Dinner & Toasts',
    defaultBody: '5-course Tuscan tasting pairing',
    icon: 'dinner_dining',
  },
] as const

/* The design's four product pillars (section "Four calm pillars"). */
const PILLARS = [
  {
    key: 'rsvp',
    pillar: '01',
    defaultTitle: 'Effortless RSVP & Guest Studio',
    defaultBody:
      'Instant recognition without requiring guests to create passwords or remember logins. Send WhatsApp, SMS, or bespoke printed QR cards that yield a record 98.4% timely response rate.',
    chip: '98.4% return rate',
    icon: 'mark_email_read',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('primary-fixed', 50),
        getClassMap().textColor('primary'),
      )
    },
  },
  {
    key: 'seating',
    pillar: '02',
    defaultTitle: 'Visual Table Seating Studio',
    defaultBody:
      'Drag, arrange, and match guest dynamics with automatic conflict detection. Switch between round, banquet, or imperial layouts in seconds with automatic dietary markers for catering crews.',
    chip: 'Export to caterer PDF',
    icon: 'table_restaurant',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('secondary-container', 50),
        getClassMap().textColor('secondary'),
      )
    },
  },
  {
    key: 'budget',
    pillar: '03',
    defaultTitle: 'Calm Budget & Milestone Tracker',
    defaultBody:
      'Never be surprised by hidden tax lines or forgotten final deposits. Track retainer schedules, contract milestones, and multi-currency vendor quotes in serene, aesthetic financial dashboards.',
    chip: 'Multi-currency support',
    icon: 'savings',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('tertiary-container'),
        getClassMap().textColor('on-tertiary-container'),
      )
    },
  },
  {
    key: 'timeline',
    pillar: '04',
    defaultTitle: 'Day-Of Master Timeline',
    defaultBody:
      'A synchronized view tailored for your photographer, caterer, DJ, and bridal party without stacks of paper printouts. When the sunset golden hour shifts by 15 minutes, everyone adjusts together.',
    chip: 'Zero frantic texts',
    icon: 'schedule',
    get tile() {
      return getClassMap().cn(
        getClassMap().bgColor('surface-container-high'),
        getClassMap().textColor('on-surface-variant'),
      )
    },
  },
] as const

/* Guest-experience rows (section "an engraved envelope"). */
const GUEST_JOYS = [
  {
    key: 'household',
    defaultTitle: 'Household recognition',
    defaultBody:
      'A single link accommodates Clara, Julian, and their children with custom attendance options.',
    icon: 'family_restroom',
  },
  {
    key: 'culinary',
    defaultTitle: 'Bespoke culinary cards',
    defaultBody: 'Guests choose wine pairings and note severe allergies without confusion.',
    icon: 'restaurant',
  },
  {
    key: 'travel',
    defaultTitle: 'Travel & itinerary concierge',
    defaultBody:
      'Hotel room blocks, shuttle departure times, and dress code lookbooks all stay up-to-date in one serene spot.',
    icon: 'luggage',
  },
] as const

/* Testimonials from the design's "Celebrated with calm elegance" section. */
const TESTIMONIALS = [
  {
    key: 'apps',
    quote:
      'Everly replaced three different chaotic apps. Our guests in France and the UK responded within 48 hours without a single tech question.',
    defaultAuthor: 'Clara Hastings & Julian Moretti',
    defaultPlace: 'Married in Burgundy',
  },
  {
    key: 'seating',
    quote:
      'The Seating Studio alone is worth everything. We rearranged 18 tables with complex family dynamics effortlessly in one evening.',
    defaultAuthor: 'Priya & Tom',
    defaultPlace: 'Post Ranch Inn · Big Sur',
  },
  {
    key: 'caterer',
    quote:
      'Our caterer said it was the cleanest dietary and table export they had ever seen in fifteen years of luxury wedding hospitality.',
    defaultAuthor: 'Amelia & Ross',
    defaultPlace: 'The Manor Estate · The Cotswolds',
  },
] as const

/* Editorial couple monogram tiles (the design's avatar stack, rebuilt with
   initials so no external photography is shipped). */
const COUPLES = [
  { initials: 'CH', names: 'Clara & Julian' },
  { initials: 'MJ', names: 'Maya & Jordan' },
  { initials: 'EM', names: 'Elena & Marcus' },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const isAuthenticated = useIsAuthenticated()
  const [rsvpCode, setRsvpCode] = useState('')

  function goToRsvp(e: React.FormEvent) {
    e.preventDefault()
    const code = rsvpCode.trim().toUpperCase()
    if (code) navigate(`/rsvp/${encodeURIComponent(code)}`)
  }

  const ctaTo = isAuthenticated ? '/dashboard' : '/signup'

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
      <header
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(50),
          cm.bgColor('surface', 90),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 30),
          cm.shadow('sm'),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('py', 4),
            cm.flex({ align: 'center', justify: 'between' }),
          )}
        >
          <BrandWordmark />
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            <Link
              to="/about"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('inline'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('nav.about', {}, { defaultValue: 'About' })}
            </Link>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                data-mol-id="nav-dashboard"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).bgColor('primary-dark'),
                  cm.transition('all'),
                  cm.shadow('sm'),
                )}
              >
                {t('nav.dashboard', {}, { defaultValue: 'Go to dashboard' })}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  data-mol-id="nav-login"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('nav.logIn', {}, { defaultValue: 'Log in' })}
                </Link>
                <Link
                  to="/signup"
                  data-mol-id="nav-signup"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.sp('px', 5),
                    cm.sp('py', 2.5),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.when({ on: 'hover' }).bgColor('primary-dark'),
                    cm.transition('all'),
                    cm.shadow('sm'),
                  )}
                >
                  {t('nav.startPlanning', {}, { defaultValue: 'Start planning' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* Hero with embedded guest RSVP portal */}
        <section
          className={cm.cn(
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('outline-variant', undefined, 20),
          )}
        >
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', -32),
              cm.offset('right', '1/4'),
              cm.w(96),
              cm.h(96),
              cm.bgColor('primary-fixed', 25),
              cm.cornerRadius('full'),
              cm.blur('3xl'),
              cm.pointerEvents('none'),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('bottom', 0),
              cm.offset('left', 10),
              cm.w(80),
              cm.h(80),
              cm.bgColor('secondary-container', 40),
              cm.cornerRadius('full'),
              cm.blur('3xl'),
              cm.pointerEvents('none'),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.position('relative'),
              cm.sp('pt', 12),
              cm.sp('pb', 20),
              cm.when({ from: 'md' }).sp('pt', 20),
              cm.when({ from: 'md' }).sp('pb', 28),
            )}
          >
            <div
              className={cm.cn(
                cm.grid({ gap: 'lg' }),
                cm.gridColumns(1),
                cm.when({ from: 'lg' }).gridColumns(12),
                cm.gap(12),
                cm.alignItems('center'),
              )}
            >
              {/* Editorial hero pitch */}
              <div
                className={cm.cn(
                  cm.when({ from: 'lg' }).columnSpan(7),
                  cm.spaceBetween(6, 'vertical'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.sp('px', 3.5),
                    cm.sp('py', 1.5),
                    cm.cornerRadius('full'),
                    cm.bgColor('secondary-container', 40),
                    cm.borderWidth(),
                    cm.borderColor('secondary', undefined, 20),
                    cm.gap(2),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.w(1.5),
                      cm.h(1.5),
                      cm.cornerRadius('full'),
                      cm.bgColor('secondary'),
                    )}
                    aria-hidden="true"
                  />
                  <span
                    className={cm.cn(
                      cm.textSize({ px: 11 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.fontWeight('semibold'),
                      cm.textColor('secondary'),
                    )}
                  >
                    {t('landing.eyebrow', {}, { defaultValue: 'Serene wedding platform' })}
                  </span>
                </div>
                <h1
                  className={cm.cn(
                    cm.fontFamily('headline'),
                    cm.textSize('5xl'),
                    cm.when({ from: 'md' }).textSize('6xl'),
                    cm.when({ from: 'lg' }).textSize('7xl'),
                    cm.lineHeight({ ratio: 1.12 }),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {t('landing.title', {}, { defaultValue: 'Every detail,' })}
                  <br
                    className={cm.cn(
                      cm.display('hidden'),
                      cm.when({ from: 'sm' }).display('inline'),
                    )}
                  />
                  <span className={cm.cn(cm.italic, cm.textColor('primary'))}>
                    {' '}
                    {t('landing.titleAccent', {}, { defaultValue: 'beautifully planned' })}
                  </span>
                  .
                </h1>
                <p
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.textColor('on-surface-variant'),
                    cm.maxW('xl'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(
                    'landing.subtitle',
                    {},
                    {
                      defaultValue:
                        'Guest list, RSVP collection, budget, vendors, tasks, and seating — one calm place for you two and everyone helping.',
                    },
                  )}
                </p>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }),
                    cm.flexDirection('col'),
                    cm.when({ from: 'sm' }).flexDirection('row'),
                    cm.gap(4),
                    cm.sp('pt', 2),
                  )}
                >
                  {isAuthenticated ? (
                    <Link
                      to="/dashboard"
                      data-mol-id="hero-dashboard"
                      className={cm.cn(
                        cm.textSize('base'),
                        cm.fontWeight('semibold'),
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                        cm.gap(2),
                        cm.sp('px', 8),
                        cm.sp('py', 3.5),
                        cm.cornerRadius('full'),
                        cm.bgColor('primary'),
                        cm.textColor('on-primary'),
                        cm.when({ on: 'hover' }).bgColor('primary-dark'),
                        cm.transition('all'),
                        cm.shadow('md'),
                        cm.when({ on: 'hover' }).shadow('lg'),
                      )}
                    >
                      {t('landing.ctaDashboard', {}, { defaultValue: 'Open your planner' })}
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}
                        aria-hidden="true"
                      >
                        arrow_forward
                      </span>
                    </Link>
                  ) : (
                    <Link
                      to="/signup"
                      data-mol-id="hero-signup"
                      className={cm.cn(
                        cm.textSize('base'),
                        cm.fontWeight('semibold'),
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                        cm.gap(2),
                        cm.sp('px', 8),
                        cm.sp('py', 3.5),
                        cm.cornerRadius('full'),
                        cm.bgColor('primary'),
                        cm.textColor('on-primary'),
                        cm.when({ on: 'hover' }).bgColor('primary-dark'),
                        cm.transition('all'),
                        cm.shadow('md'),
                        cm.when({ on: 'hover' }).shadow('lg'),
                      )}
                    >
                      {t('landing.cta', {}, { defaultValue: 'Start planning — it’s free' })}
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}
                        aria-hidden="true"
                      >
                        arrow_forward
                      </span>
                    </Link>
                  )}
                  <Link
                    to="/about"
                    data-mol-id="hero-about"
                    className={cm.cn(
                      cm.textSize('base'),
                      cm.fontWeight('semibold'),
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.gap(2),
                      cm.sp('px', 6),
                      cm.sp('py', 3.5),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface-container-low'),
                      cm.when({ on: 'hover' }).bgColor('surface-container'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 40),
                      cm.textColor('on-surface'),
                      cm.when({ on: 'hover' }).textColor('primary'),
                      cm.transition('all'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize('lg'),
                        cm.textColor('primary'),
                      )}
                      aria-hidden="true"
                    >
                      play_circle
                    </span>
                    {t('landing.secondary', {}, { defaultValue: 'See how it works' })}
                  </Link>
                </div>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'sm' }),
                    cm.gap(2),
                    cm.textColor('on-surface-variant'),
                    cm.textSize('sm'),
                    cm.sp('pt', 1),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textColor('secondary'),
                      cm.textSize('base'),
                    )}
                    aria-hidden="true"
                  >
                    verified
                  </span>
                  <span>
                    {t(
                      'landing.microTrust',
                      {},
                      {
                        defaultValue:
                          'No credit card required · Free 14-day full trial · Unlimited guest list',
                      },
                    )}
                  </span>
                </div>
                {/* Couple monograms & trust metric */}
                <div
                  className={cm.cn(
                    cm.sp('pt', 6),
                    cm.borderWidth(undefined, 'top'),
                    cm.borderColor('outline-variant', undefined, 30),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(4),
                  )}
                >
                  <div className={cm.cn(cm.display('flex'), cm.spaceBetween(-2.5, 'horizontal'))}>
                    {COUPLES.map((c) => (
                      <span
                        key={c.initials}
                        title={t(
                          'landing.coupleNames',
                          { names: c.names },
                          { defaultValue: c.names },
                        )}
                        className={cm.cn(
                          cm.flex({ align: 'center', justify: 'center' }),
                          cm.h(10),
                          cm.w(10),
                          cm.cornerRadius('full'),
                          cm.ring(2),
                          cm.ringColor('surface'),
                          cm.bgColor('secondary-container'),
                          cm.textColor('secondary'),
                          cm.textSize('xs'),
                          cm.fontWeight('semibold'),
                        )}
                      >
                        {c.initials}
                      </span>
                    ))}
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.h(10),
                        cm.w(10),
                        cm.cornerRadius('full'),
                        cm.ring(2),
                        cm.ringColor('surface'),
                        cm.bgColor('surface-container-high'),
                        cm.textColor('primary'),
                        cm.textSize('xs'),
                        cm.fontWeight('semibold'),
                      )}
                    >
                      +45k
                    </span>
                  </div>
                  <div className={cm.cn(cm.display('flex'), cm.flexDirection('col'))}>
                    <div
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'xs' }),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.gap(0.5),
                        cm.textColor('primary'),
                      )}
                    >
                      {[0, 1, 2, 3, 4].map((i) => (
                        <span
                          key={i}
                          className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}
                          style={{ fontVariationSettings: "'FILL' 1" }}
                          aria-hidden="true"
                        >
                          star
                        </span>
                      ))}
                    </div>
                    <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                      {t(
                        'landing.trustLine',
                        {},
                        { defaultValue: 'Over 45,000 weddings celebrated with calm joy.' },
                      )}
                    </span>
                  </div>
                </div>
              </div>

              {/* Guest RSVP portal card — the guest entrance */}
              <div className={cm.when({ from: 'lg' }).columnSpan(5)} id="guest-rsvp-box">
                <div
                  className={cm.cn(
                    cm.sp('p', 8),
                    cm.position('relative'),
                    cm.bgColor('surface-container-lowest'),
                    cm.cornerRadius('2xl'),
                    cm.sp('p', 7),
                    cm.when({ from: 'md' }).sp('p', 8),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                    'ambient-glow-lg',
                  )}
                  data-mol-id="landing-rsvp-card"
                >
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('top', 0),
                      cm.offset('left', 8),
                      cm.offset('right', 8),
                      cm.h({ px: 2 }),
                      cm.gradientDirection('r'),
                      cm.gradientFrom('transparent'),
                      cm.gradientVia('primary-container', 60),
                      cm.gradientTo('transparent'),
                    )}
                    aria-hidden="true"
                  />
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('between'),
                      cm.sp('pb', 4),
                      cm.borderWidth(undefined, 'bottom'),
                      cm.borderColor('outline-variant', undefined, 20),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'sm' }),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.gap(2),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textColor('primary'),
                          cm.textSize('xl'),
                        )}
                        aria-hidden="true"
                      >
                        mark_email_read
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize({ px: 11 }),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('wider'),
                          cm.textColor('primary'),
                          cm.fontWeight('semibold'),
                        )}
                      >
                        {t('landing.rsvpEyebrow', {}, { defaultValue: 'Guest portal access' })}
                      </span>
                    </div>
                    <span
                      className={cm.cn(
                        cm.sp('px', 2.5),
                        cm.sp('py', 0.5),
                        cm.cornerRadius('full'),
                        cm.bgColor('secondary-container'),
                        cm.textColor('on-secondary-container'),
                        cm.textSize('xs'),
                        cm.fontWeight('medium'),
                      )}
                    >
                      {t('landing.rsvpInstant', {}, { defaultValue: 'Instant response' })}
                    </span>
                  </div>
                  <h2
                    className={cm.cn(cm.fontFamily('headline'), cm.textSize('xl'), cm.sp('pt', 4))}
                  >
                    {t('landing.rsvpTitle', {}, { defaultValue: 'Attending a celebration?' })}
                  </h2>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.sp('pt', 2),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {t(
                      'landing.rsvpBody',
                      {},
                      {
                        defaultValue:
                          'The couple’s code is on your invitation. Enter it to find your name and answer once — no account needed.',
                      },
                    )}
                  </p>
                  <form
                    onSubmit={goToRsvp}
                    className={cm.cn(cm.sp('mt', 6), cm.spaceBetween(4, 'vertical'))}
                  >
                    <div>
                      <label
                        htmlFor="landing-rsvp-code"
                        className={cm.cn(
                          cm.display('block'),
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                          cm.sp('mb', 1.5),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('wider'),
                          cm.fontWeight('semibold'),
                        )}
                      >
                        {t('landing.rsvpLabel', {}, { defaultValue: 'Passkey or couple code' })}
                      </label>
                      <div className={cm.position('relative')}>
                        <span
                          className={cm.cn(
                            cm.iconGlyphFont,
                            cm.position('absolute'),
                            cm.offset('left', 3.5),
                            cm.offset('top', '1/2'),
                            cm.translateY('-1/2'),
                            cm.textColor('outline'),
                            cm.textSize('lg'),
                          )}
                          aria-hidden="true"
                        >
                          key
                        </span>
                        <input
                          type="text"
                          id="landing-rsvp-code"
                          value={rsvpCode}
                          onChange={(e) => setRsvpCode(e.target.value)}
                          placeholder={t(
                            'landing.rsvpPlaceholder',
                            {},
                            { defaultValue: 'WEDD1NG202' },
                          )}
                          aria-label={t('landing.rsvpAriaLabel', {}, { defaultValue: 'RSVP code' })}
                          data-mol-id="landing-rsvp-code-input"
                          className={cm.cn(
                            cm.sp('py', 3),
                            cm.w('full'),
                            cm.sp('pl', 11),
                            cm.sp('pr', 4),
                            cm.sp('py', 3),
                            cm.bgColor('surface-container-low'),
                            cm.cornerRadius('xl'),
                            cm.borderWidth(),
                            cm.borderColor('outline-variant', undefined, 60),
                            cm.when({ on: 'focus' }).outline('none'),
                            cm.when({ on: 'focus' }).borderColor('primary'),
                            cm.when({ on: 'focus' }).ring(2),
                            cm.when({ on: 'focus' }).ringColor('primary', 20),
                            cm.fontFamily('mono'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('wider'),
                          )}
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      data-mol-id="landing-rsvp-submit"
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
                        cm.w('full'),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                        cm.gap(2),
                        cm.bgColor('on-surface'),
                        cm.textColor('background'),
                        cm.sp('py', 3.5),
                        cm.cornerRadius('xl'),
                        cm.fontWeight('semibold'),
                        cm.when({ on: 'hover' }).bgColor('primary'),
                        cm.when({ on: 'hover' }).textColor('on-primary'),
                        cm.transition('all'),
                        cm.shadow('sm'),
                      )}
                    >
                      <span>
                        {t('landing.rsvpSubmit', {}, { defaultValue: 'Find my invitation' })}
                      </span>
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                        aria-hidden="true"
                      >
                        arrow_forward
                      </span>
                    </button>
                  </form>
                  <div
                    className={cm.cn(
                      cm.sp('mt', 6),
                      cm.sp('pt', 4),
                      cm.borderWidth(undefined, 'top'),
                      cm.borderColor('outline-variant', undefined, 20),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('between'),
                      cm.textSize('sm'),
                    )}
                  >
                    <span className={cm.textColor('on-surface-variant')}>
                      {t(
                        'landing.rsvpCoupleHint',
                        {},
                        { defaultValue: 'Looking for your couple login?' },
                      )}
                    </span>
                    <Link
                      to="/login"
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'xs' }),
                        cm.textColor('primary'),
                        cm.when({ on: 'hover' }).textDecoration('underline'),
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.gap(0.5),
                      )}
                    >
                      {t('landing.rsvpCouplePortal', {}, { defaultValue: 'Couple portal' })}
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}
                        aria-hidden="true"
                      >
                        north_east
                      </span>
                    </Link>
                  </div>
                  <div
                    className={cm.cn(
                      cm.sp('mt', 3.5),
                      cm.sp('p', 3),
                      cm.cornerRadius('lg'),
                      cm.bgColor('surface-container-high', 60),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('between'),
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'xs' }),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.gap(1.5),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.w(2),
                          cm.h(2),
                          cm.cornerRadius('full'),
                          cm.bgColor('secondary'),
                        )}
                        aria-hidden="true"
                      />
                      {t('landing.rsvpSampleHint', {}, { defaultValue: 'Try guest sample code:' })}
                    </span>
                    <button
                      type="button"
                      onClick={() => setRsvpCode('WEDD1NG202')}
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.bgColor('surface'),
                        cm.sp('px', 2),
                        cm.sp('py', 0.5),
                        cm.cornerRadius('default'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant', undefined, 40),
                        cm.when({ on: 'hover' }).textColor('primary'),
                        cm.transition('colors'),
                      )}
                    >
                      WEDD1NG202
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Live workspace preview — the calm, breathing planner */}
        <section
          className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 20))}
          data-mol-id="landing-workspace-preview"
        >
          <div className={cm.cn(cm.maxW('2xl'), cm.sp('mb', 10))}>
            <p
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
                cm.fontWeight('semibold'),
                cm.sp('mb', 3),
              )}
            >
              {t('landing.previewEyebrow', {}, { defaultValue: 'A living workspace' })}
            </p>
            <h2
              className={cm.cn(
                cm.fontFamily('headline'),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.sp('mb', 4),
              )}
            >
              {t(
                'landing.previewTitle',
                {},
                { defaultValue: 'Calm, unhurried precision for your master day.' },
              )}
            </h2>
            <p className={cm.cn(cm.textColor('on-surface-variant'), cm.lineHeight('relaxed'))}>
              {t(
                'landing.previewBody',
                {},
                {
                  defaultValue:
                    'A living, breathing workspace that updates in real time as your guests respond, menus get chosen, and floor plans fall into place.',
                },
              )}
            </p>
          </div>
          {/* Stylized planner snapshot (illustrative sample data, like the design) */}
          <div
            className={cm.cn(
              cm.cornerRadius('3xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.bgColor('surface-container-lowest'),
              cm.shadow('sm'),
              cm.overflow('hidden'),
            )}
          >
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.flexWrap('wrap'),
                cm.alignItems('center'),
                cm.justifyContent('between'),
                cm.gap(3),
                cm.sp('px', 6),
                cm.sp('py', 4),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor('outline-variant', undefined, 30),
                cm.bgColor('surface-container-low'),
              )}
            >
              <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(9),
                    cm.h(9),
                    cm.cornerRadius('full'),
                    cm.bgColor('secondary-container', 50),
                    cm.textColor('secondary'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))} aria-hidden="true">
                    event
                  </span>
                </span>
                <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'))}>
                  {t(
                    'landing.previewDate',
                    {},
                    { defaultValue: 'October 18, 2025 · Villa Cetinale, Tuscany' },
                  )}
                </span>
              </div>
              <span
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.cornerRadius('full'),
                  cm.bgColor('secondary-container'),
                  cm.textColor('on-secondary-container'),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                )}
              >
                {t(
                  'landing.previewSync',
                  {},
                  { defaultValue: 'Vendor live sync · Synchronized with chef' },
                )}
              </span>
            </div>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gap(6),
                cm.sp('p', 6),
                cm.when({ from: 'lg' }).gridColumns(3),
              )}
            >
              {/* RSVP + budget vitals */}
              <div className={cm.cn('stack-y', cm.spaceBetween(4, 'vertical'))}>
                <div
                  className={cm.cn(
                    cm.sp('p', 4),
                    cm.cornerRadius('2xl'),
                    cm.bgColor('surface'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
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
                    {t('landing.previewResponded', {}, { defaultValue: '89.6% responded' })}
                  </p>
                  <div
                    className={cm.cn(
                      cm.sp('mt', 2),
                      cm.h(2),
                      cm.w('full'),
                      cm.cornerRadius('full'),
                      cm.overflow('hidden'),
                      cm.bgColor('surface-container-high'),
                    )}
                    aria-hidden="true"
                  >
                    <div
                      className={cm.cn(
                        cm.h('full'),
                        cm.w({ percent: 89.6 }),
                        cm.cornerRadius('full'),
                        cm.bgColor('primary'),
                      )}
                    />
                  </div>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.sp('mt', 2),
                    )}
                  >
                    {t(
                      'landing.previewTablesOpen',
                      {},
                      { defaultValue: '2 tables open for late RSVPs' },
                    )}
                  </p>
                </div>
                <div
                  className={cm.cn(
                    cm.sp('p', 4),
                    cm.cornerRadius('2xl'),
                    cm.bgColor('surface'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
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
                    {t('landing.previewBudget', {}, { defaultValue: 'Budget' })}
                  </p>
                  <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.sp('mt', 1))}>
                    {t(
                      'landing.previewBudgetLine',
                      {},
                      { defaultValue: '82.3% committed · €9,200 buffer' },
                    )}
                  </p>
                </div>
              </div>
              {/* Seating snapshot */}
              <div
                className={cm.cn(
                  cm.sp('p', 4),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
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
                  {t('landing.previewSeating', {}, { defaultValue: '8 seated / table' })}
                </p>
                <ul className={cm.cn('stack-y', cm.spaceBetween(2, 'vertical'), cm.sp('mt', 3))}>
                  <li
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('between'),
                      cm.sp('px', 3),
                      cm.sp('py', 2),
                      cm.cornerRadius('xl'),
                      cm.bgColor('surface-container'),
                    )}
                  >
                    <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'))}>
                      {t('landing.previewTableHonor', {}, { defaultValue: 'Honor Table' })}
                    </span>
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.textColor('secondary'),
                      )}
                    >
                      {t('landing.previewTableHonorState', {}, { defaultValue: '8/8 confirmed' })}
                    </span>
                  </li>
                  <li
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('between'),
                      cm.sp('px', 3),
                      cm.sp('py', 2),
                      cm.cornerRadius('xl'),
                      cm.bgColor('surface-container'),
                    )}
                  >
                    <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'))}>
                      {t('landing.previewTableFamily', {}, { defaultValue: 'Moretti Family' })}
                    </span>
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t(
                        'landing.previewTableFamilyState',
                        {},
                        { defaultValue: '7/8 · 1 pending' },
                      )}
                    </span>
                  </li>
                </ul>
              </div>
              {/* Day-of timeline */}
              <div
                className={cm.cn(
                  cm.sp('p', 4),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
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
                  {t('landing.previewTimeline', {}, { defaultValue: 'Day-of master timeline' })}
                </p>
                <ul className={cm.cn('stack-y', cm.spaceBetween(3, 'vertical'), cm.sp('mt', 3))}>
                  {PREVIEW_TIMELINE.map((item) => (
                    <li
                      key={item.key}
                      className={cm.cn(cm.display('flex'), cm.alignItems('start'), cm.gap(2.5))}
                    >
                      <span
                        className={cm.cn(
                          cm.flex({ align: 'center', justify: 'center' }),
                          cm.w(7),
                          cm.h(7),
                          cm.flexShrink(0),
                          cm.cornerRadius('full'),
                          cm.bgColor('primary-fixed', 40),
                          cm.textColor('primary'),
                        )}
                      >
                        <span
                          className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}
                          aria-hidden="true"
                        >
                          {item.icon}
                        </span>
                      </span>
                      <span className={cm.minW(0)}>
                        <span
                          className={cm.cn(
                            cm.display('block'),
                            cm.textSize('sm'),
                            cm.fontWeight('bold'),
                            cm.lineHeight('snug'),
                          )}
                        >
                          {t(
                            `landing.previewTimeline.${item.key}.title`,
                            {},
                            { defaultValue: item.defaultTitle },
                          )}
                        </span>
                        <span
                          className={cm.cn(
                            cm.display('block'),
                            cm.textSize('xs'),
                            cm.textColor('on-surface-variant'),
                            cm.lineHeight('snug'),
                          )}
                        >
                          {t(
                            `landing.previewTimeline.${item.key}.body`,
                            {},
                            { defaultValue: item.defaultBody },
                          )}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Signature flow */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 20))}>
          <p
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
              cm.fontWeight('semibold'),
              cm.sp('mb', 3),
            )}
          >
            {t('landing.flowEyebrow', {}, { defaultValue: 'The signature flow' })}
          </p>
          <h2
            className={cm.cn(
              cm.fontFamily('headline'),
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.sp('mb', 10),
            )}
          >
            {t('landing.flowTitle', {}, { defaultValue: 'From guest list to seated dinner' })}
          </h2>
          <ol
            className={cm.cn(
              cm.display('grid'),
              cm.gap(8),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(4),
              cm.gap(6),
            )}
          >
            {STEPS.map((step, i) => (
              <li
                key={step.key}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.shadow('sm'),
                )}
                data-mol-id={`landing-step-${step.key}`}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'sm' }),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(3),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(8),
                      cm.h(8),
                      cm.cornerRadius('full'),
                      cm.textColor('white'),
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.tabularNumbers,
                      cm.bgColor('primary'),
                    )}
                  >
                    {i + 1}
                  </span>
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'), cm.textColor('primary'))}
                    aria-hidden="true"
                  >
                    {step.icon}
                  </span>
                </div>
                <h3 className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'), cm.sp('mt', 4))}>
                  {t(`landing.step.${step.key}.title`, {}, { defaultValue: step.defaultTitle })}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                    cm.sp('mt', 2),
                  )}
                >
                  {t(`landing.step.${step.key}.body`, {}, { defaultValue: step.defaultBody })}
                </p>
              </li>
            ))}
          </ol>
        </section>

        {/* Four calm pillars (the design's editorial product section) */}
        <section
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('py', 16),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 20),
          )}
        >
          <div className={cm.cn(cm.maxW('2xl'), cm.sp('mb', 10))}>
            <p
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
                cm.fontWeight('semibold'),
                cm.sp('mb', 2),
              )}
            >
              {t('landing.pillarsEyebrow', {}, { defaultValue: 'The Everly method' })}
            </p>
            <h2
              className={cm.cn(
                cm.fontFamily('headline'),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.sp('mb', 3),
              )}
            >
              {t(
                'landing.pillarsTitle',
                {},
                { defaultValue: 'Four calm pillars for the most memorable day.' },
              )}
            </h2>
            <p className={cm.cn(cm.textColor('on-surface-variant'), cm.lineHeight('relaxed'))}>
              {t(
                'landing.pillarsBody',
                {},
                {
                  defaultValue:
                    'Replacing stressful clutter with quiet, deliberate stationery elegance. Designed so couples spend less time managing data and more time feeling the celebration.',
                },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gap(6),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.gap(6),
            )}
          >
            {PILLARS.map((pillar) => (
              <article
                key={pillar.key}
                data-mol-id={`landing-pillar-${pillar.key}`}
                className={cm.cn(
                  cm.sp('p', 8),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  'ambient-glow',
                  cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('mb', 4),
                    cm.flexWrap('wrap'),
                    cm.gap(3),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(12),
                      cm.h(12),
                      cm.cornerRadius('xl'),
                      pillar.tile,
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}
                      aria-hidden="true"
                    >
                      {pillar.icon}
                    </span>
                  </div>
                  <span
                    className={cm.cn(
                      cm.textSize({ px: 11 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wider'),
                      cm.textColor('primary'),
                      cm.fontWeight('bold'),
                    )}
                  >
                    {t(
                      `landing.pillarLabel.${pillar.pillar}`,
                      { pillar: pillar.pillar },
                      { defaultValue: 'PILLAR {{pillar}}' },
                    )}
                  </span>
                </div>
                <h3 className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'), cm.sp('mb', 2))}>
                  {t(
                    `landing.pillar.${pillar.key}.title`,
                    {},
                    { defaultValue: pillar.defaultTitle },
                  )}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(`landing.pillar.${pillar.key}.body`, {}, { defaultValue: pillar.defaultBody })}
                </p>
                <span
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(1.5),
                    cm.sp('mt', 4),
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.cornerRadius('full'),
                    cm.bgColor('secondary-container', 40),
                    cm.borderWidth(),
                    cm.borderColor('secondary', undefined, 20),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textColor('secondary'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                    verified
                  </span>
                  {t(`landing.pillar.${pillar.key}.chip`, {}, { defaultValue: pillar.chip })}
                </span>
              </article>
            ))}
          </div>
        </section>

        {/* Guest experience — what responding feels like */}
        <section
          className={cm.cn(
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 20),
            cm.bgColor('surface-container-low'),
          )}
          data-mol-id="landing-guest-experience"
        >
          <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 20))}>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gap(10),
                cm.when({ from: 'lg' }).gridColumns(2),
                cm.alignItems('center'),
              )}
            >
              <div>
                <p
                  className={cm.cn(
                    cm.textSize({ px: 11 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('primary'),
                    cm.fontWeight('semibold'),
                    cm.sp('mb', 3),
                  )}
                >
                  {t('landing.guestsEyebrow', {}, { defaultValue: 'For your guests' })}
                </p>
                <h2
                  className={cm.cn(
                    cm.fontFamily('headline'),
                    cm.textSize('3xl'),
                    cm.when({ from: 'md' }).textSize('4xl'),
                    cm.sp('mb', 4),
                  )}
                >
                  {t(
                    'landing.guestsTitle',
                    {},
                    {
                      defaultValue: 'For your guests, it feels like opening an engraved envelope.',
                    },
                  )}
                </h2>
                <p
                  className={cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                    cm.sp('mb', 6),
                  )}
                >
                  {t(
                    'landing.guestsBody',
                    {},
                    {
                      defaultValue:
                        'We removed the cold tech hurdles. Your loved ones receive an experience imbued with warmth, generous typography, and letterpress textures. RSVPing becomes an emotional ritual, not a tedious administrative task.',
                    },
                  )}
                </p>
                <ul className={cm.cn('stack-y', cm.spaceBetween(4, 'vertical'))}>
                  {GUEST_JOYS.map((joy) => (
                    <li
                      key={joy.key}
                      className={cm.cn(cm.display('flex'), cm.alignItems('start'), cm.gap(3))}
                    >
                      <span
                        className={cm.cn(
                          cm.flex({ align: 'center', justify: 'center' }),
                          cm.w(10),
                          cm.h(10),
                          cm.flexShrink(0),
                          cm.cornerRadius('xl'),
                          cm.bgColor('primary-fixed', 40),
                          cm.textColor('primary'),
                        )}
                      >
                        <span
                          className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}
                          aria-hidden="true"
                        >
                          {joy.icon}
                        </span>
                      </span>
                      <span className={cm.minW(0)}>
                        <span
                          className={cm.cn(
                            cm.display('block'),
                            cm.textSize('sm'),
                            cm.fontWeight('bold'),
                          )}
                        >
                          {t(
                            `landing.guestJoy.${joy.key}.title`,
                            {},
                            { defaultValue: joy.defaultTitle },
                          )}
                        </span>
                        <span
                          className={cm.cn(
                            cm.display('block'),
                            cm.textSize('sm'),
                            cm.textColor('on-surface-variant'),
                            cm.lineHeight('relaxed'),
                          )}
                        >
                          {t(
                            `landing.guestJoy.${joy.key}.body`,
                            {},
                            { defaultValue: joy.defaultBody },
                          )}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              {/* A guest's culinary card, as the design shows it */}
              <div
                className={cm.cn(
                  cm.when({ from: 'lg' }).justifySelf('end'),
                  cm.w('full'),
                  cm.maxW('md'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.position('relative'),
                    cm.cornerRadius('3xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.bgColor('surface-container-lowest'),
                    cm.shadow('sm'),
                    cm.sp('p', 7),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('top', 0),
                      cm.offset('left', 8),
                      cm.offset('right', 8),
                      cm.h({ px: 2 }),
                      cm.gradientDirection('r'),
                      cm.gradientFrom('transparent'),
                      cm.gradientVia('primary-container', 60),
                      cm.gradientTo('transparent'),
                    )}
                    aria-hidden="true"
                  />
                  <p
                    className={cm.cn(
                      cm.textSize({ px: 11 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('primary'),
                      cm.fontWeight('semibold'),
                      cm.sp('mb', 2),
                    )}
                  >
                    {t('landing.cardEyebrow', {}, { defaultValue: 'Bespoke culinary card' })}
                  </p>
                  <p
                    className={cm.cn(cm.fontFamily('headline'), cm.textSize('2xl'), cm.sp('mb', 1))}
                  >
                    {t('landing.cardGuest', {}, { defaultValue: 'Marcus & Eleanor' })}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.sp('mb', 5),
                    )}
                  >
                    {t(
                      'landing.cardCourse',
                      {},
                      {
                        defaultValue:
                          'Chianti reduction, rosemary polenta · Tuscan tasting, second course',
                      },
                    )}
                  </p>
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.flexWrap('wrap'),
                      cm.alignItems('center'),
                      cm.justifyContent('between'),
                      cm.gap(2),
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.cornerRadius('2xl'),
                      cm.bgColor('secondary-container', 40),
                      cm.borderWidth(),
                      cm.borderColor('secondary', undefined, 20),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.gap(2),
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.textColor('secondary'),
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                        aria-hidden="true"
                      >
                        check_circle
                      </span>
                      {t('landing.cardStatus', {}, { defaultValue: 'Confirmed' })}
                    </span>
                    <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {t(
                        'landing.cardAllergy',
                        {},
                        { defaultValue: 'Allergy note delivered to the kitchen' },
                      )}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Testimonials — celebrated with calm elegance */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 20))}>
          <div className={cm.cn(cm.maxW('2xl'), cm.sp('mb', 10))}>
            <h2
              className={cm.cn(
                cm.fontFamily('headline'),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.sp('mb', 3),
              )}
            >
              {t(
                'landing.testimonialsTitle',
                {},
                { defaultValue: 'Celebrated with calm elegance.' },
              )}
            </h2>
            <p className={cm.cn(cm.textColor('on-surface-variant'), cm.lineHeight('relaxed'))}>
              {t(
                'landing.testimonialsBody',
                {},
                {
                  defaultValue:
                    'Hear how modern couples and wedding planners eliminated logistical panic in favor of genuine presence.',
                },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gap(6),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.gap(6),
            )}
          >
            {TESTIMONIALS.map((item) => (
              <figure
                key={item.key}
                data-mol-id={`landing-testimonial-${item.key}`}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.shadow('sm'),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize('3xl'),
                    cm.textColor('primary'),
                    cm.sp('mb', 3),
                  )}
                  aria-hidden="true"
                >
                  format_quote
                </span>
                <blockquote
                  className={cm.cn(cm.textSize('sm'), cm.lineHeight('relaxed'), cm.flexFactor(1))}
                >
                  {t(`landing.testimonial.${item.key}.quote`, {}, { defaultValue: item.quote })}
                </blockquote>
                <figcaption
                  className={cm.cn(
                    cm.sp('mt', 5),
                    cm.sp('pt', 4),
                    cm.borderWidth(undefined, 'top'),
                    cm.borderColor('outline-variant', undefined, 30),
                  )}
                >
                  <span
                    className={cm.cn(cm.display('block'), cm.textSize('sm'), cm.fontWeight('bold'))}
                  >
                    {t(
                      `landing.testimonial.${item.key}.author`,
                      {},
                      { defaultValue: item.defaultAuthor },
                    )}
                  </span>
                  <span
                    className={cm.cn(
                      cm.display('block'),
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.sp('mt', 0.5),
                    )}
                  >
                    {t(
                      `landing.testimonial.${item.key}.place`,
                      {},
                      { defaultValue: item.defaultPlace },
                    )}
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        {/* Closing CTA */}
        <section
          className={cm.cn(
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 30),
            cm.bgColor('surface-container-low'),
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
          data-mol-id="landing-couple-cta"
        >
          <div
            className={cm.cn(
              cm.maxW('5xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.sp('py', 20),
              cm.textAlign('center'),
              cm.position('relative'),
              cm.zIndex(10),
            )}
          >
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.cornerRadius('full'),
                cm.bgColor('surface'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.textColor('primary'),
                cm.textSize({ px: 11 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.fontWeight('semibold'),
                cm.sp('mb', 6),
              )}
            >
              {t('landing.ctaEyebrow', {}, { defaultValue: 'For the couple' })}
            </div>
            <h2
              className={cm.cn(
                cm.fontFamily('headline'),
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.sp('mb', 6),
              )}
            >
              {t('landing.ctaTitle', {}, { defaultValue: 'Your wedding deserves peace of mind.' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.textColor('on-surface-variant'),
                cm.maxW('2xl'),
                cm.sp('mx', 'auto'),
                cm.sp('mb', 8),
              )}
            >
              {t(
                'landing.ctaBody',
                {},
                {
                  defaultValue:
                    'Begin planning your serene celebration today. Set up your bespoke invitation link in under five minutes.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.when({ from: 'sm' }).flexDirection('row'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.gap(4),
              )}
            >
              <Link
                to={ctaTo}
                data-mol-id="landing-bottom-cta"
                className={cm.cn(
                  cm.textSize('base'),
                  cm.fontWeight('semibold'),
                  cm.w('full'),
                  cm.when({ from: 'sm' }).w('auto'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.gap(2),
                  cm.sp('px', 9),
                  cm.sp('py', 4),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).bgColor('primary-dark'),
                  cm.transition('all'),
                  cm.shadow('md'),
                  cm.when({ on: 'hover' }).shadow('lg'),
                )}
              >
                {isAuthenticated
                  ? t('landing.ctaDashboard', {}, { defaultValue: 'Open your planner' })
                  : t('landing.cta', {}, { defaultValue: 'Start planning — it’s free' })}
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))} aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
              <a
                href="#guest-rsvp-box"
                className={cm.cn(
                  cm.textSize('base'),
                  cm.fontWeight('semibold'),
                  cm.w('full'),
                  cm.when({ from: 'sm' }).w('auto'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                  cm.textColor('on-surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.transition('all'),
                )}
              >
                {t('landing.rsvpAnchorCta', {}, { defaultValue: 'I have an invitation code' })}
              </a>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}
