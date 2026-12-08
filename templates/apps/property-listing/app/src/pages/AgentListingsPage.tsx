/**
 * AgentListingsPage — `/admin/listings`
 *
 * Lists the authenticated agent's properties (owner_id = self) with search +
 * status filtering and inline edit / delete actions. The listing cards are
 * fully data-driven; on first run the agent has zero listings until they
 * use the editor (`/admin/listings/new`) to add some, so the empty state is
 * intentional, not a bug.
 *
 * Backend wiring:
 *   - GET    /api/properties?owner_id=me&status=all    → fetch
 *   - DELETE /api/properties/:id                       → delete
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton, LoadErrorBanner } from '@molecule/app-ui-react'

import AdminShell from '../components/AdminShell.js'

interface Listing {
  id: string
  title?: string
  address?: string
  city?: string
  state?: string
  zip_code?: string
  price?: number | string
  bedrooms?: number
  bathrooms?: number | string
  square_feet?: number | string
  status?: string
  property_type?: string
  photos?: string[] | string
}

const STATUS_FILTERS = ['All', 'Active', 'Pending', 'Sold', 'Inactive'] as const

function asNumber(v: unknown): number {
  if (v == null || v === '') return 0
  return typeof v === 'number' ? v : Number(v)
}

function fmtPriceCompact(price: unknown): string {
  const n = asNumber(price)
  if (!n) return '—'
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(n)
}

function fmtPriceFull(price: unknown): string {
  const n = asNumber(price)
  if (!n) return '—'
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(n)
}

function firstPhoto(p: Listing): string | null {
  const v = p.photos
  if (!v) return null
  if (Array.isArray(v)) return v[0] ?? null
  try {
    const parsed = JSON.parse(v as string)
    return Array.isArray(parsed) ? (parsed[0] ?? null) : null
  } catch (_error) {
    // JSON.parse failed — photos value is not a valid array string, return null
    return null
  }
}

function unwrapList<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[]
  if (res && typeof res === 'object') {
    const inner = (res as { data?: unknown }).data
    if (Array.isArray(inner)) return inner as T[]
    if (inner && typeof inner === 'object' && Array.isArray((inner as { data?: unknown }).data)) {
      return (inner as { data: T[] }).data
    }
  }
  return []
}

function statusBadgeClass(status: string | undefined, cm: ReturnType<typeof getClassMap>) {
  switch ((status ?? '').toLowerCase()) {
    case 'active':
      return cm.cn(cm.bgColor('success-light'), cm.textColor('success'))
    case 'pending':
      return cm.cn(cm.bgColor('warning-light'), cm.textColor('warning'))
    case 'sold':
      return cm.cn(cm.bgColor('border'), cm.textColor('foreground'))
    case 'inactive':
      return cm.cn(cm.bgColor('rose-100'), cm.textColor('error'))
    default:
      return cm.cn(cm.bgColor('success-light'), cm.textColor('success'))
  }
}

function AgentListingsPage() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const http = useHttpClient()

  const [listings, setListings] = useState<Listing[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [activeFilter, setActiveFilter] = useState<(typeof STATUS_FILTERS)[number]>('All')
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const notificationsRef = useRef<HTMLDivElement>(null)

  const fetchListings = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await http.get('/api/properties?owner_id=me&status=all&limit=200')
      setListings(unwrapList<Listing>(res))
    } catch (err: unknown) {
      logError(err instanceof Error ? err : 'Failed to load listings')
      setError(t('listings.loadError', {}, { defaultValue: 'Failed to load your listings.' }))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchListings()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!notificationsOpen) return
    function onClickOutside(event: globalThis.MouseEvent) {
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) {
        setNotificationsOpen(false)
      }
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [notificationsOpen])

  const filteredListings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return listings.filter((l) => {
      const matchesSearch =
        !q ||
        (l.title ?? '').toLowerCase().includes(q) ||
        (l.address ?? '').toLowerCase().includes(q) ||
        (l.city ?? '').toLowerCase().includes(q)
      const matchesFilter =
        activeFilter === 'All' || (l.status ?? '').toLowerCase() === activeFilter.toLowerCase()
      return matchesSearch && matchesFilter
    })
  }, [listings, searchQuery, activeFilter])

  const stats = useMemo(() => {
    const total = listings.length
    const valuation = listings.reduce((sum, l) => sum + asNumber(l.price), 0)
    const pending = listings.filter((l) => (l.status ?? '').toLowerCase() === 'pending').length
    const active = listings.filter((l) => (l.status ?? '').toLowerCase() === 'active').length
    return { total, valuation, pending, active }
  }, [listings])

  const handleDelete = async (id: string) => {
    const previous = listings
    setListings((xs) => xs.filter((x) => x.id !== id))
    try {
      await http.delete(`/api/properties/${id}`)
      void track({ name: 'listing.deleted', properties: { listing_id: id } })
    } catch (err: unknown) {
      logError(err instanceof Error ? err : 'Failed to delete listing')
      setListings(previous)
      alert(t('listings.deleteError', {}, { defaultValue: 'Failed to delete listing.' }))
    }
  }

  return (
    <AdminShell rootMolId="page-agent-listings" className={cm.surface}>
      <header
        className={cm.cn(
          cm.flex({ justify: 'between', align: 'center' }),
          cm.sp('px', 12),
          cm.h(20),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.bgColor('success-light', 80),
          cm.backdropBlur('md'),
          cm.zIndex(40),
        )}
      >
        <div className={cm.cn(cm.w(96), cm.position('relative'))}>
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.position('absolute'),
              cm.offset('left', 3),
              cm.offset('top', '1/2'),
              cm.translateY('-1/2'),
              cm.textColor('outline'),
            )}
          >
            search
          </span>
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={cm.cn(
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.w('full'),
              cm.sp('pl', 10),
              cm.sp('pr', 4),
              cm.roundedFull,
              cm.bgColor('surface-container-low'),
              cm.borderStyle('none'),
              cm.when({ on: 'focus' }).ring(1),
              cm.when({ on: 'focus' }).ringColor('primary', 20),
              cm.transition('all'),
            )}
            placeholder={t('search.placeholder', {}, { defaultValue: 'Search listings...' })}
            type="text"
            data-mol-id="agent-listings-search"
          />
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }))} ref={notificationsRef}>
          <div className={cm.cn(cm.position('relative'))}>
            <button
              onClick={() => setNotificationsOpen((v) => !v)}
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).opacity(80),
                cm.transition('opacity'),
              )}
              title={t('settings.notifications', {}, { defaultValue: 'Notifications' })}
            >
              <span className={cm.cn('material-symbols-outlined')}>notifications</span>
            </button>
            {notificationsOpen && (
              <div
                className={cm.cn(
                  cm.sp('mt', 2),
                  cm.sp('p', 4),
                  cm.w(64),
                  cm.position('absolute'),
                  cm.offset('right', 0),
                  cm.bgColor('surface-container-high'),
                  cm.cornerRadius('xl'),
                  cm.shadow('lg'),
                  cm.zIndex(50),
                  cm.borderWidth(),
                  cm.borderColor('emerald-900', undefined, 10),
                )}
              >
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t('notifications.empty', {}, { defaultValue: 'No new notifications' })}
                </p>
              </div>
            )}
          </div>
        </div>
      </header>

      <section className={cm.cn(cm.sp('px', 12), cm.sp('py', 8), cm.stack(8))}>
        <div className={cm.cn(cm.flex({ justify: 'between', align: 'end' }))}>
          <div>
            <h2
              className={cm.cn(
                cm.sp('mb', 2),
                cm.textSize({ px: 32 }),
                cm.fontWeight('extrabold'),
                cm.textColor('success'),
                cm.letterSpacing('tight'),
                cm.lineHeight('none'),
              )}
            >
              {t('listings.pageTitle', {}, { defaultValue: 'My Listings' })}
            </h2>
            <p className={cm.cn(cm.textColor('success', 60), cm.fontFamily('body'))}>
              {t(
                'listings.pageSubtitle',
                {},
                { defaultValue: 'Manage and curate your exclusive property portfolio.' },
              )}
            </p>
          </div>
          <button
            onClick={() => navigate('/admin/listings/new')}
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('px', 8),
              cm.sp('py', 4),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              'primary-gradient',
              cm.textColor('on-primary'),
              cm.cornerRadius('xl'),
              cm.fontFamily('headline'),
              cm.letterSpacing('wide'),
              cm.when({ on: 'active' }).scale(95),
              cm.transition('transform'),
            )}
            data-mol-id="header-new-listing"
          >
            {t('listings.addButton', {}, { defaultValue: 'Add New Listing' })}
          </button>
        </div>

        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'md' }),
            cm.sp('pb', 2),
            cm.overflow('auto', 'x'),
            'scrollbar-hide',
          )}
        >
          {STATUS_FILTERS.map((filter) => (
            <button
              key={filter}
              onClick={() => setActiveFilter(filter)}
              data-mol-id={`status-filter-${filter.toLowerCase()}`}
              className={cm.cn(
                cm.sp('px', 6),
                cm.sp('py', 2),
                cm.cornerRadius('full'),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.when({ on: 'active' }).scale(95),
                cm.transition('transform'),
                activeFilter === filter
                  ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                  : cm.cn(
                      cm.bgColor('surface-container-highest'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('success-light'),
                    ),
              )}
            >
              {filter === 'All'
                ? t('status.all', {}, { defaultValue: 'All' })
                : filter === 'Active'
                  ? t('status.active', {}, { defaultValue: 'Active' })
                  : filter === 'Pending'
                    ? t('status.pending', {}, { defaultValue: 'Pending' })
                    : filter === 'Sold'
                      ? t('filters.sold', {}, { defaultValue: 'Sold' })
                      : t('filters.inactive', {}, { defaultValue: 'Inactive' })}
            </button>
          ))}
        </div>

        {loading ? (
          <div className={cm.cn(cm.flex({ justify: 'center', align: 'center' }), cm.sp('py', 16))}>
            <div
              className={cm.cn(
                cm.w(8),
                cm.h(8),
                cm.roundedFull,
                cm.borderWidth(4),
                cm.borderColor('emerald-600'),
                cm.borderColor('transparent', 'top'),
                cm.animation('spin'),
              )}
              aria-label={t('common.loading', {}, { defaultValue: 'Loading' })}
            />
          </div>
        ) : error ? (
          <LoadErrorBanner message={error} onRetry={fetchListings} />
        ) : filteredListings.length === 0 ? (
          <div
            className={cm.cn(
              cm.sp('p', 12),
              cm.flex({ direction: 'col', align: 'center', gap: 'md' }),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-low'),
              cm.textColor('on-surface-variant'),
              cm.textAlign('center'),
            )}
            data-mol-id="empty-listings"
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize('5xl'), cm.textColor('success', 30))}
            >
              home_work
            </span>
            <p className={cm.cn(cm.fontWeight('bold'), cm.textSize('xl'), cm.textColor('success'))}>
              {listings.length === 0
                ? t('listings.emptyTitle', {}, { defaultValue: 'No listings yet' })
                : t(
                    'listings.noMatchTitle',
                    {},
                    { defaultValue: 'No listings match your filters' },
                  )}
            </p>
            <p className={cm.cn(cm.textSize('sm'))}>
              {listings.length === 0
                ? t(
                    'listings.emptyHint',
                    {},
                    { defaultValue: 'Add your first listing to start managing your portfolio.' },
                  )
                : t(
                    'listings.noMatchHint',
                    {},
                    { defaultValue: 'Try a different search or status.' },
                  )}
            </p>
            {listings.length === 0 && (
              <button
                onClick={() => navigate('/admin/listings/new')}
                className={cm.cn(
                  cm.sp('mt', 4),
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  'primary-gradient',
                  cm.textColor('on-primary'),
                  cm.cornerRadius('xl'),
                  cm.when({ on: 'active' }).scale(95),
                  cm.transition('transform'),
                )}
              >
                {t('listings.addButton', {}, { defaultValue: 'Add New Listing' })}
              </button>
            )}
          </div>
        ) : (
          <div
            className={cm.cn(
              cm.grid({ cols: 1, gap: 'lg' }),
              cm.when({ from: 'md' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(3),
            )}
            data-mol-id="listing-grid"
          >
            {filteredListings.map((listing) => {
              const photo = firstPhoto(listing)
              return (
                <article
                  key={listing.id}
                  data-mol-id={`listing-card-${listing.id}`}
                  className={cm.cn(
                    cm.bgColor('surface-container-lowest'),
                    cm.cornerRadius('xl'),
                    'ambient-shadow',
                    cm.overflow('hidden'),
                    'group',
                    cm.transition('all'),
                    cm.when({ on: 'hover' }).translateY(-1),
                  )}
                >
                  <button
                    type="button"
                    className={cm.cn(
                      cm.position('relative'),
                      cm.display('block'),
                      cm.w('full'),
                      cm.aspectRatio([16, 9]),
                      cm.overflow('hidden'),
                      cm.cursor('pointer'),
                    )}
                    onClick={() => navigate(`/property/${listing.id}`)}
                  >
                    {photo ? (
                      <img
                        alt={listing.title ?? listing.address ?? 'Property'}
                        src={photo}
                        className={cm.cn(
                          cm.w('full'),
                          cm.h('full'),
                          cm.objectFit('cover'),
                          cm.transition('transform'),
                          cm.duration(700),
                          cm.when({ group: 'hover' }).scale(110),
                        )}
                      />
                    ) : (
                      <div
                        className={cm.cn(
                          cm.flex({ align: 'center', justify: 'center' }),
                          cm.w('full'),
                          cm.h('full'),
                          cm.bgColor('surface-container'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        <span className={cm.cn(cm.iconGlyphFont, cm.textSize('5xl'))}>image</span>
                      </div>
                    )}
                    <div
                      className={cm.cn(
                        'glass-price',
                        cm.position('absolute'),
                        cm.offset('top', 4),
                        cm.offset('right', 4),
                        cm.sp('px', 4),
                        cm.sp('py', 2),
                        cm.cornerRadius('lg'),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.textColor('success'),
                          cm.fontFamily('headline'),
                          cm.fontWeight('bold'),
                        )}
                      >
                        {fmtPriceFull(listing.price)}
                      </span>
                    </div>
                    <div
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.offset('top', 4),
                        cm.offset('left', 4),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.sp('py', 1),
                          cm.cornerRadius('full'),
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('bold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          statusBadgeClass(listing.status, cm),
                        )}
                      >
                        {listing.status ?? 'active'}
                      </span>
                    </div>
                  </button>
                  <div className={cm.cn(cm.sp('p', 6))}>
                    <h3
                      className={cm.cn(
                        cm.textSize('xl'),
                        cm.fontWeight('bold'),
                        cm.textColor('success'),
                        cm.sp('mb', 1),
                        cm.when({ group: 'hover' }).textColor('secondary'),
                        cm.transition('colors'),
                      )}
                    >
                      {listing.title ?? listing.address ?? '—'}
                    </h3>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.textColor('success', 60),
                        cm.fontFamily('body'),
                        cm.sp('mb', 6),
                      )}
                    >
                      {[listing.address, listing.city, listing.state, listing.zip_code]
                        .filter(Boolean)
                        .join(', ')}
                    </p>
                    <div
                      className={cm.cn(
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('between'),
                        cm.sp('py', 4),
                        cm.borderWidth(undefined, 'top'),
                        cm.borderColor('emerald-900', undefined, 5),
                      )}
                    >
                      <div
                        className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(4))}
                      >
                        <div
                          className={cm.cn(
                            cm.display('flex'),
                            cm.alignItems('center'),
                            cm.gap(1.5),
                          )}
                        >
                          <span
                            className={cm.cn(
                              cm.iconGlyphFont,
                              cm.textColor('success', 40),
                              cm.textSize('lg'),
                            )}
                          >
                            bed
                          </span>
                          <span
                            className={cm.cn(
                              cm.textSize('xs'),
                              cm.fontWeight('bold'),
                              cm.textColor('success'),
                            )}
                          >
                            {listing.bedrooms ?? '—'}
                          </span>
                        </div>
                        <div
                          className={cm.cn(
                            cm.display('flex'),
                            cm.alignItems('center'),
                            cm.gap(1.5),
                          )}
                        >
                          <span
                            className={cm.cn(
                              cm.iconGlyphFont,
                              cm.textColor('success', 40),
                              cm.textSize('lg'),
                            )}
                          >
                            bathtub
                          </span>
                          <span
                            className={cm.cn(
                              cm.textSize('xs'),
                              cm.fontWeight('bold'),
                              cm.textColor('success'),
                            )}
                          >
                            {listing.bathrooms ?? '—'}
                          </span>
                        </div>
                        <div
                          className={cm.cn(
                            cm.display('flex'),
                            cm.alignItems('center'),
                            cm.gap(1.5),
                          )}
                        >
                          <span
                            className={cm.cn(
                              cm.iconGlyphFont,
                              cm.textColor('success', 40),
                              cm.textSize('lg'),
                            )}
                          >
                            square_foot
                          </span>
                          <span
                            className={cm.cn(
                              cm.textSize('xs'),
                              cm.fontWeight('bold'),
                              cm.textColor('success'),
                            )}
                          >
                            {listing.square_feet ?? '—'}
                          </span>
                        </div>
                      </div>
                      <div
                        className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}
                      >
                        <button
                          aria-label={t('listings.editAria', {}, { defaultValue: 'Edit listing' })}
                          data-mol-id={`edit-listing-${listing.id}`}
                          className={cm.cn(
                            cm.sp('p', 2),
                            cm.textColor('success', 40),
                            cm.when({ on: 'hover' }).textColor('success'),
                            cm.when({ on: 'hover' }).bgColor('success-light'),
                            cm.cornerRadius('lg'),
                            cm.transition('all'),
                          )}
                          onClick={(e) => {
                            e.stopPropagation()
                            navigate(`/admin/listings/${listing.id}/edit`)
                          }}
                        >
                          <span className={cm.cn('material-symbols-outlined')}>edit</span>
                        </button>
                        <ConfirmButton
                          label={t('listings.deleteAria', {}, { defaultValue: 'Delete listing' })}
                          confirmLabel={t(
                            'listings.deleteConfirm',
                            {},
                            { defaultValue: 'Delete this listing? This cannot be undone.' },
                          )}
                          onConfirm={() => handleDelete(listing.id)}
                          color="error"
                          size="sm"
                          disarmSeconds={5}
                          data-mol-id={`delete-listing-${listing.id}`}
                        />
                      </div>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {!loading && !error && (
        <section
          className={cm.cn(
            cm.sp('px', 12),
            cm.sp('py', 8),
            cm.bgColor('surface-container-low'),
            cm.sp('mt', 8),
          )}
          data-mol-id="listing-stats"
        >
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(2),
              cm.when({ from: 'md' }).gridColumns(4),
              cm.gap(8),
            )}
          >
            <div className={cm.cn(cm.spaceBetween(1, 'vertical'))}>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textColor('success', 40),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                {t('listings.statTotal', {}, { defaultValue: 'Total Inventory' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.textColor('success'),
                )}
              >
                {stats.total}
              </p>
            </div>
            <div className={cm.cn(cm.spaceBetween(1, 'vertical'))}>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textColor('success', 40),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                {t('listings.statValuation', {}, { defaultValue: 'Total Valuation' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.textColor('success'),
                )}
              >
                {fmtPriceCompact(stats.valuation)}
              </p>
            </div>
            <div className={cm.cn(cm.spaceBetween(1, 'vertical'))}>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textColor('success', 40),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                {t('listings.statActive', {}, { defaultValue: 'Active Listings' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.textColor('success'),
                )}
              >
                {stats.active}
              </p>
            </div>
            <div className={cm.cn(cm.spaceBetween(1, 'vertical'))}>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textColor('success', 40),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                {t('listings.statPending', {}, { defaultValue: 'Pending Deals' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.textColor('success'),
                )}
              >
                {stats.pending}
              </p>
            </div>
          </div>
        </section>
      )}
    </AdminShell>
  )
}

export default AgentListingsPage
export { AgentListingsPage, AgentListingsPage as AgentListingsPagePage }
