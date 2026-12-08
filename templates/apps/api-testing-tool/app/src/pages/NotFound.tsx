import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, BRAND_COLOR, SURFACE_DARK, SURFACE_PANEL } from '../branding.js'

const PANEL_BORDER = 'var(--color-border)'

/**
 * Pylon-flavoured 404 page — terminal-aesthetic dark surface with a
 * fake "request log" trace showing the missing route as a 404
 * response. CTA returns the user to the workspace.
 */
export function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const path = typeof window !== 'undefined' ? window.location.pathname : '/'

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.minH('screen'),
        cm.antialiased,
        cm.fontFamily('body'),
        cm.sp('p', 6),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
      style={{ backgroundColor: SURFACE_DARK, color: 'var(--color-text-primary)' }}
    >
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.inset(0),
          cm.zIndex(-10),
          cm.pointerEvents('none'),
        )}
        style={{
          backgroundImage:
            'linear-gradient(color-mix(in srgb, var(--color-text) 3.5%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--color-text) 3.5%, transparent) 1px, transparent 1px)',
          backgroundSize: '32px 32px',
        }}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.zIndex(-10),
          cm.offset('top', '1/3'),
          cm.offset('left', '1/2'),
          cm.translateX('-1/2'),
          cm.w({ rem: 40 }),
          cm.h({ rem: 40 }),
          cm.cornerRadius('full'),
          cm.pointerEvents('none'),
        )}
        style={{ background: BRAND_COLOR, filter: 'blur(140px)', opacity: 0.1 }}
        aria-hidden="true"
      />

      <div className={cm.cn(cm.w('full'), cm.maxW('lg'), cm.textAlign('center'))}>
        <p
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.sp('mb', 3),
          )}
          style={{ color: 'var(--color-error)' }}
        >
          {t('notFound.eyebrow', {}, { defaultValue: '$ pylon resolve --strict' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('7xl'),
            cm.when({ from: 'md' }).textSize('8xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tighter'),
            cm.sp('mb', 4),
          )}
          style={{ color: 'var(--color-text)' }}
        >
          404
        </h1>
        <p
          className={cm.cn(
            cm.textSize('xl'),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
            cm.sp('mb', 2),
          )}
          style={{ color: 'var(--color-text)' }}
        >
          {t('notFound.title', {}, { defaultValue: 'Route not found' })}
        </p>
        <p
          className={cm.cn(cm.textSize('sm'), cm.sp('mb', 6))}
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {t(
            'notFound.body',
            { app: APP_NAME },
            {
              defaultValue:
                '{{app}} fired a request for this URL and got nothing back. Double-check the route or hop back to the workspace.',
            },
          )}
        </p>

        <pre
          className={cm.cn(
            cm.textAlign('left'),
            cm.fontFamily('mono'),
            cm.textSize({ px: 12 }),
            cm.sp('p', 4),
            cm.cornerRadius('xl'),
            cm.sp('m', 0),
            cm.sp('mb', 6),
            cm.overflow('auto', 'x'),
          )}
          style={{
            backgroundColor: SURFACE_PANEL,
            border: `1px solid ${PANEL_BORDER}`,
            color: 'var(--color-text-secondary)',
          }}
        >
          {[
            `→ GET ${path}`,
            '← 404 Not Found · 4ms',
            `← X-${APP_NAME}-Trace: 'no matching route'`,
          ].join('\n')}
        </pre>

        <div className={cm.flex({ align: 'center', justify: 'center', gap: 'md', wrap: 'wrap' })}>
          <Link
            to="/workspace"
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
              cm.shadow('xl'),
            )}
            style={{
              backgroundColor: 'var(--color-primary)',
              color: 'var(--color-on-primary)',
              boxShadow:
                '0 12px 32px -10px color-mix(in srgb, var(--color-primary) 45%, transparent)',
            }}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              terminal
            </span>
            {t('notFound.backToWorkspace', {}, { defaultValue: 'Back to workspace' })}
          </Link>
          <Link
            to="/"
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.fontFamily('mono'),
              cm.fontWeight('semibold'),
              cm.cornerRadius('md'),
              cm.borderWidth(),
              cm.transition('colors'),
              cm.when({ on: 'hover' }).bgColor('surface', 5),
            )}
            style={{
              borderColor: 'color-mix(in srgb, var(--color-text) 18%, transparent)',
              color: 'var(--color-text)',
            }}
          >
            {t('auth.backToLanding', {}, { defaultValue: 'Back to landing' })}
          </Link>
        </div>
      </div>
    </div>
  )
}
