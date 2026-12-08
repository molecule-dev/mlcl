import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BRAND_COLOR } from '../branding.js'

export function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.display('flex'),
        cm.flexDirection('col'),
        cm.alignItems('center'),
        cm.justifyContent('center'),
        cm.sp('px', 6),
        cm.sp('py', 12),
        cm.textAlign('center'),
      )}
    >
      <span
        aria-hidden="true"
        className={cm.cn(
          cm.iconGlyphFont,
          cm.textSize({ px: 48 }),
          cm.sp('mb', 6),
          cm.cornerRadius('full'),
          cm.sp('p', 5),
        )}
        style={{
          color: BRAND_COLOR,
          backgroundColor: 'color-mix(in srgb, var(--color-primary) 12%, transparent)',
        }}
      >
        explore_off
      </span>
      <p
        className={cm.cn(
          cm.textSize('xs'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.fontWeight('bold'),
        )}
        style={{ color: BRAND_COLOR }}
      >
        {t('notFound.code', {}, { defaultValue: '404' })}
      </p>
      <h1
        className={cm.cn(
          cm.sp('mt', 2),
          cm.textSize('3xl'),
          cm.fontWeight('bold'),
          cm.letterSpacing('tight'),
          cm.maxW('lg'),
        )}
      >
        {t('notFound.heading', {}, { defaultValue: 'We can\u2019t find that page.' })}
      </h1>
      <p className={cm.cn(cm.sp('mt', 3), cm.textColor('on-surface-variant'), cm.maxW('md'))}>
        {t(
          'notFound.body',
          {},
          { defaultValue: 'The link may have moved or been mistyped. Try one of these instead:' },
        )}
      </p>
      <div
        className={cm.cn(
          cm.sp('mt', 8),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.justifyContent('center'),
          cm.gap(3),
          cm.flexWrap('wrap'),
        )}
      >
        <Link
          to="/dashboard"
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.cornerRadius('md'),
            cm.fontFamily('mono'),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.when({ on: 'hover' }).opacity(90),
            cm.transition('opacity'),
          )}
          style={{ backgroundColor: BRAND_COLOR, color: 'var(--color-background)' }}
        >
          {t('notFound.goDashboard', {}, { defaultValue: 'Open dashboard' })}
        </Link>
        <Link
          to="/search"
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.cornerRadius('md'),
            cm.fontFamily('mono'),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
            cm.transition('colors'),
          )}
        >
          {t('notFound.goSearch', {}, { defaultValue: 'Open search' })}
        </Link>
        <Link
          to="/"
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
          style={{ color: BRAND_COLOR }}
        >
          {t('auth.backToLanding', {}, { defaultValue: 'Back to landing' })}
        </Link>
      </div>
    </div>
  )
}
