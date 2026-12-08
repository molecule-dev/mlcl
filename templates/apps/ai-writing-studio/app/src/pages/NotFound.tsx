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
        cm.bgColor('background'),
        'bg-quote-pattern',
        cm.textColor('on-background'),
      )}
    >
      <div
        className={cm.cn(
          cm.maxW('lg'),
          cm.textCenter,
          cm.stack(6),
          cm.sp('p', 10),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface'),
          cm.borderWidth(),
          cm.borderColor('outline-variant'),
          cm.shadow('sm'),
        )}
      >
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('notFound.eyebrow', {}, { defaultValue: 'A blank page' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('7xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tighter'),
            cm.fontFamily('serif'),
            cm.textColor('primary'),
          )}
        >
          404
        </h1>
        <h2
          className={cm.cn(
            cm.textSize('2xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.fontFamily('serif'),
            cm.textColor('on-surface'),
          )}
        >
          {t('notFound.title', {}, { defaultValue: 'This chapter has not been written yet.' })}
        </h2>
        <p
          className={cm.cn(
            cm.textMuted,
            cm.lineHeight('relaxed'),
            cm.fontFamily('serif'),
            cm.italic,
          )}
        >
          {t(
            'notFound.body',
            { app: APP_NAME },
            {
              defaultValue:
                'The link you followed may be moved, retired, or simply imagined. Let us return to {{app}} and find something worth reading.',
            },
          )}
        </p>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center', gap: 'sm', wrap: 'wrap' }),
          )}
        >
          <Link
            to="/"
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.fontWeight('semibold'),
              cm.cornerRadius('full'),
              cm.bgColor('primary'),
              cm.textColor('white'),
              cm.when({ on: 'hover' }).bgColor('primary-dark'),
              cm.transition('colors'),
              cm.shadow('sm'),
            )}
          >
            {t('auth.backToHome', {}, { defaultValue: 'Back to home' })}
          </Link>
          <Link
            to="/dashboard"
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.fontWeight('semibold'),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.transition('colors'),
            )}
          >
            {t('notFound.goDashboard', {}, { defaultValue: 'Open dashboard' })}
          </Link>
        </div>
      </div>
    </div>
  )
}

export default NotFound
export { NotFound as NotFoundPage }
