import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { AuthShellCardColumn, AuthShellPanel } from '@molecule/app-auth-shell-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from './BrandWordmark.js'
import { ThemeToggle } from './ThemeToggle.js'

/**
 * Decorated split-shell used by Login / Signup / Forgot / Reset.
 *
 * Translated from design-canvas's AuthShell.tsx + catalog §13.3 Decorated
 * Card with Brand Panel — a violet→magenta gradient panel on the left
 * with a stylised "darkroom canvas" SVG + tagline; the right side hosts
 * a centered glassmorphic dark card with brand eyebrow + heading +
 * children form slot. Recoloured for Lustra's #0c0c1d background and
 * violet/magenta palette per DESIGN.md.
 */
export interface AuthShellProps {
  eyebrow: string
  heading: string
  subheading: string
  /** Optional bottom-of-card prompt link ("Already have an account? Sign in"). */
  bottomLink?: { to: string; prompt: string; cta: string }
  /** OAuth row toggle — Login + Signup show it, Forgot/Reset don't. */
  showOAuth?: boolean
  /** Optional OAuth slot (ignored when showOAuth is false). */
  oauth?: ReactNode
  children: ReactNode
}

export function AuthShell({
  eyebrow,
  heading,
  subheading,
  bottomLink,
  showOAuth = false,
  oauth,
  children,
}: AuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor({ var: '--photo-background' }),
        cm.textColor({ var: '--photo-text' }),
        cm.antialiased,
      )}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 8),
          cm.sp('py', 5),
          cm.position('absolute'),
          cm.offset('top', 0),
          cm.offset('left', 0),
          cm.offset('right', 0),
          cm.zIndex(30),
        )}
      >
        <BrandWordmark size="md" to="/" />
        <ThemeToggle />
      </header>

      <div className={cm.cn(cm.grid({ cols: 12, gap: 'none' }), cm.minH('screen'))}>
        <AuthShellPanel
          className={cm.cn(
            cm.flex({ direction: 'col', justify: 'between' }),
            cm.sp('p', 12),
            cm.columnSpan(5),
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.textColor('white'),
          )}
          webStyle={{
            background:
              'linear-gradient(135deg, var(--photo-hero-from) 0%, var(--photo-hero-via) 35%, var(--photo-hero-to) 110%)',
          }}
        >
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', -20),
              cm.offset('right', -20),
              cm.w(80),
              cm.h(80),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 15),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('bottom', -20),
              cm.offset('left', -20),
              cm.w(72),
              cm.h(72),
              cm.cornerRadius('full'),
              cm.bgColor({ var: '--photo-secondary' }, 30),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', '1/3'),
              cm.offset('left', '1/2'),
              cm.translateX('-1/2'),
              cm.w(60),
              cm.h(60),
              cm.cornerRadius('full'),
              cm.bgColor({ var: '--photo-accent' }, 25),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />

          <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
            <span
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.fontWeight('bold'),
                cm.w('fit'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.bgColor('surface', 15),
                cm.backdropBlur('md'),
                cm.textColor('white', 95),
                cm.cornerRadius('full'),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                image
              </span>
              {t('authShell.tagline', {}, { defaultValue: 'Light bends to your will' })}
            </span>
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'xl' }).textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tighter'),
                cm.lineHeight({ ratio: 0.95 }),
                cm.sp('mt', 5),
              )}
            >
              {t(
                'authShell.brandHeading',
                {},
                { defaultValue: 'A precision photo editor for creators who shape light.' },
              )}
            </h2>
          </div>

          {/* Stylised darkroom canvas SVG */}
          <div className={cm.cn(cm.position('relative'), cm.zIndex(10), cm.sp('my', 12))}>
            <svg
              viewBox="0 0 480 320"
              preserveAspectRatio="xMidYMid meet"
              className={cm.cn(cm.w('full'), cm.opacity(95))}
              aria-hidden="true"
            >
              <defs>
                <pattern
                  id="auth-dots"
                  x="0"
                  y="0"
                  width="22"
                  height="22"
                  patternUnits="userSpaceOnUse"
                >
                  <circle cx="2" cy="2" r="1.4" fill="rgba(255,255,255,0.32)" />
                </pattern>
                <linearGradient id="frame-grad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="var(--photo-hero-from)" />
                  <stop offset="0.5" stopColor="var(--photo-hero-via)" />
                  <stop offset="1" stopColor="var(--photo-hero-to)" />
                </linearGradient>
              </defs>
              <rect width="480" height="320" fill="url(#auth-dots)" />

              {/* Editor canvas frame */}
              <rect
                x="40"
                y="40"
                width="320"
                height="220"
                rx="14"
                fill="url(#frame-grad)"
                stroke="#ffffff"
                strokeOpacity="0.45"
                strokeWidth="1.5"
              />
              <rect
                x="40"
                y="40"
                width="320"
                height="220"
                rx="14"
                fill="url(#auth-dots)"
                opacity="0.35"
              />

              {/* Histogram overlay */}
              <g transform="translate(56, 200)">
                {Array.from({ length: 32 }).map((_, i) => {
                  const h = 6 + Math.abs(Math.sin(i * 0.6)) * 36 + (i > 24 ? 10 : 0)
                  return (
                    <rect
                      key={i}
                      x={i * 9}
                      y={48 - h}
                      width="6"
                      height={h}
                      rx="1"
                      fill="rgba(255, 255, 255, 0.85)"
                    />
                  )
                })}
              </g>

              {/* Histogram baseline */}
              <line
                x1="56"
                y1="252"
                x2="344"
                y2="252"
                stroke="rgba(255,255,255,0.6)"
                strokeWidth="1"
              />

              {/* Crop corners */}
              <rect
                x="64"
                y="64"
                width="14"
                height="14"
                fill="none"
                stroke="#ffffff"
                strokeWidth="1.5"
              />
              <rect
                x="320"
                y="64"
                width="14"
                height="14"
                fill="none"
                stroke="#ffffff"
                strokeWidth="1.5"
              />
              <rect
                x="64"
                y="184"
                width="14"
                height="14"
                fill="none"
                stroke="#ffffff"
                strokeWidth="1.5"
              />
              <rect
                x="320"
                y="184"
                width="14"
                height="14"
                fill="none"
                stroke="#ffffff"
                strokeWidth="1.5"
              />

              {/* Right rail — adjustment sliders */}
              <rect x="380" y="40" width="60" height="220" rx="8" fill="var(--photo-surface)" />
              {[0, 1, 2, 3, 4].map((i) => (
                <g key={i} transform={`translate(0, ${i * 36})`}>
                  <rect x="392" y={62} width="36" height="3" rx="1.5" fill="var(--photo-border)" />
                  <rect
                    x="392"
                    y={62}
                    width={20 - i * 3}
                    height="3"
                    rx="1.5"
                    fill="var(--photo-accent)"
                  />
                  <circle cx={412 - i * 3} cy={63.5} r="3" fill="#ffffff" />
                </g>
              ))}

              {/* Tool rail (left) */}
              <rect x="20" y="40" width="14" height="220" rx="6" fill="var(--photo-surface)" />
              {[0, 1, 2, 3, 4].map((i) => (
                <rect
                  key={i}
                  x="22.5"
                  y={50 + i * 22}
                  width="9"
                  height="9"
                  rx="2"
                  fill={i === 0 ? 'var(--photo-danger)' : 'var(--photo-accent)'}
                  opacity={i === 0 ? 1 : 0.55}
                />
              ))}

              {/* Cursor */}
              <g transform="translate(220, 150)">
                <path
                  d="M0 0 L0 18 L6 14 L9 22 L13 21 L9 12 L17 12 Z"
                  fill="var(--photo-secondary)"
                  stroke="#ffffff"
                  strokeWidth="1"
                />
                <rect x="18" y="18" width="48" height="14" rx="3" fill="var(--photo-secondary)" />
                <text
                  x="42"
                  y="28"
                  fill="#ffffff"
                  fontFamily="JetBrains Mono, monospace"
                  fontSize="10"
                  fontWeight="700"
                  textAnchor="middle"
                >
                  +38 EV
                </text>
              </g>
            </svg>
          </div>

          <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('white', 85),
                cm.lineHeight('relaxed'),
                cm.maxW('md'),
              )}
            >
              {t(
                'authShell.brandFooter',
                {},
                {
                  defaultValue:
                    '“We swapped Lightroom for Lustra on the basement-studio rig — keystrokes-per-edit dropped by half.” — Atelier 7th & Pine',
                },
              )}
            </p>
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 65),
                cm.sp('mt', 3),
                cm.display('block'),
              )}
            >
              {t(
                'authShell.brandFooterMeta',
                {},
                { defaultValue: 'Trusted by 4,800+ photographers · 32-bit float pipeline' },
              )}
            </span>
          </div>
        </AuthShellPanel>

        <AuthShellCardColumn
          as="main"
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 24),
            cm.columnSpan(12),
            cm.when({ from: 'lg' }).columnSpan(7),
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', -20),
              cm.offset('right', '1/4'),
              cm.w({ px: 400 }),
              cm.h({ px: 400 }),
              cm.cornerRadius('full'),
              cm.bgColor({ var: '--photo-accent' }, 15),
              cm.blur({ px: 120 }),
              cm.pointerEvents('none'),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('bottom', -20),
              cm.offset('left', '1/4'),
              cm.w({ px: 320 }),
              cm.h({ px: 320 }),
              cm.cornerRadius('full'),
              cm.bgColor({ var: '--photo-danger' }, 10),
              cm.blur({ px: 120 }),
              cm.pointerEvents('none'),
            )}
            aria-hidden="true"
          />

          <div
            className={cm.cn(
              cm.flex({ direction: 'col' }),
              cm.stack(8),
              cm.sp('p', 10),
              cm.maxW('md'),
              cm.w('full'),
              cm.position('relative'),
              cm.bgColor({ var: '--photo-surface' }, 85),
              cm.backdropBlur('md'),
              cm.cornerRadius('3xl'),
              cm.shadow('2xl'),
              cm.shadowColor('black', 60),
              cm.borderWidth(),
              cm.borderColor({ var: '--photo-border' }),
            )}
          >
            <div className={cm.cn(cm.stack(2))}>
              <span
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.fontWeight('bold'),
                  cm.textColor({ var: '--photo-panel-text-accent' }),
                )}
              >
                {eyebrow}
              </span>
              <h1
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor({ var: '--photo-text' }),
                )}
              >
                {heading}
              </h1>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor({ var: '--photo-text-muted' }),
                  cm.lineHeight('relaxed'),
                )}
              >
                {subheading}
              </p>
            </div>

            {children}

            {showOAuth && oauth && <div className={cm.cn(cm.stack(3))}>{oauth}</div>}

            {bottomLink && (
              <p
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.textColor({ var: '--photo-text-muted' }),
                )}
              >
                {bottomLink.prompt}
                <Link
                  to={bottomLink.to}
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textColor({ var: '--photo-panel-text-highlight' }),
                    cm.when({ on: 'hover' }).textColor({ var: '--photo-danger' }),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                    cm.transition('colors'),
                  )}
                >
                  {bottomLink.cta}
                </Link>
              </p>
            )}
          </div>
        </AuthShellCardColumn>
      </div>
    </div>
  )
}

export default AuthShell
