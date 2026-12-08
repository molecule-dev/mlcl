import { Link, useParams } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

export function ThankYou() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { slug = 'q4-product-nps' } = useParams()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.sp('p', 6),
        cm.gradientDirection('br'),
        cm.gradientFrom({ var: '--color-bg-tertiary' }),
        cm.gradientVia({ var: '--color-bg' }),
        cm.gradientTo({ var: '--color-bg-tertiary' }),
        cm.when({ dark: true }).gradientFrom({ var: '--color-bg' }),
        cm.when({ dark: true }).gradientVia({ var: '--color-bg-secondary' }),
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
            cm.bgColor('success-light'),
            cm.textColor({ var: '--color-on-success' }),
          )}
        >
          <span className="material-symbols-outlined" style={{ fontSize: 36 }} aria-hidden="true">
            check_circle
          </span>
        </span>
        <div className={cm.cn(cm.flex({ direction: 'col', gap: 2 }))}>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('thankYou.eyebrow', {}, { defaultValue: 'Response received' })}
          </span>
          <h1
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('thankYou.heading', {}, { defaultValue: 'Thanks — your voice matters.' })}
          </h1>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'thankYou.body',
              { app: APP_NAME },
              {
                defaultValue:
                  'Your response has been recorded. {{app}} will include it in the next analytics refresh.',
              },
            )}
          </p>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
          <Link
            to={`/s/${slug}`}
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
            <span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">
              replay
            </span>
            {t('thankYou.retake', {}, { defaultValue: 'Take another response' })}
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
            {t('thankYou.home', { app: APP_NAME }, { defaultValue: 'Visit {{app}}' })}
          </Link>
        </div>
      </main>
    </div>
  )
}

export default ThankYou
