/**
 * Branded auth shell — left brand panel with gradient + sample chat
 * preview, right form panel. Used by Login, Signup, ForgotPassword,
 * ResetPassword.
 *
 * Uses catalog §13.3 "Decorated card with brand panel" with §13.4
 * decoration recipe (corner orbs + sample-card overlay), brand panel
 * collapses on small screens (catalog §13.0 anatomy).
 */
import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from './BrandWordmark.js'

interface AuthShellProps {
  /** Form heading (e.g. "Welcome back"). */
  heading: string
  /** Smaller line under the heading. */
  subheading?: string
  /** Form body. */
  children: ReactNode
  /** Footer link row (e.g. "Don't have an account? Sign up"). */
  footer?: ReactNode
}

function AuthShell({ heading, subheading, children, footer }: AuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'center' }),
        cm.minH('screen'),
        cm.sp('p', 4),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary-light'),
        cm.gradientVia('background-secondary'),
        cm.gradientTo('secondary-light'),
        cm.when({ dark: true }).gradientFrom({ var: '--color-bg' }),
        cm.when({ dark: true }).gradientVia({ var: '--color-background-secondary' }),
        cm.when({ dark: true }).gradientTo({ var: '--color-bg' }),
      )}
    >
      <main
        className={cm.cn(
          cm.flex({ direction: 'col' }),
          cm.w('full'),
          cm.maxW('5xl'),
          cm.when({ from: 'lg' }).flexDirection('row'),
          cm.bgColor('surface'),
          cm.cornerRadius({ rem: 1.75 }),
          cm.shadow('lg'),
          cm.overflow('hidden'),
          cm.borderWidth(),
          cm.borderColor({ var: '--color-border' }),
        )}
      >
        {/* Brand panel */}
        <aside
          className={cm.cn(
            cm.flex({ direction: 'col', justify: 'between' }),
            cm.sp('p', 10),
            cm.when({ from: 'lg' }).w('1/2'),
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientVia('primary'),
            cm.gradientTo('secondary'),
            cm.textColor('white'),
          )}
        >
          <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
            <Link to="/">
              <BrandWordmark as="span" invert />
            </Link>
            <p
              className={cm.cn(
                cm.textSize('3xl'),
                cm.sp('mt', 8),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 1.1 }),
              )}
            >
              {t(
                'authShell.tagline',
                {},
                { defaultValue: 'Every message matters. Every customer remembered.' },
              )}
            </p>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('mt', 4),
                cm.textColor('white', 80),
                cm.maxW('sm'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'authShell.subline',
                {},
                {
                  defaultValue:
                    'The empathetic support workspace built for modern teams — sign in to keep the conversations flowing.',
                },
              )}
            </p>
          </div>
          {/* Sample chat preview */}
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 2 }),
              cm.sp('p', 4),
              cm.sp('mt', 8),
              cm.position('relative'),
              cm.zIndex(10),
              cm.bgColor('surface', 10),
              cm.backdropBlur('md'),
              cm.cornerRadius('2xl'),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 15),
            )}
          >
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 2 }),
                cm.textSize('xs'),
                cm.textColor('white', 80),
              )}
            >
              <span className="material-symbols-outlined" style={{ fontSize: 14 }}>
                person
              </span>
              <span className={cm.cn(cm.fontWeight('semibold'))}>Maya R.</span>
              <span>· just now</span>
            </div>
            <div className={cm.cn(cm.textSize('sm'), cm.lineHeight('relaxed'))}>
              {t(
                'authShell.samplePreview',
                {},
                {
                  defaultValue:
                    '“Hey team, the new dashboard is gorgeous — exactly what we needed!”',
                },
              )}
            </div>
          </div>
          <div
            aria-hidden="true"
            className={cm.cn(
              cm.w(80),
              cm.h(80),
              cm.roundedFull,
              cm.position('absolute'),
              cm.offset('right', -20),
              cm.offset('bottom', -20),
              cm.bgColor('surface', 10),
              cm.blur('3xl'),
            )}
          />
          <div
            aria-hidden="true"
            className={cm.cn(
              cm.w(20),
              cm.h(20),
              cm.roundedFull,
              cm.position('absolute'),
              cm.offset('right', 10),
              cm.offset('top', 10),
              cm.bgColor('surface', 15),
              cm.blur('xl'),
            )}
          />
        </aside>
        {/* Form panel */}
        <section
          className={cm.cn(
            cm.flex({ direction: 'col', justify: 'center' }),
            cm.sp('p', 10),
            cm.when({ from: 'lg' }).w('1/2'),
          )}
        >
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 2 }), cm.sp('mb', 6))}>
            <h1
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {heading}
            </h1>
            {subheading && (
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {subheading}
              </p>
            )}
          </div>
          {children}
          {footer && (
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 1 }),
                cm.sp('mt', 6),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {footer}
            </div>
          )}
        </section>
      </main>
    </div>
  )
}

export default AuthShell
export { AuthShell }
