import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'

interface StillpointAuthShellProps {
  /** h2 heading ("Welcome back", "Create your account", …). */
  heading: string
  /** Short paragraph below the heading. */
  subheading?: string
  /** Footer slot — typically the cross-link to the sibling auth page. */
  footer?: ReactNode
  /** Form / OAuth / fields. */
  children: ReactNode
}

/**
 * Brand-consistent split auth shell — twilight indigo gradient panel on the
 * left with the Stillpoint wordmark + concentric breath rings + decorative
 * lotus emoji, form card on the right.
 *
 * Catalog §13.3 (Decorated Brand Panel) variant adapted to Stillpoint's
 * calm indigo/saffron palette. Used by Login / Signup / ForgotPassword /
 * ResetPassword. Translated from calorie-counter's NoshAuthShell.tsx.
 */
export function StillpointAuthShell({
  heading,
  subheading,
  footer,
  children,
}: StillpointAuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.antialiased,
        cm.display('flex'),
      )}
    >
      <aside
        className={cm.cn(
          cm.display('hidden'),
          cm.when({ from: 'lg' }).display('flex'),
          cm.w('1/2'),
          cm.gradientDirection('br'),
          cm.gradientFrom({ var: '--color-hero-from' }),
          cm.gradientVia('primary'),
          cm.gradientTo({ var: '--color-cat-mindfulness' }),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.alignItems('center'),
          cm.justifyContent('center'),
          cm.flexDirection('col'),
          cm.sp('p', 12),
        )}
        aria-hidden="true"
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.position('absolute'),
            cm.inset(0),
            cm.opacity(25),
            cm.pointerEvents('none'),
          )}
        >
          <svg
            className={cm.cn(
              cm.w({ percent: 140 }),
              cm.h({ percent: 140 }),
              cm.strokeColor('white'),
              cm.fillNone,
              cm.strokeWidth(1),
              cm.opacity(70),
            )}
            viewBox="0 0 100 100"
          >
            {[10, 18, 26, 34, 42].map((r) => (
              <circle key={r} cx="50" cy="50" r={r} strokeOpacity={0.5 - r / 120} />
            ))}
          </svg>
        </div>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', -24),
            cm.offset('left', -24),
            cm.w(96),
            cm.h(96),
            cm.bgColor('surface', 10),
            cm.cornerRadius('full'),
            cm.blur('3xl'),
          )}
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('bottom', -32),
            cm.offset('right', -20),
            cm.w(80),
            cm.h(80),
            cm.bgColor('accent', 30),
            cm.cornerRadius('full'),
            cm.blur('3xl'),
          )}
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', '1/4'),
            cm.offset('right', '1/4'),
            cm.textSize('5xl'),
            cm.opacity(30),
            cm.userSelect('none'),
          )}
        >
          🪷
        </div>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('bottom', '1/4'),
            cm.offset('left', '1/4'),
            cm.textSize('4xl'),
            cm.opacity(25),
            cm.userSelect('none'),
          )}
        >
          🌙
        </div>
        {/* tabIndex -1: this decorative aside is aria-hidden, so its logo link
            must not be keyboard-focusable (axe aria-hidden-focus, serious). */}
        <Link
          to="/"
          tabIndex={-1}
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center' }),
            cm.position('relative'),
            cm.zIndex(10),
            cm.textAlign('center'),
          )}
        >
          <span className={cm.cn(cm.lineHeight('none'), cm.sp('mb', 4))}>
            <BrandWordmark as="span" size="lg" invert />
          </span>
          <span
            className={cm.cn(
              cm.textSize('xl'),
              cm.textColor('white', 85),
              cm.fontWeight('medium'),
              cm.maxW('sm'),
              cm.lineHeight('relaxed'),
            )}
          >
            {t('stillpoint.auth.tagline', {}, { defaultValue: APP_TAGLINE })}
          </span>
        </Link>
      </aside>

      <main
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.w('full'),
          cm.when({ from: 'lg' }).w('1/2'),
          cm.bgColor('surface'),
          cm.sp('p', 6),
          cm.when({ from: 'sm' }).sp('p', 12),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 'lg' }),
            cm.w('full'),
            cm.maxW({ px: 440 }),
          )}
        >
          <Link
            to="/"
            className={cm.cn(
              cm.hiddenFrom('lg'),
              cm.textAlign('center'),
              cm.sp('mb', 2),
              cm.display('block'),
            )}
          >
            <span className={cm.cn(cm.display('block'))}>
              <BrandWordmark as="span" size="lg" />
            </span>
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.sp('mt', 1),
                cm.display('block'),
              )}
            >
              {t('stillpoint.auth.tagline', {}, { defaultValue: APP_TAGLINE })}
            </span>
          </Link>

          <header className={cm.cn(cm.textCenter, cm.when({ from: 'lg' }).textAlign('left'))}>
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.sp('mb', 2),
                cm.textSize('3xl'),
                cm.textColor('on-surface'),
                cm.lineHeight('tight'),
              )}
            >
              {heading}
            </h2>
            {subheading ? (
              <p className={cm.cn(cm.textSize('lg'), cm.textColor('on-surface-variant'))}>
                {subheading}
              </p>
            ) : null}
          </header>

          {children}

          {footer ? (
            <footer className={cm.cn(cm.textCenter, cm.sp('mt', 2))}>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {footer}
              </p>
            </footer>
          ) : null}
        </div>
      </main>
    </div>
  )
}
