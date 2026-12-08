import type { ReactNode } from 'react'

import {
  AuthShellCard,
  AuthShellContainer,
  AuthShellDecoration,
} from '@molecule/app-auth-shell-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_TAGLINE, BRAND_COLOR, SURFACE_DARK } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'
import { SafeLink } from './SafeLink.js'

/**
 * Branded auth shell — dark grid backdrop, brand wordmark with terminal
 * status pill ("runners online"), centered card, and decorative monospace
 * request-log corner traces matching the Stitch baseline.
 */

const BORDER = 'var(--color-border)'

interface AuthShellProps {
  children: ReactNode
  title: string
  subtitle?: string
  footer?: ReactNode
  statusLabel?: string
}

const TOP_LEFT_LOG = ['→ GET /health 200 OK 14ms', '→ POST /auth/session 201 Created 42ms'].join(
  '\n',
)

const BOTTOM_RIGHT_LOG = ['← 200 OK application/json', '← 401 Unauthorized'].join('\n')

export function AuthShell({ children, title, subtitle, footer, statusLabel }: AuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const pillLabel =
    statusLabel ?? t('authShell.statusLabel', {}, { defaultValue: 'runners online' })
  return (
    <AuthShellContainer
      layout="column"
      className={cm.cn(cm.fontFamily('body'), cm.antialiased)}
      style={{ backgroundColor: SURFACE_DARK, color: 'var(--color-text-primary)' }}
    >
      <AuthShellDecoration>
        {/* Subtle grid backdrop */}
        <div
          aria-hidden="true"
          className={cm.cn(
            cm.position('absolute'),
            cm.inset(0),
            cm.zIndex(-10),
            cm.pointerEvents('none'),
          )}
          style={{
            backgroundImage:
              'linear-gradient(color-mix(in srgb, var(--color-text) 3.5%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--color-text) 3.5%, transparent) 1px, transparent 1px)',
            backgroundSize: '32px 32px',
          }}
        />
        {/* Emerald spotlight */}
        <div
          aria-hidden="true"
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', '1/4'),
            cm.offset('left', '1/2'),
            cm.translateX('-1/2'),
            cm.zIndex(-10),
            cm.w({ rem: 60 }),
            cm.h({ rem: 60 }),
            cm.cornerRadius('full'),
            cm.pointerEvents('none'),
          )}
          style={{ background: BRAND_COLOR, filter: 'blur(140px)', opacity: 0.1 }}
        />
        {/* Decorative monospace request-log corners */}
        <pre
          aria-hidden="true"
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', 4),
            cm.offset('left', 4),
            cm.fontFamily('mono'),
            cm.textSize({ px: 10 }),
            cm.opacity(30),
            cm.pointerEvents('none'),
            cm.whiteSpace('pre'),
            cm.userSelect('none'),
            cm.sp('m', 0),
          )}
          style={{ color: 'var(--color-method-get)' }}
        >
          {TOP_LEFT_LOG}
        </pre>
        <pre
          aria-hidden="true"
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('bottom', 4),
            cm.offset('right', 4),
            cm.fontFamily('mono'),
            cm.textSize({ px: 10 }),
            cm.opacity(30),
            cm.pointerEvents('none'),
            cm.whiteSpace('pre'),
            cm.userSelect('none'),
            cm.sp('m', 0),
            cm.textAlign('right'),
          )}
          style={{ color: 'var(--color-method-post)' }}
        >
          {BOTTOM_RIGHT_LOG}
        </pre>
      </AuthShellDecoration>

      <main
        className={cm.cn(cm.flex({ align: 'center', justify: 'center' }), cm.flex1, cm.sp('p', 6))}
      >
        <div className={cm.cn(cm.w('full'), cm.maxW('md'))}>
          {/* Brand header — wordmark + status pill */}
          <header className={cm.cn(cm.textAlign('center'), cm.sp('mb', 6))}>
            <div className={cm.cn(cm.sp('mb', 4))}>
              <div
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.cornerRadius('full'),
                )}
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--color-primary) 10%, transparent)',
                  border: '1px solid color-mix(in srgb, var(--color-primary) 30%, transparent)',
                }}
              >
                <span
                  aria-hidden="true"
                  className={cm.cn(
                    cm.h(1.5),
                    cm.w(1.5),
                    cm.cornerRadius('full'),
                    cm.animation('pulse'),
                  )}
                  style={{ backgroundColor: 'var(--color-primary)' }}
                />
                <span
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                  )}
                  style={{ color: 'var(--color-primary)' }}
                >
                  {pillLabel}
                </span>
              </div>
            </div>
            <SafeLink to="/">
              <BrandWordmark as="span" size="lg" />
            </SafeLink>
            <p
              className={cm.cn(cm.sp('mt', 1), cm.fontFamily('mono'), cm.textSize('xs'))}
              style={{ color: 'var(--color-text-secondary)' }}
            >
              <span>v1.0.4 · </span>
              {APP_TAGLINE}
            </p>
          </header>

          <AuthShellCard
            outerClassName={cm.cn(cm.w('full'))}
            surfaceClassName={cm.cn(cm.cornerRadius('xl'))}
            className={cm.cn(cm.sp('p', 8), cm.display('flex'), cm.flexDirection('col'), cm.gap(6))}
            style={{
              backgroundColor: 'var(--color-surface)',
              border: `1px solid ${BORDER}`,
              boxShadow: 'var(--shadow-lg)',
            }}
          >
            <div>
              <h1
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                )}
                style={{ color: 'var(--color-text)' }}
              >
                {title}
              </h1>
              {subtitle ? (
                <p
                  className={cm.cn(cm.sp('mt', 1), cm.textSize('sm'))}
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {subtitle}
                </p>
              ) : null}
            </div>
            {children}
          </AuthShellCard>

          {footer ? (
            <footer
              className={cm.cn(cm.sp('mt', 6), cm.textAlign('center'), cm.textSize('sm'))}
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {footer}
            </footer>
          ) : null}

          {/* Keyboard hint */}
          <div
            className={cm.cn(
              cm.sp('mt', 6),
              cm.textSize('xs'),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.gap(1),
              cm.fontFamily('mono'),
            )}
            style={{ color: 'var(--color-text-muted)' }}
          >
            <kbd
              className={cm.cn(
                cm.sp('px', 1.5),
                cm.sp('py', 0.5),
                cm.cornerRadius('default'),
                cm.textSize({ px: 10 }),
              )}
              style={{
                backgroundColor: 'var(--color-border-light)',
                border: `1px solid ${BORDER}`,
              }}
            >
              ⌘
            </kbd>
            <kbd
              className={cm.cn(
                cm.sp('px', 1.5),
                cm.sp('py', 0.5),
                cm.cornerRadius('default'),
                cm.textSize({ px: 10 }),
              )}
              style={{
                backgroundColor: 'var(--color-border-light)',
                border: `1px solid ${BORDER}`,
              }}
            >
              K
            </kbd>
            <span className={cm.cn(cm.sp('ml', 2))}>anywhere to open command palette</span>
          </div>
        </div>
      </main>
    </AuthShellContainer>
  )
}
