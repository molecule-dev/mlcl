import type { ReactNode } from 'react'
import { Link } from 'react-router'

import {
  AuthShellCard,
  AuthShellContainer,
  AuthShellDecoration,
} from '@molecule/app-auth-shell-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_TAGLINE, BRAND_COLOR } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'

/**
 * Branded auth shell — dark grid backdrop, brand wordmark with terminal
 * status pill, centered card, decorative monospace webhook-log corners.
 */

interface AuthShellProps {
  children: ReactNode
  title: string
  subtitle?: string
  footer?: ReactNode
  statusLabel?: string
}

const TOP_LEFT_LOG = [
  '→ POST /webhooks/ep_8a3f 201 Created 142ms',
  '→ POST /webhooks/ep_2c11 200 OK 84ms',
].join('\n')

const BOTTOM_RIGHT_LOG = ['← 200 application/json', '← retry (2/5) 200 OK'].join('\n')

export function AuthShell({
  children,
  title,
  subtitle,
  footer,
  statusLabel = 'delivery uplink',
}: AuthShellProps) {
  const cm = getClassMap()
  return (
    <AuthShellContainer
      layout="column"
      className={cm.cn(cm.fontFamily('body'), cm.antialiased)}
      style={{ backgroundColor: 'var(--mol-color-background)', color: 'var(--mol-color-text)' }}
    >
      <AuthShellDecoration>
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
              'linear-gradient(color-mix(in srgb, var(--mol-color-text) 4%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--mol-color-text) 4%, transparent) 1px, transparent 1px)',
            backgroundSize: '32px 32px',
          }}
        />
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
          style={{ color: 'var(--mol-color-primary)' }}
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
          style={{ color: 'var(--mol-color-secondary)' }}
        >
          {BOTTOM_RIGHT_LOG}
        </pre>
      </AuthShellDecoration>

      <main
        className={cm.cn(cm.flex({ align: 'center', justify: 'center' }), cm.flex1, cm.sp('p', 6))}
      >
        <div className={cm.cn(cm.w('full'), cm.maxW('md'))}>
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
                  backgroundColor: 'color-mix(in srgb, var(--mol-color-primary) 10%, transparent)',
                  border: '1px solid color-mix(in srgb, var(--mol-color-primary) 30%, transparent)',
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
                  style={{ backgroundColor: BRAND_COLOR }}
                />
                <span
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                  )}
                  style={{ color: BRAND_COLOR }}
                >
                  {statusLabel}
                </span>
              </div>
            </div>
            <Link to="/" className={cm.cn(cm.display('inline-flex'))}>
              <BrandWordmark as="span" size="lg" invert />
            </Link>
            <p
              className={cm.cn(cm.sp('mt', 1), cm.fontFamily('mono'), cm.textSize('xs'))}
              style={{ color: 'var(--mol-color-text-secondary)' }}
            >
              {/* no opacity wrapper — it dimmed this to 4.11:1 on the dark canvas (axe fail);
                  the muted text-secondary token carries the de-emphasis */}
              <span>v1.0.0 · </span>
              {APP_TAGLINE}
            </p>
          </header>

          <AuthShellCard
            outerClassName={cm.cn(cm.w('full'))}
            surfaceClassName={cm.cn(cm.cornerRadius('xl'))}
            className={cm.cn(cm.sp('p', 8), cm.display('flex'), cm.flexDirection('col'), cm.gap(6))}
            style={{
              backgroundColor: 'var(--mol-color-surface)',
              border: '1px solid var(--mol-color-border)',
              boxShadow: '0 30px 80px -30px rgba(0, 0, 0, 0.7)',
            }}
          >
            <div>
              <h1
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                )}
                style={{ color: 'var(--mol-color-text)' }}
              >
                {title}
              </h1>
              {subtitle ? (
                <p
                  className={cm.cn(cm.sp('mt', 1), cm.textSize('sm'))}
                  style={{ color: 'var(--mol-color-text-secondary)' }}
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
              style={{ color: 'var(--mol-color-text-secondary)' }}
            >
              {footer}
            </footer>
          ) : null}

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
            style={
              // solid muted token — the 60% color-mix fade was 4.11:1 on the dark canvas (axe fail)
              { color: 'var(--mol-color-text-secondary)' }
            }
          >
            <kbd
              className={cm.cn(
                cm.sp('px', 1.5),
                cm.sp('py', 0.5),
                cm.cornerRadius('default'),
                cm.textSize({ px: 10 }),
              )}
              style={{
                backgroundColor: 'var(--mol-color-background-tertiary)',
                border: '1px solid var(--mol-color-border)',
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
                backgroundColor: 'var(--mol-color-background-tertiary)',
                border: '1px solid var(--mol-color-border)',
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
