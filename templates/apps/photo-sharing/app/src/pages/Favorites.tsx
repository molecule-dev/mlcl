import { useEffect, useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { PhotoMasonry } from '../components/PhotoMasonry.js'
import { listFavorites, type Photo } from '../lib/api.js'

export function Favorites() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [photos, setPhotos] = useState<Photo[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    listFavorites()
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
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.textColor('white'),
          cm.shadow('2xl'),
          cm.shadowColor('on-surface', 10),
          cm.sp('p', 8),
          cm.when({ from: 'md' }).sp('p', 12),
        )}
        style={{
          background:
            'linear-gradient(135deg, var(--color-favorite) 0%, var(--color-primary) 60%, var(--color-primary-hover) 100%)',
          minHeight: '220px',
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
            cm.bgColor('surface', 15),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(12),
            cm.gap(6),
            cm.alignItems('end'),
          )}
        >
          <div
            className={cm.cn(cm.when({ from: 'md' }).columnSpan(9), cm.spaceBetween(3, 'vertical'))}
          >
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 80),
              )}
            >
              {t('favorites.eyebrow', {}, { defaultValue: 'Saved · hearted · returned-to' })}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 1.05 }),
              )}
              style={{ fontFamily: 'Playfair Display, Georgia, serif' }}
            >
              {t('favorites.heading', {}, { defaultValue: 'Favorites' })}
            </h1>
            <p className={cm.cn(cm.textSize('base'), cm.textColor('white', 85), cm.maxW('2xl'))}>
              {t(
                'favorites.subheading',
                {},
                {
                  defaultValue:
                    'Photographs you keep returning to. Hearted from across the community.',
                },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.when({ from: 'md' }).columnSpan(3),
              cm.display('flex'),
              cm.when({ from: 'md' }).justifyContent('end'),
            )}
          >
            <div
              className={cm.cn(
                cm.w(24),
                cm.h(24),
                cm.cornerRadius('full'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.backdropBlur('md'),
              )}
              style={{ background: 'rgba(255,255,255,0.16)' }}
              aria-hidden="true"
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 56 }), cm.textColor('white'))}
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                favorite
              </span>
            </div>
          </div>
        </div>
      </header>

      <section className={cm.spaceBetween(4, 'vertical')}>
        <header className={cm.cn(cm.flex({ align: 'baseline', justify: 'between' }))}>
          <h2
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
            style={{ fontFamily: 'Playfair Display, Georgia, serif' }}
          >
            {t('favorites.streamHeading', {}, { defaultValue: 'In your shortlist' })}
          </h2>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.tabularNumbers,
            )}
            data-testid="favorites-count"
          >
            {t(
              'favorites.totalCount',
              { count: photos?.length ?? 0 },
              { defaultValue: '{{count}} hearted' },
            )}
          </p>
        </header>
        {error && (
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}
            role="alert"
            data-testid="favorites-error"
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
            data-testid="favorites-loading"
          >
            {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
          </p>
        ) : (
          <PhotoMasonry
            photos={photos}
            emptyMessage={t(
              'favorites.empty',
              {},
              {
                defaultValue:
                  "You haven't hearted any photographs yet — explore some, then come back.",
              },
            )}
          />
        )}
      </section>
    </div>
  )
}
