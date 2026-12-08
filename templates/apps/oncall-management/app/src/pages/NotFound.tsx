import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, BRAND_COLOR } from '../branding.js'

/**
 * Dark monospace 404 — DESIGN.md spec: "Same dark centered card as Login.
 * Heading mono '404' large with subtle hairline crack accent on the '0',
 * subtext 'This route did not throw — it never existed.'"
 *
 * Translated from api-documentation's Prism mono-JSON 404, recoloured to
 * Klaxon cyan + a hairline accent inside the zero.
 */
export function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.sp('px', 6),
        cm.position('relative'),
        cm.fontFamily('body'),
        cm.overflow('hidden'),
      )}
      style={{ backgroundColor: 'var(--color-background)', color: 'var(--color-text)' }}
    >
      <div
        className={cm.cn(cm.position('absolute'), cm.inset(0), cm.pointerEvents('none'))}
        style={{
          backgroundImage:
            'radial-gradient(circle at 30% 30%, color-mix(in srgb, var(--color-primary) 10%, transparent), transparent 45%),' +
            'radial-gradient(circle at 70% 60%, color-mix(in srgb, var(--color-error) 8%, transparent), transparent 40%)',
        }}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.inset(0),
          cm.opacity(6),
          cm.pointerEvents('none'),
        )}
        style={{
          backgroundImage:
            'linear-gradient(color-mix(in srgb, var(--color-on-background) 50%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--color-on-background) 50%, transparent) 1px, transparent 1px)',
          backgroundSize: '32px 32px',
        }}
        aria-hidden="true"
      />

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.textAlign('center'),
          cm.spaceBetween(6, 'vertical'),
          cm.maxW('md'),
        )}
      >
        <p
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize({ px: 11 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
          )}
          style={{ color: BRAND_COLOR }}
        >
          {t(
            'notFound.eyebrow',
            { app: APP_NAME.toLowerCase() },
            { defaultValue: 'HTTP 404 · {{app}}' },
          )}
        </p>
        <h1
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize({ rem: 7.5 }),
            cm.when({ from: 'md' }).textSize({ rem: 9 }),
            cm.lineHeight('none'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tighter'),
            cm.position('relative'),
            cm.display('inline-block'),
          )}
          style={{ color: 'var(--color-text)' }}
          aria-label="404"
        >
          <span style={{ color: BRAND_COLOR }}>4</span>
          <span className={cm.cn(cm.position('relative'))}>
            0
            <span
              aria-hidden="true"
              className={cm.cn(cm.position('absolute'))}
              style={{
                top: '20%',
                left: '12%',
                right: '12%',
                bottom: '38%',
                border: `1px solid ${BRAND_COLOR}aa`,
                transform: 'rotate(-18deg)',
                pointerEvents: 'none',
                opacity: 0.65,
                backgroundImage: `linear-gradient(115deg, transparent 48%, ${BRAND_COLOR} 49%, ${BRAND_COLOR} 51%, transparent 52%)`,
              }}
            />
          </span>
          <span style={{ color: BRAND_COLOR }}>4</span>
        </h1>

        <h2
          className={cm.cn(
            cm.textSize('xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
          style={{ color: 'var(--color-text)' }}
        >
          {t('notFound.routeTitle', {}, { defaultValue: 'Route Unresolved: Pager Packet Dropped' })}
        </h2>

        <pre
          className={cm.cn(
            cm.textAlign('left'),
            cm.textSize('sm'),
            cm.fontFamily('mono'),
            cm.lineHeight('relaxed'),
            cm.cornerRadius('xl'),
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.overflow('auto'),
          )}
          style={{
            backgroundColor: 'var(--color-code-block)',
            border: '1px solid var(--color-border)',
            color: 'var(--color-text-secondary)',
          }}
        >
          {`> GET ${typeof window !== 'undefined' ? window.location.pathname : '/missing'}
< 404 Not Found
{
  "error": "route_not_found",
  "message": "This route did not throw — it never existed."
}`}
        </pre>

        <p className={cm.cn(cm.textSize('base'))} style={{ color: 'var(--color-text-secondary)' }}>
          {t(
            'notFound.body',
            {},
            { defaultValue: 'Pick a path that exists. The dashboard is still live.' },
          )}
        </p>

        {/* On-Call Rapid Triage Redirection — the routes an on-call responder needs */}
        <nav
          aria-label={t(
            'notFound.triageNav',
            {},
            { defaultValue: 'On-Call Rapid Triage Redirection' },
          )}
          className={cm.cn(
            cm.cornerRadius('xl'),
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.textAlign('left'),
            cm.spaceBetween(1.5, 'vertical'),
          )}
          style={{
            backgroundColor: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
          }}
          data-mol-id="notfound-triage-links"
        >
          <p
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(1.5),
            )}
            style={{ color: BRAND_COLOR }}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
              alt_route
            </span>
            {t('notFound.triageHeading', {}, { defaultValue: 'On-Call Rapid Triage Redirection' })}
          </p>
          {[
            { href: '/dashboard', label: 'Dashboard — who holds the pager' },
            { href: '/incidents', label: 'Incidents — what is still burning' },
            { href: '/schedules', label: 'Schedules — rotation handoffs' },
          ].map((link) => (
            <Link
              key={link.href}
              to={link.href}
              className={cm.cn(
                cm.display('block'),
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
              style={{ color: 'var(--color-text-code)' }}
            >
              {link.href} —{' '}
              {t(
                `notFound.triage.${link.href.slice(1)}` as 'notFound.triage.dashboard',
                {},
                { defaultValue: link.label },
              )}
            </Link>
          ))}
        </nav>

        <div
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.gap(3),
            cm.flexWrap('wrap'),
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
              cm.cornerRadius('md'),
              cm.fontFamily('mono'),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.transition('opacity'),
              cm.when({ on: 'hover' }).opacity(90),
            )}
            style={{
              backgroundColor: BRAND_COLOR,
              color: 'var(--color-on-primary)',
              boxShadow:
                '0 12px 28px -12px color-mix(in srgb, var(--color-primary) 60%, transparent)',
            }}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              arrow_back
            </span>
            {t('auth.backToDashboard', {}, { defaultValue: 'Back to dashboard' })}
          </Link>
          <Link
            to="/incidents"
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
            style={{ color: 'var(--color-text-code)' }}
          >
            {t('notFound.goToIncidents', {}, { defaultValue: 'Go to incidents' })}
          </Link>
        </div>
      </div>
    </div>
  )
}
