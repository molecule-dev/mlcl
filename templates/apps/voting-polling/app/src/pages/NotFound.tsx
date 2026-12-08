import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', -32),
          cm.offset('right', -32),
          cm.h(96),
          cm.w(96),
          cm.cornerRadius('full'),
          cm.bgColor('primary', 10),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
      />
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('bottom', -32),
          cm.offset('left', -32),
          cm.h(96),
          cm.w(96),
          cm.cornerRadius('full'),
          cm.bgColor('secondary-fixed', 15),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
      />
      <div
        className={cm.cn(
          cm.sp('px', 6),
          cm.position('relative'),
          cm.display('flex'),
          cm.minH('screen'),
          cm.flexDirection('col'),
          cm.alignItems('center'),
          cm.justifyContent('center'),
          cm.textAlign('center'),
        )}
      >
        <span
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('notFound.eyebrow', {}, { defaultValue: 'No quorum on this route' })}
        </span>
        <p
          className={cm.cn(
            cm.sp('mt', 3),
            cm.fontFamily('mono'),
            cm.textSize({ rem: 10 }),
            cm.lineHeight('none'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tighter'),
            cm.textColor('primary', 15),
          )}
        >
          404
        </p>
        <h1
          className={cm.cn(
            cm.sp('mt', -8),
            cm.textSize('4xl'),
            cm.when({ from: 'md' }).textSize('5xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('notFound.heading', {}, { defaultValue: 'This ballot is empty.' })}
        </h1>
        <p
          className={cm.cn(
            cm.sp('mt', 4),
            cm.maxW('xl'),
            cm.textColor('on-surface-variant'),
            cm.fontWeight('medium'),
          )}
        >
          {t(
            'notFound.body',
            {},
            {
              defaultValue:
                'The page you tried to reach has been closed or moved. Head back to the dashboard or open a fresh poll.',
            },
          )}
        </p>
        <div
          className={cm.cn(cm.sp('mt', 8), cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }))}
        >
          <Link
            to="/dashboard"
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.cornerRadius('xl'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.shadow('md'),
              cm.shadowColor('primary', 20),
              cm.when({ on: 'hover' }).opacity(90),
              cm.transition('opacity'),
            )}
          >
            {t('auth.backToDashboard', {}, { defaultValue: 'Back to dashboard' })}
          </Link>
          <Link
            to="/polls/new"
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.fontWeight('semibold'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
              cm.textColor('on-surface'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.transition('colors'),
            )}
          >
            {t('notFound.newPoll', {}, { defaultValue: 'Open a new poll →' })}
          </Link>
        </div>
      </div>
    </div>
  )
}
