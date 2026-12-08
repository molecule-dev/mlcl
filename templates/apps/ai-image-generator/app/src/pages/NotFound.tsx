import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandLogo } from '../components/BrandLogo.js'

export function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center', justify: 'center', gap: 'lg' }),
        cm.minH('screen'),
        cm.sp('p', 8),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.textAlign('center'),
      )}
    >
      <div
        className={cm.cn(
          cm.pointerEvents('none'),
          cm.position('absolute'),
          cm.inset(0),
          cm.zIndex(-10),
          cm.overflow('hidden'),
        )}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', '1/3'),
            cm.offset('left', '1/2'),
            cm.translateX('-1/2'),
            cm.w({ px: 700 }),
            cm.h({ px: 700 }),
            cm.cornerRadius('full'),
            cm.gradientDirection('tr'),
            cm.gradientFrom('primary', 30),
            cm.gradientTo('secondary', 30),
            cm.blur({ px: 120 }),
          )}
        />
      </div>

      <BrandLogo />

      <p
        className={cm.cn(
          cm.fontWeight('bold'),
          cm.textSize({ rem: 10 }),
          cm.lineHeight('none'),
          cm.letterSpacing('tighter'),
          cm.textColor('transparent'),
          cm.bgClip('text'),
          cm.gradientDirection('r'),
          cm.gradientFrom('primary'),
          cm.gradientTo('secondary'),
          cm.fontFamily('mono'),
        )}
      >
        404
      </p>
      <h1
        className={cm.cn(
          cm.fontWeight('bold'),
          cm.textSize('3xl'),
          cm.when({ from: 'md' }).textSize('4xl'),
          cm.letterSpacing('tight'),
          cm.textColor('on-surface'),
        )}
      >
        {t('notFound.title', {}, { defaultValue: 'This dream has drifted away' })}
      </h1>
      <p
        className={cm.cn(
          cm.textSize('lg'),
          cm.maxW('xl'),
          cm.textColor('on-surface-variant'),
          cm.lineHeight('relaxed'),
        )}
      >
        {t(
          'notFound.body',
          {},
          {
            defaultValue:
              'The page you’re looking for slipped between two seeds. Head back to the dreamscape and start a new render.',
          },
        )}
      </p>
      <div className={cm.flex({ align: 'center', gap: 'sm' })}>
        <Link
          to="/"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.cornerRadius('xl'),
            cm.gradientDirection('r'),
            cm.gradientFrom('primary'),
            cm.gradientTo('secondary'),
            cm.textColor('white'),
            cm.shadow('lg'),
            cm.shadowColor('primary', 30),
            cm.when({ on: 'hover' }).shadowColor('primary', 50),
            cm.transition('shadow'),
          )}
        >
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
            home
          </span>
          {t('auth.backToLanding', {}, { defaultValue: 'Back to landing' })}
        </Link>
        <Link
          to="/dashboard"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.cornerRadius('xl'),
            cm.bgColor('surface-container'),
            cm.textColor('on-surface'),
            cm.when({ on: 'hover' }).bgColor('primary', 10),
            cm.when({ on: 'hover' }).textColor('primary'),
            cm.transition('colors'),
          )}
        >
          <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
            dashboard
          </span>
          {t('notFound.dashboard', {}, { defaultValue: 'Open dashboard' })}
        </Link>
      </div>
    </div>
  )
}

export default NotFound
