import { Link } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ThemeToggle } from '@molecule/app-ui-react'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { type PetChip, PetSnapshotHero } from '../components/PetSnapshotHero.js'

const heroGradient = 'linear-gradient(135deg, var(--mol-color-primary), var(--mol-color-secondary))'

const SAMPLE_PETS: ReadonlyArray<PetChip> = [
  { id: 'p1', name: 'Bella', species: 'dog', health: 'healthy' },
  { id: 'p2', name: 'Mochi', species: 'cat', health: 'healthy' },
  { id: 'p3', name: 'Pickles', species: 'dog', health: 'attention' },
  { id: 'p4', name: 'Kiwi', species: 'bird', health: 'healthy' },
  { id: 'p5', name: 'Hops', species: 'rabbit', health: 'healthy' },
]

const FEATURES = [
  {
    icon: 'medical_information',
    titleKey: 'landing.features.records.title',
    titleDefault: 'Vet records, all in one place',
    bodyKey: 'landing.features.records.body',
    bodyDefault:
      'Vaccinations, lab work, surgeries — every visit captured with attachments and follow-ups.',
  },
  {
    icon: 'event_available',
    titleKey: 'landing.features.bookings.title',
    titleDefault: 'Trusted sitters, easy bookings',
    bodyKey: 'landing.features.bookings.body',
    bodyDefault:
      'Find vetted local sitters, view real reviews, and book walks, sittings, and overnight care in seconds.',
  },
  {
    icon: 'medication',
    titleKey: 'landing.features.medications.title',
    titleDefault: 'Medications & refill reminders',
    bodyKey: 'landing.features.medications.body',
    bodyDefault:
      'Track every dose, get refill reminders before you run out, and share schedules with your sitter.',
  },
  {
    icon: 'notifications',
    titleKey: 'landing.features.alerts.title',
    titleDefault: 'Health alerts that matter',
    bodyKey: 'landing.features.alerts.body',
    bodyDefault:
      'Never miss a checkup, vaccination, or medication. Smart reminders tuned to each pet\u2019s schedule.',
  },
]

const TRUSTED_BY = [
  { initials: 'BL', color: 'var(--mol-color-primary-dark)' },
  { initials: 'MC', color: 'var(--mol-color-secondary-deep)' },
  { initials: 'PK', color: 'var(--color-pet-attention-deep)' },
  { initials: 'KW', color: 'var(--color-pet-vaccinated-deep)' },
]

const VET_NETWORKS = [
  { icon: 'pets', labelKey: 'landing.networks.vetcore', defaultLabel: 'VetCore' },
  { icon: 'health_and_safety', labelKey: 'landing.networks.careplus', defaultLabel: 'CarePlus' },
  {
    icon: 'medical_services',
    labelKey: 'landing.networks.nationalvet',
    defaultLabel: 'NationalVet',
  },
] as const

const TESTIMONIALS = [
  {
    key: 'sarah',
    initials: 'ST',
    color: 'var(--mol-color-primary-dark)',
    nameKey: 'landing.testimonials.sarah.name',
    defaultName: 'Sarah T.',
    roleKey: 'landing.testimonials.sarah.role',
    defaultRole: 'Owner of Bella & Max',
    quoteKey: 'landing.testimonials.sarah.quote',
    defaultQuote:
      'Nuzzle changed how I manage my dogs\u2019 health. Having their records instantly available saved us during an emergency vet visit out of town. It\u2019s incredibly intuitive.',
  },
  {
    key: 'james',
    initials: 'JL',
    color: 'var(--mol-color-secondary-deep)',
    nameKey: 'landing.testimonials.james.name',
    defaultName: 'James L.',
    roleKey: 'landing.testimonials.james.role',
    defaultRole: 'Owner of Mittens',
    quoteKey: 'landing.testimonials.james.quote',
    defaultQuote:
      'Finding a reliable sitter was always stressful until Nuzzle. Now I have a trusted network, and I get daily health updates through the app when I travel.',
  },
] as const

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.fontFamily('body'),
        cm.textColor('on-surface'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
    >
      {/* §14.1 TopNavBar */}
      <header
        className={cm.cn(
          cm.position('fixed'),
          cm.offset('top', 0),
          cm.offset('left', 0),
          cm.offset('right', 0),
          cm.zIndex(40),
          cm.bgColor('surface', 80),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 10),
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
          <Link to="/" className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
            <BrandWordmark as="span" />
          </Link>
          <nav
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'lg' }),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('flex'),
            )}
          >
            <a
              href="#features"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.transition('colors'),
              )}
            >
              {t('nav.features', {}, { defaultValue: 'Features' })}
            </a>
            <a
              href="#sitters"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.transition('colors'),
              )}
            >
              {t('landing.nav.sitters', {}, { defaultValue: 'Sitters' })}
            </a>
            <a
              href="#trust"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.transition('colors'),
              )}
            >
              {t('landing.nav.trust', { appName: APP_NAME }, { defaultValue: 'Why {{appName}}' })}
            </a>
            <Link
              to="/about"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.transition('colors'),
              )}
            >
              {t('nav.about', {}, { defaultValue: 'About' })}
            </Link>
          </nav>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
            <ThemeToggle />
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                data-mol-id="nav-dashboard"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textColor('white'),
                  cm.cornerRadius('full'),
                  cm.when({ on: 'hover' }).shadow('lg'),
                  cm.transition('all'),
                )}
                style={{ background: heroGradient }}
              >
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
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
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textColor('white'),
                    cm.cornerRadius('full'),
                    cm.when({ on: 'hover' }).shadow('lg'),
                    cm.transition('all'),
                  )}
                  style={{ background: heroGradient }}
                >
                  {t('common.getStarted', {}, { defaultValue: 'Get started' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Decorative orbs */}
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.inset(0),
          cm.zIndex(-10),
          cm.overflow('hidden'),
          cm.pointerEvents('none'),
        )}
        aria-hidden="true"
      >
        <div
          className={cm.cn(
            cm.w({ percent: 40 }),
            cm.h({ percent: 40 }),
            cm.cornerRadius('full'),
            cm.position('absolute'),
            cm.offset('top', { percent: -10 }),
            cm.offset('right', { percent: -10 }),
            cm.bgColor('primary', 15),
            cm.blur({ px: 120 }),
          )}
        />
        <div
          className={cm.cn(
            cm.w({ percent: 40 }),
            cm.h({ percent: 40 }),
            cm.cornerRadius('full'),
            cm.position('absolute'),
            cm.offset('bottom', { percent: -10 }),
            cm.offset('left', { percent: -10 }),
            cm.bgColor('secondary', 15),
            cm.blur({ px: 120 }),
          )}
        />
      </div>

      {/* Hero */}
      <main
        className={cm.cn(
          cm.maxW('7xl'),
          cm.mxAuto,
          cm.sp('px', 6),
          cm.sp('pt', 32),
          cm.sp('pb', 20),
        )}
      >
        <div
          className={cm.cn(
            cm.grid({ gap: 'lg' }),
            cm.gridColumns(1),
            cm.when({ from: 'lg' }).gridColumns(2),
            cm.when({ from: 'lg' }).gap(16),
            cm.alignItems('center'),
          )}
        >
          <div>
            <span
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.display('inline-flex'),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.cornerRadius('full'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.sp('mb', 6),
                cm.bgColor('primary-container'),
                cm.textColor('on-primary-container'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xs'))}>pets</span>
              {t('landing.hero.eyebrow', {}, { defaultValue: 'Loved by 24,000+ pet households' })}
            </span>
            {/* Design splits the headline across the comma: lead in navy,
                tail in primary. Comma-safe split works for every locale that
                translates the sentence with its own comma; locales without a
                comma render single-color (never doubled). */}
            <h1
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('5xl'),
                cm.when({ from: 'md' }).textSize('6xl'),
                cm.when({ from: 'lg' }).textSize('7xl'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 1.1 }),
                cm.textColor({ var: '--color-brand-navy' }),
                cm.fontFamily('headline'),
                cm.fontWeight('extrabold'),
              )}
            >
              {(() => {
                const raw = t(
                  'landing.hero.title',
                  {},
                  { defaultValue: 'Every pet, perfectly cared for.' },
                )
                const at = raw.search(/[,،、，]/)
                if (at < 0) return raw
                return (
                  <>
                    {raw.slice(0, at + 1)}{' '}
                    <span className={cm.textColor('primary')}>{raw.slice(at + 1).trim()}</span>
                  </>
                )
              })()}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.sp('mt', 6),
                cm.maxW('lg'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'landing.hero.subtitle',
                {},
                {
                  defaultValue:
                    'Profiles, vet records, refill reminders, and vetted sitters — all in one warm, calm place. Built for the household that never wants to miss a wag, purr, or chirp.',
                },
              )}
            </p>

            {/* Hero CTAs */}
            <div className={cm.cn(cm.flex({ wrap: 'wrap', gap: 'md' }), cm.sp('mt', 8))}>
              <Link
                to="/signup"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.textSize('base'),
                  cm.fontWeight('bold'),
                  cm.textColor('white'),
                  cm.cornerRadius('full'),
                  cm.when({ on: 'hover' }).shadow('xl'),
                  '',
                  cm.when({ on: 'hover' }).scale({ ratio: 0.98 }),
                  cm.transition('all'),
                )}
                style={{ background: heroGradient }}
              >
                {t('landing.hero.primaryCta', {}, { defaultValue: 'Add your pets' })}
              </Link>
              <Link
                to="/login"
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.textSize('base'),
                  cm.fontWeight('semibold'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.bgColor('surface'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).borderColor('secondary-dark'),
                  cm.when({ on: 'hover' }).textColor('secondary-dark'),
                  cm.cornerRadius('full'),
                  cm.transition('all'),
                )}
              >
                <span className={cm.cn('material-symbols-outlined')}>login</span>
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
            </div>

            {/* Social proof */}
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'md' }),
                cm.sp('mt', 8),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <span className={cm.cn(cm.display('flex'), cm.spaceBetween(-2, 'horizontal'))}>
                {TRUSTED_BY.map((p) => (
                  <span
                    key={p.initials}
                    className={cm.cn(
                      cm.w(8),
                      cm.h(8),
                      cm.cornerRadius('full'),
                      cm.borderWidth(2),
                      cm.borderColor('surface'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.textSize({ px: 11 }),
                      cm.fontWeight('bold'),
                      cm.textColor('white'),
                    )}
                    style={{ backgroundColor: p.color }}
                    aria-hidden="true"
                  >
                    {p.initials}
                  </span>
                ))}
              </span>
              <span className={cm.fontWeight('medium')}>
                {t(
                  'landing.hero.trustedBy',
                  { count: '24,000' },
                  { defaultValue: 'Trusted by {{count}}+ pet households' },
                )}
              </span>
            </div>
          </div>

          {/* Sample auth'd hero card */}
          <div className={cm.cn(cm.position('relative'))}>
            <PetSnapshotHero
              ownerName={t('landing.hero.sampleName', {}, { defaultValue: 'Jordan' })}
              pets={SAMPLE_PETS}
              petsCount={5}
              upcomingCount={2}
              alertsCount={1}
              nextAppointmentLabel={t(
                'landing.hero.sampleNext',
                {},
                { defaultValue: 'Today, 3:00 PM · Dr. Riley' },
              )}
            />
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('top', -4),
                cm.offset('right', -4),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.cornerRadius('full'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white'),
                cm.shadow('lg'),
              )}
              style={{ background: heroGradient }}
            >
              {t('landing.hero.previewLabel', {}, { defaultValue: 'Live preview' })}
            </div>
          </div>
        </div>

        {/* Trust row — partnered veterinary networks, per design */}
        <section
          aria-label={t(
            'landing.networks.heading',
            {},
            { defaultValue: 'Partnered with top veterinary networks' },
          )}
          className={cm.cn(
            cm.sp('mt', 10),
            cm.sp('py', 10),
            cm.borderWidth(undefined, 'y'),
            cm.borderColor('outline-variant'),
            cm.bgColor('surface', 50),
          )}
        >
          <p
            className={cm.cn(
              cm.textCenter,
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.sp('mb', 6),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'landing.networks.heading',
              {},
              { defaultValue: 'Partnered with top veterinary networks' },
            )}
          </p>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center', gap: 'lg', wrap: 'wrap' }),
              cm.opacity(60),
              cm.grayscale(),
            )}
          >
            {VET_NETWORKS.map((n) => (
              <div
                key={n.labelKey}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.fontFamily('headline'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))} aria-hidden="true">
                  {n.icon}
                </span>
                <span className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}>
                  {t(n.labelKey, {}, { defaultValue: n.defaultLabel })}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* §14.2 Feature quad */}
        <section id="features" className={cm.cn(cm.sp('mt', 16), cm.sp('py', 12))}>
          <div className={cm.cn(cm.maxW('2xl'), cm.mxAuto, cm.textCenter, cm.sp('mb', 12))}>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary-dark'),
                cm.when({ dark: true }).textColor('primary'),
                cm.sp('mb', 3),
              )}
            >
              {t('landing.features.eyebrow', {}, { defaultValue: 'What\u2019s inside' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.fontWeight('bold'),
                cm.sp('mb', 4),
                cm.letterSpacing('tight'),
              )}
            >
              {t(
                'landing.features.heading',
                {},
                { defaultValue: 'Built for every pet, every household.' },
              )}
            </h2>
            <p className={cm.cn(cm.textSize('base'), cm.textColor('on-surface-variant'))}>
              {t(
                'landing.features.subheading',
                {},
                {
                  defaultValue:
                    'A calm, organized hub for the messiest, fluffiest part of your life.',
                },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.grid({ gap: 'md' }),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(4),
            )}
          >
            {FEATURES.map((f) => (
              <article
                key={f.titleKey}
                className={cm.cn(
                  cm.sp('p', 8),
                  cm.bgColor('surface'),
                  cm.cornerRadius('2xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 10),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).shadow('md'),
                  cm.transition('shadow'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(12),
                    cm.h(12),
                    cm.sp('mb', 6),
                    cm.cornerRadius('xl'),
                    cm.textColor('primary'),
                    cm.bgColor('primary-container'),
                  )}
                  aria-hidden="true"
                >
                  <span
                    className={cm.cn('material-symbols-outlined')}
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    {f.icon}
                  </span>
                </div>
                <h3 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.sp('mb', 2))}>
                  {t(f.titleKey, {}, { defaultValue: f.titleDefault })}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(f.bodyKey, {}, { defaultValue: f.bodyDefault })}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Sitters band */}
        <section id="sitters" className={cm.cn(cm.sp('mt', 16), cm.sp('py', 12))}>
          <div
            className={cm.cn(
              cm.grid({ gap: 'lg' }),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(2),
              cm.alignItems('center'),
            )}
          >
            <div>
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary-dark'),
                  cm.when({ dark: true }).textColor('primary'),
                  cm.sp('mb', 3),
                )}
              >
                {t('landing.sitters.eyebrow', {}, { defaultValue: 'Sitters & walkers' })}
              </p>
              <h2
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.fontWeight('bold'),
                  cm.sp('mb', 4),
                  cm.letterSpacing('tight'),
                )}
              >
                {t(
                  'landing.sitters.heading',
                  {},
                  { defaultValue: 'Local, vetted, and ready when you need them.' },
                )}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('base'),
                  cm.sp('mb', 6),
                  cm.textColor('on-surface-variant'),
                  cm.maxW('md'),
                )}
              >
                {t(
                  'landing.sitters.body',
                  {},
                  {
                    defaultValue:
                      'Browse a curated marketplace of background-checked sitters and walkers. Real reviews, real availability, real time check-ins from the moment they pick up the leash.',
                  },
                )}
              </p>
              <Link
                to="/signup"
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.display('inline-flex'),
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textColor('primary-dark'),
                  cm.when({ dark: true }).textColor('primary'),
                  cm.cornerRadius('full'),
                  cm.borderWidth(),
                  cm.borderColor('primary', undefined, 40),
                  cm.when({ on: 'hover' }).bgColor('primary-container'),
                  cm.transition('all'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
                  volunteer_activism
                </span>
                {t('landing.sitters.cta', {}, { defaultValue: 'Browse sitters' })}
              </Link>
            </div>
            <div
              className={cm.cn(
                cm.sp('p', 10),
                cm.cornerRadius({ rem: 2 }),
                cm.textColor('white'),
                cm.position('relative'),
                cm.overflow('hidden'),
                cm.shadow('2xl'),
              )}
              style={{
                background:
                  'linear-gradient(135deg, var(--mol-color-primary-dark) 0%, var(--color-pet-healthy) 100%)',
                minHeight: '320px',
              }}
            >
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('right', -16),
                  cm.offset('bottom', -16),
                  cm.w(64),
                  cm.h(64),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface', 10),
                  cm.blur('3xl'),
                )}
                aria-hidden="true"
              />
              <p
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('white', 70),
                  cm.sp('mb', 3),
                )}
              >
                {t('landing.sitters.statsEyebrow', {}, { defaultValue: 'Trust by the numbers' })}
              </p>
              <div
                className={cm.cn(
                  cm.grid({ gap: 'lg' }),
                  cm.gridColumns(2),
                  cm.position('relative'),
                  cm.zIndex(10),
                )}
              >
                {[
                  { stat: '4.9', label: 'Average rating', icon: 'star' },
                  { stat: '15k', label: 'Happy walks', icon: 'directions_walk' },
                  { stat: '100%', label: 'Background checks', icon: 'shield_person' },
                  { stat: '24/7', label: 'Support', icon: 'support_agent' },
                ].map((s) => (
                  <div key={s.label}>
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'xs' }),
                        cm.sp('mb', 1),
                        cm.textColor('white', 70),
                      )}
                    >
                      <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>{s.icon}</span>
                      <span
                        className={cm.cn(
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('bold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                        )}
                      >
                        {t(
                          `landing.sitters.stat.${s.label.replace(/\s+/g, '')}.label`,
                          {},
                          { defaultValue: s.label },
                        )}
                      </span>
                    </span>
                    <p
                      className={cm.cn(
                        cm.textSize('4xl'),
                        cm.fontWeight('extrabold'),
                        cm.tabularNumbers,
                        cm.letterSpacing('tight'),
                      )}
                    >
                      {s.stat}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Trust band */}
        <section
          id="trust"
          className={cm.cn(
            cm.sp('mt', 16),
            cm.sp('p', 12),
            cm.cornerRadius({ rem: 2 }),
            cm.textColor('white'),
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
          style={{ backgroundColor: 'var(--color-brand-navy)' }}
        >
          <div
            className={cm.cn(cm.position('absolute'), cm.inset(0))}
            style={{
              backgroundImage:
                'radial-gradient(circle at 20% 30%, color-mix(in srgb, var(--mol-color-primary) 55%, transparent) 0%, transparent 35%),' +
                'radial-gradient(circle at 80% 60%, color-mix(in srgb, var(--mol-color-secondary) 30%, transparent) 0%, transparent 30%),' +
                'linear-gradient(135deg, var(--color-brand-navy) 0%, var(--mol-color-primary-dark) 100%)',
            }}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.zIndex(10),
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.gap(8),
            )}
          >
            {[
              {
                icon: 'shield_person',
                label: 'Background checked',
                body: 'Every sitter verified with ID + reference checks before they ever touch a leash.',
              },
              {
                icon: 'verified_user',
                label: 'Insured visits',
                body: 'Every booking covered by liability insurance — zero out-of-pocket worry for you.',
              },
              {
                icon: 'lock',
                label: 'Privacy-first',
                body: 'Pet records encrypted at rest. Share targeted slices with vets and sitters, revoke anytime.',
              },
            ].map((s) => (
              <div key={s.label}>
                <div
                  className={cm.cn(
                    cm.w(10),
                    cm.h(10),
                    cm.roundedFull,
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.sp('mb', 3),
                    cm.bgColor('surface', 10),
                    cm.backdropBlur('md'),
                  )}
                  aria-hidden="true"
                >
                  <span
                    className={cm.cn('material-symbols-outlined')}
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    {s.icon}
                  </span>
                </div>
                <p
                  className={cm.cn(
                    cm.textSize({ px: 11 }),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('cyan-300', 90),
                  )}
                >
                  {t(
                    `landing.trust.${s.label.replace(/\W+/g, '')}.label`,
                    {},
                    { defaultValue: s.label },
                  )}
                </p>
                <p
                  className={cm.cn(cm.textSize('base'), cm.fontWeight('semibold'), cm.sp('mt', 1))}
                >
                  {t(
                    `landing.trust.${s.label.replace(/\W+/g, '')}.body`,
                    {},
                    { defaultValue: s.body },
                  )}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Testimonials */}
        <section
          aria-labelledby="testimonials-heading"
          className={cm.cn(cm.sp('mt', 16), cm.sp('py', 12))}
        >
          <h2
            id="testimonials-heading"
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('bold'),
              cm.textCenter,
              cm.sp('mb', 12),
              cm.textColor({ var: '--color-brand-navy' }),
              cm.when({ dark: true }).textColor('on-surface'),
              cm.fontFamily('headline'),
            )}
          >
            {t(
              'landing.testimonials.heading',
              {},
              { defaultValue: 'Loved by pets, trusted by owners.' },
            )}
          </h2>
          <div
            className={cm.cn(
              cm.grid({ gap: 'lg' }),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(2),
              cm.maxW('5xl'),
              cm.sp('mx', 'auto'),
            )}
          >
            {TESTIMONIALS.map((item) => (
              <figure
                key={item.key}
                className={cm.cn(
                  cm.sp('p', 8),
                  cm.position('relative'),
                  cm.bgColor('surface'),
                  cm.cornerRadius('2xl'),
                  cm.shadow('sm'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 10),
                )}
              >
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.position('absolute'),
                    cm.offset('top', 6),
                    cm.offset('right', 8),
                    cm.textSize('6xl'),
                    cm.textColor('surface-container-highest'),
                    cm.opacity(50),
                  )}
                  aria-hidden="true"
                >
                  format_quote
                </span>
                <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.sp('mb', 6))}>
                  <span
                    className={cm.cn(
                      cm.w(14),
                      cm.h(14),
                      cm.roundedFull,
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.textSize('base'),
                      cm.fontWeight('bold'),
                      cm.textColor('white'),
                    )}
                    style={{ backgroundColor: item.color }}
                    aria-hidden="true"
                  >
                    {item.initials}
                  </span>
                  <div>
                    <figcaption
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.textColor({ var: '--color-brand-navy' }),
                        cm.when({ dark: true }).textColor('on-surface'),
                        cm.fontFamily('headline'),
                      )}
                    >
                      {t(item.nameKey, {}, { defaultValue: item.defaultName })}
                    </figcaption>
                    <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                      {t(item.roleKey, {}, { defaultValue: item.defaultRole })}
                    </p>
                  </div>
                </div>
                <blockquote
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.position('relative'),
                    cm.zIndex(10),
                    cm.italic,
                    cm.textColor('on-surface'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(item.quoteKey, {}, { defaultValue: item.defaultQuote })}
                </blockquote>
              </figure>
            ))}
          </div>
        </section>

        {/* CTA band — solid emerald, per design */}
        <section
          className={cm.cn(
            cm.sp('mt', 16),
            cm.sp('py', 20),
            cm.sp('px', 6),
            cm.bgColor({ var: '--mol-color-secondary-dark' }),
          )}
        >
          <div className={cm.cn(cm.maxW('4xl'), cm.mxAuto, cm.textCenter)}>
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('bold'),
                cm.textColor('white'),
                cm.sp('mb', 8),
                cm.fontFamily('headline'),
              )}
            >
              {t('landing.cta.heading', {}, { defaultValue: 'Ready to nuzzle your pets closer?' })}
            </h2>
            <Link
              to="/signup"
              data-mol-id="landing-cta-signup"
              className={cm.cn(
                cm.display('inline-block'),
                cm.bgColor('surface'),
                cm.textColor({ var: '--color-secondary-ink' }),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.fontFamily('headline'),
                cm.fontWeight('bold'),
                cm.textSize('lg'),
                cm.sp('px', 10),
                cm.sp('py', 4),
                cm.cornerRadius('full'),
                cm.shadow('lg'),
                cm.transition('colors'),
              )}
            >
              {t('landing.cta.button', {}, { defaultValue: 'Sign up' })}
            </Link>
          </div>
        </section>

        {/* Marketing footer */}
        <footer
          className={cm.cn(
            cm.sp('mt', 16),
            cm.sp('py', 12),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 20),
          )}
        >
          <div className={cm.cn(cm.flex({ direction: 'col', align: 'center', gap: 'md' }))}>
            <Link
              to="/"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.textSize('lg'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
              )}
            >
              <BrandWordmark as="span" size="sm" footer />
            </Link>
            <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {t('landing.footer.tagline', {}, { defaultValue: APP_TAGLINE })}
            </p>
            <nav
              aria-label={t('landing.footer.navLabel', {}, { defaultValue: 'Footer navigation' })}
              className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.textSize('xs'))}
            >
              <Link
                to="/about"
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('nav.about', {}, { defaultValue: 'About' })}
              </Link>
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
            <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {t(
                'landing.footer.copyright',
                { year: new Date().getFullYear(), appName: APP_NAME },
                { defaultValue: '© {{year}} {{appName}} Pet Care. All rights reserved.' },
              )}
            </p>
          </div>
        </footer>
      </main>
    </div>
  )
}
