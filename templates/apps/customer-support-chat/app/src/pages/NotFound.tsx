import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'center' }),
        cm.minH('screen'),
        cm.sp('p', 6),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary-light'),
        cm.gradientVia('background-secondary'),
        cm.gradientTo('secondary-light'),
        cm.when({ dark: true }).gradientFrom({ var: '--color-bg' }),
        cm.when({ dark: true }).gradientVia({ var: '--color-background-secondary' }),
        cm.when({ dark: true }).gradientTo({ var: '--color-bg' }),
      )}
    >
      <main
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center', gap: 5 }),
          cm.sp('p', 10),
          cm.w('full'),
          cm.maxW('md'),
          cm.cornerRadius('3xl'),
          cm.bgColor('surface'),
          cm.shadow('lg'),
          cm.borderWidth(),
          cm.borderColor({ var: '--color-border' }),
          cm.textAlign('center'),
        )}
      >
        <span
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(16),
            cm.h(16),
            cm.roundedFull,
            cm.bgColor('primary', 15),
            cm.textColor('primary-dark'),
          )}
        >
          <span className="material-symbols-outlined" style={{ fontSize: 32 }}>
            chat_bubble
          </span>
        </span>
        <div className={cm.cn(cm.flex({ direction: 'col', gap: 2 }))}>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary-dark'),
            )}
          >
            {t('notFound.eyebrow', {}, { defaultValue: '404' })}
          </span>
          <h1
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t(
              'notFound.heading',
              {},
              { defaultValue: 'This conversation drifted off the queue.' },
            )}
          </h1>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'notFound.body',
              { app: APP_NAME },
              {
                defaultValue:
                  'The page you’re looking for doesn’t exist on {{app}}. Let’s get you back to your inbox.',
              },
            )}
          </p>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
          <Link
            to="/inbox"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 2 }),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('full'),
              cm.bgColor('primary'),
              cm.textColor('white'),
              cm.fontWeight('semibold'),
              cm.shadow('md'),
              cm.when({ on: 'hover' }).opacity(90),
              cm.transition('opacity'),
            )}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
              inbox
            </span>
            {t('notFound.cta', {}, { defaultValue: 'Back to inbox' })}
          </Link>
          <Link
            to="/"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 2 }),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor({ var: '--color-border' }),
              cm.textColor('on-surface'),
              cm.fontWeight('semibold'),
              cm.when({ on: 'hover' }).bgColor('surface-secondary'),
              cm.transition('colors'),
            )}
          >
            {t('notFound.home', {}, { defaultValue: 'Visit homepage' })}
          </Link>
        </div>
      </main>
    </div>
  )
}

export default NotFound
export { NotFound }
