import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, BRAND_GRADIENT } from '../branding.js'

/**
 * Brand-consistent 404 \u2014 retrieval-themed copy + the same purple gradient
 * orbs as the auth shell, so the dead-end still feels like Engram.
 */
export function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.bgColor('surface-container-low'),
        cm.textColor('on-surface'),
        cm.display('flex'),
        cm.alignItems('center'),
        cm.justifyContent('center'),
      )}
    >
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', -32),
          cm.offset('left', -32),
          cm.w({ px: 480 }),
          cm.h({ px: 480 }),
          cm.cornerRadius('full'),
          cm.opacity(25),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
        style={{ background: BRAND_GRADIENT }}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('bottom', -40),
          cm.offset('right', -40),
          cm.w({ px: 520 }),
          cm.h({ px: 520 }),
          cm.cornerRadius('full'),
          cm.opacity(20),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
        style={{ background: 'radial-gradient(circle, var(--color-accent) 0%, transparent 70%)' }}
        aria-hidden="true"
      />

      <div
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center', gap: 'md' }),
          cm.maxW('lg'),
          cm.sp('p', 8),
          cm.textCenter,
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <span
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(16),
            cm.h(16),
            cm.cornerRadius('full'),
            cm.textColor('white'),
            cm.shadow('lg'),
            cm.shadowColor('primary', 30),
          )}
          style={{ background: BRAND_GRADIENT }}
        >
          <span
            className={cm.cn('material-symbols-outlined')}
            style={{ fontSize: 36, fontVariationSettings: "'FILL' 1" }}
            aria-hidden="true"
          >
            search_off
          </span>
        </span>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.fontWeight('bold'),
            cm.textColor('primary'),
          )}
          style={{ fontSize: 11 }}
        >
          {t('notFound.eyebrow', {}, { defaultValue: 'Cannot retrieve' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('7xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tighter'),
            cm.textColor('primary'),
            cm.tabularNumbers,
          )}
        >
          404
        </h1>
        <h2 className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}>
          {t('notFound.title', {}, { defaultValue: 'No such chunk in the index' })}
        </h2>
        <p
          className={cm.cn(
            cm.textSize('base'),
            cm.textColor('on-surface-variant'),
            cm.maxW('md'),
            cm.lineHeight('relaxed'),
          )}
        >
          {t(
            'notFound.body',
            { app: APP_NAME },
            {
              defaultValue:
                '{{app}} couldn\u2019t locate that page. The link may be broken, or the page may have been retired during a re-index.',
            },
          )}
        </p>
        <div className={cm.cn(cm.flex({ wrap: 'wrap', gap: 'sm' }), cm.sp('mt', 4))}>
          <Link
            to="/ask"
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.cornerRadius('full'),
              cm.textColor('white'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.when({ on: 'hover' }).opacity(90),
              cm.transition('opacity'),
              cm.shadow('md'),
              cm.shadowColor('primary', 20),
            )}
            style={{ background: BRAND_GRADIENT }}
          >
            <span
              className={cm.cn('material-symbols-outlined')}
              style={{ fontSize: 18 }}
              aria-hidden="true"
            >
              forum
            </span>
            {t('notFound.askCta', {}, { defaultValue: 'Ask the knowledge base' })}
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
              cm.borderColor('outline-variant'),
              cm.textColor('on-surface'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.transition('colors'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
            )}
          >
            <span
              className={cm.cn('material-symbols-outlined')}
              style={{ fontSize: 18 }}
              aria-hidden="true"
            >
              home
            </span>
            {t('auth.backToLanding', {}, { defaultValue: 'Back to landing' })}
          </Link>
        </div>
      </div>
    </div>
  )
}
