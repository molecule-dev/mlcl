import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'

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
        cm.flexDirection('col'),
      )}
    >
      <div
        className={cm.cn(
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 40),
          cm.bgColor('surface', 95),
          cm.backdropBlur('md'),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.sp('py', 4),
            cm.flex({ align: 'center', justify: 'between' }),
            cm.mxAuto,
          )}
        >
          <BrandWordmark size="lg" />
        </div>
      </div>
      <main
        className={cm.cn(
          cm.flexFactor(1),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.justifyContent('center'),
          cm.sp('px', 6),
          cm.sp('py', 16),
        )}
      >
        <div className={cm.cn(cm.maxW('2xl'), cm.textCenter, cm.position('relative'))}>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.25 }),
              cm.textColor('primary'),
            )}
          >
            {t('notFound.eyebrow', {}, { defaultValue: 'Lost in the venue grid' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('6xl'),
              cm.when({ from: 'md' }).textSize('8xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tighter'),
              cm.lineHeight({ ratio: 0.95 }),
              cm.textColor('primary'),
              cm.sp('mt', 4),
            )}
            style={{ fontFamily: '"DM Sans", system-ui, sans-serif', letterSpacing: '-0.04em' }}
          >
            404
          </h1>
          <p
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('bold'),
              cm.sp('mt', 4),
              cm.lineHeight('tight'),
            )}
            style={{ fontFamily: '"DM Sans", system-ui, sans-serif', letterSpacing: '-0.02em' }}
          >
            {t('notFound.heading', {}, { defaultValue: 'This space has stepped out for the day.' })}
          </p>
          <p
            className={cm.cn(
              cm.textSize('base'),
              cm.sp('mt', 3),
              cm.textColor('on-surface-variant'),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'notFound.body',
              { appName: APP_NAME },
              {
                defaultValue:
                  'The link might be old or the listing was unpublished. Try the search instead — {{appName}} has 340+ vetted venues across 28 cities.',
              },
            )}
          </p>
          <div
            className={cm.cn(
              cm.sp('mt', 8),
              cm.flex({ align: 'center', gap: 'sm', justify: 'center', wrap: 'wrap' }),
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
                cm.transition('colors'),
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
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).borderColor('primary'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {t('notFound.search', {}, { defaultValue: 'Browse spaces' })}
            </Link>
          </div>
        </div>
      </main>
    </div>
  )
}
