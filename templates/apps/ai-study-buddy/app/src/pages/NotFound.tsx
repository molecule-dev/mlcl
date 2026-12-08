import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

export function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      data-mol-id="page-not-found"
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.minH('screen'),
        cm.sp('p', 8),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
      )}
    >
      <div
        className={cm.cn(
          cm.pointerEvents('none'),
          cm.position('absolute'),
          cm.offset('top', -24),
          cm.offset('right', -24),
          cm.h({ px: 500 }),
          cm.w({ px: 500 }),
          cm.cornerRadius('full'),
          cm.bgColor('primary-fixed'),
          cm.opacity(25),
          cm.blur({ px: 120 }),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.pointerEvents('none'),
          cm.position('absolute'),
          cm.offset('bottom', -24),
          cm.offset('left', -24),
          cm.h({ px: 500 }),
          cm.w({ px: 500 }),
          cm.cornerRadius('full'),
          cm.bgColor('secondary-fixed'),
          cm.opacity(25),
          cm.blur({ px: 120 }),
        )}
        aria-hidden="true"
      />

      <div
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center', gap: 'lg' }),
          cm.maxW('lg'),
          cm.textCenter,
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <span
          className={cm.cn(
            cm.w(16),
            cm.h(16),
            cm.flex({ align: 'center', justify: 'center' }),
            cm.cornerRadius('3xl'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-container'),
            cm.shadow('lg'),
            cm.shadowColor('primary', 20),
          )}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize('4xl'), cm.textColor('white'))}
            style={{ fontVariationSettings: "'FILL' 1" }}
            aria-hidden="true"
          >
            travel_explore
          </span>
        </span>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('notFound.label', { appName: APP_NAME }, { defaultValue: '{{appName}} · 404' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('5xl'),
            cm.when({ from: 'md' }).textSize('6xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tighter'),
            cm.textColor('on-surface'),
          )}
        >
          {t('notFound.heading', {}, { defaultValue: 'Page not found.' })}
        </h1>
        <p
          className={cm.cn(
            'serif-text',
            cm.textSize('lg'),
            cm.lineHeight('relaxed'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t(
            'notFound.body',
            {},
            {
              defaultValue:
                "That URL is uncharted territory. Maybe a typo, maybe a deleted lesson — either way, let's get you back to studying.",
            },
          )}
        </p>
        <div className={cm.flex({ direction: 'col', gap: 'sm' })}>
          <Link
            to="/dashboard"
            className={cm.cn(
              cm.sp('px', 8),
              cm.sp('py', 4),
              cm.fontWeight('semibold'),
              cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
              cm.cornerRadius('xl'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-container'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).opacity(90),
              cm.transition('opacity'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
              dashboard
            </span>
            {t('auth.backToDashboard', {}, { defaultValue: 'Back to dashboard' })}
          </Link>
          <Link
            to="/"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('notFound.backToHome', {}, { defaultValue: 'Or go to the homepage →' })}
          </Link>
        </div>
      </div>
    </div>
  )
}
