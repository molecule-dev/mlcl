import { useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

const CATEGORIES = [
  { key: 'art', defaultLabel: 'Fine art' },
  { key: 'watches', defaultLabel: 'Watches' },
  { key: 'cars', defaultLabel: 'Classic cars' },
  { key: 'jewelry', defaultLabel: 'Jewelry' },
  { key: 'collectibles', defaultLabel: 'Collectibles' },
  { key: 'specialty', defaultLabel: 'Specialty' },
] as const

const DURATIONS = [3, 5, 7, 10] as const

function parseHash(hash: string): {
  category: (typeof CATEGORIES)[number]['key']
  duration: (typeof DURATIONS)[number]
} {
  const params = new URLSearchParams(hash.replace(/^#/, ''))
  const cat = params.get('cat') as (typeof CATEGORIES)[number]['key'] | null
  const dur = Number(params.get('dur'))
  return {
    category: CATEGORIES.some((c) => c.key === cat)
      ? (cat as (typeof CATEGORIES)[number]['key'])
      : 'watches',
    duration: (DURATIONS as readonly number[]).includes(dur)
      ? (dur as (typeof DURATIONS)[number])
      : 7,
  }
}

export function SellListing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const location = useLocation()
  const parsed = parseHash(location.hash)
  const category = parsed.category
  const duration = parsed.duration
  const setCategory = (next: (typeof CATEGORIES)[number]['key']) => {
    const params = new URLSearchParams(location.hash.replace(/^#/, ''))
    params.set('cat', next)
    navigate({ pathname: '/sell/new', hash: `#${params.toString()}` })
  }
  const setDuration = (next: (typeof DURATIONS)[number]) => {
    const params = new URLSearchParams(location.hash.replace(/^#/, ''))
    params.set('dur', String(next))
    navigate({ pathname: '/sell/new', hash: `#${params.toString()}` })
  }
  const [photos, setPhotos] = useState<{ dataUrl: string; file: File }[]>([])
  const [photoUploadError, setPhotoUploadError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [startingBid, setStartingBid] = useState(100)
  const [reserve, setReserve] = useState<number | ''>('')
  const [buyNow, setBuyNow] = useState<number | ''>('')
  const [submitStatus, setSubmitStatus] = useState<{
    kind: 'idle' | 'pending' | 'error'
    message?: string
  }>({ kind: 'idle' })

  const handleAddPhoto = () => {
    fileInputRef.current?.click()
  }

  const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (files.length === 0) return
    setPhotoUploadError(null)
    const remaining = Math.max(0, 8 - photos.length)
    const accepted = files.slice(0, remaining)
    const tooLarge: string[] = []
    Promise.all(
      accepted.map(
        (file) =>
          new Promise<{ dataUrl: string; file: File } | null>((resolve) => {
            if (file.size > 10 * 1024 * 1024) {
              tooLarge.push(file.name)
              resolve(null)
              return
            }
            const reader = new FileReader()
            reader.onload = () => resolve({ dataUrl: String(reader.result ?? ''), file })
            reader.onerror = () => resolve(null)
            reader.readAsDataURL(file)
          }),
      ),
    ).then((results) => {
      const cleaned = results.filter((r): r is { dataUrl: string; file: File } => r !== null)
      if (cleaned.length > 0) {
        setPhotos((prev) => [...prev, ...cleaned])
      }
      if (tooLarge.length > 0) {
        setPhotoUploadError(
          t(
            'sellListing.photoTooLarge',
            { name: tooLarge[0] },
            {
              defaultValue: `${tooLarge[0]} is larger than 10 MB and was skipped.`,
            },
          ),
        )
      }
    })
  }

  const handleRemovePhoto = (idx: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== idx))
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (submitStatus.kind === 'pending') return
    if (!title.trim()) {
      setSubmitStatus({
        kind: 'error',
        message: t(
          'sellListing.titleRequired',
          {},
          { defaultValue: 'Add a title before listing.' },
        ),
      })
      return
    }
    setSubmitStatus({ kind: 'pending' })
    http
      .post<{ id?: string }>('/api/listings', {
        title,
        description,
        category,
        startingPrice: startingBid,
        reservePrice: reserve === '' ? undefined : Number(reserve),
        buyNowPrice: buyNow === '' ? undefined : Number(buyNow),
        duration: duration * 24,
      })
      .then(async (res) => {
        const newId = (res.data as { id?: string } | undefined)?.id
        // Domain analytics — the listing went live; fire-and-forget.
        track({
          name: 'auction.created',
          properties: {
            listingId: newId ?? null,
            category,
            durationDays: duration,
            hasReserve: reserve !== '',
            hasBuyNow: buyNow !== '',
          },
        })
        if (newId && photos.length > 0) {
          for (const p of photos) {
            try {
              await http.post(`/api/listings/${newId}/images`, { image: p.dataUrl })
            } catch (_error) {
              // safe to ignore: per-photo upload failure should not block listing creation
            }
          }
        }
        navigate(newId ? `/auctions/${newId}` : '/seller', { replace: true })
      })
      .catch((err: unknown) => {
        setSubmitStatus({
          kind: 'error',
          message:
            err instanceof Error
              ? err.message
              : t('sellListing.submitError', {}, { defaultValue: 'Could not create listing.' }),
        })
      })
  }

  return (
    <div
      id="top"
      className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('5xl'), cm.mxAuto, cm.stack(8))}
    >
      <header className={cm.stack(2)}>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('sellListing.eyebrow', {}, { defaultValue: 'Create listing' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('sellListing.heading', {}, { defaultValue: 'Sell an item' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.textMuted, cm.maxW('2xl'))}>
          {t(
            'sellListing.subheading',
            {},
            {
              defaultValue:
                'Free appraisals on lots over $1,000. Most listings go live within 24 hours of submission.',
            },
          )}
        </p>
      </header>

      <form
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(12),
          cm.gap(8),
          cm.alignItems('start'),
        )}
        onSubmit={handleSubmit}
      >
        <div
          className={cm.cn(
            cm.when({ from: 'lg' }).columnSpan(8),
            'stack-y',
            cm.spaceBetween(8, 'vertical'),
            cm.minW(0),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('sellListing.newListingHeading', {}, { defaultValue: 'New listing' })}
          </h2>

          {/* Photos */}
          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.stack(4),
              cm.cornerRadius('xl'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            <header className={cm.stack(1)}>
              <h2
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('sellListing.photosHeading', {}, { defaultValue: 'Photos' })}
              </h2>
              <p className={cm.cn(cm.textSize('xs'), cm.textMuted)}>
                {t(
                  'sellListing.photosHint',
                  {},
                  {
                    defaultValue:
                      'Add up to 8 high-resolution photos. Listings with 4+ photos win 38% more bids.',
                  },
                )}
              </p>
            </header>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              data-testid="photo-input"
              className={cm.cn(cm.srOnly)}
              aria-label={t(
                'sellListing.photoInput',
                {},
                { defaultValue: 'Choose listing photos' },
              )}
              onChange={handleFilesSelected}
            />
            <div
              className={cm.cn(
                cm.grid({ gap: 'md' }),
                cm.gridColumns(2),
                cm.when({ from: 'sm' }).gridColumns(4),
              )}
            >
              {photos.map((p, idx) => (
                <div
                  key={idx}
                  className={cm.cn(
                    cm.aspectRatio('square'),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(2),
                    cm.borderColor('primary'),
                    cm.overflow('hidden'),
                    cm.position('relative'),
                  )}
                  style={{
                    background:
                      'linear-gradient(135deg, var(--color-bid-panel), var(--mol-color-background-secondary))',
                  }}
                >
                  <img
                    src={p.dataUrl}
                    alt={t(
                      'sellListing.photoAlt',
                      { idx: idx + 1 },
                      { defaultValue: `Listing photo ${idx + 1}` },
                    )}
                    className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
                  />
                  <button
                    type="button"
                    onClick={() => handleRemovePhoto(idx)}
                    aria-label={t(
                      'sellListing.removePhoto',
                      { idx: idx + 1 },
                      { defaultValue: `Remove photo ${idx + 1}` },
                    )}
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.position('absolute'),
                      cm.offset('top', 1),
                      cm.offset('right', 1),
                      cm.w(7),
                      cm.h(7),
                      cm.cornerRadius('full'),
                      cm.textColor('white'),
                    )}
                    style={{ background: 'rgba(0,0,0,0.55)' }}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                      aria-hidden="true"
                    >
                      close
                    </span>
                  </button>
                </div>
              ))}
              {photos.length < 8 ? (
                <button
                  type="button"
                  onClick={handleAddPhoto}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.aspectRatio('square'),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(2),
                    cm.borderStyle('dashed'),
                    cm.transition('colors'),
                    cm.borderColor('outline-variant'),
                    cm.when({ on: 'hover' }).borderColor('primary'),
                  )}
                  aria-label={t('sellListing.addPhotoCta', {}, { defaultValue: 'Add photos' })}
                >
                  <span
                    className={cm.cn(
                      cm.display('flex'),
                      cm.flexDirection('col'),
                      cm.alignItems('center'),
                      cm.gap(1),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}
                      aria-hidden="true"
                    >
                      add_a_photo
                    </span>
                    <span className={cm.cn(cm.textSize('xs'), cm.fontWeight('semibold'))}>
                      {t('common.add', {}, { defaultValue: 'Add' })}
                    </span>
                  </span>
                </button>
              ) : null}
            </div>
            {photoUploadError ? (
              <p role="alert" className={cm.cn(cm.textSize('xs'), cm.textColor('error'))}>
                {photoUploadError}
              </p>
            ) : null}
          </section>

          {/* Title + description + category */}
          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.stack(5),
              cm.cornerRadius('xl'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            <h2
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('sellListing.detailsHeading', {}, { defaultValue: 'Item details' })}
            </h2>
            <label className={cm.stack(2)}>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('form.title', {}, { defaultValue: 'Title' })}
              </span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t(
                  'sellListing.titlePlaceholder',
                  {},
                  { defaultValue: 'A short, descriptive title' },
                )}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.bgColor('surface'),
                  cm.textSize('base'),
                  cm.fontWeight('semibold'),
                  cm.when({ on: 'focus' }).outline('none'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                )}
              />
            </label>
            <label className={cm.stack(2)}>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('form.description', {}, { defaultValue: 'Description' })}
              </span>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={5}
                placeholder={t(
                  'sellListing.descriptionPlaceholder',
                  {},
                  {
                    defaultValue:
                      'Provenance, condition, recent service, signed paperwork, original kit…',
                  },
                )}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.bgColor('surface'),
                  cm.textSize('sm'),
                  cm.lineHeight('relaxed'),
                  cm.when({ on: 'focus' }).outline('none'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                )}
              />
            </label>
            <div
              className={cm.stack(2)}
              role="group"
              aria-label={t('form.category', {}, { defaultValue: 'Category' })}
            >
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('form.category', {}, { defaultValue: 'Category' })}
              </span>
              <div className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
                {CATEGORIES.map((c) => {
                  const active = c.key === category
                  const label = t(
                    `sellListing.category.${c.key}`,
                    {},
                    { defaultValue: c.defaultLabel },
                  )
                  if (active) {
                    return (
                      <span
                        key={c.key}
                        aria-current="true"
                        className={cm.cn(
                          cm.sp('px', 4),
                          cm.sp('py', 2),
                          cm.cornerRadius('full'),
                          cm.textSize('sm'),
                          cm.fontWeight('semibold'),
                          cm.borderWidth(),
                          cm.textColor('white'),
                          cm.borderColor('transparent'),
                        )}
                        style={{
                          background:
                            'linear-gradient(135deg, var(--mol-color-primary), var(--color-primary-gradient-end))',
                        }}
                      >
                        {label}
                      </span>
                    )
                  }
                  return (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => setCategory(c.key)}
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 2),
                        cm.cornerRadius('full'),
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.borderWidth(),
                        cm.transition('colors'),
                        cm.borderColor('outline-variant'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).textColor('on-surface'),
                      )}
                    >
                      {label}
                    </button>
                  )
                })}
              </div>
            </div>
          </section>

          {/* Pricing */}
          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.stack(5),
              cm.cornerRadius('xl'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            <h2
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('sellListing.pricingHeading', {}, { defaultValue: 'Pricing' })}
            </h2>
            <div
              className={cm.cn(
                cm.grid({ gap: 'md' }),
                cm.gridColumns(1),
                cm.when({ from: 'sm' }).gridColumns(3),
              )}
            >
              <label className={cm.stack(2)}>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('sellListing.startingBidLabel', {}, { defaultValue: 'Starting bid (USD)' })}
                </span>
                <input
                  type="number"
                  value={startingBid}
                  onChange={(e) => setStartingBid(Number(e.target.value))}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.textSize('base'),
                    cm.fontWeight('semibold'),
                    cm.tabularNumbers,
                    cm.when({ on: 'focus' }).outline('none'),
                    cm.when({ on: 'focus' }).borderColor('primary'),
                  )}
                />
              </label>
              <label className={cm.stack(2)}>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('sellListing.reserveLabel', {}, { defaultValue: 'Reserve (optional)' })}
                </span>
                <input
                  type="number"
                  value={reserve}
                  onChange={(e) => setReserve(e.target.value === '' ? '' : Number(e.target.value))}
                  placeholder={t(
                    'sellListing.reservePlaceholder',
                    {},
                    { defaultValue: 'No reserve' },
                  )}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.textSize('base'),
                    cm.fontWeight('semibold'),
                    cm.tabularNumbers,
                    cm.when({ on: 'focus' }).outline('none'),
                    cm.when({ on: 'focus' }).borderColor('primary'),
                  )}
                />
              </label>
              <label className={cm.stack(2)}>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('sellListing.buyNowLabel', {}, { defaultValue: 'Buy now (optional)' })}
                </span>
                <input
                  type="number"
                  value={buyNow}
                  onChange={(e) => setBuyNow(e.target.value === '' ? '' : Number(e.target.value))}
                  placeholder={t(
                    'sellListing.buyNowPlaceholder',
                    {},
                    { defaultValue: 'Disable buy-now' },
                  )}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.textSize('base'),
                    cm.fontWeight('semibold'),
                    cm.tabularNumbers,
                    cm.when({ on: 'focus' }).outline('none'),
                    cm.when({ on: 'focus' }).borderColor('primary'),
                  )}
                />
              </label>
            </div>
          </section>

          {/* Duration */}
          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.stack(4),
              cm.cornerRadius('xl'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            <h2
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('form.duration', {}, { defaultValue: 'Duration' })}
            </h2>
            <div className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
              {DURATIONS.map((d) => {
                const active = d === duration
                const label = t(
                  'sellListing.durationDays',
                  { count: d },
                  { defaultValue: '{{count}} days' },
                )
                if (active) {
                  return (
                    <span
                      key={d}
                      aria-current="true"
                      className={cm.cn(
                        cm.sp('px', 5),
                        cm.sp('py', 3),
                        cm.cornerRadius('xl'),
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.borderWidth(),
                        cm.textColor('white'),
                        cm.borderColor('transparent'),
                        cm.shadow('sm'),
                        cm.shadowColor('primary', 30),
                      )}
                      style={{
                        background:
                          'linear-gradient(135deg, var(--mol-color-primary), var(--color-primary-gradient-end))',
                      }}
                    >
                      {label}
                    </span>
                  )
                }
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDuration(d)}
                    className={cm.cn(
                      cm.sp('px', 5),
                      cm.sp('py', 3),
                      cm.cornerRadius('xl'),
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.borderWidth(),
                      cm.transition('all'),
                      cm.borderColor('outline-variant'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).textColor('on-surface'),
                    )}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
          </section>

          {submitStatus.message ? (
            <p
              role="status"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('lg'),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                submitStatus.kind === 'error'
                  ? cm.cn(cm.textColor('error'), cm.bgColor('error', 10))
                  : cm.cn(cm.textColor('on-surface-variant'), cm.bgColor('surface-container-low')),
              )}
            >
              {submitStatus.message}
            </p>
          ) : null}

          <div
            className={cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'md' })}
          >
            <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
              {t(
                'sellListing.feeNotice',
                { fee: '8%' },
                {
                  defaultValue:
                    'Final value fee: {{fee}} of sale price. Includes payment processing.',
                },
              )}
            </p>
            <div className={cm.flex({ align: 'center', gap: 'sm' })}>
              <button
                type="submit"
                disabled={submitStatus.kind === 'pending'}
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 3),
                  cm.cornerRadius('full'),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textColor('white'),
                  cm.shadow('md'),
                  cm.shadowColor('primary', 30),
                  cm.when({ on: 'disabled' }).opacity(60),
                )}
                style={{
                  background:
                    'linear-gradient(135deg, var(--mol-color-primary), var(--color-primary-gradient-end))',
                }}
              >
                {submitStatus.kind === 'pending'
                  ? t('sellListing.submitting', {}, { defaultValue: 'Listing…' })
                  : t('sellListing.submit', {}, { defaultValue: 'Preview & list' })}
              </button>
            </div>
          </div>
        </div>

        {/* Live preview — the listing exactly as bidders will see it, driven by
            the live form state. */}
        <aside
          className={cm.cn(
            cm.when({ from: 'lg' }).columnSpan(4),
            'stack-y',
            cm.spaceBetween(4, 'vertical'),
            cm.when({ from: 'lg' }).position('sticky'),
            cm.when({ from: 'lg' }).offset('top', 6),
          )}
        >
          <h3
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('sellListing.livePreviewHeading', {}, { defaultValue: 'Live preview' })}
          </h3>
          <article
            className={cm.cn(
              cm.cornerRadius('xl'),
              cm.overflow('hidden'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.bgColor('surface'),
              cm.shadow('sm'),
            )}
            aria-label={t('sellListing.livePreviewLabel', {}, { defaultValue: 'Listing preview' })}
          >
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.position('relative'),
                cm.aspectRatio([4, 3]),
              )}
              style={{ background: 'var(--color-surface-gradient)' }}
            >
              {photos[0] ? (
                <img
                  src={photos[0].dataUrl}
                  alt={t(
                    'sellListing.previewPhotoAlt',
                    {},
                    { defaultValue: 'First listing photo' },
                  )}
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.inset(0),
                    cm.w('full'),
                    cm.h('full'),
                    cm.objectFit('cover'),
                  )}
                />
              ) : (
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('5xl'))}
                  aria-hidden="true"
                  style={{ color: 'color-mix(in srgb, var(--mol-color-primary) 55%, transparent)' }}
                >
                  image
                </span>
              )}
              <span
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('top', 3),
                  cm.offset('right', 0),
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textColor('white'),
                  cm.shadow('md'),
                )}
                style={{ background: 'var(--mol-color-primary)' }}
              >
                {t('sellListing.previewRibbon', {}, { defaultValue: 'PREVIEW' })}
              </span>
            </div>
            <div className={cm.cn(cm.sp('p', 5), cm.stack(3))}>
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  `sellListing.category.${category}`,
                  {},
                  { defaultValue: CATEGORIES.find((c) => c.key === category)?.defaultLabel ?? '' },
                )}
              </p>
              <h4
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('bold'),
                  cm.lineHeight('tight'),
                  cm.lineClamp(2),
                )}
              >
                {title.trim() ||
                  t('sellListing.previewTitlePlaceholder', {}, { defaultValue: 'Your lot title' })}
              </h4>
              <div className={cm.flex({ align: 'baseline', justify: 'between' })}>
                <span className={cm.cn(cm.textSize('xs'), cm.textMuted)}>
                  {t('sellListing.previewStartingBid', {}, { defaultValue: 'Starting bid' })}
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.fontWeight('extrabold'),
                    cm.tabularNumbers,
                  )}
                  style={{ color: 'var(--mol-color-primary)' }}
                >
                  ${startingBid.toLocaleString()}
                </span>
              </div>
              <p className={cm.cn(cm.textSize('xs'), cm.textMuted)}>
                {photos.length} {t('sellListing.previewPhotoCount', {}, { defaultValue: 'photos' })}{' '}
                ·{' '}
                {t(
                  'sellListing.durationDays',
                  { count: duration },
                  { defaultValue: '{{count}} days' },
                )}{' '}
                {t('sellListing.previewAuctionSuffix', {}, { defaultValue: 'auction' })}
              </p>
            </div>
          </article>
          <div
            className={cm.cn(
              cm.sp('p', 4),
              cm.flex({ align: 'center', justify: 'between' }),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.textSize('sm'),
            )}
            style={{ background: 'var(--color-surface-secondary)' }}
          >
            <span className={cm.textMuted}>
              {t('sellListing.previewFeeLine', {}, { defaultValue: 'Final value fee' })}
            </span>
            <span className={cm.cn(cm.fontWeight('bold'))}>8%</span>
          </div>
        </aside>
      </form>
    </div>
  )
}

export default SellListing
