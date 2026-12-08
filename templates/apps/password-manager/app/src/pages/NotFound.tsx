import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

export function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'center' }),
        cm.sp('p', 6),
        cm.minH('screen'),
        cm.bgColor('surface-container-low', 40),
        cm.fontFamily('body'),
        cm.textColor('on-surface'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center', gap: 'lg' }),
          cm.sp('p', 10),
          cm.maxW('lg'),
          cm.textCenter,
          cm.bgColor('surface'),
          cm.cornerRadius('3xl'),
          cm.shadow('lg'),
          cm.shadowColor('primary-light', 40),
          cm.borderWidth(),
          cm.borderColor('primary-light', undefined, 30),
          cm.position('relative'),
          cm.overflow('hidden'),
        )}
      >
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            cm.flex({ direction: 'col', align: 'center', gap: 'sm' }),
          )}
        >
          <span
            className={cm.cn(cm.textSize('4xl'), cm.iconGlyphFont, cm.textColor('primary'))}
            style={{ fontVariationSettings: "'FILL' 1" }}
            aria-hidden="true"
          >
            travel_explore
          </span>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary-dark'),
            )}
          >
            404 · {t('notFound.eyebrow', {}, { defaultValue: 'Lost in the vault' })}
          </span>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('bold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('notFound.heading', {}, { defaultValue: 'That entry is sealed shut.' })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.maxW('md'),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'notFound.body',
              { appName: APP_NAME },
              {
                defaultValue:
                  '{{appName}} could not find that page. It may have been moved, purged, or never existed in this vault.',
              },
            )}
          </p>
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.position('relative'),
            cm.zIndex(10),
            cm.flexWrap('wrap'),
            cm.justifyContent('center'),
          )}
        >
          <Link
            to="/"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 5),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.cornerRadius('lg'),
              cm.sp('py', 2),
              cm.bgColor('primary'),
              cm.textColor('white'),
              cm.when({ on: 'hover' }).bgColor('primary-hover'),
              cm.transition('colors'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
              home
            </span>
            {t('auth.backToLanding', {}, { defaultValue: 'Back to landing' })}
          </Link>
          <Link
            to="/vault"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 5),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.cornerRadius('lg'),
              cm.sp('py', 2),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('primary-light', undefined, 40),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).bgColor('primary-light'),
              cm.transition('colors'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
              inventory_2
            </span>
            {t('notFound.vault', {}, { defaultValue: 'Open vault' })}
          </Link>
        </div>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -20),
            cm.offset('bottom', -20),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('emerald-300', 20),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('left', -10),
            cm.offset('top', -10),
            cm.w(40),
            cm.h(40),
            cm.cornerRadius('full'),
            cm.bgColor('primary', 10),
            cm.blur('2xl'),
          )}
          aria-hidden="true"
        />
      </div>
    </div>
  )
}

export default NotFound
