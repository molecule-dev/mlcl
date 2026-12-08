import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'

export function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.sp('p', 8),
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.textAlign('center'),
      )}
    >
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', -40),
          cm.offset('left', -40),
          cm.w({ px: 640 }),
          cm.h({ px: 640 }),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary', 15),
          cm.gradientTo('tertiary', 10),
          cm.cornerRadius('full'),
          cm.blur({ px: 120 }),
          cm.pointerEvents('none'),
        )}
      />
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('bottom', -40),
          cm.offset('right', -40),
          cm.w({ px: 480 }),
          cm.h({ px: 480 }),
          cm.gradientDirection('tr'),
          cm.gradientFrom('tertiary', 10),
          cm.gradientTo('primary', 10),
          cm.cornerRadius('full'),
          cm.blur({ px: 120 }),
          cm.pointerEvents('none'),
        )}
      />

      <div className={cm.cn(cm.position('relative'), cm.zIndex(10), cm.maxW('2xl'))}>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.sp('mb', 4),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('notFound.eyebrow', {}, { defaultValue: '404 · Lost in translation' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('6xl'),
            cm.when({ from: 'md' }).textSize('7xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tighter'),
            cm.lineHeight({ ratio: 0.95 }),
            cm.gradientDirection('r'),
            cm.gradientFrom('primary'),
            cm.gradientVia('primary-container'),
            cm.gradientTo('tertiary'),
            cm.bgClip('text'),
            cm.textColor('transparent'),
          )}
        >
          {t('notFound.title', {}, { defaultValue: 'This page has no translation.' })}
        </h1>
        <p
          className={cm.cn(
            cm.textSize('lg'),
            cm.sp('mt', 6),
            cm.textColor('on-surface-variant'),
            cm.maxW('xl'),
            cm.sp('mx', 'auto'),
            cm.lineHeight('relaxed'),
          )}
        >
          {t(
            'notFound.body',
            { app: APP_NAME, tagline: APP_TAGLINE },
            {
              defaultValue:
                'We searched every locale tree but couldn’t find that one. Head back to the dashboard or kick off a new project.',
            },
          )}
        </p>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center', gap: 'md', wrap: 'wrap' }),
            cm.sp('mt', 10),
          )}
        >
          <Link
            to="/dashboard"
            className={cm.cn(
              cm.sp('px', 8),
              cm.sp('py', 3),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.cornerRadius('full'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.textColor('on-primary'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-container'),
              cm.when({ on: 'hover' }).opacity(90),
              cm.transition('opacity'),
              cm.shadow('lg'),
              cm.shadowColor('primary', 20),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              dashboard
            </span>
            {t('auth.backToDashboard', {}, { defaultValue: 'Back to dashboard' })}
          </Link>
          <Link
            to="/"
            className={cm.cn(
              cm.sp('px', 8),
              cm.sp('py', 3),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.transition('colors'),
            )}
          >
            {t('notFound.home', {}, { defaultValue: 'Visit landing' })}
          </Link>
        </div>
      </div>
    </div>
  )
}

export default NotFound
export { NotFound as NotFoundPage }
