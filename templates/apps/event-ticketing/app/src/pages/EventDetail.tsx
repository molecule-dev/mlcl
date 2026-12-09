import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface EventDetailRow {
  id: string
  title: string
  description?: string | null
  category: string
  start_date: string
  end_date?: string | null
  start_time?: string | null
  end_time?: string | null
  venue?: string | null
  venue_address?: string | null
  city?: string | null
  cover_image_key?: string | null
  organizer_user_id?: string | null
  tags?: string[] | null
}

interface TicketTierRow {
  id: string
  name: string
  description?: string | null
  price_cents: number
  quantity_total: number
  quantity_sold: number
}

function fmtDate(iso: string): { weekday: string; date: string; time: string } {
  const d = new Date(iso)
  return {
    weekday: d.toLocaleDateString(undefined, { weekday: 'long' }),
    date: d.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }),
    time: d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }),
  }
}

function fmtPrice(cents: number): string {
  return `$${(cents / 100).toLocaleString(undefined, { minimumFractionDigits: 2 })}`
}

export function EventDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { isAuthenticated, user } = useAuth<{ id?: string }>()
  const { id } = useParams()
  const [event, setEvent] = useState<EventDetailRow | null>(null)
  const [tiers, setTiers] = useState<TicketTierRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [purchasing, setPurchasing] = useState(false)
  const [purchaseError, setPurchaseError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    async function load() {
      setLoading(true)
      setError(null)
      try {
        const [evtRes, tierRes] = await Promise.all([
          http.get(`/api/events/${id}`),
          http.get(`/api/ticket-tiers?event_id=${encodeURIComponent(String(id))}`),
        ])
        if (cancelled) return
        setEvent(evtRes.data as EventDetailRow)
        setTiers((tierRes.data as TicketTierRow[]) ?? [])
      } catch (e) {
        if (!cancelled) setError((e as Error).message ?? 'Failed to load event')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [http, id])

  const evt = event
  const list = tiers
  const start = evt ? fmtDate(evt.start_date) : null

  const subtotal = useMemo(() => {
    return list.reduce((sum, tier) => sum + (counts[tier.id] ?? 0) * tier.price_cents, 0)
  }, [list, counts])
  const totalCount = useMemo(() => Object.values(counts).reduce((a, b) => a + b, 0), [counts])
  const selectedTierId = useMemo(
    () => Object.entries(counts).find(([, qty]) => qty > 0)?.[0] ?? null,
    [counts],
  )

  function adjust(tierId: string, delta: number, available: number) {
    setCounts((prev) => {
      const cur = prev[tierId] ?? 0
      const next = Math.max(0, Math.min(available, cur + delta))
      const updated = { ...prev, [tierId]: next }
      if (delta > 0) {
        for (const k of Object.keys(updated)) {
          if (k !== tierId) updated[k] = 0
        }
      }
      return updated
    })
  }

  async function handlePurchase(e: React.MouseEvent) {
    e.preventDefault()
    if (!evt || !selectedTierId) return
    const quantity = counts[selectedTierId] ?? 0
    if (quantity === 0) return
    // Anonymous users are bounced to /signup with a return path so they
    // can complete the purchase right after creating an account.
    if (!isAuthenticated) {
      navigate(`/signup?redirect=${encodeURIComponent(`/events/${evt.id}`)}`)
      return
    }
    setPurchasing(true)
    setPurchaseError(null)
    try {
      const res = await http.post('/api/orders', {
        event_id: evt.id,
        tier_id: selectedTierId,
        quantity,
      })
      const order = res.data as { id: string; checkoutUrl?: string }
      void track({
        name: 'order.created',
        properties: { order_id: order.id, event_id: evt.id, tier_id: selectedTierId, quantity },
      })
      // Paid orders return a Stripe Checkout URL; the success_url
      // redirects the buyer back to /orders/:id/confirmation, which
      // finalizes (or simulates) fulfillment.
      if (order.checkoutUrl) {
        window.location.href = order.checkoutUrl
        return
      }
      navigate(`/orders/${order.id}/confirmation`)
    } catch (err) {
      setPurchaseError((err as Error).message ?? 'Could not complete checkout')
      setPurchasing(false)
    }
  }

  if (loading) {
    return (
      <div
        className={cm.cn(cm.sp('p', 8), cm.textCenter, cm.textMuted)}
        data-mol-id="page-event-detail"
      >
        {t('eventDetail.loading', {}, { defaultValue: 'Loading event…' })}
      </div>
    )
  }

  if (!evt || !start) {
    return (
      <div className={cm.cn(cm.sp('p', 8), cm.textCenter)} data-mol-id="page-event-detail">
        <p role="alert" className={cm.cn(cm.textColor('on-error'), cm.fontWeight('bold'))}>
          {t('eventDetail.notFound', {}, { defaultValue: error ?? 'Event not found.' })}
        </p>
        <Link
          to="/events"
          className={cm.cn(
            cm.display('inline-block'),
            cm.sp('mt', 4),
            cm.textColor('primary'),
            cm.fontWeight('bold'),
          )}
        >
          {t('eventDetail.back', {}, { defaultValue: 'Back to discover' })}
        </Link>
      </div>
    )
  }

  return (
    <div
      className={cm.cn(
        cm.sp('p', 8),
        cm.stack(8),
        cm.maxW('7xl'),
        cm.w('full'),
        cm.sp('mx', 'auto'),
      )}
      data-mol-id="page-event-detail"
    >
      {/* Hero banner */}
      <section
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius('3xl'),
          cm.textColor('white'),
          cm.shadow('2xl'),
          cm.shadowColor('primary', 30),
          cm.minH({ px: 360 }),
          cm.sp('p', 10),
          cm.when({ from: 'md' }).sp('p', 16),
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
        <div className={cm.cn(cm.position('relative'), cm.zIndex(10), cm.maxW('3xl'))}>
          <Link
            to="/events"
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(1),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('white', 70),
              cm.when({ on: 'hover' }).textColor('white'),
              cm.sp('mb', 6),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              arrow_back
            </span>
            {t('eventDetail.back', {}, { defaultValue: 'Back to discover' })}
          </Link>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.opacity(80),
              cm.sp('mb', 3),
            )}
          >
            {evt.category}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('6xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.lineHeight({ ratio: 1.05 }),
            )}
          >
            {evt.title}
          </h1>
          <div
            className={cm.cn(
              cm.sp('mt', 6),
              cm.display('flex'),
              cm.flexWrap('wrap'),
              cm.alignItems('center'),
              cm.columnGap(6),
              cm.rowGap(3),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
            )}
          >
            <span className={cm.flex({ align: 'center', gap: 'xs' })}>
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                event
              </span>
              {start.weekday} · {start.date}
            </span>
            <span className={cm.flex({ align: 'center', gap: 'xs' })}>
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                schedule
              </span>
              {evt.start_time ?? start.time} {evt.end_time ? `– ${evt.end_time}` : null}
            </span>
            {evt.venue ? (
              <span className={cm.flex({ align: 'center', gap: 'xs' })}>
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  place
                </span>
                {evt.venue}
                {evt.city ? ` · ${evt.city}` : ''}
              </span>
            ) : null}
          </div>
        </div>
      </section>

      <div
        className={cm.cn(
          cm.grid({ gap: 'lg' }),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(3),
          cm.alignItems('start'),
        )}
      >
        {/* Left — about + venue + organizer */}
        <div
          className={cm.cn(
            cm.when({ from: 'lg' }).columnSpan(2),
            'stack-y',
            cm.spaceBetween(8, 'vertical'),
          )}
        >
          <article
            className={cm.cn(
              cm.sp('p', 8),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.shadow('sm'),
              'stack-y',
              cm.spaceBetween(3, 'vertical'),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('nav.about', {}, { defaultValue: 'About' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('eventDetail.aboutHeading', {}, { defaultValue: 'What to expect' })}
            </h2>
            {evt.description ? (
              <p
                className={cm.cn(
                  cm.textSize('base'),
                  cm.textColor('on-surface-variant'),
                  cm.lineHeight('relaxed'),
                )}
              >
                {evt.description}
              </p>
            ) : null}
            {Array.isArray(evt.tags) && evt.tags.length > 0 ? (
              <div
                className={cm.cn(
                  cm.sp('mt', 4),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(3),
                  cm.flexWrap('wrap'),
                )}
              >
                {evt.tags.map((tag) => (
                  <span
                    key={tag}
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.cornerRadius('full'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.bgColor('surface-container-low'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {tag}
                  </span>
                ))}
              </div>
            ) : null}
          </article>

          <article
            className={cm.cn(
              cm.sp('p', 8),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.shadow('sm'),
              'stack-y',
              cm.spaceBetween(4, 'vertical'),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('eventDetail.venueEyebrow', {}, { defaultValue: 'Venue' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {evt.venue ??
                t('eventDetail.venueTbd', {}, { defaultValue: 'Venue to be announced' })}
            </h2>
            {evt.venue_address ? (
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {evt.venue_address}
                {evt.city ? `, ${evt.city}` : ''}
              </p>
            ) : null}
            <div
              className={cm.cn(
                cm.sp('mt', 2),
                cm.h(48),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.position('relative'),
                cm.overflow('hidden'),
              )}
              style={{
                background:
                  'linear-gradient(135deg, var(--color-background), var(--color-background-tertiary))',
              }}
              aria-hidden="true"
            >
              <span
                className={cm.cn(
                  cm.position('absolute'),
                  cm.inset(0),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.iconGlyphFont,
                  cm.textSize('5xl'),
                  cm.textColor('primary', 50),
                )}
              >
                map
              </span>
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('right', 4),
                  cm.offset('top', 4),
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.cornerRadius('full'),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.bgColor('surface', 95),
                  cm.shadow('md'),
                  cm.textColor('primary'),
                )}
              >
                {t('eventDetail.directions', {}, { defaultValue: 'Get directions →' })}
              </div>
            </div>
          </article>
        </div>

        {/* Right — ticket tier selector */}
        <aside
          className={cm.cn(
            cm.when({ from: 'lg' }).position('sticky'),
            cm.when({ from: 'lg' }).offset('top', 6),
            'stack-y',
            cm.spaceBetween(4, 'vertical'),
          )}
        >
          <article
            className={cm.cn(
              cm.sp('p', 6),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface'),
              cm.borderWidth(2),
              cm.borderColor('primary', undefined, 30),
              cm.shadow('lg'),
              cm.shadowColor('primary', 10),
              'stack-y',
              cm.spaceBetween(5, 'vertical'),
            )}
          >
            <header className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
              <h3
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('eventDetail.ticketsHeading', {}, { defaultValue: 'Tickets' })}
              </h3>
              <span
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.sp('px', 2),
                  cm.sp('py', 1),
                  cm.cornerRadius('full'),
                )}
                style={{ background: 'var(--color-success-light)', color: 'var(--color-success)' }}
              >
                {t('eventDetail.onSale', {}, { defaultValue: 'On sale' })}
              </span>
            </header>
            <div className={cm.cn(cm.stack(3))}>
              {list.length === 0 ? (
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.textAlign('center'),
                    cm.sp('py', 4),
                  )}
                >
                  {t(
                    'eventDetail.noTiers',
                    {},
                    { defaultValue: 'No ticket tiers have been published yet.' },
                  )}
                </p>
              ) : null}
              {list.map((tier) => {
                const available = Math.max(0, tier.quantity_total - tier.quantity_sold)
                const lowStock = available > 0 && available <= 50
                const soldOut = available === 0
                const count = counts[tier.id] ?? 0
                return (
                  <div
                    key={tier.id}
                    className={cm.cn(cm.sp('p', 4), cm.cornerRadius('xl'), cm.borderWidth())}
                    style={{
                      borderStyle: 'dashed',
                      borderColor: 'var(--color-border-secondary)',
                      background: 'var(--color-background)',
                    }}
                  >
                    <div className={cm.flex({ align: 'start', justify: 'between', gap: 'md' })}>
                      <div className={cm.cn(cm.stack(1), cm.flexFactor(1), cm.minW(0))}>
                        <p
                          className={cm.cn(
                            cm.textSize('sm'),
                            cm.fontWeight('extrabold'),
                            cm.textColor('on-surface'),
                          )}
                        >
                          {tier.name}
                        </p>
                        {tier.description ? (
                          <p
                            className={cm.cn(
                              cm.textSize('xs'),
                              cm.textColor('on-surface-variant'),
                              cm.lineHeight('snug'),
                            )}
                          >
                            {tier.description}
                          </p>
                        ) : null}
                        <p
                          className={cm.cn(
                            cm.textSize('lg'),
                            cm.fontWeight('extrabold'),
                            cm.tabularNumbers,
                            cm.letterSpacing('tight'),
                            cm.sp('mt', 1),
                          )}
                          style={{ color: 'var(--color-primary)' }}
                        >
                          {fmtPrice(tier.price_cents)}
                        </p>
                      </div>
                      {soldOut ? (
                        <span
                          className={cm.cn(
                            cm.sp('px', 3),
                            cm.sp('py', 1),
                            cm.cornerRadius('full'),
                            cm.textSize({ px: 10 }),
                            cm.fontWeight('black'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                            cm.textColor('white'),
                          )}
                          style={{ background: 'var(--color-error)' }}
                        >
                          {t('eventDetail.soldOut', {}, { defaultValue: 'Sold out' })}
                        </span>
                      ) : (
                        <div
                          className={cm.cn(
                            cm.flex({ align: 'center', gap: 'xs' }),
                            cm.flexShrink(0),
                          )}
                        >
                          <button
                            type="button"
                            aria-label={t(
                              'eventDetail.decrement',
                              {},
                              { defaultValue: 'Remove one' },
                            )}
                            disabled={count === 0}
                            onClick={() => adjust(tier.id, -1, available)}
                            className={cm.cn(
                              cm.w(9),
                              cm.h(9),
                              cm.cornerRadius('lg'),
                              cm.borderWidth(),
                              cm.borderColor('primary', undefined, 40),
                              cm.textColor('primary'),
                              cm.fontWeight('bold'),
                              cm.when({ on: 'disabled' }).opacity(40),
                              cm.when({ on: 'hover' }).bgColor('primary', 5),
                            )}
                          >
                            −
                          </button>
                          <span
                            className={cm.cn(
                              cm.w(7),
                              cm.textAlign('center'),
                              cm.fontWeight('bold'),
                              cm.tabularNumbers,
                            )}
                          >
                            {count}
                          </span>
                          <button
                            type="button"
                            aria-label={t('eventDetail.increment', {}, { defaultValue: 'Add one' })}
                            onClick={() => adjust(tier.id, +1, available)}
                            disabled={count >= available}
                            className={cm.cn(
                              cm.w(9),
                              cm.h(9),
                              cm.cornerRadius('lg'),
                              cm.textColor('white'),
                              cm.fontWeight('bold'),
                              cm.when({ on: 'disabled' }).opacity(40),
                            )}
                            style={{
                              background:
                                'linear-gradient(135deg, var(--color-primary), var(--color-secondary))',
                            }}
                          >
                            +
                          </button>
                        </div>
                      )}
                    </div>
                    {lowStock ? (
                      <p
                        className={cm.cn(cm.textSize('xs'), cm.sp('mt', 2), cm.fontWeight('bold'))}
                        style={{ color: 'var(--color-warning)' }}
                      >
                        {t(
                          'eventDetail.lowStock',
                          { count: available },
                          { defaultValue: 'Only {{count}} left at this tier' },
                        )}
                      </p>
                    ) : null}
                  </div>
                )
              })}
            </div>

            <div
              className={cm.cn(
                cm.sp('p', 4),
                cm.cornerRadius('xl'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('between'),
              )}
              style={{ background: 'var(--color-background-secondary)' }}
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
                  {t('nav.subtotal', {}, { defaultValue: 'Subtotal' })}
                </p>
                <p
                  className={cm.cn(
                    cm.textSize('2xl'),
                    cm.fontWeight('extrabold'),
                    cm.tabularNumbers,
                    cm.letterSpacing('tight'),
                  )}
                  style={{ color: 'var(--color-primary)' }}
                >
                  {fmtPrice(subtotal)}
                </p>
              </div>
              <button
                type="button"
                disabled={totalCount === 0 || purchasing || !selectedTierId || !!selectedTierId}
                onClick={handlePurchase}
                data-mol-id="purchase-tickets-button"
                className={cm.cn(
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.cornerRadius('full'),
                  cm.textColor('white'),
                  cm.fontWeight('bold'),
                  cm.shadow('md'),
                  cm.shadowColor('primary', 30),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.transition('transform'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  totalCount === 0 || purchasing
                    ? cm.cn(cm.opacity(50), cm.cursor('not-allowed'))
                    : '',
                )}
                style={{
                  background:
                    'linear-gradient(135deg, var(--color-primary), var(--color-secondary))',
                }}
              >
                {purchasing
                  ? t('eventDetail.purchasing', {}, { defaultValue: 'Processing…' })
                  : !isAuthenticated
                    ? t(
                        'eventDetail.signInToBuy',
                        { count: totalCount },
                        { defaultValue: 'Sign in to buy · {{count}}' },
                      )
                    : t(
                        'eventDetail.checkout',
                        { count: totalCount },
                        { defaultValue: 'Buy now · {{count}}' },
                      )}
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </div>
            {purchaseError ? (
              <p
                role="alert"
                className={cm.cn(cm.textSize('xs'), cm.textColor('error'), cm.fontWeight('bold'))}
              >
                {purchaseError}
              </p>
            ) : null}
          </article>

          {/* Organizer-only: the attendees endpoint 404s for anyone else. */}
          {isAuthenticated && evt.organizer_user_id && user?.id === evt.organizer_user_id ? (
            <Link
              to={`/events/${evt.id}/attendees`}
              className={cm.cn(
                cm.sp('p', 4),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('between'),
                cm.when({ on: 'hover' }).translateY(-0.5),
                cm.when({ on: 'hover' }).shadow('sm'),
                cm.transition('all'),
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
                  {t('eventDetail.organizerTools', {}, { defaultValue: 'Organizer tools' })}
                </p>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                    cm.sp('mt', 0.5),
                  )}
                >
                  {t('eventDetail.attendeesCta', {}, { defaultValue: 'Attendees & check-in →' })}
                </p>
              </div>
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'), cm.textColor('primary'))}
                aria-hidden="true"
              >
                qr_code_scanner
              </span>
            </Link>
          ) : null}
        </aside>
      </div>
    </div>
  )
}

export default EventDetail
