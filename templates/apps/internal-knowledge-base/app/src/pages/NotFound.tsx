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
        cm.sp('p', 8),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
      )}
    >
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.pointerEvents('none'),
          cm.position('absolute'),
          cm.offset('right', -32),
          cm.offset('top', -40),
          cm.h({ rem: 28 }),
          cm.w({ rem: 28 }),
          cm.cornerRadius('full'),
          cm.bgColor('primary', 10),
          cm.blur('3xl'),
        )}
      />
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.pointerEvents('none'),
          cm.position('absolute'),
          cm.offset('left', -32),
          cm.offset('bottom', 0),
          cm.h({ rem: 24 }),
          cm.w({ rem: 24 }),
          cm.cornerRadius('full'),
          cm.bgColor('secondary', 10),
          cm.blur('3xl'),
        )}
      />

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.sp('mx', 'auto'),
          cm.maxW('xl'),
          cm.textAlign('center'),
        )}
      >
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('extrabold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('secondary'),
          )}
        >
          {t('notFound.eyebrow', {}, { defaultValue: 'Off the trail' })}
        </p>
        <p
          className={cm.cn(
            cm.sp('mt', 4),
            cm.fontWeight('extrabold'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('secondary'),
            cm.bgClip('text'),
            cm.textColor('transparent'),
          )}
          style={{ fontSize: '7rem', lineHeight: 1, letterSpacing: '-0.04em' }}
        >
          404
        </p>
        <h1
          className={cm.cn(
            cm.sp('mt', 4),
            cm.textSize('3xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('notFound.heading', {}, { defaultValue: 'This page is not in the library.' })}
        </h1>
        <p
          className={cm.cn(
            cm.sp('mt', 4),
            cm.textSize('lg'),
            cm.italic,
            cm.textColor('on-surface-variant'),
          )}
          style={{ fontFamily: 'Georgia, "Iowan Old Style", serif' }}
        >
          {t(
            'notFound.body',
            { app: APP_NAME },
            {
              defaultValue:
                'The article you were looking for has been moved, archived, or never written. Open a fresh draft, or head back to the trail.',
            },
          )}
        </p>
        <div
          className={cm.cn(
            cm.sp('mt', 8),
            cm.flex({ align: 'center', justify: 'center', gap: 'md', wrap: 'wrap' }),
          )}
        >
          <Link
            to="/home"
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.fontWeight('extrabold'),
              cm.textSize('sm'),
              cm.cornerRadius('full'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('secondary'),
              cm.textColor('white'),
              cm.shadow('md'),
              cm.transition('transform'),
              cm.when({ on: 'hover' }).translateY(-0.5),
            )}
          >
            {t('notFound.home', {}, { defaultValue: 'Back to workspace' })}
          </Link>
          <Link
            to="/"
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('outline'),
              cm.textColor('on-surface'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
            )}
          >
            {t('notFound.landing', {}, { defaultValue: 'Open landing page' })}
          </Link>
        </div>
      </div>
    </div>
  )
}

export default NotFound
