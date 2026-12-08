import { Link } from 'react-router'

import { AuthShellCardColumn, AuthShellPanel } from '@molecule/app-auth-shell-react'
import { useLegalModals } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { loadContent } from '../config.js'
import { BrandWordmark } from './BrandWordmark.js'

/**
 * Auth split-screen shell — navy left brand panel + white right form panel.
 *
 * Catalog §13.3 (Decorated-Card with Brand Panel) variant retuned for
 * Sorthaus: deep-navy `var(--color-sidebar)` panel, decorative blurred orbs,
 * sample dock-throughput tile overlay so a logged-out visitor sees what
 * the floor view looks like inside.
 *
 * Used by Login/Signup/ForgotPassword/ResetPassword. Keep all four pages
 * on the same shell — only the right-hand form changes per page.
 */

interface AuthShellProps {
  heading: string
  subheading?: string
  children: React.ReactNode
  bottomLinkText?: string
  bottomLinkLabel?: string
  bottomLinkTo?: string
}

export function AuthShell({
  heading,
  subheading,
  children,
  bottomLinkText,
  bottomLinkLabel,
  bottomLinkTo,
}: AuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  // Privacy/Terms open IN-PLACE modals (bonded legal HTML pre-loaded via
  // loadContent) so the auth pages never leave the flow — the standalone
  // /privacy and /terms routes still exist for direct/deep links.
  const { openPrivacy, openTerms, modals } = useLegalModals({ appName: APP_NAME, loadContent })

  return (
    <div
      className={cm.cn(cm.flex({ direction: 'col' }), cm.minH('screen'), cm.bgColor('background'))}
    >
      <div
        className={cm.cn(
          cm.display('grid'),
          cm.when({ from: 'lg' }).gridColumns(2),
          cm.flexFactor(1),
        )}
      >
        <AuthShellPanel
          className={cm.cn(
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.textColor('white'),
            cm.flex({ direction: 'col', justify: 'between' }),
            cm.sp('p', 12),
          )}
          webStyle={{
            background:
              'linear-gradient(135deg, var(--color-sidebar) 0%, var(--mol-color-primary-dark) 50%, var(--color-primary-dark) 100%)',
          }}
        >
          <div
            aria-hidden="true"
            className={cm.cn(
              cm.pointerEvents('none'),
              cm.position('absolute'),
              cm.offset('right', -32),
              cm.offset('top', -32),
              cm.h(96),
              cm.w(96),
              cm.cornerRadius('full'),
              cm.bgColor('primary', 30),
              cm.blur('3xl'),
            )}
          />
          <div
            aria-hidden="true"
            className={cm.cn(
              cm.pointerEvents('none'),
              cm.position('absolute'),
              cm.offset('bottom', -32),
              cm.offset('left', -16),
              cm.h(96),
              cm.w(96),
              cm.cornerRadius('full'),
              cm.bgColor('secondary', 20),
              cm.blur('3xl'),
            )}
          />
          <Link
            to="/"
            className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.position('relative'))}
          >
            <BrandWordmark
              as="span"
              size="lg"
              invert
              subtitle={t('authShell.brandSubtitle', {}, { defaultValue: 'Fulfillment Console' })}
            />
          </Link>

          <div className={cm.cn(cm.position('relative'), cm.stack(6))}>
            <p
              className={cm.cn(
                cm.textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.lineHeight('tight'),
                cm.letterSpacing('tight'),
              )}
            >
              {APP_TAGLINE}.
            </p>
            <p className={cm.cn(cm.textSize('lg'), cm.textColor('white', 80), cm.maxW('md'))}>
              {t(
                'authShell.pitch',
                {},
                {
                  defaultValue:
                    'A scanner-first console for the floor. Pick, pack, and ship from one console — built for ops leads who count what counts and refuse to let an order slip.',
                },
              )}
            </p>

            <div
              className={cm.cn(
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('surface', undefined, 10),
                cm.bgColor('surface', 5),
                cm.backdropBlur('md'),
                cm.sp('p', 5),
                cm.stack(3),
              )}
            >
              <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
                <p
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing({ em: 0.22 }),
                    cm.textColor('white', 60),
                  )}
                >
                  {t('authShell.sampleEyebrow', {}, { defaultValue: 'Today on the dock' })}
                </p>
                <span
                  className={cm.cn(
                    cm.cornerRadius('full'),
                    cm.bgColor('secondary', 30),
                    cm.sp('px', 2),
                    cm.sp('py', 0.5),
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                    cm.textColor('white'),
                  )}
                >
                  {t('status.live', {}, { defaultValue: 'Live' })}
                </span>
              </div>
              <p
                className={cm.cn(
                  cm.textSize('5xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tighter'),
                  cm.tabularNumbers,
                )}
              >
                1,284
              </p>
              <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
                <p className={cm.cn(cm.textSize('xs'), cm.textColor('white', 70))}>
                  {t(
                    'authShell.sampleCaption',
                    {},
                    { defaultValue: 'orders shipped · 8 dock doors · 3 zones' },
                  )}
                </p>
                <span
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(1),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textColor('emerald-200'),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                    data-icon="trending_up"
                  >
                    trending_up
                  </span>
                  +6.4%
                </span>
              </div>
            </div>
          </div>

          <p
            className={cm.cn(
              cm.position('relative'),
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.22 }),
              cm.textColor('white', 55),
            )}
          >
            {t(
              'authShell.footer',
              { appName: APP_NAME },
              { defaultValue: '{{appName}} · Operations console' },
            )}
          </p>
        </AuthShellPanel>

        <AuthShellCardColumn as="main" className={cm.cn(cm.sp('p', 8), cm.minH('[100dvh]'))}>
          <div className={cm.cn(cm.w('full'), cm.maxW('md'), cm.stack(8))}>
            {/* BrandWordmark renders its own router link — wrapping it in
                another <Link> nests an <a> inside an <a>, which the console
                (and the e2e console-error gate) rejects. */}
            <div className={cm.cn(cm.hiddenFrom('lg'))}>
              <BrandWordmark size="md" />
            </div>

            <header className={cm.stack(2)}>
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing({ em: 0.22 }),
                  cm.textColor('primary'),
                )}
              >
                {t(
                  'authShell.eyebrow',
                  { appName: APP_NAME },
                  { defaultValue: 'Welcome to {{appName}}' },
                )}
              </p>
              <h1
                className={cm.cn(
                  cm.textSize('3xl'),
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
            </header>

            {children}

            {bottomLinkText && bottomLinkLabel && bottomLinkTo && (
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.textAlign('center'),
                )}
              >
                {bottomLinkText}{' '}
                <Link
                  to={bottomLinkTo}
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textColor('primary'),
                    cm.when({ on: 'hover' }).textColor('primary-dark'),
                    cm.underlineOffset(4),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                  )}
                >
                  {bottomLinkLabel}
                </Link>
              </p>
            )}

            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <button
                type="button"
                onClick={openTerms}
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('nav.terms', {}, { defaultValue: 'Terms' })}
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={openPrivacy}
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                {t('nav.privacy', {}, { defaultValue: 'Privacy' })}
              </button>
            </div>
          </div>
        </AuthShellCardColumn>
      </div>
      {modals}
    </div>
  )
}

export default AuthShell
