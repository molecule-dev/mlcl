import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { TicketStub } from '../components/TicketStub.js'

interface TicketRow {
  id: string
  ref_code: string
  qr_payload?: string
  status?: string
}

interface OrderRow {
  id: string
  user_id: string
  event_id: string
  tier_id?: string | null
  quantity: number
  subtotal_cents: number
  fees_cents: number
  total_cents: number
  currency?: string
  status: string
  confirmation_code?: string
  created_at: string
  tickets?: TicketRow[]
}

interface EventRow {
  id: string
  title: string
  start_date: string
  start_time?: string | null
  venue?: string | null
  venue_address?: string | null
  city?: string | null
}

interface TierRow {
  id: string
  name: string
  description?: string | null
}

function fmt(cents: number): string {
  return `$${(cents / 100).toLocaleString(undefined, { minimumFractionDigits: 2 })}`
}

function fmtWhen(iso: string, time?: string | null): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const wk = d.toLocaleDateString(undefined, { weekday: 'short' })
  const dt = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  return `${wk} · ${dt}${time ? ` · ${time}` : ''}`
}

export function OrderConfirmation() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const [searchParams] = useSearchParams()
  const sessionId = searchParams.get('session_id')
  const http = useHttpClient()
  const [order, setOrder] = useState<OrderRow | null>(null)
  const [event, setEvent] = useState<EventRow | null>(null)
  const [tier, setTier] = useState<TierRow | null>(null)
  const [tickets, setTickets] = useState<TicketRow[]>([])
  const [profileName, setProfileName] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // Conversion tracking fires exactly once per order, even if the effect
  // re-runs (session_id landing, StrictMode double-invoke, back-navigation).
  const trackedPurchaseRef = useRef<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    async function load() {
      setLoading(true)
      setError(null)
      try {
        const orderRes = await http.get(`/api/orders/${id}`)
        if (cancelled) return
        let ord = orderRes.data as OrderRow
        // Stripe redirected back with session_id but webhook hasn't
        // fulfilled the order yet (typical when running locally
        // without Stripe webhook forwarding). Simulate fulfillment.
        if (sessionId && ord.status !== 'paid') {
          try {
            const sim = await http.post('/api/orders/simulate', { order_id: ord.id })
            if (sim.data && (sim.data as OrderRow).status === 'paid') {
              ord = sim.data as OrderRow
            }
          } catch (_error) {
            /* fall through — UI will display pending state */
          }
        }
        if (ord.status === 'paid' && trackedPurchaseRef.current !== ord.id) {
          trackedPurchaseRef.current = ord.id
          void track({
            name: 'ticket.purchased',
            properties: {
              order_id: ord.id,
              event_id: ord.event_id,
              tier_id: ord.tier_id ?? undefined,
              quantity: ord.quantity,
              total_cents: ord.total_cents,
            },
          })
        }
        setOrder(ord)
        const [evtRes, profileRes, tierRes, ticketsRes] = await Promise.all([
          http.get(`/api/events/${ord.event_id}`).catch(() => ({ data: null })),
          http.get('/api/profile/me').catch(() => ({ data: null })),
          ord.tier_id
            ? http.get(`/api/ticket-tiers/${ord.tier_id}`).catch(() => ({ data: null }))
            : Promise.resolve({ data: null }),
          // Order-issued tickets are returned in the POST response but the
          // detail endpoint doesn't include them. Pull tickets owned by this
          // user that belong to the order's event.
          http
            .get(`/api/tickets?event_id=${encodeURIComponent(String(ord.event_id))}`)
            .catch(() => ({ data: [] })),
        ])
        if (cancelled) return
        setEvent(evtRes.data as EventRow | null)
        const profile = profileRes.data as {
          displayName?: string
          firstName?: string
          lastName?: string
        } | null
        if (profile) {
          setProfileName(
            profile.displayName?.trim() ||
              [profile.firstName, profile.lastName].filter(Boolean).join(' ') ||
              '',
          )
        }
        setTier(tierRes.data as TierRow | null)
        const allTickets = (ticketsRes.data as TicketRow[]) ?? []
        // The order's tickets all share the same order_id; we don't have it
        // on TicketRow here so we use embedded tickets if present, else show
        // every ticket for this event/user (close enough for confirmation).
        setTickets(
          ord.tickets && ord.tickets.length > 0 ? ord.tickets : allTickets.slice(0, ord.quantity),
        )
      } catch (e) {
        if (!cancelled) setError((e as Error).message ?? 'Failed to load order')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [http, id, sessionId])

  if (loading) {
    return (
      <div
        className={cm.cn(cm.sp('p', 8), cm.textCenter, cm.textMuted)}
        data-mol-id="page-order-confirmation"
      >
        {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
      </div>
    )
  }
  if (error || !order) {
    return (
      <div className={cm.cn(cm.sp('p', 8), cm.textCenter)} data-mol-id="page-order-confirmation">
        <p role="alert" className={cm.cn(cm.textColor('error'), cm.fontWeight('bold'))}>
          {error ?? t('orderConfirmation.notFound', {}, { defaultValue: 'Order not found.' })}
        </p>
        <Link
          to="/my-tickets"
          className={cm.cn(
            cm.display('inline-block'),
            cm.sp('mt', 4),
            cm.textColor('primary'),
            cm.fontWeight('bold'),
          )}
        >
          {t('orderConfirmation.backToTickets', {}, { defaultValue: 'Back to my tickets' })}
        </Link>
      </div>
    )
  }

  const subtotal = order.subtotal_cents
  const fees = order.fees_cents
  const total = order.total_cents

  return (
    <div
      className={cm.cn(
        cm.sp('p', 8),
        cm.stack(8),
        cm.maxW('5xl'),
        cm.w('full'),
        cm.sp('mx', 'auto'),
      )}
      data-mol-id="page-order-confirmation"
    >
      {/* Celebration hero */}
      <section
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius('3xl'),
          cm.sp('p', 10),
          cm.when({ from: 'md' }).sp('p', 14),
          cm.textColor('white'),
          cm.shadow('2xl'),
          cm.shadowColor('primary', 30),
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
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridTemplate([{ fr: 1 }, 'auto']),
            cm.gap(8),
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
                cm.opacity(80),
                cm.sp('mb', 3),
              )}
              data-mol-id="confirmation-code"
            >
              {t(
                'orderConfirmation.eyebrow',
                { ref: order.confirmation_code ?? order.id },
                { defaultValue: 'Order #{{ref}}' },
              )}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('5xl'),
                cm.when({ from: 'md' }).textSize('6xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 1.05 }),
              )}
            >
              {order.status === 'paid'
                ? t('orderConfirmation.heading', {}, { defaultValue: 'You’re in!' })
                : order.status === 'refunded'
                  ? t(
                      'orderConfirmation.headingRefunded',
                      {},
                      { defaultValue: 'This order was refunded.' },
                    )
                  : t(
                      'orderConfirmation.headingProcessing',
                      {},
                      { defaultValue: 'Order processing' },
                    )}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.sp('mt', 3),
                cm.maxW('md'),
                cm.textColor('white', 85),
                cm.lineHeight('relaxed'),
              )}
            >
              {order.status === 'paid'
                ? t(
                    'orderConfirmation.body',
                    {},
                    {
                      defaultValue:
                        'Your QR tickets are ready. Open them from My Tickets to scan at the door.',
                    },
                  )
                : t(
                    'orderConfirmation.bodyOther',
                    { status: order.status },
                    { defaultValue: 'Order status: {{status}}.' },
                  )}
            </p>
            <div
              className={cm.cn(
                cm.sp('mt', 6),
                cm.display('flex'),
                cm.flexWrap('wrap'),
                cm.alignItems('center'),
                cm.gap(3),
              )}
            >
              <Link
                to="/my-tickets"
                data-mol-id="open-my-tickets"
                className={cm.cn(
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface'),
                  cm.textColor('primary'),
                  cm.fontWeight('bold'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.shadow('md'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  qr_code_2
                </span>
                {t('orderConfirmation.openLibrary', {}, { defaultValue: 'Open my tickets' })}
              </Link>
            </div>
          </div>
          <div className={cm.cn(cm.position('relative'))}>
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 15),
                cm.blur('2xl'),
              )}
              aria-hidden="true"
            />
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.w(32),
                cm.h(32),
                cm.cornerRadius('full'),
                cm.bgColor('surface'),
                cm.textColor('primary'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.shadow('lg'),
              )}
            >
              <span
                className={cm.cn('material-symbols-outlined')}
                style={{ fontSize: '4rem', fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                check_circle
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Tickets */}
      <section className={cm.cn(cm.stack(4))}>
        <header className={cm.flex({ align: 'baseline', justify: 'between' })}>
          <h2
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('orderConfirmation.ticketsHeading', {}, { defaultValue: 'Your tickets' })}
          </h2>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
            data-mol-id="ticket-count"
          >
            {t(
              'orderConfirmation.ticketsCount',
              { count: tickets.length || order.quantity },
              { defaultValue: '{{count}} passes' },
            )}
          </span>
        </header>
        <div className={cm.cn(cm.stack(4))} data-mol-id="ticket-list">
          {tickets.length === 0 ? (
            <p className={cm.cn(cm.textCenter, cm.sp('py', 6), cm.textMuted)}>
              {t(
                'orderConfirmation.noTickets',
                {},
                { defaultValue: 'Tickets are being issued — refresh in a moment.' },
              )}
            </p>
          ) : null}
          {tickets.map((tk) => (
            <TicketStub
              key={tk.id}
              eventName={event?.title ?? t('ticket.eventFallback', {}, { defaultValue: 'Event' })}
              tier={tier?.name ?? '—'}
              holderName={
                profileName || t('ticket.holderFallback', {}, { defaultValue: 'Ticket holder' })
              }
              whenLabel={event ? fmtWhen(event.start_date, event.start_time) : '—'}
              venueName={event?.venue ?? '—'}
              venueAddress={event?.venue_address ?? ''}
              refCode={tk.ref_code}
              qrSlug={tk.ref_code}
              status={{
                label:
                  order.status === 'paid'
                    ? t('orderConfirmation.status.active', {}, { defaultValue: 'Active' })
                    : order.status === 'refunded'
                      ? t('orderConfirmation.status.refunded', {}, { defaultValue: 'Refunded' })
                      : order.status,
                tone:
                  order.status === 'paid'
                    ? 'active'
                    : order.status === 'refunded'
                      ? 'refunded'
                      : 'used',
              }}
            />
          ))}
        </div>
      </section>

      {/* Order summary */}
      <div
        className={cm.cn(
          cm.grid({ gap: 'lg' }),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(2),
          cm.alignItems('start'),
        )}
      >
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.shadow('sm'),
            'stack-y',
            cm.spaceBetween(4, 'vertical'),
          )}
        >
          <h3
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('nav.orderSummary', {}, { defaultValue: 'Order summary' })}
          </h3>
          <ul className={cm.cn(cm.stack(2))}>
            <li className={cm.flex({ align: 'baseline', justify: 'between' })}>
              <div>
                <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'))}>
                  {order.quantity} ×{' '}
                  {tier?.name ??
                    t('orderConfirmation.tierFallback', {}, { defaultValue: 'Ticket' })}
                </p>
                {tier?.description ? (
                  <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {tier.description}
                  </p>
                ) : null}
              </div>
              <span className={cm.cn(cm.textSize('sm'), cm.tabularNumbers, cm.fontWeight('bold'))}>
                {fmt(subtotal)}
              </span>
            </li>
          </ul>
          <hr className={cm.cn(cm.borderColor('outline-variant', undefined, 40))} />
          <div className={cm.cn(cm.stack(1))}>
            <div className={cm.flex({ align: 'baseline', justify: 'between' })}>
              <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t('nav.subtotal', {}, { defaultValue: 'Subtotal' })}
              </span>
              <span className={cm.cn(cm.textSize('sm'), cm.tabularNumbers)}>{fmt(subtotal)}</span>
            </div>
            <div className={cm.flex({ align: 'baseline', justify: 'between' })}>
              <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t('orderConfirmation.fees', {}, { defaultValue: 'Service fee' })}
              </span>
              <span className={cm.cn(cm.textSize('sm'), cm.tabularNumbers)}>{fmt(fees)}</span>
            </div>
          </div>
          <hr className={cm.cn(cm.borderColor('outline-variant', undefined, 40))} />
          <div className={cm.flex({ align: 'baseline', justify: 'between' })}>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('nav.total', {}, { defaultValue: 'Total' })}
            </span>
            <span
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('extrabold'),
                cm.tabularNumbers,
                cm.letterSpacing('tight'),
              )}
              style={{ color: 'var(--color-primary)' }}
              data-mol-id="order-total"
            >
              {fmt(total)}
            </span>
          </div>
        </section>

        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            'stack-y',
            cm.spaceBetween(4, 'vertical'),
          )}
          style={{ background: 'var(--color-background)' }}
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
            {t('orderConfirmation.nextEyebrow', {}, { defaultValue: 'What’s next' })}
          </p>
          <h3
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('orderConfirmation.nextHeading', {}, { defaultValue: 'Get ready for showtime' })}
          </h3>
          <ul className={cm.cn(cm.stack(3))}>
            <li className={cm.cn(cm.flex({ align: 'start', gap: 'sm' }))}>
              <span
                className={cm.cn(
                  cm.w(9),
                  cm.h(9),
                  cm.cornerRadius('xl'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                )}
                style={{
                  background: 'var(--color-background-tertiary)',
                  color: 'var(--color-primary)',
                }}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  qr_code_2
                </span>
              </span>
              <div className={cm.stack(0)}>
                <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'))}>
                  {t('orderConfirmation.next.qrTitle', {}, { defaultValue: 'Open your QR pass' })}
                </p>
                <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'orderConfirmation.next.qrBody',
                    {},
                    { defaultValue: 'Each ticket has a unique reference. Show it at check-in.' },
                  )}
                </p>
              </div>
            </li>
            <li className={cm.cn(cm.flex({ align: 'start', gap: 'sm' }))}>
              <span
                className={cm.cn(
                  cm.w(9),
                  cm.h(9),
                  cm.cornerRadius('xl'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                )}
                style={{
                  background: 'var(--color-background-tertiary)',
                  color: 'var(--color-primary)',
                }}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  group
                </span>
              </span>
              <div className={cm.stack(0)}>
                <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'))}>
                  {t(
                    'orderConfirmation.next.transferTitle',
                    {},
                    { defaultValue: 'Transfer to a friend' },
                  )}
                </p>
                <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'orderConfirmation.next.transferBody',
                    {},
                    { defaultValue: 'Open a ticket and tap Transfer to email it to someone else.' },
                  )}
                </p>
              </div>
            </li>
          </ul>
        </section>
      </div>
    </div>
  )
}

export default OrderConfirmation
