import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

export function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <main
      data-mol-id="page-not-found"
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.minH('screen'),
        cm.sp('p', 6),
        cm.position('relative'),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary', 5),
        cm.gradientVia('surface'),
        cm.gradientTo('secondary', 5),
        cm.textColor('on-surface'),
        cm.overflow('hidden'),
      )}
    >
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', -40),
          cm.offset('right', -40),
          cm.w({ px: 480 }),
          cm.h({ px: 480 }),
          cm.cornerRadius('full'),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary', 20),
          cm.gradientTo('secondary', 20),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('bottom', -40),
          cm.offset('left', -40),
          cm.w({ px: 480 }),
          cm.h({ px: 480 }),
          cm.cornerRadius('full'),
          cm.gradientDirection('br'),
          cm.gradientFrom('secondary', 20),
          cm.gradientTo('primary', 20),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
        aria-hidden="true"
      />

      <div
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center', gap: 'md' }),
          cm.maxW('md'),
          cm.textCenter,
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <div
          className={cm.cn(
            cm.w(20),
            cm.h(20),
            cm.flex({ align: 'center', justify: 'center' }),
            cm.sp('mb', 2),
            cm.cornerRadius('3xl'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('secondary'),
            cm.textColor('white'),
            cm.shadow('xl'),
            cm.shadowColor('primary', 20),
          )}
          aria-hidden="true"
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize('5xl'))}
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            mark_email_unread
          </span>
        </div>

        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('meridian.notFound.eyebrow', {}, { defaultValue: 'Error 404' })}
        </p>

        <h1
          className={cm.cn(
            cm.textSize('5xl'),
            cm.when({ from: 'md' }).textSize('6xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.lineHeight({ ratio: 0.95 }),
          )}
        >
          {t('meridian.notFound.title', {}, { defaultValue: 'This thread was archived.' })}
        </h1>

        <p
          className={cm.cn(
            cm.textSize('lg'),
            cm.sp('mt', 2),
            cm.textColor('on-surface-variant'),
            cm.lineHeight('relaxed'),
          )}
        >
          {t(
            'meridian.notFound.body',
            { appName: APP_NAME },
            {
              defaultValue:
                'The page you\u2019re looking for couldn\u2019t be found. Head back to your {{appName}} inbox and we\u2019ll get you on track.',
            },
          )}
        </p>

        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center', gap: 'sm', wrap: 'wrap' }),
            cm.sp('mt', 4),
          )}
        >
          <Link
            to="/inbox"
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.cornerRadius('full'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('secondary'),
              cm.textColor('white'),
              cm.shadow('lg'),
              cm.shadowColor('primary', 20),
              cm.when({ on: 'hover' }).shadow('xl'),
              cm.when({ on: 'hover' }).shadowColor('primary', 30),
              cm.transition('shadow'),
            )}
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              inbox
            </span>
            {t('meridian.notFound.toInbox', {}, { defaultValue: 'Open my inbox' })}
          </Link>
          <Link
            to="/"
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.fontWeight('semibold'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.textColor('on-surface'),
              cm.bgColor('surface'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.transition('colors'),
            )}
          >
            {t('auth.backToHome', {}, { defaultValue: 'Back to home' })}
          </Link>
        </div>
      </div>
    </main>
  )
}

export default NotFound
