import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { PhotoMasonry } from '../components/PhotoMasonry.js'
import { listPhotos, type Photo } from '../lib/api.js'

const VISIBILITY_FILTERS = [
  { key: 'all', defaultLabel: 'All' },
  { key: 'public', defaultLabel: 'Public' },
  { key: 'unlisted', defaultLabel: 'Unlisted' },
  { key: 'private', defaultLabel: 'Private' },
] as const

type VisibilityKey = (typeof VISIBILITY_FILTERS)[number]['key']

export function MyPhotos() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [visibility, setVisibility] = useState<VisibilityKey>('all')
  const [photos, setPhotos] = useState<Photo[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    listPhotos({ owner: 'me', limit: 100 })
      .then((data) => {
        if (!cancelled) setPhotos(data)
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err))
      })
    return () => {
      cancelled = true
    }
  }, [])

  const filtered = useMemo(() => {
    if (!photos) return []
    if (visibility === 'all') return photos
    return photos.filter((p) => p.visibility === visibility)
  }, [photos, visibility])

  const totals = {
    photos: photos?.length ?? 0,
    views: photos?.reduce((s, p) => s + (p.view_count ?? 0), 0) ?? 0,
    favorites: photos?.reduce((s, p) => s + (p.favorite_count ?? 0), 0) ?? 0,
  }

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('7xl'),
        cm.mxAuto,
        cm.spaceBetween(10, 'vertical'),
      )}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'baseline', justify: 'between', wrap: 'wrap', gap: 'md' }),
        )}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('myPhotos.eyebrow', {}, { defaultValue: 'Your portfolio' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.lineHeight({ ratio: 1.05 }),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.sp('mt', 1),
            )}
            style={{ fontFamily: 'Playfair Display, Georgia, serif' }}
          >
            {t('myPhotos.heading', {}, { defaultValue: 'My photos' })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('base'),
              cm.textColor('on-surface-variant'),
              cm.maxW('xl'),
              cm.sp('mt', 2),
            )}
          >
            {t(
              'myPhotos.subheading',
              {},
              {
                defaultValue: "Everything you've uploaded — public, unlisted, and private.",
              },
            )}
          </p>
        </div>
        <Link
          to="/upload"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.cornerRadius('full'),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.when({ on: 'hover' }).bgColor('primary', 90),
            cm.transition('colors'),
            cm.shadow(),
          )}
          data-testid="myphotos-upload-link"
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            cloud_upload
          </span>
          {t('myPhotos.upload', {}, { defaultValue: 'Upload photos' })}
        </Link>
      </header>

      {/* Stacks below sm: the 10px tracking-widest stat labels clip inside
          3-across cards at 390px. */}
      <section
        className={cm.cn(
          cm.grid({ gap: 'md' }),
          cm.gridColumns(1),
          cm.when({ from: 'sm' }).gridColumns(3),
        )}
      >
        <Stat
          label={t('myPhotos.statPhotos', {}, { defaultValue: 'Photographs' })}
          value={totals.photos.toString()}
          icon="photo_library"
        />
        <Stat
          label={t('myPhotos.statViews', {}, { defaultValue: 'Views' })}
          value={totals.views.toLocaleString()}
          icon="visibility"
        />
        <Stat
          label={t('myPhotos.statFavorites', {}, { defaultValue: 'Favorites' })}
          value={totals.favorites.toLocaleString()}
          icon="favorite"
        />
      </section>

      <section className={cm.spaceBetween(5, 'vertical')}>
        <ul className={cm.cn(cm.display('flex'), cm.flexWrap('wrap'), cm.gap(2))}>
          {VISIBILITY_FILTERS.map((filter) => {
            const isActive = visibility === filter.key
            return (
              <li key={filter.key}>
                <button
                  type="button"
                  onClick={() => setVisibility(filter.key)}
                  aria-pressed={isActive}
                  data-testid={`myphotos-filter-${filter.key}`}
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 1.5),
                    cm.cornerRadius('full'),
                    cm.textSize({ px: 11 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.transition('colors'),
                    isActive
                      ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'), cm.shadow())
                      : cm.cn(
                          cm.bgColor('surface-container-lowest'),
                          cm.textColor('on-surface-variant'),
                          cm.when({ on: 'hover' }).bgColor('surface-container'),
                          cm.when({ on: 'hover' }).textColor('on-surface'),
                        ),
                  )}
                >
                  {t(`myPhotos.filter.${filter.key}`, {}, { defaultValue: filter.defaultLabel })}
                </button>
              </li>
            )
          })}
        </ul>
        {error && (
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}
            role="alert"
            data-testid="myphotos-error"
          >
            {error}
          </p>
        )}
        {photos === null ? (
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.italic,
              cm.sp('py', 12),
              cm.textAlign('center'),
            )}
            data-testid="myphotos-loading"
          >
            {t('common.loading', {}, { defaultValue: 'Loading…' })}
          </p>
        ) : (
          <PhotoMasonry
            photos={filtered}
            emptyMessage={t(
              'myPhotos.empty',
              {},
              {
                defaultValue: 'No frames here yet — upload your first to begin.',
              },
            )}
          />
        )}
      </section>
    </div>
  )
}

function Stat({ label, value, icon }: { label: string; value: string; icon: string }) {
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'md' }),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.sp('p', 5),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('transform'),
        cm.accentCard({ tone: 'primary' }),
      )}
    >
      <span
        className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'), cm.textColor('primary'))}
        aria-hidden="true"
      >
        {icon}
      </span>
      <div>
        <p className={cm.accentCardLabel({ tone: 'primary' })}>{label}</p>
        <p
          className={cm.cn(
            cm.textSize('2xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.tabularNumbers,
          )}
          style={{ fontFamily: 'Playfair Display, Georgia, serif' }}
        >
          {value}
        </p>
      </div>
    </div>
  )
}
