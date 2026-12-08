import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'

interface ForjaAuthShellProps {
  /** h2 heading ("Welcome back", "Forge your account", …). */
  heading: string
  /** Short paragraph below the heading. */
  subheading?: string
  /** Footer slot — typically the cross-link to the sibling auth page. */
  footer?: ReactNode
  /** Form / OAuth / fields. */
  children: ReactNode
}

/**
 * Brand-consistent split auth shell — charcoal-to-near-black gradient panel
 * on the left with the Forja wordmark, a tagline stamp, and a stylised
 * barbell SVG; form card on the right.
 *
 * Catalog §13.3 (Decorated Brand Panel) variant translated from calorie-
 * counter's NoshAuthShell.tsx — replaces Nosh's emoji food motif with a
 * darker, gym-mood barbell + plate decoration. Used by Login / Signup /
 * ForgotPassword / ResetPassword.
 */
export function ForjaAuthShell({ heading, subheading, footer, children }: ForjaAuthShellProps) {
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
          cm.gradientFrom('accent-container'),
          cm.gradientTo('accent'),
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
            cm.position('absolute'),
            cm.offset('top', -32),
            cm.offset('right', -32),
            cm.w({ px: 500 }),
            cm.h({ px: 500 }),
            cm.cornerRadius('full'),
            cm.bgColor('primary', 30),
            cm.blur('3xl'),
          )}
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('bottom', -32),
            cm.offset('left', -32),
            cm.w({ px: 500 }),
            cm.h({ px: 500 }),
            cm.cornerRadius('full'),
            cm.bgColor('primary', 15),
            cm.blur('3xl'),
          )}
        />

        <svg
          className={cm.cn(
            cm.position('absolute'),
            cm.inset(0),
            cm.w('full'),
            cm.h('full'),
            cm.opacity(15),
          )}
          viewBox="0 0 400 400"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <g
            stroke="currentColor"
            strokeWidth="2"
            fill="none"
            className={cm.cn(cm.textColor('white'))}
          >
            <line x1="80" y1="200" x2="320" y2="200" strokeWidth="6" />
            <rect x="60" y="170" width="20" height="60" rx="3" fill="currentColor" />
            <rect x="320" y="170" width="20" height="60" rx="3" fill="currentColor" />
            <rect x="40" y="150" width="20" height="100" rx="3" fill="currentColor" />
            <rect x="340" y="150" width="20" height="100" rx="3" fill="currentColor" />
          </g>
        </svg>

        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', 12),
            cm.offset('left', 12),
            cm.textColor('white', 30),
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.letterSpacing({ em: 0.4 }),
            cm.textTransform('uppercase'),
          )}
        >
          {t('forja.auth.markTop', {}, { defaultValue: 'Forged · Vol I' })}
        </div>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('bottom', 12),
            cm.offset('left', 12),
            cm.textColor('white', 30),
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.letterSpacing({ em: 0.4 }),
            cm.textTransform('uppercase'),
          )}
        >
          {t('forja.auth.markBottom', {}, { defaultValue: 'Iron · Discipline · Volume' })}
        </div>

        <Link
          to="/"
          // the decorative aside is aria-hidden, so this link must not be
          // focusable (axe serious: aria-hidden-focus)
          tabIndex={-1}
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center' }),
            cm.position('relative'),
            cm.zIndex(10),
            cm.textAlign('center'),
          )}
        >
          <span className={cm.cn(cm.sp('mb', 4), cm.display('block'))}>
            <BrandWordmark as="span" size="display" invert />
          </span>
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('white', 70),
              cm.fontWeight('bold'),
              cm.letterSpacing({ em: 0.32 }),
              cm.textTransform('uppercase'),
            )}
          >
            {t('forja.auth.tagline', {}, { defaultValue: APP_TAGLINE })}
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
              <BrandWordmark as="span" size="xl" />
            </span>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
                cm.sp('mt', 2),
                cm.display('block'),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.32 }),
                cm.fontWeight('bold'),
              )}
            >
              {t('forja.auth.tagline', {}, { defaultValue: APP_TAGLINE })}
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
                cm.letterSpacing('tight'),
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
