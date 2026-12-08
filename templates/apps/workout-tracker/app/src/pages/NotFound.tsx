import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from '../components/BrandWordmark.js'

export function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <main
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center', justify: 'center', gap: 'lg' }),
        cm.minH('screen'),
        cm.sp('p', 8),
        cm.bgColor('accent'),
        cm.textColor('white'),
        cm.textAlign('center'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
    >
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', -32),
          cm.offset('left', -32),
          cm.w({ px: 400 }),
          cm.h({ px: 400 }),
          cm.cornerRadius('full'),
          cm.bgColor('primary', 30),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('bottom', -32),
          cm.offset('right', -32),
          cm.w({ px: 400 }),
          cm.h({ px: 400 }),
          cm.cornerRadius('full'),
          cm.bgColor('primary', 15),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
        aria-hidden="true"
      />

      <span className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
        <BrandWordmark size="lg" invert />
      </span>

      <div
        className={cm.cn(
          cm.flex({ direction: 'col', gap: 'md' }),
          cm.position('relative'),
          cm.zIndex(10),
          cm.maxW('xl'),
        )}
      >
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.32 }),
            cm.textColor('primary-light'),
          )}
        >
          404 · {t('forja.notFound.eyebrow', {}, { defaultValue: 'Lost rep' })}
        </span>
        <h1
          className={cm.cn(
            cm.textSize('6xl'),
            cm.when({ from: 'md' }).textSize('7xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tighter'),
            cm.lineHeight({ ratio: 0.95 }),
          )}
        >
          {t('forja.notFound.title', {}, { defaultValue: 'No bar here.' })}
        </h1>
        <p
          className={cm.cn(cm.textSize('lg'), cm.textColor('white', 70), cm.lineHeight('relaxed'))}
        >
          {t(
            'forja.notFound.body',
            {},
            {
              defaultValue:
                "The page you're looking for got racked. Head back to your dashboard and pick the bar up.",
            },
          )}
        </p>
        <div className={cm.cn(cm.flex({ gap: 'sm', justify: 'center' }), cm.flexWrap('wrap'))}>
          <Link
            to="/dashboard"
            className={cm.cn(
              cm.sp('px', 8),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.cornerRadius('full'),
              cm.when({ on: 'hover' }).bgColor('primary-light'),
              cm.transition('colors'),
              cm.shadow('lg'),
              cm.shadowColor('primary', 30),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wide'),
            )}
          >
            {t('auth.backToDashboard', {}, { defaultValue: 'Back to dashboard' })}
          </Link>
          <Link
            to="/"
            className={cm.cn(
              cm.sp('px', 8),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 30),
              cm.textColor('white'),
              cm.when({ on: 'hover' }).bgColor('surface', 10),
              cm.transition('colors'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wide'),
            )}
          >
            {t('forja.notFound.home', {}, { defaultValue: 'Marketing home' })}
          </Link>
        </div>
      </div>
    </main>
  )
}
