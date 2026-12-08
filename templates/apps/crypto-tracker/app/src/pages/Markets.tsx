import { useEffect, useMemo, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { CoinSparklineRow, type CoinSparklineRowData } from '../components/CoinSparklineRow.js'
import { MarketKpiQuad } from '../components/MarketKpiQuad.js'
import { unwrapList } from '../lib/unwrap.js'

interface MarketRow extends CoinSparklineRowData {
  change_1h_pct: number
  change_7d_pct: number
}

export function Markets() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [rows, setRows] = useState<MarketRow[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    http
      .get('/api/markets')
      .then((res) => {
        if (!cancelled) setRows(unwrapList<MarketRow>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('markets.loadError', {}, { defaultValue: 'Failed to load markets.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const filtered = useMemo(() => {
    if (!query.trim()) return rows
    const q = query.toLowerCase().trim()
    return rows.filter(
      (r) => r.name.toLowerCase().includes(q) || r.symbol.toLowerCase().includes(q),
    )
  }, [rows, query])

  const totalMarketCap = rows.reduce((a, r) => a + r.market_cap_usd, 0)
  const totalVolume = rows.reduce((a, r) => a + (r.volume_24h_usd ?? 0), 0)
  const btc = rows.find((r) => r.symbol === 'btc')
  const btcDominance = totalMarketCap > 0 && btc ? (btc.market_cap_usd / totalMarketCap) * 100 : 0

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
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
          cm.flexWrap('wrap'),
        )}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('markets.eyebrow', { appName: APP_NAME }, { defaultValue: '{{appName}} terminal' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('bold'),
              cm.sp('mt', 1),
              cm.letterSpacing('tight'),
            )}
          >
            {t('markets.heading', {}, { defaultValue: 'Markets' })}
          </h1>
        </div>
        <div className={cm.cn(cm.w('full'), cm.maxW('md'))}>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(
              'markets.searchPlaceholder',
              {},
              { defaultValue: 'Search Bitcoin, ETH, …' },
            )}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.w('full'),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 60),
              cm.bgColor('surface-container-low', 60),
              cm.backdropBlur(),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 40),
            )}
          />
        </div>
      </header>

      {!loading && rows.length > 0 ? (
        <MarketKpiQuad
          totalMarketCapUsd={totalMarketCap}
          totalVolume24hUsd={totalVolume}
          btcDominancePct={btcDominance}
          activeCoins={rows.length}
          marketCapChangePct={btc?.change_24h_pct}
        />
      ) : null}

      {error ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : filtered.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('markets.empty', {}, { defaultValue: 'No coins match.' })}
        </p>
      ) : (
        <section
          className={cm.cn(
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.shadow('sm'),
            cm.overflow('hidden'),
          )}
        >
          {/* Wide catalog table: scroll horizontally on small screens. */}
          <div className={cm.overflow('auto', 'x')}>
            <table className={cm.cn(cm.w('full'))}>
              <thead>
                <tr
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                    cm.bgColor('surface-container', 40),
                  )}
                >
                  <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('left'))}>#</th>
                  <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('left'))}>
                    {t('markets.col.coin', {}, { defaultValue: 'Coin' })}
                  </th>
                  <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('right'))}>
                    {t('form.price', {}, { defaultValue: 'Price' })}
                  </th>
                  <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('right'))}>
                    {t('markets.col.change24h', {}, { defaultValue: '24h' })}
                  </th>
                  <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('right'))}>
                    {t('markets.col.marketCap', {}, { defaultValue: 'Mkt cap' })}
                  </th>
                  <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('right'))}>
                    {t('markets.col.volume24h', {}, { defaultValue: 'Vol 24h' })}
                  </th>
                  <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('left'))}>
                    {t('markets.col.sparkline', {}, { defaultValue: 'Last 7d' })}
                  </th>
                </tr>
              </thead>
              <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 40))}>
                {filtered.map((r) => (
                  <CoinSparklineRow key={r.symbol} coin={r} />
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}
