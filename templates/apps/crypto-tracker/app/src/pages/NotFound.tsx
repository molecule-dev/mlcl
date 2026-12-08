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
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
    >
      <div
        className={cm.cn(
          cm.w(80),
          cm.h(80),
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('top', -32),
          cm.offset('right', -32),
          cm.bgColor('primary', 10),
          cm.blur('3xl'),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.w(80),
          cm.h(80),
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('bottom', -32),
          cm.offset('left', -32),
          cm.bgColor('secondary', 10),
          cm.blur('3xl'),
        )}
        aria-hidden="true"
      />
      <div className={cm.cn(cm.position('relative'), cm.zIndex(10), cm.maxW('xl'), cm.textCenter)}>
        <p
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
            cm.sp('mb', 4),
          )}
        >
          {t(
            'notFound.eyebrow',
            { appName: APP_NAME },
            { defaultValue: '{{appName}} signal lost' },
          )}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('7xl'),
            cm.when({ from: 'md' }).textSize('8xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tighter'),
            cm.tabularNumbers,
            cm.textColor('primary'),
          )}
        >
          404
        </h1>
        <p className={cm.cn(cm.textSize('xl'), cm.fontWeight('semibold'), cm.sp('mt', 4))}>
          {t('notFound.heading', {}, { defaultValue: 'This signal is out of range' })}
        </p>
        <p
          className={cm.cn(cm.textSize('base'), cm.sp('mt', 2), cm.textColor('on-surface-variant'))}
        >
          {t(
            'notFound.body',
            {},
            {
              defaultValue:
                'The route you scanned does not resolve to a known coin or page. Recheck the symbol and try again.',
            },
          )}
        </p>
        <div
          className={cm.cn(
            cm.flex({ justify: 'center', gap: 'md' }),
            cm.sp('mt', 8),
            cm.flexWrap('wrap'),
          )}
        >
          <Link
            to="/dashboard"
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.cornerRadius('full'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).bgColor('primary', 90),
              cm.transition('colors'),
            )}
          >
            {t('auth.backToDashboard', {}, { defaultValue: 'Back to dashboard' })}
          </Link>
          <Link
            to="/markets"
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('outline'),
              cm.textColor('on-surface'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              cm.transition('colors'),
            )}
          >
            {t('notFound.browseMarkets', {}, { defaultValue: 'Browse markets' })}
          </Link>
        </div>
      </div>
    </div>
  )
}
