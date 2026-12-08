import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { HeroAuctionCard } from '../components/HeroAuctionCard.js'

interface LivePreview {
  id: string
  category: string
  title: string
  current_bid_cents: number
  bid_count: number
  ends_at: string
}

/** Explore-categories tiles (the Stitch landing's category grid). Counts are
 *  filled from the same live-auctions fetch as the Live-now strip, so the
 *  numbers are the real live floor, never marketing copy. */
const EXPLORE_CATEGORIES = [
  { key: 'art', defaultLabel: 'Fine Art', icon: 'palette', featured: true },
  { key: 'watches', defaultLabel: 'Timepieces', icon: 'watch', featured: false },
  { key: 'cars', defaultLabel: 'Classic Cars', icon: 'directions_car', featured: false },
  { key: 'jewelry', defaultLabel: 'Jewelry', icon: 'diamond', featured: false },
  { key: 'collectibles', defaultLabel: 'Collectibles', icon: 'category', featured: false },
] as const

/* Dark-to-dark token gradients only — white tile labels stay ≥4.5:1 on every
   stop (verified against theme.css: timer #1e1e1e, primary-dark #9a3412,
   accent-dark #147a56 all clear 4.5:1 under white). */
const CATEGORY_TILE_BG: Record<string, string> = {
  art: 'linear-gradient(150deg, var(--color-timer) 20%, var(--mol-color-primary-dark))',
  watches: 'linear-gradient(150deg, var(--mol-color-primary-dark), var(--color-timer))',
  cars: 'linear-gradient(150deg, var(--color-timer) 20%, var(--color-accent-dark))',
  jewelry: 'linear-gradient(150deg, var(--color-accent-dark), var(--color-timer))',
  collectibles: 'linear-gradient(150deg, var(--color-timer) 35%, var(--mol-color-primary-dark))',
}

const FEATURES = [
  {
    key: 'live',
    defaultTitle: 'Live, real-time bidding',
    defaultBody:
      'Watch the gavel fall second-by-second. Place bids that update for every collector at the same time.',
    icon: 'gavel',
    get tint() {
      return getClassMap().textColor('primary')
    },
  },
  {
    key: 'curated',
    defaultTitle: 'Curated, verified lots',
    defaultBody:
      'Every collectible, painting, and timepiece is appraised by experts before it ever reaches the floor.',
    icon: 'verified',
    get tint() {
      return getClassMap().textColor('secondary')
    },
  },
  {
    key: 'safe',
    defaultTitle: 'Buyer protection built-in',
    defaultBody:
      'Authenticated payments, escrowed funds, and damage-free shipping insurance on every won auction.',
    icon: 'shield_lock',
    get tint() {
      return getClassMap().textColor('info')
    },
  },
  {
    key: 'sellers',
    defaultTitle: 'Premium audience',
    defaultBody:
      'List in minutes and put your piece in front of 240,000 verified bidders worldwide.',
    icon: 'storefront',
    get tint() {
      return getClassMap().textColor('info')
    },
  },
] as const

function fmt(cents: number): string {
  return `$${(cents / 100).toLocaleString(undefined, { maximumFractionDigits: 0 })}`
}

/** Decorative demo lot shown in the hero when the API has no live lots yet
 *  (matches the Stitch design's featured-auction tile; never real data). */
const DEMO_HERO_LOT = {
  id: 'demo',
  title: '1969 Omega Speedmaster Pro',
  category: 'Vintage Watches',
  lot: 'Lot #492 · Vintage Watches',
  current_bid_cents: 245000,
  bid_count: 42,
}

function demoEndsAtIso(): string {
  return new Date(Date.now() + 83 * 60 * 1000 + 45 * 1000).toISOString()
}

function fmtCountdown(iso: string): string {
  const ms = Math.max(0, new Date(iso).getTime() - Date.now())
  const totalSeconds = Math.floor(ms / 1000)
  const hh = String(Math.floor(totalSeconds / 3600)).padStart(2, '0')
  const mm = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0')
  const ss = String(totalSeconds % 60).padStart(2, '0')
  return `${hh}:${mm}:${ss}`
}

export function Landing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const isAuthenticated = useIsAuthenticated()
  const [previews, setPreviews] = useState<LivePreview[] | null>(null)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>({})

  useEffect(() => {
    let cancelled = false
    http
      .get<{ data?: LivePreview[] }>('/api/auctions?limit=100')
      .then((res) => {
        if (cancelled) return
        const list = (res.data?.data ?? []) as LivePreview[]
        setPreviews(list.slice(0, 4))
        const counts: Record<string, number> = {}
        for (const it of list) counts[it.category] = (counts[it.category] ?? 0) + 1
        setCategoryCounts(counts)
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setPreviewError(
          e instanceof Error
            ? e.message
            : t('landing.liveNowError', {}, { defaultValue: 'Could not load live auctions.' }),
        )
        setPreviews([])
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const hero = previews?.[0]

  return (
    <div
      id="top"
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
          <Link to="/#top" className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
            <BrandWordmark as="span" size="md" />
          </Link>
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            {isAuthenticated ? (
              <Link
                to="/auctions"
                data-mol-id="landing-nav-dashboard"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('lg'),
                  cm.textColor('white'),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).opacity(90),
                )}
                style={{ background: 'var(--mol-color-primary)' }}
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
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                  )}
                >
                  {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
                </Link>
                <Link
                  to="/signup"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2),
                    cm.fontWeight('semibold'),
                    cm.cornerRadius('lg'),
                    cm.textColor('white'),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).opacity(90),
                  )}
                  style={{ background: 'var(--mol-color-primary)' }}
                >
                  {t('landing.signUp', {}, { defaultValue: 'Start bidding' })}
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        {/* Hero */}
        <section
          className={cm.cn(cm.position('relative'), cm.overflow('hidden'))}
          style={{ background: 'var(--color-surface-secondary)' }}
        >
          {/* Abstract background shape — the design's single soft orange glow */}
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', 0),
              cm.offset('right', 0),
              cm.sp('mr', -20),
              cm.sp('mt', -20),
              cm.w(96),
              cm.h(96),
              cm.cornerRadius('full'),
              cm.blur('3xl'),
              cm.opacity(50),
              cm.zIndex(0),
            )}
            style={{ background: 'var(--mol-color-primary-light)' }}
            aria-hidden="true"
          />

          <div
            className={cm.cn(
              cm.maxW('7xl'),
              cm.mxAuto,
              cm.sp('px', 6),
              cm.sp('py', 20),
              cm.when({ from: 'md' }).sp('py', 28),
              cm.when({ from: 'lg' }).sp('py', 32),
              cm.position('relative'),
            )}
          >
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'lg' }).gridColumns(12),
                cm.gap(12),
                cm.alignItems('center'),
              )}
            >
              <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(7))}>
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
                  style={{
                    background: 'var(--color-bid-outbid-light)',
                    color: 'var(--color-error)',
                  }}
                >
                  <span
                    className={cm.cn(
                      cm.w(2),
                      cm.h(2),
                      cm.cornerRadius('full'),
                      cm.animation('pulse'),
                    )}
                    style={{ background: 'var(--color-bid-outbid)' }}
                    aria-hidden="true"
                  />
                  {t(
                    'landing.eyebrow',
                    { count: previews?.length ?? 0 },
                    { defaultValue: 'Live now' },
                  )}
                </div>
                <h1
                  className={cm.cn(
                    cm.sp('mb', 6),
                    cm.textSize('5xl'),
                    cm.when({ from: 'md' }).textSize('6xl'),
                    cm.when({ from: 'lg' }).textSize('7xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.lineHeight({ ratio: 0.95 }),
                  )}
                >
                  {t(
                    'landing.heroTitle',
                    { tagline: APP_TAGLINE },
                    { defaultValue: 'Every second' },
                  )}
                  <span
                    className={cm.cn(cm.display('block'))}
                    style={{ color: 'var(--mol-color-primary)' }}
                  >
                    {t('landing.heroTitleAccent', {}, { defaultValue: 'counts.' })}
                  </span>
                </h1>
                <p
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.sp('mb', 10),
                    cm.textColor('on-surface-variant'),
                    cm.maxW('xl'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(
                    'landing.heroSubtitle',
                    {},
                    {
                      defaultValue:
                        'Live auctions for collectors who know what they want. Bid in real-time on rare watches, fine art, and one-of-a-kind specialty items.',
                    },
                  )}
                </p>
                <div className={cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' })}>
                  <Link
                    to="/signup"
                    className={cm.cn(
                      cm.sp('px', 8),
                      cm.sp('py', 4),
                      cm.fontWeight('bold'),
                      cm.cornerRadius('lg'),
                      cm.textColor('white'),
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                      cm.shadow('lg'),
                      cm.shadowColor('primary', 30),
                      cm.when({ on: 'hover' }).translateY(-0.5),
                      cm.transition('all'),
                      cm.when({ on: 'hover' }).opacity(90),
                    )}
                    style={{ background: 'var(--mol-color-primary)' }}
                  >
                    {t('landing.heroCta', {}, { defaultValue: 'Start bidding' })}
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                      aria-hidden="true"
                    >
                      arrow_forward
                    </span>
                  </Link>
                  <Link
                    to="/auctions"
                    className={cm.cn(
                      cm.sp('px', 8),
                      cm.sp('py', 4),
                      cm.fontWeight('bold'),
                      cm.cornerRadius('lg'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.bgColor('surface'),
                      cm.textColor('on-surface'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                      cm.transition('colors'),
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                      aria-hidden="true"
                    >
                      explore
                    </span>
                    {t('landing.browseCta', {}, { defaultValue: 'Browse auctions' })}
                  </Link>
                </div>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'lg' }),
                    cm.sp('mt', 10),
                    cm.sp('pt', 6),
                    cm.borderWidth(undefined, 'top'),
                    cm.borderColor('outline-variant', undefined, 40),
                  )}
                >
                  <div>
                    <p
                      className={cm.cn(
                        cm.textSize('2xl'),
                        cm.fontWeight('extrabold'),
                        cm.tabularNumbers,
                        cm.letterSpacing('tight'),
                      )}
                    >
                      240K+
                    </p>
                    <p className={cm.cn(cm.textSize('xs'), cm.textMuted)}>
                      {t('landing.statBidders', {}, { defaultValue: 'Active bidders' })}
                    </p>
                  </div>
                  <div className={cm.cn(cm.w('px'), cm.h(10), cm.bgColor('outline-variant'))} />
                  <div>
                    <p
                      className={cm.cn(
                        cm.textSize('2xl'),
                        cm.fontWeight('extrabold'),
                        cm.tabularNumbers,
                        cm.letterSpacing('tight'),
                      )}
                    >
                      $180M
                    </p>
                    <p className={cm.cn(cm.textSize('xs'), cm.textMuted)}>
                      {t('landing.statSold', {}, { defaultValue: 'Transacted in 2026' })}
                    </p>
                  </div>
                  <div className={cm.cn(cm.w('px'), cm.h(10), cm.bgColor('outline-variant'))} />
                  <div>
                    <p
                      className={cm.cn(
                        cm.textSize('2xl'),
                        cm.fontWeight('extrabold'),
                        cm.tabularNumbers,
                        cm.letterSpacing('tight'),
                      )}
                    >
                      98%
                    </p>
                    <p className={cm.cn(cm.textSize('xs'), cm.textMuted)}>
                      {t('landing.statSatisfaction', {}, { defaultValue: 'Buyer satisfaction' })}
                    </p>
                  </div>
                </div>
              </div>

              <div
                className={cm.cn(
                  cm.when({ from: 'lg' }).columnSpan(5),
                  cm.position('relative'),
                  cm.zIndex(10),
                  cm.display('flex'),
                  cm.justifyContent('end'),
                )}
              >
                {hero ? (
                  <HeroAuctionCard
                    id={hero.id}
                    category={hero.category}
                    title={hero.title}
                    lot={`Lot · ${hero.category}`}
                    imageAlt={hero.title}
                    bidCount={hero.bid_count}
                    currentBidCents={hero.current_bid_cents}
                    endsAtIso={hero.ends_at}
                  />
                ) : (
                  /* Demo lot tile — keeps the hero visual when the API has no
                     live lots yet (dev/preview); same design card, demo data. */
                  <HeroAuctionCard
                    id={DEMO_HERO_LOT.id}
                    category={DEMO_HERO_LOT.category}
                    title={DEMO_HERO_LOT.title}
                    lot={DEMO_HERO_LOT.lot}
                    imageAlt={DEMO_HERO_LOT.title}
                    bidCount={DEMO_HERO_LOT.bid_count}
                    currentBidCents={DEMO_HERO_LOT.current_bid_cents}
                    endsAtIso={demoEndsAtIso()}
                    ribbonLabel={t('landing.demoRibbon', {}, { defaultValue: 'Featured lot' })}
                  />
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Live now strip */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 16))}>
          <div className={cm.cn(cm.flex({ align: 'end', justify: 'between' }), cm.sp('mb', 6))}>
            <div>
              <h2
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.textSize('3xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.w(3),
                    cm.h(3),
                    cm.cornerRadius('full'),
                    cm.animation('pulse'),
                  )}
                  style={{ background: 'var(--color-urgent)' }}
                  aria-hidden="true"
                />
                {t('landing.liveNowHeading', {}, { defaultValue: 'Live now' })}
              </h2>
              <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textMuted)}>
                {t(
                  'landing.liveNowSubheading',
                  {},
                  { defaultValue: 'Auctions closing in the next four hours.' },
                )}
              </p>
            </div>
            <Link
              to="/auctions"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('landing.viewAllLive', {}, { defaultValue: 'View all live →' })}
            </Link>
          </div>

          {previews === null ? (
            <p className={cm.cn(cm.sp('py', 8), cm.textCenter, cm.textMuted)}>
              {t('landing.liveNowLoading', {}, { defaultValue: 'Loading live auctions…' })}
            </p>
          ) : previewError || previews.length === 0 ? (
            /* Design-shaped empty state — the section keeps its card rhythm
               even when the floor is quiet. */
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'md' }),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.bgColor('surface'),
                cm.sp('p', 6),
                cm.textColor('on-surface-variant'),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'), cm.textColor('primary'))}
                aria-hidden="true"
              >
                gavel
              </span>
              <p className={cm.cn(cm.textSize('sm'))}>
                {previewError ??
                  t(
                    'landing.liveNowEmpty',
                    {},
                    { defaultValue: 'No live auctions right now — be the first to list.' },
                  )}
              </p>
            </div>
          ) : (
            <div
              className={cm.cn(
                cm.grid({ gap: 'md' }),
                cm.gridColumns(1),
                cm.when({ from: 'sm' }).gridColumns(2),
                cm.when({ from: 'lg' }).gridColumns(4),
              )}
            >
              {previews.map((p) => (
                <Link
                  key={p.id}
                  to={`/auctions/${p.id}`}
                  className={cm.cn(
                    'group',
                    cm.position('relative'),
                    cm.bgColor('surface'),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.overflow('hidden'),
                    cm.shadow('sm'),
                    cm.when({ on: 'hover' }).shadow('md'),
                    cm.when({ on: 'hover' }).translateY(-0.5),
                    cm.transition('all'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.position('relative'),
                      cm.aspectRatio([4, 3]),
                      cm.bgColor('surface-container'),
                      cm.overflow('hidden'),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.w('full'),
                        cm.h('full'),
                      )}
                      aria-hidden="true"
                      style={{ background: 'var(--color-surface-gradient)' }}
                    >
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textSize('5xl'),
                          cm.textColor('primary', 60),
                        )}
                      >
                        image
                      </span>
                    </div>
                    <div
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.offset('top', 2),
                        cm.offset('left', 2),
                        cm.sp('px', 2),
                        cm.sp('py', 1),
                        cm.cornerRadius('md'),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('white'),
                        cm.shadow('sm'),
                      )}
                      style={{ background: 'var(--color-accent)' }}
                    >
                      {t(
                        'landing.bidsCount',
                        { count: p.bid_count },
                        { defaultValue: '{{count}} bids' },
                      )}
                    </div>
                    <div
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.inset(0, 'x'),
                        cm.offset('bottom', 0),
                        cm.sp('px', 2),
                        cm.sp('py', 1),
                        cm.bgColor('foreground', 85),
                        cm.textColor('white'),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                        cm.gap(1),
                        cm.textSize('xs'),
                        cm.fontFamily('mono'),
                        cm.tabularNumbers,
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize('xs'))}
                        aria-hidden="true"
                      >
                        timer
                      </span>
                      {fmtCountdown(p.ends_at)}
                    </div>
                  </div>
                  <div className={cm.cn(cm.sp('p', 4), cm.stack(2))}>
                    <p
                      className={cm.cn(
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {p.category}
                    </p>
                    <h3
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.lineHeight('snug'),
                        cm.lineClamp(2),
                      )}
                    >
                      {p.title}
                    </h3>
                    <div className={cm.flex({ align: 'baseline', justify: 'between' })}>
                      <span className={cm.cn(cm.textSize('xs'), cm.textMuted)}>
                        {t('landing.currentBid', {}, { defaultValue: 'Current bid' })}
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize('lg'),
                          cm.fontWeight('extrabold'),
                          cm.tabularNumbers,
                        )}
                        style={{ color: 'var(--color-primary)' }}
                      >
                        {fmt(p.current_bid_cents)}
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Explore categories — the Stitch design's category grid. */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 16))}>
          <div className={cm.cn(cm.flex({ align: 'end', justify: 'between' }), cm.sp('mb', 6))}>
            <div>
              <h2
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('landing.exploreHeading', {}, { defaultValue: 'Explore Categories' })}
              </h2>
              <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textMuted)}>
                {t(
                  'landing.exploreSubheading',
                  {},
                  {
                    defaultValue: 'Five floors, one gavel — every category curated by specialists.',
                  },
                )}
              </p>
            </div>
          </div>
          <div
            className={cm.cn(
              cm.grid({ gap: 'md' }),
              cm.gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(4),
              cm.when({ from: 'lg' }).gridRows(2),
            )}
          >
            {EXPLORE_CATEGORIES.map((c) => {
              const count = categoryCounts[c.key] ?? 0
              return (
                <Link
                  key={c.key}
                  to={`/auctions#cat=${c.key}`}
                  data-mol-id={`landing-category-${c.key}`}
                  className={cm.cn(
                    'group',
                    cm.position('relative'),
                    cm.cornerRadius('xl'),
                    cm.overflow('hidden'),
                    cm.shadow('sm'),
                    cm.when({ on: 'hover' }).shadow('lg'),
                    cm.transition('all'),
                    cm.minH(40),
                    c.featured
                      ? cm.cn(
                          cm.when({ from: 'lg' }).columnSpan(2),
                          cm.when({ from: 'lg' }).rowSpan(2),
                          cm.minH(72),
                        )
                      : '',
                  )}
                  style={{ background: CATEGORY_TILE_BG[c.key] }}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.position('absolute'),
                      cm.offset('right', -4),
                      cm.offset('bottom', -4),
                      cm.textSize('8xl'),
                      cm.userSelect('none'),
                    )}
                    aria-hidden="true"
                    style={{ color: 'color-mix(in srgb, white 18%, transparent)' }}
                  >
                    {c.icon}
                  </span>
                  <div
                    className={cm.cn(
                      cm.flex({ direction: 'col', gap: 'xs' }),
                      cm.sp('p', 5),
                      cm.position('relative'),
                      cm.h('full'),
                      cm.justifyContent('end'),
                    )}
                  >
                    <h3
                      className={cm.cn(
                        c.featured ? cm.textSize('2xl') : cm.textSize('lg'),
                        cm.fontWeight('extrabold'),
                        cm.letterSpacing('tight'),
                        cm.textColor('white'),
                      )}
                    >
                      {t(`landing.category.${c.key}`, {}, { defaultValue: c.defaultLabel })}
                    </h3>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('medium'),
                        cm.textColor('white'),
                      )}
                    >
                      {t(
                        'landing.categoryActiveCount',
                        { count },
                        {
                          defaultValue: '{{count}} active auctions',
                        },
                      )}
                    </p>
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.position('absolute'),
                        cm.offset('top', 4),
                        cm.offset('right', 4),
                        cm.w(9),
                        cm.h(9),
                        cm.cornerRadius('full'),
                        cm.bgColor('white', 20),
                        cm.backdropBlur('md'),
                        cm.textColor('white'),
                        cm.translateX(12),
                        cm.when({ group: 'hover' }).translateX(0),
                        cm.transition('transform'),
                      )}
                      aria-hidden="true"
                    >
                      <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}>
                        arrow_forward
                      </span>
                    </span>
                  </div>
                </Link>
              )
            })}
          </div>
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
              {t('landing.featuresEyebrow', {}, { defaultValue: 'Why bidders trust us' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('landing.featuresHeading', {}, { defaultValue: 'Bidding done right.' })}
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
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.when({ on: 'hover' }).shadow('xl'),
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

        {/* Seller CTA */}
        <section className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 16))}>
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.overflow('hidden'),
              cm.cornerRadius('xl'),
              cm.shadow('2xl'),
              cm.textColor('white'),
            )}
            style={{ background: 'var(--color-timer)' }}
          >
            {/* Radial accent glow from the top-right, per the design */}
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0),
                cm.opacity(20),
                cm.pointerEvents('none'),
              )}
              style={{
                background:
                  'radial-gradient(circle at top right, var(--color-accent), transparent 55%)',
              }}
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
                  {t('landing.sellerEyebrow', {}, { defaultValue: 'For sellers' })}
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
                    'landing.sellerHeading',
                    {},
                    { defaultValue: 'Ready to sell? List in minutes.' },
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
                    'landing.sellerBody',
                    {},
                    {
                      defaultValue:
                        'Free appraisals, white-glove logistics, and instant payout when the gavel falls.',
                    },
                  )}
                </p>
                <Link
                  to="/signup"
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
                  {t('landing.sellerCta', {}, { defaultValue: 'Start selling' })}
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
                    8%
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
                    {t('landing.sellerStatFee', {}, { defaultValue: 'Flat seller fee' })}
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
                    48h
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
                    {t('landing.sellerStatPayout', {}, { defaultValue: 'Avg payout time' })}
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
                    240K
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
                    {t('landing.sellerStatBuyers', {}, { defaultValue: 'Verified buyers' })}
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
                    98%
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
                    {t('landing.sellerStatReserve', {}, { defaultValue: 'Reserve hit rate' })}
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
        style={{ background: 'var(--color-surface-secondary)' }}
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
            <div>
              <BrandWordmark as="span" size="md" footer />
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
                    'The premier destination for live online auctions. Rare finds, verified sellers, real-time bidding.',
                },
              )}
            </p>
          </div>
          <div>
            <p className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'), cm.sp('mb', 3))}>
              {t('landing.footerBuyHeading', {}, { defaultValue: 'Buy' })}
            </p>
            <ul
              className={cm.cn(cm.spaceBetween(2, 'vertical'), cm.textColor('on-surface-variant'))}
            >
              <li>
                <Link to="/auctions">
                  {t('landing.footerBrowse', {}, { defaultValue: 'Browse auctions' })}
                </Link>
              </li>
              <li>
                <Link to="/help">
                  {t('landing.footerHowToBid', {}, { defaultValue: 'How to bid' })}
                </Link>
              </li>
              <li>
                <Link to="/help">
                  {t('landing.footerProtection', {}, { defaultValue: 'Buyer protection' })}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'), cm.sp('mb', 3))}>
              {t('landing.footerSellHeading', {}, { defaultValue: 'Sell' })}
            </p>
            <ul
              className={cm.cn(cm.spaceBetween(2, 'vertical'), cm.textColor('on-surface-variant'))}
            >
              <li>
                <Link to="/signup">
                  {t('landing.footerStartSelling', {}, { defaultValue: 'Start selling' })}
                </Link>
              </li>
              <li>
                <Link to="/login">
                  {t('landing.footerSellerHub', {}, { defaultValue: 'Seller hub' })}
                </Link>
              </li>
              <li>
                <Link to="/help">
                  {t('landing.footerFees', {}, { defaultValue: 'Fees & payouts' })}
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
                <Link to="/about">
                  {t('footer.about', { appName: APP_NAME }, { defaultValue: 'About {{appName}}' })}
                </Link>
              </li>
              <li>
                <Link to="/terms">
                  {t('landing.footerTerms', {}, { defaultValue: 'Terms of service' })}
                </Link>
              </li>
              <li>
                <Link to="/privacy">
                  {t('landing.footerPrivacy', {}, { defaultValue: 'Privacy policy' })}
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
