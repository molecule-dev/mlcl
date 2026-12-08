import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

/**
 * Brand-consistent 404 — uses Obscura's warm-paper palette + the
 * editorial Playfair display face, plus an `image_not_supported` glyph
 * card to keep the photographic identity even on the empty state.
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
        style={{
          background:
            'linear-gradient(135deg, var(--color-primary) 0%, var(--color-primary-dark) 100%)',
        }}
        aria-hidden="true"
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 64 }), cm.textColor('white'))}>
          image_not_supported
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
        {t('notFound.eyebrow', {}, { defaultValue: 'Frame not found' })}
      </p>
      <h1
        className={cm.cn(
          cm.textSize('4xl'),
          cm.fontWeight('extrabold'),
          cm.letterSpacing('tight'),
          cm.when({ from: 'md' }).textSize('5xl'),
        )}
        style={{ fontFamily: 'Playfair Display, Georgia, serif' }}
      >
        {t('notFound.heading', {}, { defaultValue: 'Out of focus' })}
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
              "Whatever you were looking for isn't here. Maybe it was unpublished, or the link aged out. Let's get you somewhere with photographs.",
          },
        )}
      </p>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }), cm.sp('mt', 8))}>
        <Link
          to="/explore"
          className={cm.cn(
            cm.sp('px', 6),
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
        >
          {t('notFound.exploreCta', {}, { defaultValue: 'Back to Explore' })}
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
