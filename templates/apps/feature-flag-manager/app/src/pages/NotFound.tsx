import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

/**
 * 404 — terminal-aesthetic dark NotFound, brand-consistent with the
 * Pennant control-panel mood (mono caret + emerald CTA + grid texture).
 * Translated from api-documentation's dark monospace 404 pattern per
 * the polish manual's dev-tools guidance.
 */

export function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.position('relative'),
        cm.display('flex'),
        cm.alignItems('center'),
        cm.justifyContent('center'),
        cm.antialiased,
        cm.fontFamily('body'),
        cm.overflow('hidden'),
        cm.sp('px', 6),
      )}
      style={{ backgroundColor: 'var(--color-background)', color: 'var(--color-text-code)' }}
      data-mol-id="page-not-found"
    >
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.inset(0),
          cm.opacity(7),
          cm.pointerEvents('none'),
        )}
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)',
          backgroundSize: '32px 32px',
        }}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', '1/2'),
          cm.offset('left', '1/2'),
          cm.translateX('-1/2'),
          cm.translateY('-1/2'),
          cm.w({ rem: 60 }),
          cm.h({ rem: 60 }),
          cm.cornerRadius('full'),
          cm.pointerEvents('none'),
        )}
        style={{ background: 'var(--color-primary)', filter: 'blur(180px)', opacity: 0.1 }}
        aria-hidden="true"
      />

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.maxW('lg'),
          cm.textAlign('center'),
        )}
      >
        <p
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.sp('mb', 3),
          )}
          style={{ color: 'var(--color-text-link)' }}
        >
          {t(
            'notFound.kicker',
            { appName: APP_NAME },
            { defaultValue: '$ {{appName}} lookup --route' },
          )}
        </p>
        <p
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize('7xl'),
            cm.when({ from: 'md' }).textSize('8xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tighter'),
            cm.sp('mb', 2),
          )}
          style={{ color: 'var(--color-primary-hover)' }}
        >
          404
        </p>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.when({ from: 'md' }).textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('white'),
            cm.sp('mb', 3),
          )}
        >
          {t('notFound.heading', {}, { defaultValue: 'Flag not found' })}
        </h1>
        <p className={cm.cn(cm.textSize('base'), cm.textColor('white', 70), cm.sp('mb', 8))}>
          {t(
            'notFound.body',
            { app: APP_NAME },
            {
              defaultValue:
                'The route you requested doesn\u2019t exist in {{app}}. The flag may have been archived, renamed, or never deployed in this environment.',
            },
          )}
        </p>
        <div className={cm.flex({ align: 'center', justify: 'center', gap: 'sm', wrap: 'wrap' })}>
          <Link
            to="/dashboard"
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.fontFamily('mono'),
              cm.fontWeight('semibold'),
              cm.cornerRadius('md'),
              cm.transition('all'),
              cm.when({ on: 'hover' }).opacity(90),
            )}
            style={{
              backgroundColor: 'var(--color-primary)',
              color: 'var(--color-on-primary-cta)',
              boxShadow: '0 12px 32px -10px rgba(16, 185, 129, 0.45)',
            }}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              dashboard
            </span>
            {t('auth.backToDashboard', {}, { defaultValue: 'Back to dashboard' })}
          </Link>
          <Link
            to="/flags"
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.fontFamily('mono'),
              cm.fontWeight('semibold'),
              cm.cornerRadius('md'),
              cm.borderWidth(),
              cm.transition('colors'),
              cm.when({ on: 'hover' }).bgColor('surface', 5),
            )}
            style={{ borderColor: 'rgba(255,255,255,0.18)' }}
          >
            {t('notFound.flags', {}, { defaultValue: 'View all flags' })}
          </Link>
        </div>
      </div>
    </div>
  )
}
