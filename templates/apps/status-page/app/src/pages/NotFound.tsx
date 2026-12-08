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
        cm.flex({ align: 'center', justify: 'center' }),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.fontFamily('body'),
      )}
      style={{ backgroundColor: 'var(--mol-color-background)', color: 'var(--mol-color-text)' }}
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
        className={cm.cn(cm.position('absolute'), cm.inset(0), cm.pointerEvents('none'))}
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 35%, rgba(16, 185, 129, 0.18), transparent 55%)',
        }}
        aria-hidden="true"
      />

      <div
        className={cm.cn(
          cm.maxW('lg'),
          cm.sp('px', 6),
          cm.position('relative'),
          cm.textAlign('center'),
        )}
      >
        <p
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize('xs'),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('notFound.eyebrow', { app: APP_NAME }, { defaultValue: '$ {{app}} whoami --route' })}
        </p>
        <h1
          className={cm.cn(
            cm.sp('mt', 2),
            cm.textSize({ rem: 5 }),
            cm.when({ from: 'md' }).textSize({ rem: 6 }),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tighter'),
            cm.lineHeight('none'),
            cm.fontFamily('mono'),
          )}
        >
          404
        </h1>
        <p
          className={cm.cn(
            cm.sp('mt', 2),
            cm.fontFamily('mono'),
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span style={{ color: 'var(--color-status-major)' }}>err:</span>{' '}
          {t(
            'notFound.message',
            {},
            {
              defaultValue:
                'no route matches that path. it may have moved, been renamed, or never existed.',
            },
          )}
        </p>
        <pre
          className={cm.cn(
            cm.sp('mt', 6),
            cm.sp('mx', 'auto'),
            cm.maxW('md'),
            cm.cornerRadius('md'),
            cm.sp('p', 4),
            cm.fontFamily('mono'),
            cm.textSize({ px: 11 }),
            cm.textAlign('left'),
          )}
          style={{
            backgroundColor: 'rgba(15, 23, 42, 0.6)',
            border: '1px solid var(--color-border-card)',
            color: 'var(--color-text-muted)',
          }}
        >
          {`$ ${APP_NAME.toLowerCase()} whoami --route
> path:    ${typeof window !== 'undefined' ? window.location.pathname : '/'}
> status:  not_found
> hint:    try /dashboard or /incidents`}
        </pre>
        <div
          className={cm.cn(
            cm.sp('mt', 6),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.gap(3),
          )}
        >
          <Link
            to="/"
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 2.5),
              cm.cornerRadius('md'),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.when({ on: 'hover' }).opacity(90),
            )}
            style={{
              backgroundColor: 'var(--color-status-operational)',
              color: 'var(--color-on-status-operational)',
              boxShadow: '0 12px 28px -12px rgba(16, 185, 129, 0.6)',
            }}
          >
            {t('notFound.home', { app: APP_NAME }, { defaultValue: '{{app}} status page' })}
          </Link>
          <Link
            to="/dashboard"
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 2.5),
              cm.cornerRadius('md'),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
            style={{
              backgroundColor: 'rgba(30, 41, 59, 0.6)',
              color: 'var(--color-chip-text)',
              border: '1px solid var(--color-border-card)',
            }}
          >
            {t('notFound.dashboard', {}, { defaultValue: 'Operator dashboard' })}
          </Link>
        </div>
      </div>
    </div>
  )
}
