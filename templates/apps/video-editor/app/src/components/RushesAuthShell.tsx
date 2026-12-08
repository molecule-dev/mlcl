/**
 * Rushes dark auth shell — kinetic SVG film-strip background, gradient orbs,
 * centered glass-tinted card, brand wordmark header.
 *
 * Bespoke per Rushes DESIGN.md (dark-first, cinematic palette). Pattern
 * source: animation-tool/VivaceAuthShell.tsx (catalog §13.1 Centered Card +
 * §13.4 corner-orb decoration). Background path motif evokes filmstrip
 * sprockets / scrubbing playhead trails.
 */
import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'

interface RushesAuthShellProps {
  heading: string
  subheading: string
  children: ReactNode
  footer?: ReactNode
}

export function RushesAuthShell({ heading, subheading, children, footer }: RushesAuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.bgColor({ var: '--video-input-bg' }),
        cm.textColor({ var: '--video-text-primary' }),
        cm.fontFamily('body'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
    >
      <div
        aria-hidden
        className={cm.cn(cm.position('absolute'), cm.inset(0), cm.pointerEvents('none'))}
      >
        <svg
          className={cm.cn(cm.w('full'), cm.h('full'), cm.opacity(30))}
          preserveAspectRatio="xMidYMid slice"
          viewBox="0 0 1000 1000"
        >
          <defs>
            <linearGradient id="rushes-violet" x1="0%" x2="100%" y1="0%" y2="0%">
              <stop offset="0%" stopColor="var(--video-cta-from)" stopOpacity="0" />
              <stop offset="50%" stopColor="var(--video-cta-from)" stopOpacity="1" />
              <stop offset="100%" stopColor="var(--video-cta-from)" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="rushes-pink" x1="0%" x2="100%" y1="0%" y2="0%">
              <stop offset="0%" stopColor="var(--video-cta-to)" stopOpacity="0" />
              <stop offset="50%" stopColor="var(--video-cta-to)" stopOpacity="1" />
              <stop offset="100%" stopColor="var(--video-cta-to)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M-100 240 C 280 380, 720 120, 1100 480"
            fill="none"
            stroke="url(#rushes-violet)"
            strokeWidth="2"
          />
          <path
            d="M-100 760 C 360 600, 640 880, 1100 420"
            fill="none"
            stroke="url(#rushes-pink)"
            strokeWidth="1.5"
          />
          <path
            d="M-100 520 C 240 280, 760 740, 1100 220"
            fill="none"
            stroke="url(#rushes-violet)"
            strokeWidth="1.2"
          />
          {[120, 220, 320, 420, 520, 620, 720, 820, 920].map((x) => (
            <rect
              key={x}
              x={x}
              y={950}
              width={20}
              height={8}
              rx={1}
              fill="var(--video-cta-from)"
              fillOpacity="0.18"
            />
          ))}
        </svg>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', -40),
            cm.offset('right', -40),
            cm.w({ px: 480 }),
            cm.h({ px: 480 }),
            cm.cornerRadius('full'),
            cm.bgColor({ var: '--video-cta-from' }, 20),
            cm.blur({ px: 120 }),
          )}
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('bottom', -40),
            cm.offset('left', -40),
            cm.w({ px: 480 }),
            cm.h({ px: 480 }),
            cm.cornerRadius('full'),
            cm.bgColor({ var: '--video-link-hover' }, 20),
            cm.blur({ px: 120 }),
          )}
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
            <BrandWordmark size="xl" as="span" />
            <p
              className={cm.cn(
                cm.sp('mt', 3),
                cm.fontFamily('mono'),
                cm.textSize({ px: 11 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor({ var: '--video-text-dim' }),
              )}
            >
              {t('rushesAuthShell.tagline', {}, { defaultValue: APP_TAGLINE })}
            </p>
          </div>

          <div
            className={cm.cn(
              cm.sp('p', 8),
              cm.cornerRadius('2xl'),
              cm.bgColor({ var: '--video-panel-bg' }, 80),
              cm.borderWidth(),
              cm.borderColor({ var: '--video-border-subtle' }),
              cm.backdropBlur('md'),
              cm.shadow({
                x: 0,
                y: 0,
                blur: 60,
                spread: -15,
                color: { var: '--video-cta-from' },
                alpha: 45,
              }),
            )}
          >
            <div className={cm.cn(cm.textCenter, cm.sp('mb', 6))}>
              <h2
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.fontWeight('bold'),
                  cm.textColor({ var: '--video-text-primary' }),
                  cm.letterSpacing('tight'),
                )}
              >
                {heading}
              </h2>
              <p
                className={cm.cn(
                  cm.sp('mt', 1),
                  cm.textSize('sm'),
                  cm.textColor({ var: '--video-text-muted-alt' }),
                )}
              >
                {subheading}
              </p>
            </div>
            {children}
          </div>

          {footer && (
            <div
              className={cm.cn(
                cm.textCenter,
                cm.sp('mt', 6),
                cm.textSize('sm'),
                cm.textColor({ var: '--video-text-muted-alt' }),
              )}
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
          cm.textColor({ var: '--video-text-dim' }),
        )}
      >
        <Link
          to="/privacy"
          className={cm.cn(
            cm.when({ on: 'hover' }).textColor({ var: '--video-link' }),
            cm.transition('colors'),
          )}
        >
          {t('rushesAuthShell.footer.privacy', {}, { defaultValue: 'Privacy' })}
        </Link>
        <Link
          to="/terms"
          className={cm.cn(
            cm.when({ on: 'hover' }).textColor({ var: '--video-link' }),
            cm.transition('colors'),
          )}
        >
          {t('nav.terms', {}, { defaultValue: 'Terms' })}
        </Link>
        <span
          className={cm.cn(
            cm.when({ on: 'hover' }).textColor({ var: '--video-link' }),
            cm.transition('colors'),
          )}
        >
          {t('nav.status', {}, { defaultValue: 'Status' })}
        </span>
        <span className={cm.cn(cm.textColor({ var: '--video-link' }), cm.fontWeight('bold'))}>
          {t(
            'rushesAuthShell.footer.copyright',
            { appName: APP_NAME },
            { defaultValue: '© {{appName}} Studio' },
          )}
        </span>
      </footer>
    </div>
  )
}

export default RushesAuthShell
