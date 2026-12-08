import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { fmtPct, fmtUsd, priceFractionDigits } from '../lib/format.js'
import { unwrapSingle } from '../lib/unwrap.js'

interface CoinDetailData {
  symbol: string
  name: string
  rank: number
  price_usd: number
  change_1h_pct: number
  change_24h_pct: number
  change_7d_pct: number
  change_30d_pct: number
  market_cap_usd: number
  fully_diluted_valuation_usd: number
  volume_24h_usd: number
  circulating_supply: number
  total_supply: number
  max_supply: number | null
  ath_usd: number
  atl_usd: number
  history_30d: { ts: string; price_usd: number }[]
  description: string
  links: { website?: string; whitepaper?: string; twitter?: string }
}

export function CoinDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { symbol } = useParams<{ symbol: string }>()
  const [coin, setCoin] = useState<CoinDetailData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [watching, setWatching] = useState(false)
  const [watchPending, setWatchPending] = useState(false)

  useEffect(() => {
    if (!symbol) return
    let cancelled = false
    setLoading(true)
    http
      .get(`/api/markets/${symbol}`)
      .then((res) => {
        if (!cancelled) setCoin(unwrapSingle<CoinDetailData>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('coinDetail.loadError', {}, { defaultValue: 'Failed to load coin.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, symbol, t])

  useEffect(() => {
    if (!symbol) return
    let cancelled = false
    http
      .get('/api/watchlist')
      .then((res) => {
        if (cancelled) return
        const list = (res as { data?: Array<{ symbol: string }> })?.data ?? []
        const isWatched = list.some(
          (row) => (row.symbol || '').toLowerCase() === symbol.toLowerCase(),
        )
        setWatching(isWatched)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [http, symbol])

  const toggleWatch = async () => {
    if (!coin || watchPending) return
    setWatchPending(true)
    const next = !watching
    setWatching(next)
    try {
      if (next) {
        await http.post('/api/watchlist', { symbol: coin.symbol.toLowerCase(), name: coin.name })
        void track({ name: 'watchlist.added', properties: { symbol: coin.symbol.toLowerCase() } })
      } else {
        await http.delete(
          `/api/watchlist/by-symbol/${encodeURIComponent(coin.symbol.toLowerCase())}`,
        )
        void track({
          name: 'watchlist.removed',
          properties: { symbol: coin.symbol.toLowerCase() },
        })
      }
    } catch (_error) {
      // optimistic update: restore watching state on failure
      setWatching(!next)
    } finally {
      setWatchPending(false)
    }
  }

  if (loading) {
    return (
      <div className={cm.cn(cm.sp('p', 10), cm.textCenter, cm.textColor('on-surface-variant'))}>
        {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
      </div>
    )
  }
  if (error || !coin) {
    return (
      <div className={cm.cn(cm.sp('p', 10), cm.textCenter, cm.textColor('error'))}>
        {error ?? t('coinDetail.notFound', {}, { defaultValue: 'Coin not found.' })}
      </div>
    )
  }

  const prices = coin.history_30d.map((p) => p.price_usd)
  const max = Math.max(...prices)
  const min = Math.min(...prices)
  const range = max - min || 1
  const heroPositive = coin.change_24h_pct >= 0
  const heroBg = heroPositive
    ? cm.cn(
        cm.gradientDirection('br'),
        cm.gradientFrom('primary', 95),
        cm.gradientVia('primary'),
        cm.gradientTo('primary', 80),
      )
    : cm.cn(
        cm.gradientDirection('br'),
        cm.gradientFrom('error', 90),
        cm.gradientVia('error'),
        cm.gradientTo('error', 70),
      )

  return (
    <div
      className={cm.cn(
        cm.sp('px', 6),
        cm.sp('py', 8),
        cm.maxW('7xl'),
        cm.mxAuto,
        cm.when({ from: 'lg' }).sp('px', 10),
        cm.spaceBetween(6, 'vertical'),
      )}
    >
      <Link
        to="/markets"
        className={cm.cn(
          cm.textSize('sm'),
          cm.fontWeight('bold'),
          cm.textColor('primary'),
          cm.when({ on: 'hover' }).textDecoration('underline'),
          cm.display('inline-flex'),
          cm.alignItems('center'),
          cm.gap(1),
        )}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>arrow_back</span>
        {t('coinDetail.back', {}, { defaultValue: 'All markets' })}
      </Link>

      <header
        className={cm.cn(
          cm.sp('p', 8),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.textColor('on-primary'),
          cm.shadow('xl'),
          heroBg,
        )}
      >
        <div
          aria-hidden="true"
          className={cm.cn(
            cm.pointerEvents('none'),
            cm.position('absolute'),
            cm.offset('top', -16),
            cm.offset('right', -12),
            cm.h(56),
            cm.w(56),
            cm.cornerRadius('full'),
            cm.bgColor('on-primary', 10),
            cm.blur('3xl'),
          )}
        />
        <div
          aria-hidden="true"
          className={cm.cn(
            cm.pointerEvents('none'),
            cm.position('absolute'),
            cm.offset('bottom', -20),
            cm.offset('left', -10),
            cm.h(72),
            cm.w(72),
            cm.cornerRadius('full'),
            cm.bgColor('on-primary', 10),
            cm.blur('3xl'),
          )}
        />
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            cm.display('flex'),
            cm.flexWrap('wrap'),
            cm.alignItems('start'),
            cm.justifyContent('between'),
            cm.gap(6),
          )}
        >
          <div>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-primary', 80),
              )}
            >
              {t('coinDetail.rank', { rank: coin.rank }, { defaultValue: 'Rank #{{rank}}' })}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('bold'),
                cm.sp('mt', 2),
                cm.letterSpacing('tight'),
              )}
            >
              {coin.name}
              <span
                className={cm.cn(
                  cm.textSize('base'),
                  cm.sp('ml', 3),
                  cm.textTransform('uppercase'),
                  cm.fontFamily('mono'),
                  cm.tabularNumbers,
                  cm.opacity(80),
                  cm.letterSpacing('wider'),
                )}
              >
                {coin.symbol}
              </span>
            </h1>
            <p
              className={cm.cn(
                cm.sp('mt', 4),
                cm.fontFamily('mono'),
                cm.textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.tabularNumbers,
                cm.letterSpacing('tight'),
              )}
            >
              {fmtUsd(coin.price_usd, priceFractionDigits(coin.price_usd))}
            </p>
            <div
              className={cm.cn(
                cm.sp('mt', 4),
                cm.flex({ gap: 'md', wrap: 'wrap' }),
                cm.textSize('sm'),
              )}
            >
              <DeltaChip label="1h" pct={coin.change_1h_pct} />
              <DeltaChip label="24h" pct={coin.change_24h_pct} />
              <DeltaChip label="7d" pct={coin.change_7d_pct} />
              <DeltaChip label="30d" pct={coin.change_30d_pct} />
            </div>
          </div>
          <div className={cm.cn(cm.flex({ gap: 'sm', wrap: 'wrap' }))}>
            <button
              type="button"
              data-testid="coin-detail-watch-toggle"
              onClick={toggleWatch}
              disabled={watchPending}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('bold'),
                cm.cornerRadius('full'),
                cm.bgColor('on-primary', 15),
                cm.when({ on: 'hover' }).bgColor('on-primary', 25),
                cm.textColor('on-primary'),
                cm.backdropBlur(),
                cm.transition('colors'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>star</span>
              {watching
                ? t('coinDetail.watchingCta', {}, { defaultValue: 'Watching' })
                : t('coinDetail.watchCta', {}, { defaultValue: 'Watch' })}
            </button>
            <Link
              to={`/alerts/new?symbol=${encodeURIComponent(coin.symbol.toUpperCase())}`}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('bold'),
                cm.cornerRadius('full'),
                cm.bgColor('on-primary'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).bgColor('on-primary', 90),
                cm.transition('colors'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
                notifications_active
              </span>
              {t('coinDetail.alertCta', {}, { defaultValue: 'Set alert' })}
            </Link>
          </div>
        </div>
      </header>

      <section
        className={cm.cn(
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.shadow('sm'),
          cm.sp('p', 6),
        )}
      >
        <header className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 4))}>
          <h2
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('coinDetail.chartHeading', {}, { defaultValue: 'Price · last 30 days' })}
          </h2>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontFamily('mono'),
              cm.textColor('on-surface-variant'),
              cm.tabularNumbers,
            )}
          >
            {fmtUsd(min, priceFractionDigits(min))} – {fmtUsd(max, priceFractionDigits(max))}
          </p>
        </header>
        <svg
          viewBox="0 0 600 220"
          className={cm.cn(cm.w('full'), cm.h(56))}
          role="img"
          aria-label={t(
            'coinDetail.chartAriaLabel',
            { name: coin.name },
            { defaultValue: '{{name}} price chart, last 30 days' },
          )}
        >
          <defs>
            <linearGradient
              id={`coin-detail-area-${coin.symbol}`}
              x1="0%"
              y1="0%"
              x2="0%"
              y2="100%"
            >
              <stop
                offset="0%"
                stopColor={
                  coin.change_30d_pct >= 0
                    ? 'var(--mol-color-success, #22c55e)'
                    : 'var(--mol-color-error, #ef4444)'
                }
                stopOpacity="0.35"
              />
              <stop
                offset="100%"
                stopColor={
                  coin.change_30d_pct >= 0
                    ? 'var(--mol-color-success, #22c55e)'
                    : 'var(--mol-color-error, #ef4444)'
                }
                stopOpacity="0"
              />
            </linearGradient>
          </defs>
          <polygon
            fill={`url(#coin-detail-area-${coin.symbol})`}
            points={
              coin.history_30d
                .map((p, i, arr) => {
                  const x = (i / Math.max(1, arr.length - 1)) * 580 + 10
                  const y = 210 - ((p.price_usd - min) / range) * 200
                  return `${x.toFixed(1)},${y.toFixed(1)}`
                })
                .join(' ') + ` 590,210 10,210`
            }
          />
          <polyline
            fill="none"
            stroke={
              coin.change_30d_pct >= 0
                ? 'var(--mol-color-success, #22c55e)'
                : 'var(--mol-color-error, #ef4444)'
            }
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
            points={coin.history_30d
              .map((p, i, arr) => {
                const x = (i / Math.max(1, arr.length - 1)) * 580 + 10
                const y = 210 - ((p.price_usd - min) / range) * 200
                return `${x.toFixed(1)},${y.toFixed(1)}`
              })
              .join(' ')}
          />
        </svg>
      </section>

      <section
        className={cm.cn(cm.grid({ cols: 1, gap: 'md' }), cm.when({ from: 'lg' }).gridColumns(2))}
      >
        <div
          className={cm.cn(
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.shadow('sm'),
            cm.sp('p', 6),
            cm.spaceBetween(3, 'vertical'),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('coinDetail.statsHeading', {}, { defaultValue: 'Key stats' })}
          </h2>
          <Row
            label={t('coinDetail.marketCap', {}, { defaultValue: 'Market cap' })}
            value={fmtUsd(coin.market_cap_usd)}
          />
          <Row
            label={t('coinDetail.fdv', {}, { defaultValue: 'Fully diluted valuation' })}
            value={fmtUsd(coin.fully_diluted_valuation_usd)}
          />
          <Row
            label={t('coinDetail.volume24h', {}, { defaultValue: 'Volume · 24h' })}
            value={fmtUsd(coin.volume_24h_usd)}
          />
          <Row
            label={t('coinDetail.circulating', {}, { defaultValue: 'Circulating supply' })}
            value={`${coin.circulating_supply.toLocaleString()} ${coin.symbol.toUpperCase()}`}
          />
          <Row
            label={t('coinDetail.maxSupply', {}, { defaultValue: 'Max supply' })}
            value={
              coin.max_supply
                ? `${coin.max_supply.toLocaleString()} ${coin.symbol.toUpperCase()}`
                : '∞'
            }
          />
          <Row
            label={t('coinDetail.allTimeHigh', {}, { defaultValue: 'All-time high' })}
            value={fmtUsd(coin.ath_usd, priceFractionDigits(coin.ath_usd))}
          />
          <Row
            label={t('coinDetail.allTimeLow', {}, { defaultValue: 'All-time low' })}
            value={fmtUsd(coin.atl_usd, priceFractionDigits(coin.atl_usd))}
          />
        </div>
        <div
          className={cm.cn(
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.shadow('sm'),
            cm.sp('p', 6),
            cm.spaceBetween(4, 'vertical'),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('nav.about', {}, { defaultValue: 'About' })}
          </h2>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.lineHeight('relaxed'),
            )}
          >
            {coin.description}
          </p>
          <div className={cm.cn(cm.flex({ gap: 'sm', wrap: 'wrap' }), cm.sp('pt', 2))}>
            {coin.links.website ? (
              <ExternalLink
                href={coin.links.website}
                icon="public"
                label={t('coinDetail.links.website', {}, { defaultValue: 'Website' })}
              />
            ) : null}
            {coin.links.whitepaper ? (
              <ExternalLink
                href={coin.links.whitepaper}
                icon="article"
                label={t('coinDetail.links.whitepaper', {}, { defaultValue: 'Whitepaper' })}
              />
            ) : null}
            {coin.links.twitter ? (
              <ExternalLink
                href={coin.links.twitter}
                icon="alternate_email"
                label={t('coinDetail.links.twitter', {}, { defaultValue: 'Twitter' })}
              />
            ) : null}
          </div>
        </div>
      </section>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  const cm = getClassMap()
  return (
    <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.textSize('sm'))}>
      <dt className={cm.textColor('on-surface-variant')}>{label}</dt>
      <dd className={cm.cn(cm.tabularNumbers, cm.fontFamily('mono'), cm.fontWeight('semibold'))}>
        {value}
      </dd>
    </div>
  )
}

function DeltaChip({ label, pct }: { label: string; pct: number }) {
  const cm = getClassMap()
  return (
    <span
      className={cm.cn(
        cm.sp('px', 3),
        cm.sp('py', 1),
        cm.roundedFull,
        cm.fontWeight('bold'),
        cm.tabularNumbers,
        cm.backdropBlur(),
        cm.bgColor('on-primary', 15),
      )}
    >
      <span
        className={cm.cn(
          cm.sp('mr', 1),
          cm.textSize('xs'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.opacity(70),
        )}
      >
        {label}
      </span>
      {fmtPct(pct)}
    </span>
  )
}

function ExternalLink({ href, icon, label }: { href: string; icon: string; label: string }) {
  const cm = getClassMap()
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={cm.cn(
        cm.sp('px', 3),
        cm.sp('py', 2),
        cm.textSize('sm'),
        cm.fontWeight('semibold'),
        cm.cornerRadius('full'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 60),
        cm.when({ on: 'hover' }).borderColor('primary'),
        cm.when({ on: 'hover' }).textColor('primary'),
        cm.transition('colors'),
        cm.display('inline-flex'),
        cm.alignItems('center'),
        cm.gap(2),
      )}
    >
      <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>{icon}</span>
      {label}
    </a>
  )
}
