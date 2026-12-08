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
        cm.minH('screen'),
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.sp('p', 6),
        cm.bgColor('surface-container-low'),
        cm.textColor('on-surface'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
    >
      <div
        className={cm.cn(
          cm.maxW('lg'),
          cm.flex({ direction: 'col', align: 'center', gap: 'lg', justify: 'center' }),
          cm.textCenter,
          cm.sp('p', 10),
          cm.cornerRadius({ rem: 2 }),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 30),
          cm.shadow('sm'),
        )}
      >
        <span
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(20),
            cm.h(20),
            cm.cornerRadius('full'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-container'),
            cm.textColor('on-primary'),
            cm.shadow('lg'),
          )}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize('4xl'))}
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            inventory_2
          </span>
        </span>
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('notFound.eyebrow', {}, { defaultValue: 'Empty box' })}
        </span>
        <h1
          className={cm.cn(
            cm.textSize('5xl'),
            cm.when({ from: 'md' }).textSize('6xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tighter'),
            cm.textColor('on-surface'),
          )}
        >
          404
        </h1>
        <h2
          className={cm.cn(
            cm.textSize('2xl'),
            cm.when({ from: 'md' }).textSize('3xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('notFound.heading', {}, { defaultValue: 'This shelf is bare' })}
        </h2>
        <p
          className={cm.cn(cm.textSize('base'), cm.textColor('on-surface-variant'), cm.maxW('md'))}
        >
          {t(
            'notFound.body',
            { app: APP_NAME },
            {
              defaultValue:
                'We could not find that page in the {{app}} archive. It may have been retired or simply mistyped.',
            },
          )}
        </p>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }))}>
          <Link
            to="/"
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.roundedFull,
              cm.textSize('sm'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).bgColor('primary-hover'),
              cm.when({ on: 'hover' }).shadow('lg'),
              cm.transition('all'),
            )}
          >
            {t('auth.backToLanding', {}, { defaultValue: 'Back to landing' })}
          </Link>
          <Link
            to="/dashboard"
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.roundedFull,
              cm.textSize('sm'),
              cm.borderWidth(2),
              cm.borderColor('on-surface'),
              cm.textColor('on-surface'),
              cm.when({ on: 'hover' }).bgColor('on-surface'),
              cm.when({ on: 'hover' }).textColor('surface'),
              cm.transition('all'),
            )}
          >
            {t('notFound.cta.dashboard', {}, { defaultValue: 'Go to dashboard' })}
          </Link>
        </div>
      </div>
      {/* Decorative orbs */}
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('left', -32),
          cm.offset('top', -32),
          cm.w(96),
          cm.h(96),
          cm.cornerRadius('full'),
          cm.bgColor('primary', 10),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -24),
          cm.offset('bottom', -24),
          cm.w(80),
          cm.h(80),
          cm.cornerRadius('full'),
          cm.bgColor('success', 15),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
      />
    </div>
  )
}

export default NotFound
