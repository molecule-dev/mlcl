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
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.minH('screen'),
        cm.textColor('white'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% 0%, var(--color-primary) 0%, var(--color-primary-dark) 40%, var(--color-sidebar) 100%)',
      }}
    >
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.pointerEvents('none'),
          cm.position('absolute'),
          cm.offset('right', -24),
          cm.offset('top', -24),
          cm.h(96),
          cm.w(96),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 10),
          cm.blur('3xl'),
        )}
      />
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.pointerEvents('none'),
          cm.position('absolute'),
          cm.offset('bottom', -32),
          cm.offset('left', -16),
          cm.h(96),
          cm.w(96),
          cm.cornerRadius('full'),
          cm.bgColor('secondary', 30),
          cm.blur('3xl'),
        )}
      />

      <div
        className={cm.cn(
          cm.stack(6),
          cm.sp('px', 6),
          cm.position('relative'),
          cm.textAlign('center'),
          cm.maxW('xl'),
        )}
      >
        <span
          className={cm.cn(
            cm.display('inline-flex'),
            cm.h(16),
            cm.w(16),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface', 15),
            cm.backdropBlur('md'),
            cm.sp('mx', 'auto'),
            cm.flex({ align: 'center', justify: 'center' }),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))} data-icon="package_2">
            package_2
          </span>
        </span>
        <p
          className={cm.cn(
            cm.textSize({ px: 11 }),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.32 }),
            cm.textColor('white', 60),
          )}
        >
          {t('notFound.eyebrow', {}, { defaultValue: 'Lost in the warehouse' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('7xl'),
            cm.when({ from: 'md' }).textSize('8xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tighter'),
            cm.tabularNumbers,
          )}
        >
          404
        </h1>
        <p className={cm.cn(cm.textSize('lg'), cm.textColor('white', 80))}>
          {t(
            'notFound.body',
            {},
            {
              defaultValue:
                'No bin matches that route. The page might have shipped, been cancelled, or been put away in the wrong aisle.',
            },
          )}
        </p>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
            cm.flexWrap('wrap'),
          )}
        >
          <Link
            to="/dashboard"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 6),
              cm.h(12),
              cm.fontWeight('bold'),
              cm.cornerRadius('xl'),
              cm.bgColor('secondary'),
              cm.textColor('on-secondary'),
              cm.shadow('lg'),
              cm.shadowColor('secondary', 30),
              cm.when({ on: 'hover' }).opacity(95),
              cm.transition('all'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.textSize('sm'),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
              data-icon="space_dashboard"
            >
              space_dashboard
            </span>
            {t('notFound.dashboard', {}, { defaultValue: 'Go to dashboard' })}
          </Link>
          <Link
            to="/"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 6),
              cm.h(12),
              cm.fontWeight('semibold'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 30),
              cm.textColor('white'),
              cm.when({ on: 'hover' }).bgColor('surface', 5),
              cm.transition('colors'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.textSize('sm'),
            )}
          >
            {t('notFound.home', { app: APP_NAME }, { defaultValue: '{{app}} home' })}
          </Link>
        </div>
      </div>
    </div>
  )
}

export default NotFound
