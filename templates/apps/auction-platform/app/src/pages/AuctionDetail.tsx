import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useOptimisticValue, useTranslation } from '@molecule/app-react'
import type { RealtimeConnection } from '@molecule/app-realtime'
import { getClassMap } from '@molecule/app-ui'

import { AuctionStatusPill } from '../components/AuctionStatusPill.js'
import { BidPanelCard } from '../components/BidPanelCard.js'
import { getRealtimeConnection } from '../lib/realtime.js'

interface AuctionDetailData {
  id: string
  title: string
  lot: string
  category: string
  description: string
  seller: { handle: string; name: string; rating: number; sales: number }
  current_bid_cents: number
  bid_count: number
  bid_increment_cents: number
  buy_now_cents?: number | null
  ends_at: string
  status: 'live' | 'ending' | 'closed'
  images: Array<{ url?: string | null; alt: string }>
  bid_history: Array<{
    id: string
    bidder: string
    amount_cents: number
    placed_at: string
    you?: boolean
  }>
  shipping_from: string
  return_window_days: number
  reserve_met: boolean
  is_watched?: boolean
}

function fmt(cents: number): string {
  return `$${(cents / 100).toLocaleString(undefined, { maximumFractionDigits: 2 })}`
}

function fmtRelative(iso: string): string {
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  return new Date(iso).toLocaleDateString()
}

/** Payload of the server's `new_bid` broadcast (api/src/handlers/bids.ts). */
interface NewBidEvent {
  amount: number
  bidCount: number
  endTime?: string
}

function isNewBidEvent(data: unknown): data is NewBidEvent {
  if (typeof data !== 'object' || data === null) return false
  const d = data as Record<string, unknown>
  return typeof d.amount === 'number' && typeof d.bidCount === 'number'
}

export function AuctionDetail() {
  const { id } = useParams<{ id: string }>()
  return <AuctionDetailView key={id ?? ''} id={id} />
}

function AuctionDetailView({ id }: { id: string | undefined }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [data, setData] = useState<AuctionDetailData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeImage, setActiveImage] = useState(0)
  const [bidStatus, setBidStatus] = useState<{
    kind: 'idle' | 'success' | 'error'
    message?: string
  }>({ kind: 'idle' })
  const [showAllBids, setShowAllBids] = useState(false)
  const [watchStatus, setWatchStatus] = useState<{
    kind: 'idle' | 'success' | 'error'
    message?: string
  }>({ kind: 'idle' })

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    http
      .get<AuctionDetailData>(`/api/auctions/${id ?? ''}`)
      .then((res) => {
        if (cancelled) return
        const body = res.data as AuctionDetailData | undefined
        if (!body || !body.id) {
          setData(null)
        } else {
          setData(body)
        }
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setError(
          e instanceof Error
            ? e.message
            : t('auctionDetail.error', {}, { defaultValue: 'Could not load this auction.' }),
        )
        setData(null)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, id, t])

  // Live bids — the API broadcasts to the PUBLIC `listing:<id>` room on every
  // new bid and on a buy-now sale (api/src/handlers/bids.ts). Join that exact
  // room and merge the ABSOLUTE price/count the server sends, so a competing
  // bid appears without a reload. Absolute values are idempotent against this
  // page's own optimistic update, so receiving the echo of your own bid is a
  // no-op. Room + event names MUST match the server or it silently no-ops.
  useEffect(() => {
    if (!id) return
    const room = `listing:${id}`
    let active = true
    let connection: RealtimeConnection | null = null
    const onNewBid = (payload: unknown) => {
      if (!isNewBidEvent(payload)) return
      setData((prev) =>
        prev
          ? {
              ...prev,
              current_bid_cents: payload.amount,
              bid_count: payload.bidCount,
              ends_at: payload.endTime ?? prev.ends_at,
            }
          : prev,
      )
    }
    const onSold = () => {
      setData((prev) => (prev ? { ...prev, status: 'closed' } : prev))
    }
    getRealtimeConnection()
      .then((conn) => {
        if (!active) return
        connection = conn
        conn.on('new_bid', onNewBid)
        conn.on('sold', onSold)
        return conn.joinRoom(room)
      })
      .catch(() => {
        // Realtime is an enhancement — the page still works via fetch + the
        // optimistic update on your own bid if the socket can't connect.
      })
    return () => {
      active = false
      if (connection) {
        connection.off('new_bid', onNewBid)
        connection.off('sold', onSold)
        connection.leaveRoom(room).catch(() => {})
      }
    }
  }, [id])

  const visible = useMemo(() => data?.images ?? [], [data])

  const handlePlaceBid = (amountCents: number) => {
    if (!data) return
    setBidStatus({ kind: 'idle' })
    http
      .post('/api/bids', { listingId: data.id, amount: amountCents / 100 })
      .then(() => {
        setBidStatus({
          kind: 'success',
          message: t('auctionDetail.bidSuccess', {}, { defaultValue: 'Bid placed.' }),
        })
        setData((prev) =>
          prev ? { ...prev, current_bid_cents: amountCents, bid_count: prev.bid_count + 1 } : prev,
        )
        // Domain analytics — fire-and-forget (no-ops without a bonded provider).
        track({
          name: 'bid.placed',
          properties: { listingId: data.id, amountCents },
        })
      })
      .catch((e: unknown) => {
        setBidStatus({
          kind: 'error',
          message:
            e instanceof Error
              ? e.message
              : t('auctionDetail.bidError', {}, { defaultValue: 'Could not place bid.' }),
        })
      })
  }

  const watch = useOptimisticValue({
    value: Boolean(data?.is_watched),
    commit: async (next) => {
      if (!data) return
      if (next) await http.post('/api/watchlist', { listingId: data.id })
      else await http.delete(`/api/watchlist/${data.id}`)
      setWatchStatus({
        kind: 'success',
        message: next
          ? t('auctionDetail.watchAdded', {}, { defaultValue: 'Saved to watchlist.' })
          : t('auctionDetail.watchRemoved', {}, { defaultValue: 'Removed from watchlist.' }),
      })
      void track({
        name: next ? 'watchlist.added' : 'watchlist.removed',
        properties: { listingId: data.id },
      })
    },
    onError: (e: unknown) => {
      setWatchStatus({
        kind: 'error',
        message:
          e instanceof Error
            ? e.message
            : t('auctionDetail.watchError', {}, { defaultValue: 'Could not update watchlist.' }),
      })
    },
  })
  const watching = watch.value

  const handleToggleWatch = () => {
    if (!data) return
    setWatchStatus({ kind: 'idle' })
    watch.update((current) => !current)
  }

  const handleBuyNow = () => {
    if (!data) return
    setBidStatus({ kind: 'idle' })
    http
      .post('/api/bids/buy-now', { listingId: data.id })
      .then(() => {
        setBidStatus({
          kind: 'success',
          message: t('auctionDetail.buyNowSuccess', {}, { defaultValue: 'Purchase confirmed.' }),
        })
        setData((prev) => (prev ? { ...prev, status: 'closed' } : prev))
        track({
          name: 'auction.buy_now',
          properties: { listingId: data.id, amountCents: data.buy_now_cents ?? null },
        })
      })
      .catch((e: unknown) => {
        setBidStatus({
          kind: 'error',
          message:
            e instanceof Error
              ? e.message
              : t(
                  'auctionDetail.buyNowError',
                  {},
                  { defaultValue: 'Could not complete purchase.' },
                ),
        })
      })
  }

  if (loading) {
    return (
      <div id="top">
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textMuted)}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      </div>
    )
  }
  if (error || !data) {
    return (
      <div
        id="top"
        className={cm.cn(cm.sp('px', 8), cm.sp('py', 16), cm.maxW('5xl'), cm.mxAuto, cm.stack(4))}
      >
        <p className={cm.cn(cm.textCenter, cm.textColor('error'))}>
          {error ??
            t('auctionDetail.unavailable', {}, { defaultValue: 'This auction is unavailable.' })}
        </p>
        <Link
          to="/auctions"
          className={cm.cn(
            cm.textCenter,
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          {t('auctionDetail.backToAuctions', {}, { defaultValue: 'Back to all auctions →' })}
        </Link>
      </div>
    )
  }

  return (
    <div
      id="top"
      className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('7xl'), cm.mxAuto, cm.stack(8))}
    >
      {/* Breadcrumb */}
      <nav
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.textSize('xs'),
          cm.fontWeight('bold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
        aria-label={t('auctionDetail.breadcrumbLabel', {}, { defaultValue: 'Breadcrumb' })}
      >
        <Link to="/auctions" className={cm.cn(cm.when({ on: 'hover' }).textColor('primary'))}>
          {t('auctionDetail.crumbAuctions', {}, { defaultValue: 'Auctions' })}
        </Link>
        <span aria-hidden="true">/</span>
        <span>{data.category}</span>
        <span aria-hidden="true">/</span>
        <span className={cm.cn(cm.textColor('on-surface'))}>{data.lot}</span>
      </nav>

      <div
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(12),
          cm.gap(8),
        )}
      >
        {/* Gallery */}
        <section
          className={cm.cn(
            cm.when({ from: 'lg' }).columnSpan(7),
            'stack-y',
            cm.spaceBetween(4, 'vertical'),
          )}
        >
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.aspectRatio([4, 3]),
              cm.cornerRadius('2xl'),
              cm.overflow('hidden'),
              cm.bgColor('surface-container'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            {visible[activeImage]?.url ? (
              <img
                src={visible[activeImage].url ?? undefined}
                alt={visible[activeImage].alt}
                className={cm.cn(
                  cm.position('absolute'),
                  cm.inset(0),
                  cm.w('full'),
                  cm.h('full'),
                  cm.objectFit('cover'),
                )}
              />
            ) : (
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.w('full'),
                  cm.h('full'),
                )}
                aria-label={visible[activeImage]?.alt}
                style={{ background: 'var(--color-surface-gradient)' }}
              >
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize('7xl'),
                    cm.textColor('primary', 60),
                  )}
                >
                  image
                </span>
              </div>
            )}
            <div
              className={cm.cn(cm.position('absolute'), cm.offset('top', 4), cm.offset('left', 4))}
            >
              <AuctionStatusPill
                status={
                  data.status === 'closed' ? 'closed' : data.status === 'ending' ? 'ending' : 'live'
                }
              />
            </div>
            {!data.reserve_met ? (
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('top', 4),
                  cm.offset('right', 4),
                )}
              >
                <AuctionStatusPill status="reserve_not_met" />
              </div>
            ) : null}
          </div>
          {visible.length > 0 ? (
            <div
              className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.overflow('auto', 'x'))}
            >
              {visible.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveImage(idx)}
                  className={cm.cn(
                    cm.position('relative'),
                    cm.w(20),
                    cm.h(20),
                    cm.cornerRadius('lg'),
                    cm.overflow('hidden'),
                    cm.borderWidth(2),
                    cm.transition('all'),
                    cm.flexShrink(0),
                    idx === activeImage
                      ? cm.borderColor('primary')
                      : cm.cn(
                          cm.borderColor('outline-variant', undefined, 40),
                          cm.when({ on: 'hover' }).borderColor('on-surface-variant'),
                        ),
                  )}
                  aria-label={img.alt}
                >
                  {img.url ? (
                    <img
                      src={img.url}
                      alt={img.alt}
                      className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
                    />
                  ) : (
                    <div
                      className={cm.cn(
                        cm.w('full'),
                        cm.h('full'),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                      )}
                      style={{
                        background:
                          'linear-gradient(135deg, var(--color-bid-panel), var(--mol-color-background-secondary))',
                      }}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}
                        aria-hidden="true"
                      >
                        image
                      </span>
                    </div>
                  )}
                </button>
              ))}
            </div>
          ) : null}
        </section>

        {/* Bid panel + details */}
        <section
          className={cm.cn(cm.when({ from: 'lg' }).columnSpan(5), cm.spaceBetween(6, 'vertical'))}
        >
          <header className={cm.stack(2)}>
            <div className={cm.flex({ align: 'start', justify: 'between', gap: 'md' })}>
              <div className={cm.stack(2)}>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('primary'),
                  )}
                >
                  {data.category}
                </p>
                <h1
                  className={cm.cn(
                    cm.textSize('3xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {data.title}
                </h1>
                <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>{data.lot}</p>
              </div>
              <button
                type="button"
                onClick={handleToggleWatch}
                aria-pressed={watching}
                aria-label={
                  watching
                    ? t(
                        'auctionDetail.watchRemoveLabel',
                        {},
                        { defaultValue: 'Remove from watchlist' },
                      )
                    : t('auctionDetail.watchAddLabel', {}, { defaultValue: 'Save to watchlist' })
                }
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('full'),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.borderWidth(),
                  cm.transition('colors'),
                  cm.when({ on: 'disabled' }).opacity(60),
                  watching
                    ? cm.cn(
                        cm.borderColor('primary'),
                        cm.textColor('primary'),
                        cm.bgColor('primary', 10),
                      )
                    : cm.cn(
                        cm.borderColor('outline-variant'),
                        cm.textColor('on-surface'),
                        cm.when({ on: 'hover' }).borderColor('primary'),
                      ),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  {watching ? 'bookmark_added' : 'bookmark_add'}
                </span>
                {watching
                  ? t('auctionDetail.watching', {}, { defaultValue: 'Watching' })
                  : t('auctionDetail.watchAdd', {}, { defaultValue: 'Watch' })}
              </button>
            </div>
            {!watch.pending && watchStatus.message ? (
              <p
                role="status"
                data-testid="watch-status"
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.cornerRadius('lg'),
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  watchStatus.kind === 'success'
                    ? cm.cn(cm.textColor('success'), cm.bgColor('success', 10))
                    : cm.cn(cm.textColor('error'), cm.bgColor('error', 10)),
                )}
              >
                {watchStatus.message}
              </p>
            ) : null}
          </header>
          {bidStatus.kind !== 'idle' && bidStatus.message ? (
            <p
              role="status"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('lg'),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                bidStatus.kind === 'success'
                  ? cm.cn(cm.textColor('success'), cm.bgColor('success', 10))
                  : cm.cn(cm.textColor('error'), cm.bgColor('error', 10)),
              )}
            >
              {bidStatus.message}
            </p>
          ) : null}
          <BidPanelCard
            endsAtIso={data.ends_at}
            currentBidCents={data.current_bid_cents}
            bidIncrementCents={data.bid_increment_cents}
            buyNowCents={data.buy_now_cents ?? undefined}
            bidCount={data.bid_count}
            status={data.status}
            onPlaceBid={handlePlaceBid}
            onBuyNow={handleBuyNow}
          />
          <div
            className={cm.cn(
              cm.sp('p', 5),
              cm.cornerRadius('xl'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              'stack-y',
              cm.spaceBetween(4, 'vertical'),
            )}
          >
            <header className={cm.flex({ align: 'center', gap: 'sm' })}>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.w(10),
                  cm.h(10),
                  cm.cornerRadius('full'),
                  cm.textColor('white'),
                  cm.fontWeight('bold'),
                )}
                style={{
                  background:
                    'linear-gradient(135deg, var(--color-accent), var(--color-accent-hover))',
                }}
                aria-hidden="true"
              >
                {data.seller.name.charAt(0)}
              </div>
              <div className={cm.stack(0)}>
                <Link
                  to={`/sellers/${data.seller.handle}`}
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                  )}
                >
                  {data.seller.name}
                </Link>
                {data.seller.sales > 0 ? (
                  <p className={cm.cn(cm.textSize('xs'), cm.textMuted)}>
                    ★ {data.seller.rating.toFixed(2)} ·{' '}
                    {t(
                      'auctionDetail.sellerSales',
                      { count: data.seller.sales },
                      { defaultValue: '{{count}} sales' },
                    )}
                  </p>
                ) : null}
              </div>
            </header>
            <dl
              className={cm.cn(cm.display('grid'), cm.gridColumns(2), cm.gap(3), cm.textSize('sm'))}
            >
              <div>
                <dt
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textMuted,
                    cm.textTransform('uppercase'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('widest'),
                  )}
                >
                  {t('auctionDetail.shippingFrom', {}, { defaultValue: 'Ships from' })}
                </dt>
                <dd className={cm.cn(cm.fontWeight('semibold'))}>{data.shipping_from}</dd>
              </div>
              <div>
                <dt
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textMuted,
                    cm.textTransform('uppercase'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('widest'),
                  )}
                >
                  {t('auctionDetail.returnWindow', {}, { defaultValue: 'Returns' })}
                </dt>
                <dd className={cm.cn(cm.fontWeight('semibold'))}>
                  {t(
                    'auctionDetail.returnDays',
                    { count: data.return_window_days },
                    { defaultValue: '{{count}} days' },
                  )}
                </dd>
              </div>
            </dl>
          </div>
        </section>
      </div>

      {/* Provenance & history · Specifications · Latest bids */}
      <section
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(12),
          cm.gap(8),
        )}
      >
        <div
          className={cm.cn(
            cm.when({ from: 'lg' }).columnSpan(7),
            'stack-y',
            cm.spaceBetween(6, 'vertical'),
          )}
        >
          <article
            className={cm.cn(
              cm.sp('p', 6),
              cm.cornerRadius('xl'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              'stack-y',
              cm.spaceBetween(3, 'vertical'),
            )}
          >
            <h3
              className={cm.cn(
                cm.textSize('xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('auctionDetail.provenanceHeading', {}, { defaultValue: 'Provenance & History' })}
            </h3>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.lineHeight('relaxed'),
              )}
            >
              {data.description ||
                t(
                  'auctionDetail.noDescription',
                  {},
                  { defaultValue: 'No description provided yet.' },
                )}
            </p>
            <dl
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'sm' }).gridColumns(2),
                cm.gap(3),
                cm.textSize('sm'),
                cm.sp('pt', 3),
                cm.borderWidth(undefined, 'top'),
                cm.borderColor('outline-variant', undefined, 40),
              )}
            >
              <div>
                <dt
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textMuted,
                    cm.textTransform('uppercase'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('widest'),
                  )}
                >
                  {t('auctionDetail.provenanceConsignor', {}, { defaultValue: 'Consignor' })}
                </dt>
                <dd className={cm.cn(cm.fontWeight('semibold'))}>
                  <Link
                    to={`/sellers/${data.seller.handle}`}
                    className={cm.when({ on: 'hover' }).textDecoration('underline')}
                  >
                    {data.seller.name}
                  </Link>
                </dd>
              </div>
              <div>
                <dt
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textMuted,
                    cm.textTransform('uppercase'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('widest'),
                  )}
                >
                  {t('auctionDetail.provenanceDocs', {}, { defaultValue: 'Documentation' })}
                </dt>
                <dd className={cm.cn(cm.fontWeight('semibold'))}>
                  {t(
                    'auctionDetail.provenanceDocsValue',
                    {},
                    { defaultValue: 'Available on request' },
                  )}
                </dd>
              </div>
            </dl>
          </article>

          <article
            className={cm.cn(
              cm.sp('p', 6),
              cm.cornerRadius('xl'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              'stack-y',
              cm.spaceBetween(3, 'vertical'),
            )}
          >
            <h3
              className={cm.cn(
                cm.textSize('xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('auctionDetail.specificationsHeading', {}, { defaultValue: 'Specifications' })}
            </h3>
            <dl
              className={cm.cn(
                cm.cornerRadius('lg'),
                cm.overflow('hidden'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.textSize('sm'),
              )}
            >
              {(
                [
                  {
                    dt: t('auctionDetail.specCategory', {}, { defaultValue: 'Category' }),
                    dd: data.category,
                  },
                  {
                    dt: t('auctionDetail.specLot', {}, { defaultValue: 'Lot' }),
                    dd: data.lot,
                  },
                  {
                    dt: t('auctionDetail.specEnds', {}, { defaultValue: 'Auction ends' }),
                    dd: new Date(data.ends_at).toLocaleString(undefined, {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    }),
                  },
                  {
                    dt: t('auctionDetail.specIncrement', {}, { defaultValue: 'Bid increment' }),
                    dd: fmt(data.bid_increment_cents),
                  },
                  {
                    dt: t('auctionDetail.specBuyNow', {}, { defaultValue: 'Buy now' }),
                    dd: data.buy_now_cents
                      ? fmt(data.buy_now_cents)
                      : t('auctionDetail.specBuyNowOff', {}, { defaultValue: 'Disabled' }),
                  },
                  {
                    dt: t('auctionDetail.shippingFrom', {}, { defaultValue: 'Ships from' }),
                    dd: data.shipping_from,
                  },
                  {
                    dt: t('auctionDetail.returnWindow', {}, { defaultValue: 'Returns' }),
                    dd: t(
                      'auctionDetail.returnDays',
                      { count: data.return_window_days },
                      { defaultValue: '{{count}} days' },
                    ),
                  },
                ] as const
              ).map((row, i) => (
                <div
                  key={row.dt}
                  className={cm.cn(
                    cm.grid({ gap: 'sm' }),
                    cm.gridColumns(3),
                    i % 2 === 0 ? cm.bgColor('surface-container-low') : '',
                    i > 0
                      ? cm.cn(
                          cm.borderWidth(undefined, 'top'),
                          cm.borderColor('outline-variant', undefined, 40),
                        )
                      : '',
                  )}
                >
                  <dt
                    className={cm.cn(
                      cm.sp('p', 3),
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {row.dt}
                  </dt>
                  <dd
                    className={cm.cn(
                      cm.sp('p', 3),
                      cm.columnSpan(2),
                      cm.textColor('on-surface'),
                      cm.borderWidth(undefined, 'left'),
                      cm.borderColor('outline-variant', undefined, 40),
                    )}
                  >
                    {row.dd}
                  </dd>
                </div>
              ))}
            </dl>
          </article>
        </div>

        <article
          className={cm.cn(
            cm.sp('p', 6),
            cm.when({ from: 'lg' }).columnSpan(5),
            cm.cornerRadius('xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            'stack-y',
            cm.spaceBetween(3, 'vertical'),
            cm.alignSelf('start'),
          )}
        >
          <header className={cm.flex({ align: 'center', justify: 'between', gap: 'sm' })}>
            <h3
              className={cm.cn(
                cm.textSize('xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('auctionDetail.latestBidsHeading', {}, { defaultValue: 'Latest Bids' })}
            </h3>
            {data.bid_count > 0 ? (
              <button
                type="button"
                onClick={() => setShowAllBids((v) => !v)}
                aria-expanded={showAllBids}
                data-mol-id="auction-detail-bids-view-all"
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                )}
              >
                {t(
                  'auctionDetail.viewAllBids',
                  { count: data.bid_count },
                  { defaultValue: 'View all ({{count}})' },
                )}
              </button>
            ) : null}
          </header>
          {data.bid_history.length === 0 ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
              {t('auctionDetail.noBids', {}, { defaultValue: 'No bids yet — be the first.' })}
            </p>
          ) : (
            <ul className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant'))}>
              {(showAllBids ? data.bid_history : data.bid_history.slice(0, 5)).map((b) => (
                <li
                  key={b.id}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('py', 3),
                  )}
                  style={
                    b.you
                      ? {
                          background: 'color-mix(in srgb, var(--color-primary) 8%, transparent)',
                          marginInline: '-0.5rem',
                          paddingInline: '0.5rem',
                          borderRadius: '0.5rem',
                        }
                      : undefined
                  }
                >
                  <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                    <div
                      className={cm.cn(
                        cm.w(8),
                        cm.h(8),
                        cm.cornerRadius('full'),
                        cm.textColor('white'),
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                      )}
                      style={{
                        background: b.you
                          ? 'var(--mol-color-primary)'
                          : 'var(--mol-color-text-secondary)',
                      }}
                    >
                      {b.bidder.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('bold'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {b.you ? t('nav.you', {}, { defaultValue: 'You' }) : b.bidder}
                      </p>
                      <p className={cm.cn(cm.textSize('xs'), cm.textMuted)}>
                        {fmtRelative(b.placed_at)}
                      </p>
                    </div>
                  </div>
                  <span
                    className={cm.cn(
                      cm.textSize('base'),
                      cm.fontWeight('extrabold'),
                      cm.tabularNumbers,
                    )}
                    style={{ color: 'var(--color-primary)' }}
                  >
                    {fmt(b.amount_cents)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </article>
      </section>
    </div>
  )
}

export default AuctionDetail
