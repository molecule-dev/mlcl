import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { ACCENT_COLOR, APP_NAME, BRAND_COLOR } from '../branding.js'

const HERO_GRADIENT = `linear-gradient(135deg, ${BRAND_COLOR} 0%, ${ACCENT_COLOR} 100%)`

/**
 * Brand-consistent 404 — Vivid pink → violet gradient orb + an
 * `image_search` glyph, lifted from photo-sharing's NotFound.tsx and
 * recoloured for the Vivid palette.
 */
export function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.sp('p', 8),
        cm.textCenter,
        cm.bgColor('background'),
        cm.textColor('on-surface'),
      )}
    >
      <div
        className={cm.cn(
          cm.w(32),
          cm.h(32),
          cm.cornerRadius('full'),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.justifyContent('center'),
          cm.shadow('xl'),
          cm.sp('mb', 8),
        )}
        style={{ background: HERO_GRADIENT }}
        aria-hidden="true"
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 64 }), cm.textColor('white'))}>
          image_search
        </span>
      </div>
      <p
        className={cm.cn(
          cm.textSize({ px: 11 }),
          cm.fontWeight('black'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('primary'),
          cm.sp('mb', 3),
        )}
      >
        {t('notFound.eyebrow', {}, { defaultValue: 'Off-feed' })}
      </p>
      <h1
        className={cm.cn(
          cm.textSize('4xl'),
          cm.fontWeight('extrabold'),
          cm.letterSpacing('tight'),
          cm.when({ from: 'md' }).textSize('5xl'),
        )}
      >
        {t('notFound.heading', {}, { defaultValue: 'This page took a hiatus' })}
      </h1>
      <p
        className={cm.cn(
          cm.textSize('base'),
          cm.textColor('on-surface-variant'),
          cm.maxW('md'),
          cm.sp('mt', 3),
        )}
      >
        {t(
          'notFound.body',
          { app: APP_NAME },
          {
            defaultValue:
              "The post or profile you were after isn't here. Maybe it was deleted, set private, or the link aged out. Let's get you back to the feed.",
          },
        )}
      </p>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }), cm.sp('mt', 8))}>
        <Link
          to="/feed"
          className={cm.cn(
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.sp('px', 6),
            cm.sp('py', 3),
            cm.cornerRadius('full'),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.textColor('white'),
            cm.when({ on: 'hover' }).shadow('lg'),
            cm.transition('all'),
          )}
          style={{ background: HERO_GRADIENT }}
        >
          {t('notFound.feedCta', {}, { defaultValue: 'Back to feed' })}
        </Link>
        <Link
          to="/"
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 3),
            cm.cornerRadius('full'),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
            cm.transition('colors'),
          )}
        >
          {t('notFound.homeCta', {}, { defaultValue: 'Go home' })}
        </Link>
      </div>
    </div>
  )
}
