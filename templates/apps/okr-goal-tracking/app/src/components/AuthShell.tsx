import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { AuthShellCardColumn, AuthShellPanel } from '@molecule/app-auth-shell-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'
import { ThemeToggle } from './ThemeToggle.js'

interface AuthShellProps {
  /** Heading for the right pane card. */
  heading: string
  /** Sub-heading paragraph. */
  subheading: string
  /** Form / OAuth / etc. */
  children: ReactNode
  /** Footer prompt at bottom of card (e.g. "Already have an account? Sign in"). */
  footerPrompt?: ReactNode
}

/**
 * Decorated split-pane auth layout — brand panel on the left
 * (gradient + decorative orbs + sample objective preview), centered card
 * on the right with branded logo mark above the heading.
 *
 * Translated from crm/LoginCard.tsx + property-listing/LoginBranding.tsx
 * (split-pane decorated card, §13.3 in POLISHED-PATTERN-CATALOG.md),
 * recolored to the indigo→sky Ascent palette.
 */
export function AuthShell({ heading, subheading, children, footerPrompt }: AuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div className={cm.cn(cm.minH('screen'), cm.flex({}), cm.bgColor('bg-secondary'))}>
      {/* Brand panel — hidden on mobile */}
      <AuthShellPanel
        className={cm.cn(
          cm.flex({ direction: 'col', justify: 'between' }),
          cm.sp('p', 12),
          cm.position('relative'),
          cm.w('1/2'),
          cm.overflow('hidden'),
          cm.textColor('white'),
        )}
        webStyle={{
          background:
            'var(--color-auth-hero-grad, linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #0c4a6e 100%))',
        }}
      >
        <div
          aria-hidden
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', -32),
            cm.offset('right', -24),
            cm.w({ rem: 28 }),
            cm.h({ rem: 28 }),
            cm.cornerRadius('full'),
            cm.bgColor('sky-400', 30),
            cm.blur('3xl'),
          )}
        />
        <div
          aria-hidden
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('bottom', -32),
            cm.offset('left', -32),
            cm.w({ rem: 28 }),
            cm.h({ rem: 28 }),
            cm.cornerRadius('full'),
            cm.bgColor('indigo-400', 30),
            cm.blur('3xl'),
          )}
        />
        <Link
          to="/"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.position('relative'),
            cm.zIndex(10),
          )}
        >
          <BrandWordmark as="span" invert />
        </Link>

        <div className={cm.cn(cm.stack(6), cm.position('relative'), cm.zIndex(10), cm.maxW('md'))}>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 11 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.22 }),
              cm.textColor('sky-200'),
            )}
          >
            {t('authShell.eyebrow', {}, { defaultValue: 'OKRs that move teams' })}
          </span>
          <h2
            className={cm.cn(
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.lineHeight({ ratio: 1.05 }),
              cm.textColor('white'),
            )}
          >
            {t(
              'authShell.brandTitle',
              {},
              { defaultValue: 'Set the summit. Score the climb. Coach the team.' },
            )}
          </h2>
          <p
            className={cm.cn(
              cm.textSize('lg'),
              cm.textColor('indigo-100', 90),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'authShell.brandBody',
              { appName: APP_NAME },
              {
                defaultValue:
                  '{{appName}} threads objectives through key results and weekly check-ins so progress is always visible — and always honest.',
              },
            )}
          </p>
          <div
            className={cm.cn(
              cm.sp('p', 5),
              cm.flex({ direction: 'col', gap: 'sm' }),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface', 10),
              cm.backdropBlur('md'),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 10),
            )}
          >
            <div className={cm.cn(cm.flex({ align: 'center', justify: 'between', gap: 'sm' }))}>
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('sky-200'),
                )}
              >
                {t('authShell.samplePeriod', {}, { defaultValue: 'Q2 2026 · sample objective' })}
              </span>
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.sp('px', 2.5),
                  cm.sp('py', 1),
                  cm.cornerRadius('full'),
                  cm.bgColor('emerald-500', 20),
                  cm.textColor('emerald-200'),
                )}
              >
                {t('authShell.sampleStatus', {}, { defaultValue: 'On track' })}
              </span>
            </div>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('semibold'),
                cm.letterSpacing('tight'),
                cm.textColor('white'),
              )}
            >
              {t(
                'authShell.sampleTitle',
                {},
                { defaultValue: 'Cut customer onboarding time in half' },
              )}
            </p>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
              <div
                className={cm.cn(
                  cm.flexFactor(1),
                  cm.h(1.5),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface', 15),
                  cm.overflow('hidden'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.h('full'),
                    cm.cornerRadius('full'),
                    cm.gradientDirection('r'),
                    cm.gradientFrom('sky-300'),
                    cm.gradientTo('emerald-300'),
                  )}
                  style={{ width: '68%' }}
                />
              </div>
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.tabularNumbers,
                  cm.textColor('white'),
                )}
              >
                68%
              </span>
            </div>
          </div>
        </div>

        <p
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.position('relative'),
            cm.zIndex(10),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.18 }),
            cm.textColor('indigo-200', 80),
          )}
        >
          {t('authShell.brandFooter', { tagline: APP_TAGLINE }, { defaultValue: '— {{tagline}}' })}
        </p>
      </AuthShellPanel>

      {/* Card pane */}
      <div className={cm.cn(cm.flex1, cm.flex({ direction: 'col' }), cm.position('relative'))}>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.sp('px', 8),
            cm.sp('py', 5),
          )}
        >
          <Link
            to="/"
            className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.hiddenFrom('lg'))}
          >
            <BrandWordmark as="span" size="sm" />
          </Link>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('ml', 'auto'))}>
            <ThemeToggle />
          </div>
        </div>

        <AuthShellCardColumn className={cm.cn(cm.flex1, cm.sp('px', 6), cm.sp('pb', 12))}>
          <div
            className={cm.cn(
              cm.w('full'),
              cm.sp('p', 8),
              cm.stack(6),
              cm.maxW({ px: 440 }),
              cm.bgColor('surface'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            <div className={cm.cn(cm.stack(2))}>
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
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.lineHeight('relaxed'),
                )}
              >
                {subheading}
              </p>
            </div>
            {children}
            {footerPrompt && (
              <div
                className={cm.cn(
                  cm.textCenter,
                  cm.textSize('sm'),
                  cm.sp('pt', 4),
                  cm.borderWidth(undefined, 'top'),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {footerPrompt}
              </div>
            )}
          </div>
        </AuthShellCardColumn>
      </div>
    </div>
  )
}

export default AuthShell
