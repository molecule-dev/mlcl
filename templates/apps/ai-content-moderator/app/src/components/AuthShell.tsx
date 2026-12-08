import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { AuthShellCardColumn, AuthShellPanel } from '@molecule/app-auth-shell-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_DESCRIPTION, APP_NAME } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'

interface AuthShellProps {
  /** Form heading shown above the form (e.g. "Welcome back"). */
  heading: string
  /** Subheading shown below the heading. */
  subheading?: string
  /** Form contents. */
  children: ReactNode
  /** Footer paragraph text + link (rendered under the form). */
  footer?: ReactNode
}

/**
 * Two-pane branded auth shell for Sift — dark slate brand pane (left) +
 * white form pane (right). Used by Login/Signup/ForgotPassword/ResetPassword.
 *
 * Decoration: radial-gradient fog + abstract "signal" curve in the bottom
 * corner of the brand pane. Inline styles are reserved for things ClassMap
 * can't express (radial gradients, custom radii, exact slate hex).
 */
export function AuthShell({ heading, subheading, children, footer }: AuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.flex({}),
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.fontFamily('body'),
        cm.textColor('on-surface'),
        cm.when({ part: 'selection' }).bgColor('primary-container'),
        cm.when({ part: 'selection' }).textColor('on-primary'),
      )}
    >
      <div className={cm.cn(cm.flex({}), cm.w('full'), cm.h('screen'), cm.overflow('hidden'))}>
        {/* Brand pane (md+) */}
        <AuthShellPanel
          className={cm.cn(
            cm.flexDirection('col'),
            cm.justifyContent('between'),
            cm.w('1/2'),
            cm.sp('p', 12),
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
          style={{ backgroundColor: 'var(--color-on-secondary-fixed)' }}
          aria-hidden="true"
        >
          <Link to="/" className={cm.cn(cm.zIndex(10), cm.display('inline-block'))} tabIndex={-1}>
            <BrandWordmark as="span" invert size="lg" withTagline />
          </Link>
          <div className={cm.cn(cm.zIndex(10), cm.maxW('md'))}>
            <h2
              className={cm.cn(
                cm.fontFamily('headline'),
                cm.textSize('3xl'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
                cm.textColor('white'),
                cm.sp('mb', 4),
              )}
            >
              {t('auth.brandHeading', {}, { defaultValue: 'Signal through the noise.' })}
            </h2>
            <p
              className={cm.cn(
                cm.textColor('secondary-fixed-dim'),
                cm.textSize('base'),
                cm.lineHeight('relaxed'),
              )}
            >
              {APP_DESCRIPTION}
            </p>
            <ul
              className={cm.cn(
                cm.sp('mt', 8),
                cm.spaceBetween(3, 'vertical'),
                cm.textColor('secondary-fixed-dim'),
                cm.textSize('sm'),
              )}
            >
              <li className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(3))}>
                <span
                  aria-hidden="true"
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize({ px: 18 }),
                    cm.textColor('primary', 70),
                  )}
                >
                  shield
                </span>
                <span>
                  {t(
                    'auth.benefit.compliance',
                    {},
                    { defaultValue: 'Audit-ready logs for every verdict and escalation' },
                  )}
                </span>
              </li>
              <li className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(3))}>
                <span
                  aria-hidden="true"
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize({ px: 18 }),
                    cm.textColor('primary', 70),
                  )}
                >
                  bolt
                </span>
                <span>
                  {t(
                    'auth.benefit.speed',
                    {},
                    { defaultValue: 'AI confidence + reasoning surfaced on every item' },
                  )}
                </span>
              </li>
              <li className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(3))}>
                <span
                  aria-hidden="true"
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize({ px: 18 }),
                    cm.textColor('primary', 70),
                  )}
                >
                  groups
                </span>
                <span>
                  {t(
                    'auth.benefit.team',
                    {},
                    { defaultValue: 'Built for trust & safety teams reviewing thousands per day' },
                  )}
                </span>
              </li>
            </ul>
          </div>
          {/* Decorative orb + signal curve — outside ClassMap surface area */}
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.zIndex(0),
              cm.opacity(25),
              cm.pointerEvents('none'),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
            )}
            aria-hidden="true"
          >
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('right', -32),
                cm.offset('bottom', -32),
                cm.w({ px: 420 }),
                cm.h({ px: 420 }),
                cm.cornerRadius('full'),
                cm.blur('3xl'),
              )}
              style={{
                background:
                  'radial-gradient(closest-side, color-mix(in srgb, var(--color-primary) 55%, transparent), transparent)',
              }}
            />
            <svg
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('right', 0),
                cm.offset('bottom', 0),
                cm.w('3/4'),
                cm.h('3/4'),
                cm.textColor('primary', 30),
              )}
              preserveAspectRatio="none"
              viewBox="0 0 100 100"
            >
              <path
                d="M0,100 C30,90 40,50 60,60 C80,70 90,20 100,0 L100,100 Z"
                fill="currentColor"
              />
            </svg>
          </div>
        </AuthShellPanel>

        {/* Form pane */}
        <AuthShellCardColumn
          className={cm.cn(
            cm.flex1,
            cm.sp('p', 8),
            cm.bgColor('surface-container-lowest'),
            cm.position('relative'),
            cm.zIndex(10),
            cm.when({ from: 'sm' }).sp('p', 12),
            cm.when({ from: 'lg' }).sp('p', 16),
          )}
          webStyle={{
            boxShadow: '0 0 40px color-mix(in srgb, var(--color-on-background) 5%, transparent)',
          }}
        >
          {/* Mobile brand */}
          <Link
            to="/"
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', 8),
              cm.offset('left', 8),
              cm.hiddenFrom('lg'),
            )}
            aria-label={APP_NAME}
          >
            <BrandWordmark as="span" />
          </Link>
          <div className={cm.cn(cm.w('full'), cm.maxW({ px: 400 }))}>
            <header className={cm.cn(cm.sp('mb', 10))}>
              <h2
                className={cm.cn(
                  cm.fontFamily('headline'),
                  cm.textSize('3xl'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                  cm.sp('mb', 2),
                )}
              >
                {heading}
              </h2>
              {subheading && (
                <p className={cm.cn(cm.textColor('on-surface-variant'), cm.textSize('base'))}>
                  {subheading}
                </p>
              )}
            </header>
            <div className={cm.cn(cm.spaceBetween(6, 'vertical'))}>{children}</div>
            {footer && (
              <div className={cm.cn(cm.sp('mt', 10), cm.textAlign('center'))}>{footer}</div>
            )}
          </div>
        </AuthShellCardColumn>
      </div>
    </div>
  )
}
