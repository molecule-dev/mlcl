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
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.minH('screen'),
        cm.sp('p', 8),
        cm.gradientDirection('br'),
        cm.gradientFrom({ var: '--color-video-grid' }),
        cm.gradientVia({ var: '--color-video-grid' }),
        cm.gradientTo('participant-tile'),
        cm.textColor('white'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
    >
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -32),
          cm.offset('top', -32),
          cm.w(96),
          cm.h(96),
          cm.cornerRadius('full'),
          cm.bgColor('primary', 30),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('left', -32),
          cm.offset('bottom', 0),
          cm.w(96),
          cm.h(96),
          cm.cornerRadius('full'),
          cm.bgColor('secondary', 25),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
      />
      <div
        className={cm.cn(
          cm.maxW('lg'),
          cm.textCenter,
          cm.stack(6),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize('7xl'), cm.textColor('secondary'))}>
          videocam_off
        </span>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('secondary'),
          )}
        >
          {t('notFound.brand', { app: APP_NAME }, { defaultValue: '404 · {{app}}' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('5xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('notFound.title', {}, { defaultValue: 'Page not found' })}
        </h1>
        <p className={cm.cn(cm.textSize('lg'), cm.textColor('white', 70))}>
          {t(
            'notFound.body',
            {},
            { defaultValue: "The route you're looking for doesn't exist or has moved." },
          )}
        </p>
        <Link
          to="/dashboard"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 2 }),
            cm.sp('px', 6),
            cm.sp('py', 3),
            cm.textSize('base'),
            cm.fontWeight('bold'),
            cm.roundedFull,
            cm.alignSelf('center'),
            cm.gradientDirection('r'),
            cm.gradientFrom('primary'),
            cm.gradientTo('secondary'),
            cm.textColor('on-primary'),
            cm.shadow('lg'),
            cm.shadowColor('primary', 40),
            cm.when({ on: 'hover' }).shadow('xl'),
            cm.when({ on: 'hover' }).shadowColor('primary', 60),
            cm.transition('all'),
          )}
        >
          <span className="material-symbols-outlined">arrow_back</span>
          {t('auth.backToDashboard', {}, { defaultValue: 'Back to dashboard' })}
        </Link>
      </div>
    </div>
  )
}
