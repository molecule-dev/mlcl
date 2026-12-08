/**
 * Auth shell — soft violet background with brand-mark header, decorated
 * card with corner orbs + frosted-glass sample flashcard preview, slot for
 * the form, footer link slot.
 *
 * Catalog §13.3 (decorated-card) + §13.4 (decoration recipes) +
 * §13.7 (brand header on auth pages). Used by Login/Signup/Forgot/Reset.
 */
import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { AuthShellPanel } from '@molecule/app-auth-shell-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from './BrandWordmark.js'

export interface AuthShellProps {
  heading: string
  subtitle?: string
  showSamplePreview?: boolean
  children: ReactNode
  footer?: ReactNode
}

export function AuthShell({
  heading,
  subtitle,
  showSamplePreview = true,
  children,
  footer,
}: AuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.gradientDirection('br'),
        cm.gradientFrom('surface'),
        cm.gradientVia('primary-container', 30),
        cm.gradientTo('surface'),
      )}
    >
      {/* Corner orbs */}
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', -32),
          cm.offset('left', -32),
          cm.h(96),
          cm.w(96),
          cm.cornerRadius('full'),
          cm.bgColor('primary', 15),
          cm.blur('3xl'),
        )}
      />
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('bottom', -40),
          cm.offset('right', -40),
          cm.h({ rem: 28 }),
          cm.w({ rem: 28 }),
          cm.cornerRadius('full'),
          cm.bgColor('tertiary', 15),
          cm.blur('3xl'),
        )}
      />

      <header className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 6))}>
        <Link
          to="/"
          className={cm.flex({ align: 'center', gap: 'sm' })}
          data-mol-id="auth-brand-link"
        >
          <BrandWordmark as="span" />
        </Link>
      </header>

      <main
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.position('relative'),
          cm.zIndex(10),
          cm.sp('px', 6),
          cm.sp('pb', 16),
        )}
      >
        <div
          className={cm.cn(
            cm.w('full'),
            cm.display('grid'),
            cm.gap(8),
            cm.maxW('5xl'),
            cm.when({ from: 'lg' }).gridTemplate([{ fr: 1.1 }, { fr: 1 }]),
            cm.when({ from: 'lg' }).alignItems('stretch'),
          )}
        >
          {/* Left: form card */}
          <div
            className={cm.cn(
              cm.sp('p', 10),
              cm.position('relative'),
              cm.w('full'),
              cm.cornerRadius({ rem: 2 }),
              cm.bgColor('surface-container-lowest'),
              cm.shadow('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 20),
            )}
          >
            <div className={cm.cn(cm.sp('mb', 8))}>
              <h1
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.letterSpacing('tight'),
                  cm.fontWeight('extrabold'),
                  cm.textColor('on-surface'),
                )}
              >
                {heading}
              </h1>
              {subtitle && (
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.sp('mt', 2),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {subtitle}
                </p>
              )}
            </div>
            {children}
            {footer && (
              <div
                className={cm.cn(
                  cm.sp('mt', 6),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {footer}
              </div>
            )}
          </div>

          {/* Right: sample preview */}
          {showSamplePreview && (
            <AuthShellPanel
              className={cm.cn(
                cm.sp('p', 10),
                cm.position('relative'),
                cm.flexDirection('col'),
                cm.justifyContent('between'),
                cm.cornerRadius({ rem: 2 }),
                cm.overflow('hidden'),
                cm.textColor('white'),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientVia('primary'),
                cm.gradientTo('primary-container'),
              )}
              aria-hidden="true"
            >
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('top', -10),
                  cm.offset('right', -10),
                  cm.h(48),
                  cm.w(48),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface', 15),
                  cm.blur('2xl'),
                )}
              />
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.position('absolute'),
                  cm.offset('bottom', -6),
                  cm.offset('right', -2),
                  cm.textSize({ px: 160 }),
                  cm.textColor('white', 10),
                  cm.userSelect('none'),
                )}
              >
                psychology
              </span>

              <div>
                <p
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing({ em: 0.3 }),
                    cm.textColor('white', 80),
                  )}
                >
                  {t(
                    'authShell.sampleEyebrow',
                    {},
                    { defaultValue: 'A card from your future deck' },
                  )}
                </p>
                <p
                  className={cm.cn(
                    cm.sp('mt', 6),
                    cm.textSize('3xl'),
                    cm.lineHeight('snug'),
                    cm.fontWeight('medium'),
                    cm.textColor('white'),
                  )}
                  style={{ fontFamily: 'var(--mol-font-serif)' }}
                >
                  {t('authShell.sampleFront', {}, { defaultValue: '“The capital of Lithuania.”' })}
                </p>
                <p
                  className={cm.cn(
                    cm.sp('mt', 4),
                    cm.textSize('lg'),
                    cm.italic,
                    cm.textColor('white', 85),
                  )}
                  style={{ fontFamily: 'var(--mol-font-serif)' }}
                >
                  {t(
                    'authShell.sampleBack',
                    {},
                    { defaultValue: 'Vilnius — recalled in 1.2 seconds.' },
                  )}
                </p>
              </div>

              <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mt', 8))}>
                <span
                  className={cm.cn(
                    cm.cornerRadius('full'),
                    cm.bgColor('surface', 20),
                    cm.backdropBlur('md'),
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(1),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                    local_fire_department
                  </span>
                  {t(
                    'authShell.sampleStreak',
                    { days: 47 },
                    { defaultValue: '{{days}}-day streak' },
                  )}
                </span>
                <span
                  className={cm.cn(
                    cm.cornerRadius('full'),
                    cm.bgColor('surface', 20),
                    cm.backdropBlur('md'),
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                  )}
                >
                  {t(
                    'authShell.sampleRetention',
                    { pct: 92 },
                    { defaultValue: '{{pct}}% retention' },
                  )}
                </span>
              </div>
            </AuthShellPanel>
          )}
        </div>
      </main>
    </div>
  )
}
