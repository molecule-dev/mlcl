import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { EventCard, type EventSummary } from '../components/EventCard.js'

const FEATURES = [
  {
    key: 'discover',
    defaultTitle: 'Discover the night',
    defaultBody:
      'Hand-picked concerts, festivals, and conferences updated by curators in your city.',
    icon: 'explore',
    get tint() {
      return getClassMap().textColor('primary')
    },
  },
  {
    key: 'instant',
    defaultTitle: 'Instant QR tickets',
    defaultBody:
      'Tap, scan, and you’re in. Apple/Google Wallet, transfer to friends, and printable PDFs.',
    icon: 'qr_code_2',
    get tint() {
      return getClassMap().textColor('tertiary')
    },
  },
  {
    key: 'safe',
    defaultTitle: 'Buyer protection',
    defaultBody:
      'Every purchase is escrowed. If the event is cancelled, refunds happen automatically.',
    icon: 'verified_user',
    get tint() {
      return getClassMap().textColor('success')
    },
  },
  {
    key: 'host',
    defaultTitle: 'Host your own event',
    defaultBody:
      'Set tier pricing, accept payments, run check-in — all from your phone in 60 seconds.',
    icon: 'celebration',
    get tint() {
      return getClassMap().textColor('secondary')
    },
  },
] as const

interface EventRow {
  id: string
  title: string
  category: string
  start_date: string
  start_time?: string | null
  venue?: string | null
  city?: string | null
  min_price?: number | null
  status?: string | null
  tickets_total?: number | null
  tickets_sold?: number | null
}

function rowToSummary(row: EventRow): EventSummary {
  const isFree = (row.min_price ?? 0) === 0
  const sold = Number(row.tickets_sold ?? 0)
  const total = Number(row.tickets_total ?? 0)
  const isSoldOut = total > 0 && sold >= total
  return {
    id: row.id,
    title: row.title,
    category: row.category ?? 'Event',
    start_date: row.start_date,
    start_time: row.start_time ?? undefined,
    venue_name: row.venue ?? '',
    city: row.city ?? '',
    min_price: isFree ? undefined : Math.round(Number(row.min_price ?? 0) * 100),
    is_free: isFree,
    is_sold_out: isSoldOut || undefined,
  }
}

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const isAuthenticated = useIsAuthenticated()
  const [previews, setPreviews] = useState<EventSummary[] | null>(null)

  useEffect(() => {
    let cancelled = false
    http
      .get('/api/events?limit=4')
      .then((res) => {
        if (cancelled) return
        const rows = (res.data as EventRow[]) ?? []
        setPreviews(rows.map(rowToSummary))
      })
      .catch(() => {
        if (!cancelled) setPreviews([])
      })
    return () => {
      cancelled = true
    }
  }, [http])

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
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tighter'),
            )}
          >
            <BrandWordmark as="span" />
          </Link>
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            <Link
              to="/events"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('inline'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
              )}
            >
              {t('nav.discover', {}, { defaultValue: 'Discover' })}
            </Link>
            <Link
              to="/events/new"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('inline'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
              )}
            >
              {t('landing.nav.host', {}, { defaultValue: 'Host an event' })}
            </Link>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                data-mol-id="nav-dashboard"
                className={cm.cn(
                  cm.sp('px', 6),
                  cm.sp('py', 2),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('xl'),
                  cm.textColor('white'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                )}
                style={{ background: 'var(--color-primary)' }}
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
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  data-mol-id="nav-signup"
                  className={cm.cn(
                    cm.sp('px', 6),
                    cm.sp('py', 2),
                    cm.fontWeight('semibold'),
                    cm.cornerRadius('xl'),
                    cm.textColor('white'),
                    cm.shadow('sm'),
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.transition('opacity'),
                  )}
                  style={{ background: 'var(--color-primary)' }}
                >
                  {t('common.getStarted', {}, { defaultValue: 'Get started' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        {/* Hero — full-bleed violet→indigo gradient banner, centered */}
        <section
          className={cm.cn(cm.position('relative'), cm.overflow('hidden'))}
          style={{
            background:
              'linear-gradient(135deg, var(--color-primary) 0%, var(--color-secondary) 100%)',
          }}
        >
          {/* soft light blooms standing in for the design's crowd-photo overlay */}
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.mixBlend('overlay'),
              cm.opacity(30),
              cm.pointerEvents('none'),
            )}
            aria-hidden="true"
            style={{
              background:
                'radial-gradient(circle at 20% 30%, rgba(255,255,255,0.7) 0%, transparent 40%), radial-gradient(circle at 80% 70%, rgba(255,255,255,0.4) 0%, transparent 45%)',
            }}
          />
          <div
            className={cm.cn(
              cm.maxW('4xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.sp('pt', 20),
              cm.sp('pb', 24),
              cm.when({ from: 'md' }).sp('pt', 28),
              cm.when({ from: 'md' }).sp('pb', 32),
              cm.position('relative'),
              cm.textAlign('center'),
            )}
          >
            <div
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.cornerRadius('full'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.sp('mb', 6),
              )}
              style={{ background: 'rgba(255,255,255,0.14)', color: 'white' }}
            >
              <span
                className={cm.cn(cm.w(2), cm.h(2), cm.cornerRadius('full'), cm.animation('pulse'))}
                style={{ background: 'var(--color-accent)' }}
                aria-hidden="true"
              />
              {t('landing.eyebrow', {}, { defaultValue: 'Tickets that travel with you' })}
            </div>
            <h1
              className={cm.cn(
                cm.sp('mb', 6),
                cm.textSize('5xl'),
                cm.when({ from: 'md' }).textSize('7xl'),
                cm.fontWeight('black'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 1.02 }),
                cm.textColor('white'),
              )}
            >
              {t('landing.heroTitle', {}, { defaultValue: 'Every moment,' })}{' '}
              {t('landing.heroTitleAccent', {}, { defaultValue: 'front row.' })}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.when({ from: 'md' }).textSize('xl'),
                cm.textColor('white', 85),
                cm.fontWeight('medium'),
                cm.maxW('2xl'),
                cm.sp('mx', 'auto'),
                cm.lineHeight('relaxed'),
                cm.sp('mb', 10),
              )}
            >
              {t(
                'landing.heroSubtitle',
                {},
                {
                  defaultValue:
                    'Concerts, festivals, conferences — discover what’s on near you, lock in tickets in two taps, and walk in with a single QR pass.',
                },
              )}
            </p>
            <div
              className={cm.flex({ align: 'center', justify: 'center', gap: 'md', wrap: 'wrap' })}
            >
              <Link
                to="/signup"
                data-mol-id="hero-signup"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('xl'),
                  cm.textColor('on-surface'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.shadow('lg'),
                  cm.when({ on: 'hover' }).opacity(95),
                  cm.transition('opacity'),
                )}
                style={{ background: 'var(--color-surface)' }}
              >
                {t('common.getStarted', {}, { defaultValue: 'Get started' })}
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
              <Link
                to="/events"
                data-mol-id="hero-browse"
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('xl'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.textColor('white'),
                  cm.transition('colors'),
                )}
                style={{ background: 'rgba(255,255,255,0.12)' }}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  explore
                </span>
                {t('landing.browseCta', {}, { defaultValue: 'Browse events' })}
              </Link>
            </div>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'lg' }),
                cm.sp('mt', 10),
                cm.sp('pt', 6),
                cm.flexWrap('wrap'),
              )}
            >
              {[
                { key: 'statQr', big: 'QR', small: 'One-tap entry' },
                { key: 'statSetup', big: '$0', small: 'To list your event' },
                { key: 'statPayout', big: '24h', small: 'Avg payout time' },
              ].map((s, i) => (
                <div
                  key={s.key}
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'lg' }),
                    i > 0 &&
                      cm.cn(
                        cm.sp('pl', 6),
                        cm.borderWidth(undefined, 'left'),
                        cm.borderColor('white', undefined, 25),
                      ),
                  )}
                >
                  <div>
                    <p
                      className={cm.cn(
                        cm.textSize('2xl'),
                        cm.fontWeight('extrabold'),
                        cm.tabularNumbers,
                        cm.letterSpacing('tight'),
                        cm.textColor('white'),
                      )}
                    >
                      {s.big}
                    </p>
                    <p className={cm.cn(cm.textSize('xs'), cm.textColor('white', 70))}>
                      {t(`landing.${s.key}`, {}, { defaultValue: s.small })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Floating search bar — overlaps the hero edge */}
        <div
          className={cm.cn(
            cm.maxW('5xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.position('relative'),
            cm.zIndex(20),
          )}
          style={{ marginTop: '-28px' }}
        >
          <div
            className={cm.cn(
              cm.bgColor('surface'),
              cm.cornerRadius('xl'),
              cm.shadow('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.when({ from: 'md' }).flexDirection('row'),
              cm.alignItems('center'),
              cm.sp('p', 2),
              cm.gap(2),
            )}
          >
            {[
              { key: 'what', label: 'What?', hint: 'Search events, artists' },
              { key: 'where', label: 'Where?', hint: 'Any location' },
              { key: 'when', label: 'When?', hint: 'Any date' },
              { key: 'guests', label: 'Guests', hint: '2 people' },
            ].map((f, i) => (
              <div key={f.key} className={cm.cn(cm.flex({ align: 'center' }), cm.w('full'))}>
                {i > 0 ? (
                  <div
                    className={cm.cn(
                      cm.display('hidden'),
                      cm.when({ from: 'md' }).display('block'),
                      cm.w('px'),
                      cm.h(8),
                      cm.bgColor('outline-variant'),
                      cm.sp('mx', 2),
                    )}
                  />
                ) : null}
                <div
                  className={cm.cn(
                    cm.flex({ direction: 'col', justify: 'center' }),
                    cm.flexFactor(1),
                    cm.w('full'),
                    cm.sp('px', 4),
                    cm.sp('py', 1.5),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    cm.cornerRadius('lg'),
                    cm.transition('colors'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wide'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t(`landing.search.${f.key}.label`, {}, { defaultValue: f.label })}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.textTruncate,
                    )}
                  >
                    {t(`landing.search.${f.key}.hint`, {}, { defaultValue: f.hint })}
                  </span>
                </div>
              </div>
            ))}
            <Link
              to="/events"
              data-mol-id="hero-search"
              className={cm.cn(
                cm.sp('px', 6),
                cm.sp('py', 3),
                cm.cornerRadius('xl'),
                cm.fontWeight('bold'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.gap(2),
                cm.textColor('white'),
                cm.shadow('md'),
                cm.transition('opacity'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.w('full'),
                cm.when({ from: 'md' }).w('auto'),
              )}
              style={{ background: 'var(--color-accent)' }}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                search
              </span>
              <span
                className={cm.cn(cm.display('hidden'), cm.when({ from: 'lg' }).display('inline'))}
              >
                {t('landing.search.cta', {}, { defaultValue: 'Search events' })}
              </span>
            </Link>
          </div>
        </div>

        {/* Category pills */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('pt', 14))}>
          <div className={cm.cn(cm.flex({ wrap: 'wrap', justify: 'center', gap: 'sm' }))}>
            {[
              { icon: 'music_note', key: 'music', label: 'Music', active: true },
              { icon: 'sports_basketball', key: 'sports', label: 'Sports', active: false },
              { icon: 'festival', key: 'festivals', label: 'Festivals', active: false },
              { icon: 'theater_comedy', key: 'theater', label: 'Theater', active: false },
              { icon: 'campaign', key: 'conferences', label: 'Conferences', active: false },
              { icon: 'mic', key: 'comedy', label: 'Comedy', active: false },
            ].map((c) => (
              <Link
                key={c.key}
                to="/events"
                data-mol-id={`category-${c.key}`}
                className={cm.cn(
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.cornerRadius('full'),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.transition('colors'),
                  c.active
                    ? cm.cn(cm.textColor('white'), cm.shadow('sm'))
                    : cm.cn(
                        cm.bgColor('surface-container-low'),
                        cm.textColor('on-surface'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant', undefined, 60),
                        cm.when({ on: 'hover' }).textColor('primary'),
                        cm.when({ on: 'hover' }).borderColor('primary'),
                      ),
                )}
                style={c.active ? { background: 'var(--color-primary)' } : undefined}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))} aria-hidden="true">
                  {c.icon}
                </span>
                {t(`landing.category.${c.key}`, {}, { defaultValue: c.label })}
              </Link>
            ))}
          </div>
        </section>

        {/* Tonight near you — live previews from the API */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 16))}>
          <div
            className={cm.cn(
              cm.flex({ align: 'end', justify: 'between' }),
              cm.sp('mb', 8),
              cm.flexWrap('wrap'),
              cm.gap(4),
            )}
          >
            <div>
              <h2
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('black'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('landing.onSaleHeading', {}, { defaultValue: 'Tonight near you' })}
              </h2>
              <p className={cm.cn(cm.textMuted, cm.fontWeight('medium'), cm.sp('mt', 2))}>
                {t('landing.onSaleSub', {}, { defaultValue: 'Last minute tickets available now' })}
              </p>
            </div>
            <Link
              to="/events"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textColor('primary'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('landing.viewAll', {}, { defaultValue: 'See all' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
          {previews && previews.length > 0 ? (
            <div
              className={cm.cn(
                cm.grid({ gap: 'lg' }),
                cm.gridColumns(1),
                cm.when({ from: 'sm' }).gridColumns(2),
                cm.when({ from: 'lg' }).gridColumns(3),
              )}
            >
              {previews.slice(0, 3).map((evt) => (
                <EventCard key={evt.id} event={evt} />
              ))}
            </div>
          ) : (
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.w('full'),
                cm.maxW('lg'),
                cm.sp('p', 10),
                cm.cornerRadius({ rem: 2 }),
                cm.textColor('white'),
                cm.textAlign('center'),
                cm.shadow('2xl'),
                cm.shadowColor('primary', 30),
                cm.sp('mx', 'auto'),
              )}
              style={{
                background: 'linear-gradient(135deg, var(--color-primary), var(--color-secondary))',
              }}
              data-mol-id="hero-empty"
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.display('block'), cm.sp('mx', 'auto'))}
                style={{ fontSize: '6rem', fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                celebration
              </span>
              <h3
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.sp('mt', 3),
                )}
              >
                {t('landing.heroEmptyHeading', {}, { defaultValue: 'Be the first to host' })}
              </h3>
              <p className={cm.cn(cm.opacity(80), cm.sp('mt', 2), cm.lineHeight('relaxed'))}>
                {t(
                  'landing.heroEmptyBody',
                  {},
                  {
                    defaultValue:
                      'No events are on sale yet. Sell your first ticket in 60 seconds — free to start.',
                  },
                )}
              </p>
              <Link
                to="/events/new"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.sp('mt', 6),
                  cm.cornerRadius('full'),
                  cm.fontWeight('bold'),
                )}
                style={{ background: 'var(--color-accent)', color: 'white' }}
              >
                {t('landing.heroEmptyCta', {}, { defaultValue: 'Host an event' })}
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            </div>
          )}
        </section>

        {/* Features */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 20))}>
          <div className={cm.cn(cm.textCenter, cm.sp('mb', 12))}>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
                cm.sp('mb', 3),
              )}
            >
              {t(
                'landing.featuresEyebrow',
                { app: APP_NAME },
                { defaultValue: 'Why hosts and fans love {{app}}' },
              )}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('landing.featuresHeading', {}, { defaultValue: APP_TAGLINE })}
            </h2>
          </div>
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
                  cm.sp('p', 6),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                  cm.when({ on: 'hover' }).shadow('2xl'),
                  cm.when({ on: 'hover' }).shadowColor('on-surface', 5),
                  cm.transition('all'),
                  'group',
                )}
              >
                <div
                  className={cm.cn(
                    cm.sp('p', 3),
                    cm.display('inline-flex'),
                    cm.bgColor('surface'),
                    cm.cornerRadius('xl'),
                    cm.shadow('sm'),
                    cm.when({ group: 'hover' }).scale(110),
                    cm.transition('transform'),
                    f.tint,
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))} aria-hidden="true">
                    {f.icon}
                  </span>
                </div>
                <h3
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.sp('mt', 5),
                    cm.sp('mb', 2),
                    cm.fontWeight('bold'),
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

        {/* Organizer CTA */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 16))}>
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.overflow('hidden'),
              cm.cornerRadius('3xl'),
              cm.shadow('2xl'),
              cm.textColor('white'),
            )}
            style={{
              background:
                'linear-gradient(135deg, var(--color-primary) 0%, var(--color-primary-mid) 50%, var(--color-secondary) 100%)',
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
                cm.bgColor('surface', 10),
                cm.blur('3xl'),
              )}
              aria-hidden="true"
            />
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('left', -12),
                cm.offset('top', 0),
                cm.w(48),
                cm.h(48),
                cm.cornerRadius('full'),
                cm.opacity(30),
                cm.blur('3xl'),
              )}
              style={{ background: 'var(--color-accent)' }}
              aria-hidden="true"
            />
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.sp('p', 10),
                cm.when({ from: 'md' }).sp('p', 16),
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(2),
                cm.gap(10),
                cm.alignItems('center'),
              )}
            >
              <div>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.sp('mb', 3),
                    cm.opacity(70),
                  )}
                >
                  {t('landing.organizerEyebrow', {}, { defaultValue: 'For organizers' })}
                </p>
                <h2
                  className={cm.cn(
                    cm.textSize('3xl'),
                    cm.when({ from: 'md' }).textSize('4xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.sp('mb', 4),
                  )}
                >
                  {t(
                    'landing.organizerHeading',
                    {},
                    { defaultValue: 'Sell your first ticket in 60 seconds.' },
                  )}
                </h2>
                <p
                  className={cm.cn(
                    cm.textSize('base'),
                    cm.textColor('white', 80),
                    cm.maxW('md'),
                    cm.lineHeight('relaxed'),
                    cm.sp('mb', 6),
                  )}
                >
                  {t(
                    'landing.organizerBody',
                    {},
                    {
                      defaultValue:
                        'Multi-tier pricing, instant payouts, attendee check-in from your phone. Free to start, fees only when you sell.',
                    },
                  )}
                </p>
                <Link
                  to="/events/new"
                  data-mol-id="organizer-cta"
                  className={cm.cn(
                    cm.sp('px', 8),
                    cm.sp('py', 4),
                    cm.cornerRadius('full'),
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.fontWeight('bold'),
                    cm.transition('transform'),
                    cm.when({ on: 'hover' }).translateY(-0.5),
                  )}
                  style={{ background: 'var(--color-accent)', color: 'white' }}
                >
                  {t('landing.organizerCta', {}, { defaultValue: 'Host an event' })}
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                    arrow_forward
                  </span>
                </Link>
              </div>
              <div className={cm.cn(cm.grid({ gap: 'md' }), cm.gridColumns(2))}>
                <div
                  className={cm.cn(
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface', 10),
                    cm.backdropBlur('sm'),
                    cm.sp('p', 5),
                  )}
                >
                  <p
                    className={cm.cn(
                      cm.textSize('3xl'),
                      cm.fontWeight('extrabold'),
                      cm.tabularNumbers,
                      cm.letterSpacing('tight'),
                    )}
                  >
                    $0
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.opacity(70),
                      cm.sp('mt', 1),
                    )}
                  >
                    {t('landing.organizerStatStart', {}, { defaultValue: 'Free to start' })}
                  </p>
                </div>
                <div
                  className={cm.cn(
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface', 10),
                    cm.backdropBlur('sm'),
                    cm.sp('p', 5),
                  )}
                >
                  <p
                    className={cm.cn(
                      cm.textSize('3xl'),
                      cm.fontWeight('extrabold'),
                      cm.tabularNumbers,
                      cm.letterSpacing('tight'),
                    )}
                  >
                    24h
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.opacity(70),
                      cm.sp('mt', 1),
                    )}
                  >
                    {t('landing.organizerStatPayout', {}, { defaultValue: 'Avg payout time' })}
                  </p>
                </div>
                <div
                  className={cm.cn(
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface', 10),
                    cm.backdropBlur('sm'),
                    cm.sp('p', 5),
                  )}
                >
                  <p
                    className={cm.cn(
                      cm.textSize('3xl'),
                      cm.fontWeight('extrabold'),
                      cm.tabularNumbers,
                      cm.letterSpacing('tight'),
                    )}
                  >
                    QR
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.opacity(70),
                      cm.sp('mt', 1),
                    )}
                  >
                    {t('landing.organizerStatQr', {}, { defaultValue: 'Built-in scanner' })}
                  </p>
                </div>
                <div
                  className={cm.cn(
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface', 10),
                    cm.backdropBlur('sm'),
                    cm.sp('p', 5),
                  )}
                >
                  <p
                    className={cm.cn(
                      cm.textSize('3xl'),
                      cm.fontWeight('extrabold'),
                      cm.tabularNumbers,
                      cm.letterSpacing('tight'),
                    )}
                  >
                    3 min
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.opacity(70),
                      cm.sp('mt', 1),
                    )}
                  >
                    {t('landing.organizerStatSetup', {}, { defaultValue: 'To set up an event' })}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer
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
            cm.sp('py', 10),
            cm.display('grid'),
            cm.gridColumns(2),
            cm.when({ from: 'md' }).gridColumns(4),
            cm.gap(8),
            cm.textSize('sm'),
          )}
        >
          <div className={cm.cn(cm.columnSpan(2), cm.when({ from: 'md' }).columnSpan(1))}>
            <div className={cm.sp('mb', 1)}>
              <BrandWordmark as="span" size="sm" footer />
            </div>
            <p
              className={cm.cn(
                cm.sp('mt', 3),
                cm.textColor('on-surface-variant'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'landing.footerTagline',
                {},
                {
                  defaultValue:
                    'The friendliest way to discover concerts, festivals, and conferences — and host your own when you’re ready.',
                },
              )}
            </p>
          </div>
          <div>
            <p className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'), cm.sp('mb', 3))}>
              {t('landing.footerAttendHeading', {}, { defaultValue: 'Attend' })}
            </p>
            <ul
              className={cm.cn(cm.spaceBetween(2, 'vertical'), cm.textColor('on-surface-variant'))}
            >
              <li>
                <Link to="/events">
                  {t('landing.footerBrowse', {}, { defaultValue: 'Browse events' })}
                </Link>
              </li>
              <li>
                <Link to="/my-tickets">
                  {t('landing.footerMyTickets', {}, { defaultValue: 'My tickets' })}
                </Link>
              </li>
              <li>
                <Link to="/notifications">
                  {t('nav.activity', {}, { defaultValue: 'Activity' })}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'), cm.sp('mb', 3))}>
              {t('landing.footerOrganizeHeading', {}, { defaultValue: 'Organize' })}
            </p>
            <ul
              className={cm.cn(cm.spaceBetween(2, 'vertical'), cm.textColor('on-surface-variant'))}
            >
              <li>
                <Link to="/events/new">
                  {t('landing.footerCreate', {}, { defaultValue: 'Host an event' })}
                </Link>
              </li>
              <li>
                <Link to="/dashboard">
                  {t('landing.footerDashboard', {}, { defaultValue: 'Organizer dashboard' })}
                </Link>
              </li>
              <li>
                <Link to="/settings">
                  {t('landing.footerSettings', {}, { defaultValue: 'Account settings' })}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'), cm.sp('mb', 3))}>
              {t('form.company', {}, { defaultValue: 'Company' })}
            </p>
            <ul
              className={cm.cn(cm.spaceBetween(2, 'vertical'), cm.textColor('on-surface-variant'))}
            >
              <li>
                <Link to="/about">{t('nav.about', {}, { defaultValue: 'About' })}</Link>
              </li>
              <li>
                <Link to="/terms">{t('nav.terms', {}, { defaultValue: 'Terms' })}</Link>
              </li>
              <li>
                <Link to="/privacy">{t('nav.privacy', {}, { defaultValue: 'Privacy' })}</Link>
              </li>
              <li>
                <Link to="/login">
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
              </li>
              <li>
                <Link to="/signup">
                  {t('auth.signup.createAccount', {}, { defaultValue: 'Create account' })}
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div
          className={cm.cn(
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 40),
            cm.sp('py', 6),
          )}
        >
          <p
            className={cm.cn(cm.textCenter, cm.textSize('sm'), cm.textColor('on-surface-variant'))}
          >
            {t(
              'common.copyrightAllRightsReserved',
              { year: new Date().getFullYear(), app: APP_NAME },
              { defaultValue: '© {{year}} {{app}}. All rights reserved.' },
            )}
          </p>
        </div>
      </footer>
    </div>
  )
}

export default Landing
