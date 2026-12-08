import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AuctionCard } from '../components/AuctionCard.js'

interface SellerProfileData {
  handle: string
  name: string
  bio: string
  avatar_url?: string | null
  verified: boolean
  rating: number
  positive_pct: number
  review_count?: number
  total_sales: number
  member_since: string
  badges: string[]
  active_listings: Array<{
    id: string
    title: string
    category: string
    lot?: string
    current_bid_cents: number
    bid_count: number
    ends_at: string
    status?: 'live' | 'ending' | 'closed' | 'reserve_not_met'
  }>
  reviews: Array<{ id: string; bidder: string; stars: number; body: string; when: string }>
}

type Tab = 'active' | 'sold' | 'reviews' | 'about'

const TABS: readonly Tab[] = ['active', 'sold', 'reviews', 'about']

function parseTab(hash: string): Tab {
  const v = hash.replace(/^#/, '')
  return (TABS as readonly string[]).includes(v) ? (v as Tab) : 'active'
}

function fmtCount(n: number): string {
  return n.toLocaleString(undefined, { maximumFractionDigits: 0 })
}

export function SellerProfile() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { handle } = useParams<{ handle: string }>()
  const location = useLocation()
  const navigate = useNavigate()
  const tab = parseTab(location.hash)
  const setTab = (next: Tab) => {
    navigate({ pathname: location.pathname, hash: `#${next}` })
  }
  const [data, setData] = useState<SellerProfileData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setData(null)
    setLoading(true)
    setError(null)
    http
      .get<SellerProfileData>(`/api/sellers/${handle ?? ''}`)
      .then((res) => {
        if (cancelled) return
        const body = res.data as SellerProfileData | undefined
        if (!body || !body.handle) {
          setData(null)
        } else {
          setData(body)
        }
      })
      .catch((e: unknown) => {
        if (cancelled) return
        // 404s become a friendly "not found" copy so the page reads like
        // missing-resource rather than a network failure.
        const msg = e instanceof Error ? e.message : ''
        if (/404|not\s*found/i.test(msg)) {
          setError(
            t('sellerProfile.notFound', {}, { defaultValue: 'We could not find that seller.' }),
          )
        } else {
          setError(msg || t('sellerProfile.error', {}, { defaultValue: 'Could not load seller.' }))
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, handle, t])

  if (loading) {
    return (
      <div id="top">
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textMuted)}>
          {t('sellerProfile.loading', {}, { defaultValue: 'Loading seller profile…' })}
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
            t(
              'sellerProfile.unavailable',
              {},
              { defaultValue: 'This seller profile is unavailable.' },
            )}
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
          {t('sellerProfile.backToAuctions', {}, { defaultValue: 'Back to all auctions →' })}
        </Link>
      </div>
    )
  }

  return (
    <div
      id="top"
      className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('7xl'), cm.mxAuto, cm.stack(8))}
    >
      {/* Hero header */}
      <header
        className={cm.cn(
          cm.sp('p', 8),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius('3xl'),
          cm.textColor('white'),
          cm.shadow('2xl'),
        )}
        style={{
          background:
            'linear-gradient(135deg, var(--color-timer), #312419 60%, var(--mol-color-primary-dark))',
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
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'lg', wrap: 'wrap' }))}>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(24),
              cm.h(24),
              cm.cornerRadius('full'),
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
            )}
            style={{
              background:
                'linear-gradient(135deg, var(--mol-color-primary), var(--color-primary-gradient-end))',
            }}
          >
            {data.name.charAt(0)}
          </div>
          <div className={cm.cn(cm.stack(2), cm.flexFactor(1), cm.minW(0))}>
            <div className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
              <h1
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                )}
              >
                {data.name}
              </h1>
              {data.verified ? (
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.sp('px', 2),
                    cm.sp('py', 0.5),
                    cm.cornerRadius('full'),
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('white'),
                  )}
                  style={{ background: 'var(--color-accent)' }}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                    verified
                  </span>
                  {t('sellerProfile.verified', {}, { defaultValue: 'Verified' })}
                </span>
              ) : null}
            </div>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('white', 70))}>
              @{data.handle}
              {data.member_since
                ? ` · ${t('sellerProfile.memberSince', { year: data.member_since.slice(0, 4) }, { defaultValue: 'Member since {{year}}' })}`
                : ''}
            </p>
            <div className={cm.flex({ align: 'center', gap: 'lg', wrap: 'wrap' })}>
              {data.reviews.length > 0 ? (
                <>
                  <div>
                    <p
                      className={cm.cn(
                        cm.textSize('2xl'),
                        cm.fontWeight('extrabold'),
                        cm.tabularNumbers,
                      )}
                    >
                      ★ {data.rating.toFixed(2)}
                    </p>
                    <p
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.opacity(70),
                      )}
                    >
                      {t('sellerProfile.statRating', {}, { defaultValue: 'Buyer rating' })}
                    </p>
                  </div>
                  <div>
                    <p
                      className={cm.cn(
                        cm.textSize('2xl'),
                        cm.fontWeight('extrabold'),
                        cm.tabularNumbers,
                      )}
                    >
                      {data.positive_pct}%
                    </p>
                    <p
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.opacity(70),
                      )}
                    >
                      {t('sellerProfile.statPositive', {}, { defaultValue: 'Positive feedback' })}
                    </p>
                  </div>
                </>
              ) : (
                <div>
                  <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.opacity(90))}>
                    {t(
                      'sellerProfile.noRatingYet',
                      {},
                      { defaultValue: 'New seller — no buyer reviews yet.' },
                    )}
                  </p>
                </div>
              )}
              <div>
                <p
                  className={cm.cn(
                    cm.textSize('2xl'),
                    cm.fontWeight('extrabold'),
                    cm.tabularNumbers,
                  )}
                >
                  {data.total_sales}
                </p>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.opacity(70),
                  )}
                >
                  {t('sellerProfile.statSales', {}, { defaultValue: 'Items sold' })}
                </p>
              </div>
            </div>
          </div>
          {data.badges.length > 0 ? (
            <div className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
              {data.badges.map((b) => (
                <span
                  key={b}
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.cornerRadius('full'),
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.bgColor('surface', 15),
                    cm.backdropBlur('md'),
                  )}
                >
                  {b}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      </header>

      <nav
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 40),
        )}
        aria-label={t('sellerProfile.tabsLabel', {}, { defaultValue: 'Profile sections' })}
      >
        {(['active', 'sold', 'reviews', 'about'] as const).map((k) => {
          const active = k === tab
          const label = t(
            `sellerProfile.tab.${k}`,
            {},
            { defaultValue: k.charAt(0).toUpperCase() + k.slice(1) },
          )
          if (active) {
            return (
              <span
                key={k}
                aria-current="true"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                  cm.borderWidth(2, 'bottom'),
                  cm.textColor('primary'),
                )}
                style={{ borderBottomColor: 'var(--mol-color-primary)' }}
              >
                {label}
              </span>
            )
          }
          return (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
                cm.borderWidth(2, 'bottom'),
                cm.transition('colors'),
                cm.textColor('on-surface-variant'),
                cm.borderColor('transparent'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
              )}
            >
              {label}
            </button>
          )
        })}
      </nav>

      {tab === 'active' ? (
        data.active_listings.length === 0 ? (
          <p className={cm.cn(cm.sp('py', 12), cm.textCenter, cm.textMuted)}>
            {t(
              'sellerProfile.noActive',
              {},
              { defaultValue: 'This seller has no active listings.' },
            )}
          </p>
        ) : (
          <section
            className={cm.cn(
              cm.grid({ gap: 'md' }),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(3),
              cm.when({ from: 'xl' }).gridColumns(4),
            )}
          >
            {data.active_listings.map((l) => (
              <AuctionCard
                key={l.id}
                id={l.id}
                title={l.title}
                lot={l.lot ?? ''}
                category={l.category}
                imageAlt={l.title}
                currentBidCents={l.current_bid_cents}
                bidCount={l.bid_count}
                endsAtIso={l.ends_at}
                status={l.status ?? 'live'}
              />
            ))}
          </section>
        )
      ) : null}

      {/* About + recent reviews — the design shows these beside the active
          listings, so the default tab carries both (full lists stay on their
          tabs below). */}
      {tab === 'active' ? (
        <section
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'lg' }).gridColumns(12),
            cm.gap(6),
          )}
        >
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
            )}
          >
            <h3
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))} aria-hidden="true">
                info
              </span>
              {t('sellerProfile.aboutSellerHeading', {}, { defaultValue: 'About Seller' })}
            </h3>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.lineHeight('relaxed'),
              )}
            >
              {data.bio ||
                t(
                  'sellerProfile.aboutEmpty',
                  {},
                  { defaultValue: 'This seller has not added a bio yet.' },
                )}
            </p>
            <dl
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(2),
                cm.gap(3),
                cm.textSize('sm'),
                cm.sp('pt', 2),
                cm.borderWidth(undefined, 'top'),
                cm.borderColor('outline-variant', undefined, 40),
              )}
            >
              <div>
                <dt
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('sellerProfile.aboutSales', {}, { defaultValue: 'Sales completed' })}
                </dt>
                <dd
                  className={cm.cn(
                    cm.fontWeight('extrabold'),
                    cm.tabularNumbers,
                    cm.textSize('lg'),
                  )}
                >
                  {fmtCount(data.total_sales)}
                </dd>
              </div>
              <div>
                <dt
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('sellerProfile.aboutMember', {}, { defaultValue: 'Member since' })}
                </dt>
                <dd className={cm.cn(cm.fontWeight('extrabold'), cm.textSize('lg'))}>
                  {data.member_since ? new Date(data.member_since).toLocaleDateString() : '—'}
                </dd>
              </div>
            </dl>
          </article>

          <article
            className={cm.cn(
              cm.sp('p', 6),
              cm.when({ from: 'lg' }).columnSpan(7),
              cm.cornerRadius('xl'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              'stack-y',
              cm.spaceBetween(3, 'vertical'),
            )}
          >
            <header className={cm.flex({ align: 'center', justify: 'between', gap: 'sm' })}>
              <h3
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.textSize('lg'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                  aria-hidden="true"
                >
                  reviews
                </span>
                {t('sellerProfile.recentReviewsHeading', {}, { defaultValue: 'Recent Reviews' })}
              </h3>
              {data.reviews.length > 2 ? (
                <button
                  type="button"
                  onClick={() => setTab('reviews')}
                  data-mol-id="seller-profile-reviews-view-all"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textColor('primary'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                  )}
                >
                  {t('sellerProfile.reviewsViewAll', {}, { defaultValue: 'View all →' })}
                </button>
              ) : null}
            </header>
            {data.reviews.length === 0 ? (
              <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
                {t('sellerProfile.reviewsEmpty', {}, { defaultValue: 'No reviews yet.' })}
              </p>
            ) : (
              <ul className={cm.cn(cm.stack(3))}>
                {data.reviews.slice(0, 2).map((r) => (
                  <li
                    key={r.id}
                    className={cm.cn(cm.flex({ align: 'start', gap: 'sm' }), cm.stack(1))}
                  >
                    <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                      <div
                        className={cm.cn(
                          cm.w(7),
                          cm.h(7),
                          cm.cornerRadius('full'),
                          cm.textColor('white'),
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.display('flex'),
                          cm.alignItems('center'),
                          cm.justifyContent('center'),
                          cm.flexShrink(0),
                        )}
                        style={{ background: 'var(--color-accent)' }}
                        aria-hidden="true"
                      >
                        {r.bidder.charAt(0).toUpperCase()}
                      </div>
                      <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'))}>
                        {r.bidder}
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('bold'),
                          cm.tabularNumbers,
                        )}
                        style={{ color: 'var(--color-ending-soon)' }}
                      >
                        ★ {r.stars.toFixed(1)}
                      </span>
                    </div>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                        cm.lineHeight('relaxed'),
                        cm.lineClamp(2),
                      )}
                    >
                      {r.body}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </article>
        </section>
      ) : null}

      {tab === 'sold' ? (
        <section className={cm.cn(cm.sp('py', 12), cm.textCenter, cm.stack(2))}>
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize('5xl'),
              cm.textColor('on-surface-variant'),
              cm.sp('mx', 'auto'),
            )}
            aria-hidden="true"
          >
            history
          </span>
          <p className={cm.cn(cm.fontWeight('bold'))}>
            {t(
              'sellerProfile.soldEmpty',
              {},
              { defaultValue: 'Sold history is private to the seller.' },
            )}
          </p>
          <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
            {t(
              'sellerProfile.soldHint',
              {},
              { defaultValue: 'Check the reviews tab for buyer feedback on past sales.' },
            )}
          </p>
        </section>
      ) : null}

      {tab === 'reviews' ? (
        data.reviews.length === 0 ? (
          <p className={cm.cn(cm.sp('py', 12), cm.textCenter, cm.textMuted)}>
            {t('sellerProfile.reviewsEmpty', {}, { defaultValue: 'No reviews yet.' })}
          </p>
        ) : (
          <section className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
            {data.reviews.map((r) => (
              <article
                key={r.id}
                className={cm.cn(
                  cm.sp('p', 5),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  'stack-y',
                  cm.spaceBetween(2, 'vertical'),
                )}
              >
                <header className={cm.flex({ align: 'center', justify: 'between' })}>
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
                      style={{ background: 'var(--color-accent)' }}
                    >
                      {r.bidder.charAt(0).toUpperCase()}
                    </div>
                    <span className={cm.cn(cm.fontWeight('bold'))}>{r.bidder}</span>
                  </div>
                  <span
                    className={cm.cn(cm.fontWeight('bold'), cm.tabularNumbers)}
                    style={{ color: 'var(--color-ending-soon)' }}
                  >
                    ★ {r.stars.toFixed(1)}
                  </span>
                </header>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {r.body}
                </p>
                <p className={cm.cn(cm.textSize('xs'), cm.textMuted)}>
                  {new Date(r.when).toLocaleDateString()}
                </p>
              </article>
            ))}
          </section>
        )
      ) : null}

      {tab === 'about' ? (
        <section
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
          <h2
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('sellerProfile.aboutHeading', {}, { defaultValue: 'About this seller' })}
          </h2>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.lineHeight('relaxed'),
            )}
          >
            {data.bio ||
              t(
                'sellerProfile.aboutEmpty',
                {},
                { defaultValue: 'This seller has not added a bio yet.' },
              )}
          </p>
          <dl
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(2),
              cm.gap(3),
              cm.textSize('sm'),
              cm.sp('pt', 2),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            <div>
              <dt
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('sellerProfile.aboutSales', {}, { defaultValue: 'Sales completed' })}
              </dt>
              <dd
                className={cm.cn(cm.fontWeight('extrabold'), cm.tabularNumbers, cm.textSize('lg'))}
              >
                {fmtCount(data.total_sales)}
              </dd>
            </div>
            <div>
              <dt
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('sellerProfile.aboutMember', {}, { defaultValue: 'Member since' })}
              </dt>
              <dd className={cm.cn(cm.fontWeight('extrabold'), cm.textSize('lg'))}>
                {data.member_since ? new Date(data.member_since).toLocaleDateString() : '—'}
              </dd>
            </div>
          </dl>
        </section>
      ) : null}
    </div>
  )
}

export default SellerProfile
