import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, BRAND_COLOR } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'

const DECORATIVE_LINES = [
  '{ "request": {',
  '  "method": "GET",',
  '  "url": "/your-page",',
  '  "headers": { ... },',
  '  "body": null',
  '},',
  '"response": {',
  '  "status": 404,',
  '  "duration_ms": 12,',
  '  "delivered": false',
  '} }',
]

export function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.antialiased,
        cm.fontFamily('body'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
      style={{ backgroundColor: 'var(--mol-color-background)', color: 'var(--mol-color-text)' }}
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
            'linear-gradient(color-mix(in srgb, var(--mol-color-text) 4%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--mol-color-text) 4%, transparent) 1px, transparent 1px)',
          backgroundSize: '32px 32px',
        }}
        aria-hidden="true"
      />
      <pre
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', 12),
          cm.offset('right', 12),
          cm.fontFamily('mono'),
          cm.textSize('xs'),
          cm.opacity(15),
          cm.pointerEvents('none'),
          cm.whiteSpace('pre'),
          cm.userSelect('none'),
          cm.sp('m', 0),
          cm.display('hidden'),
          cm.when({ from: 'lg' }).display('block'),
        )}
        style={{ color: 'var(--mol-color-primary)' }}
        aria-hidden="true"
      >
        {DECORATIVE_LINES.join('\n')}
      </pre>

      <nav
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(50),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
        )}
        style={{
          backgroundColor: 'color-mix(in srgb, var(--mol-color-background) 85%, transparent)',
          borderColor: 'var(--mol-color-border)',
        }}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.sp('py', 4),
            cm.flex({ align: 'center', justify: 'between' }),
            cm.mxAuto,
          )}
        >
          <Link to="/" className={cm.cn('group', cm.flexShrink(0))}>
            <BrandWordmark size="md" />
          </Link>
          <Link
            to="/login"
            className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}
            style={{ color: 'var(--mol-color-text-secondary)' }}
          >
            {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
          </Link>
        </div>
      </nav>

      <main
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center', direction: 'col' }),
          cm.sp('px', 6),
          cm.minH('[calc(100vh-72px)]'),
        )}
      >
        <p
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.sp('mb', 3),
          )}
          style={{ color: BRAND_COLOR }}
        >
          {t(
            'notFound.eyebrow',
            { app: APP_NAME.toLowerCase() },
            { defaultValue: '$ {{app}} log --status 404' },
          )}
        </p>
        <p
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tighter'),
            cm.textSize('7xl'),
            cm.when({ from: 'md' }).textSize('9xl'),
            cm.lineHeight('none'),
          )}
          style={{ color: BRAND_COLOR, textShadow: '0 0 40px rgba(16, 185, 129, 0.45)' }}
        >
          404
        </p>
        <h1
          className={cm.cn(
            cm.sp('mt', 6),
            cm.maxW('xl'),
            cm.textAlign('center'),
            cm.textSize('2xl'),
            cm.when({ from: 'md' }).textSize('3xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
          style={{ color: 'var(--mol-color-text)' }}
        >
          {t('notFound.heading', {}, { defaultValue: 'This payload never reached its endpoint.' })}
        </h1>
        <p
          className={cm.cn(
            cm.sp('mt', 3),
            cm.maxW('lg'),
            cm.textAlign('center'),
            cm.textSize('sm'),
          )}
          style={{ color: 'var(--mol-color-text-secondary)' }}
        >
          {t(
            'notFound.body',
            { app: APP_NAME },
            {
              defaultValue:
                'The route you tried to deliver to does not exist on this {{app}} instance. Check the URL, or head back to the dashboard.',
            },
          )}
        </p>

        <div
          className={cm.cn(
            cm.sp('mt', 6),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(3),
            cm.cornerRadius('md'),
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.fontFamily('mono'),
            cm.textSize({ px: 12 }),
          )}
          style={{
            backgroundColor: 'var(--mol-color-surface)',
            border: '1px solid var(--mol-color-border)',
            color: 'var(--mol-color-text-secondary)',
          }}
        >
          <span
            className={cm.cn(
              cm.sp('px', 1.5),
              cm.sp('py', 0.5),
              cm.cornerRadius('default'),
              cm.fontWeight('extrabold'),
            )}
            style={{
              backgroundColor: 'color-mix(in srgb, var(--mol-color-success) 15%, transparent)',
              color: 'var(--mol-color-success)',
            }}
          >
            GET
          </span>
          <span
            className={cm.cn(cm.textTruncate)}
            style={{ color: 'var(--mol-color-text-secondary)' }}
          >
            {`https://${APP_NAME.toLowerCase()}.dev/your-page`}
          </span>
          <span
            className={cm.cn(
              cm.sp('px', 1.5),
              cm.sp('py', 0.5),
              cm.cornerRadius('default'),
              cm.fontWeight('extrabold'),
            )}
            style={{
              backgroundColor: 'color-mix(in srgb, var(--mol-color-warning) 15%, transparent)',
              color: 'var(--mol-color-warning)',
            }}
          >
            404
          </span>
          <span style={{ color: 'var(--mol-color-text-tertiary)' }}>· 12ms</span>
        </div>

        <div
          className={cm.cn(
            cm.sp('mt', 10),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(3),
            cm.flexWrap('wrap'),
            cm.justifyContent('center'),
          )}
        >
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
              cm.shadow('xl'),
            )}
            style={{
              backgroundColor: BRAND_COLOR,
              color: 'var(--color-on-primary)',
              boxShadow:
                '0 12px 32px -10px color-mix(in srgb, var(--mol-color-primary) 45%, transparent)',
            }}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              space_dashboard
            </span>
            {t('auth.backToDashboard', {}, { defaultValue: 'Back to dashboard' })}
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
              borderColor: 'var(--mol-color-border)',
              color: 'var(--mol-color-text)',
            }}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              monitoring
            </span>
            {t('notFound.statusCta', {}, { defaultValue: 'View status page' })}
          </Link>
        </div>
      </main>
    </div>
  )
}
