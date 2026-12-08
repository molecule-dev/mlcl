import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { loadContent } from '../config.js'
import { BrandWordmark } from './BrandWordmark.js'

interface NoshAuthShellProps {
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
 * Brand-consistent split auth shell — teal gradient panel on the left with the
 * Nosh wordmark + decorative emojis + ring SVG, form card on the right.
 *
 * Catalog §13.3 (Decorated Brand Panel) variant adapted to Nosh's friendly
 * teal/orange palette. Used by Login / Signup / ForgotPassword / ResetPassword.
 */
export function NoshAuthShell({ heading, subheading, footer, children }: NoshAuthShellProps) {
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
          cm.gradientFrom('primary-dark'),
          cm.gradientTo('primary'),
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
            cm.opacity(20),
            cm.pointerEvents('none'),
          )}
        >
          <svg
            className={cm.cn(
              cm.w({ percent: 120 }),
              cm.h({ percent: 120 }),
              cm.strokeColor('white'),
              cm.fillNone,
              cm.strokeWidth(8),
              cm.opacity(50),
            )}
            viewBox="0 0 100 100"
          >
            <circle cx="50" cy="50" r="40" strokeDasharray="180 80" strokeLinecap="round" />
            <circle
              className={cm.cn(cm.strokeColor('white', 60))}
              cx="50"
              cy="50"
              r="28"
              strokeDasharray="100 80"
              strokeLinecap="round"
            />
            <circle
              className={cm.cn(cm.strokeColor('white', 40))}
              cx="50"
              cy="50"
              r="16"
              strokeDasharray="60 100"
              strokeLinecap="round"
            />
          </svg>
        </div>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', '1/4'),
            cm.offset('left', '1/4'),
            cm.textSize('4xl'),
            cm.opacity(30),
            cm.userSelect('none'),
          )}
        >
          🍎
        </div>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', '1/3'),
            cm.offset('right', '1/4'),
            cm.textSize('5xl'),
            cm.opacity(20),
            cm.userSelect('none'),
          )}
        >
          🥗
        </div>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('bottom', '1/4'),
            cm.offset('left', '1/3'),
            cm.textSize('4xl'),
            cm.opacity(30),
            cm.userSelect('none'),
          )}
        >
          💧
        </div>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('bottom', '1/3'),
            cm.offset('right', '1/3'),
            cm.textSize('5xl'),
            cm.opacity(25),
            cm.userSelect('none'),
          )}
        >
          🥑
        </div>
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
          <span className={cm.cn(cm.display('block'), cm.sp('mb', 4))}>
            <BrandWordmark as="span" size="xl" invert />
          </span>
          <span
            className={cm.cn(cm.textSize('xl'), cm.textColor('white', 90), cm.fontWeight('medium'))}
          >
            {t('nosh.auth.tagline', {}, { defaultValue: APP_TAGLINE })}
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
            <BrandWordmark as="span" size="lg" />
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.sp('mt', 1),
                cm.display('block'),
              )}
            >
              {t('nosh.auth.tagline', {}, { defaultValue: APP_TAGLINE })}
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

          <div
            className={cm.cn(
              cm.flex({ wrap: 'wrap', align: 'center', justify: 'center', gap: 'xs' }),
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.when({ from: 'lg' }).justifyContent('start'),
            )}
          >
            <span>
              {t('nosh.auth.legalPrefix', {}, { defaultValue: 'By continuing you agree to our' })}
            </span>
            <LegalModalLinks
              linkClassName={cm.cn(
                cm.fontWeight('semibold'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
              appName={APP_NAME}
              loadContent={loadContent}
              privacyLabel={t('nav.privacy', {}, { defaultValue: 'Privacy' })}
              termsLabel={t('nav.terms', {}, { defaultValue: 'Terms' })}
            />
          </div>
        </div>
      </main>
    </div>
  )
}
