import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
        cm.display('flex'),
        cm.alignItems('center'),
        cm.justifyContent('center'),
        cm.sp('px', 6),
      )}
    >
      <div
        className={cm.cn(
          cm.maxW('xl'),
          cm.textCenter,
          cm.flex({ direction: 'col', align: 'center', gap: 'md' }),
        )}
      >
        <span
          className={cm.cn(cm.iconGlyphFont, cm.textSize('7xl'), cm.textColor('primary-dark'))}
          aria-hidden="true"
          style={{ fontVariationSettings: "'FILL' 1" }}
        >
          travel_explore
        </span>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.25 }),
            cm.textColor('primary-dark'),
          )}
        >
          {t('notFound.eyebrow', {}, { defaultValue: 'Lost in transit' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('5xl'),
            cm.fontWeight('extrabold'),
            cm.lineHeight({ ratio: 0.95 }),
            cm.letterSpacing('tight'),
          )}
          style={{ fontFamily: '"DM Sans", -apple-system, sans-serif' }}
        >
          {t('notFound.heading', {}, { defaultValue: "We can't find that stay" })}
        </h1>
        <p
          className={cm.cn(
            cm.textSize('base'),
            cm.textColor('on-surface-variant'),
            cm.maxW('md'),
            cm.lineHeight('relaxed'),
          )}
        >
          {t(
            'notFound.body',
            {},
            {
              defaultValue:
                "The link you followed may be expired, or the listing was taken down. Let's get you back on the road.",
            },
          )}
        </p>
        <div
          className={cm.cn(
            cm.sp('mt', 4),
            cm.flex({ align: 'center', gap: 'md', wrap: 'wrap', justify: 'center' }),
          )}
        >
          <Link
            to="/"
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.cornerRadius('full'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).bgColor('primary-container'),
              cm.shadow('sm'),
            )}
          >
            {t('auth.backToHome', {}, { defaultValue: 'Back to home' })}
          </Link>
          <Link
            to="/search"
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.fontWeight('semibold'),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'hover' }).borderColor('primary'),
              cm.when({ on: 'hover' }).textColor('primary'),
            )}
          >
            {t('nav.browseStays', {}, { defaultValue: 'Browse stays' })}
          </Link>
        </div>
      </div>
    </div>
  )
}
