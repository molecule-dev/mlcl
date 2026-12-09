/**
 * Vivace dark auth shell — kinetic SVG bezier-curve background, gradient
 * orb, centered glass-tinted card, brand wordmark header.
 *
 * Bespoke per Vivace DESIGN.md (Login screen). Pattern source: catalog
 * §13.1 Centered Card with §13.4 corner-orb decoration, kinetic background
 * adapted from the Stitch baseline.
 */
import type { ReactNode } from 'react'

import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { loadContent } from '../config.js'
import { VivaceWordmark } from './VivaceWordmark.js'

interface VivaceAuthShellProps {
  heading: string
  subheading: string
  children: ReactNode
  footer?: ReactNode
}

export function VivaceAuthShell({ heading, subheading, children, footer }: VivaceAuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.fontFamily('body'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
      style={{ backgroundColor: 'var(--anim-background)', color: 'var(--anim-text)' }}
    >
      <div
        aria-hidden
        className={cm.cn(cm.position('absolute'), cm.inset(0), cm.pointerEvents('none'))}
      >
        <svg
          className={cm.cn(cm.w('full'), cm.h('full'), cm.opacity(40))}
          preserveAspectRatio="xMidYMid slice"
          viewBox="0 0 1000 1000"
        >
          <defs>
            <linearGradient id="violet-trail" x1="0%" x2="100%" y1="0%" y2="0%">
              <stop offset="0%" stopColor="var(--anim-primary)" stopOpacity="0" />
              <stop offset="50%" stopColor="var(--anim-primary)" stopOpacity="1" />
              <stop offset="100%" stopColor="var(--anim-primary)" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="magenta-trail" x1="0%" x2="100%" y1="0%" y2="0%">
              <stop offset="0%" stopColor="var(--anim-secondary)" stopOpacity="0" />
              <stop offset="50%" stopColor="var(--anim-secondary)" stopOpacity="1" />
              <stop offset="100%" stopColor="var(--anim-secondary)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M-100 200 C 300 400, 700 100, 1100 500"
            fill="none"
            stroke="url(#violet-trail)"
            strokeWidth="2"
          />
          <path
            d="M-100 800 C 400 600, 600 900, 1100 400"
            fill="none"
            stroke="url(#magenta-trail)"
            strokeWidth="1.5"
          />
          <path
            d="M-100 500 C 250 250, 750 750, 1100 200"
            fill="none"
            stroke="url(#violet-trail)"
            strokeWidth="1.5"
          />
        </svg>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', -40),
            cm.offset('right', -40),
            cm.w({ px: 480 }),
            cm.h({ px: 480 }),
            cm.cornerRadius('full'),
            cm.blur({ px: 120 }),
          )}
          style={{ backgroundColor: 'color-mix(in srgb, var(--anim-primary) 15%, transparent)' }}
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('bottom', -40),
            cm.offset('left', -40),
            cm.w({ px: 480 }),
            cm.h({ px: 480 }),
            cm.cornerRadius('full'),
            cm.blur({ px: 120 }),
          )}
          style={{ backgroundColor: 'color-mix(in srgb, var(--anim-secondary) 15%, transparent)' }}
        />
      </div>

      <main
        className={cm.cn(
          cm.flex1,
          cm.flex({ align: 'center', justify: 'center' }),
          cm.sp('px', 4),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <div className={cm.cn(cm.w('full'), cm.maxW({ px: 440 }))}>
          <div className={cm.cn(cm.textCenter, cm.sp('mb', 8))}>
            <VivaceWordmark size="xl" />
            <p
              className={cm.cn(
                cm.sp('mt', 3),
                cm.fontFamily('mono'),
                cm.textSize({ px: 11 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
              style={{ color: 'var(--anim-text-muted)' }}
            >
              {t('vivaceAuthShell.tagline', {}, { defaultValue: 'Motion brought to life' })}
            </p>
          </div>

          <div
            className={cm.cn(cm.sp('p', 8), cm.cornerRadius('2xl'), cm.backdropBlur('md'))}
            style={{
              backgroundColor: 'color-mix(in srgb, var(--anim-surface) 80%, transparent)',
              border: '1px solid var(--anim-border)',
              boxShadow: '0 0 60px -15px color-mix(in srgb, var(--anim-primary) 40%, transparent)',
            }}
          >
            <div className={cm.cn(cm.textCenter, cm.sp('mb', 6))}>
              <h2
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.fontWeight('bold'),
                  cm.fontFamily('headline'),
                  cm.letterSpacing('tight'),
                )}
                style={{ color: 'var(--anim-text)' }}
              >
                {heading}
              </h2>
              <p
                className={cm.cn(cm.sp('mt', 1), cm.textSize('sm'))}
                style={{ color: 'var(--anim-text-secondary)' }}
              >
                {subheading}
              </p>
            </div>
            {children}
          </div>

          {footer && (
            <div
              className={cm.cn(cm.textCenter, cm.sp('mt', 6), cm.textSize('sm'))}
              style={{ color: 'var(--anim-text-secondary)' }}
            >
              {footer}
            </div>
          )}
        </div>
      </main>

      <footer
        className={cm.cn(
          cm.flex({ justify: 'center', gap: 6 }),
          cm.sp('py', 6),
          cm.position('relative'),
          cm.zIndex(10),
          cm.fontFamily('mono'),
          cm.textSize({ px: 10 }),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
        )}
        style={{ color: 'var(--anim-text-muted)' }}
      >
        <LegalModalLinks
          linkClassName={cm.cn(cm.transition('colors'))}
          appName={APP_NAME}
          loadContent={loadContent}
          privacyLabel={t('nav.privacy', {}, { defaultValue: 'Privacy' })}
          termsLabel={t('nav.terms', {}, { defaultValue: 'Terms' })}
        />
        <span className={cm.cn(cm.fontWeight('bold'))} style={{ color: 'var(--anim-primary)' }}>
          {t(
            'vivaceAuthShell.footer.copyright',
            { appName: APP_NAME },
            { defaultValue: '© {{appName}} Motion' },
          )}
        </span>
      </footer>
    </div>
  )
}

export default VivaceAuthShell
