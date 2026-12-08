/**
 * Branded split-pane auth shell — purple gradient brand panel on the
 * left with frosted-glass orbs and Lectura wordmark, form card on the
 * right. Reused by Login / Signup / ForgotPassword / ResetPassword.
 *
 * Translated from POLISHED-PATTERN-CATALOG §13.3 (decorated card with
 * brand panel) into Lectura's purple/gold palette per DESIGN.md.
 */
import type { ReactNode } from 'react'

import { AuthShellCardColumn, AuthShellPanel } from '@molecule/app-auth-shell-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from './BrandWordmark.js'

export type AuthShellProps = {
  heading: string
  subheading?: string
  children: ReactNode
  footer?: ReactNode
  brandTagline?: string
  socialProof?: string
}

export function AuthShell(props: AuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const tagline =
    props.brandTagline ??
    t('authShell.tagline', {}, { defaultValue: 'Master anything,\nteach everything.' })
  const proof =
    props.socialProof ?? t('authShell.socialProof', {}, { defaultValue: 'Join 3M+ learners' })
  return (
    <div
      className={cm.cn(
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.minH('screen'),
        cm.w('full'),
        cm.display('flex'),
      )}
    >
      <AuthShellPanel
        className={cm.cn(
          cm.w('1/2'),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientTo('primary-container'),
          cm.flexDirection('col'),
          cm.justifyContent('between'),
          cm.sp('p', 12),
          cm.textColor('white'),
          cm.position('relative'),
          cm.overflow('hidden'),
        )}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', -40),
            cm.offset('left', -40),
            cm.w(96),
            cm.h(96),
            cm.bgColor('surface', 10),
            cm.cornerRadius('full'),
            cm.blur('3xl'),
            cm.pointerEvents('none'),
          )}
        ></div>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', '1/2'),
            cm.offset('right', -20),
            cm.w(80),
            cm.h(80),
            cm.bgColor('secondary-container', 30),
            cm.cornerRadius('full'),
            cm.blur('3xl'),
            cm.mixBlend('overlay'),
            cm.pointerEvents('none'),
          )}
        ></div>
        <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
          <h1 className={cm.cn(cm.sp('mb', 4), cm.lineHeight('none'))}>
            <BrandWordmark as="span" size="lg" invert />
          </h1>
          <p
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('bold'),
              cm.lineHeight('tight'),
              cm.maxW('md'),
              cm.whiteSpace('pre-line'),
              cm.opacity(95),
            )}
          >
            {tagline}
          </p>
        </div>
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            cm.flexFactor(1),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.sp('my', 8),
          )}
        >
          <div
            className={cm.cn(
              cm.w('full'),
              cm.maxW('sm'),
              cm.aspectRatio('square'),
              cm.cornerRadius({ rem: 2 }),
              cm.bgColor('surface', 10),
              cm.backdropBlur('md'),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 15),
              cm.shadow('2xl'),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.sp('p', 8),
              cm.gap(6),
            )}
          >
            <div
              className={cm.cn(
                cm.w(20),
                cm.h(20),
                cm.bgColor('secondary-container'),
                cm.cornerRadius('full'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.shadow('lg'),
              )}
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize('4xl'),
                  cm.textColor('on-secondary-container'),
                )}
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                school
              </span>
            </div>
            <div className={cm.cn(cm.display('flex'), cm.gap(3))}>
              <div
                className={cm.cn(
                  cm.bgColor('surface', 20),
                  cm.sp('p', 3),
                  cm.cornerRadius('xl'),
                  cm.backdropBlur('md'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'), cm.textColor('white'))}
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  library_books
                </span>
              </div>
              <div
                className={cm.cn(
                  cm.bgColor('surface', 20),
                  cm.sp('p', 3),
                  cm.cornerRadius('xl'),
                  cm.backdropBlur('md'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'), cm.textColor('white'))}
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  play_arrow
                </span>
              </div>
              <div
                className={cm.cn(
                  cm.bgColor('surface', 20),
                  cm.sp('p', 3),
                  cm.cornerRadius('xl'),
                  cm.backdropBlur('md'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'), cm.textColor('white'))}
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  workspace_premium
                </span>
              </div>
            </div>
            <p
              className={cm.cn(
                cm.textAlign('center'),
                cm.textSize('sm'),
                cm.textColor('white', 85),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'authShell.cardCopy',
                {},
                {
                  defaultValue:
                    'Curated courses from leading instructors. Earn certificates that mean something.',
                },
              )}
            </p>
          </div>
        </div>
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(4),
          )}
        >
          <div className={cm.cn(cm.display('flex'), cm.spaceBetween(-3, 'horizontal'))}>
            {['a', 'b', 'c'].map((s) => (
              <img
                key={s}
                src={`https://i.pravatar.cc/64?u=lectura-${s}`}
                alt=""
                className={cm.cn(
                  cm.w(10),
                  cm.h(10),
                  cm.cornerRadius('full'),
                  cm.borderWidth(2),
                  cm.borderColor('primary'),
                  cm.objectFit('cover'),
                )}
              />
            ))}
          </div>
          <p
            className={cm.cn(
              cm.fontWeight('medium'),
              cm.textSize('sm'),
              cm.letterSpacing('wide'),
              cm.textColor('white', 90),
            )}
          >
            {proof}
          </p>
        </div>
      </AuthShellPanel>

      <AuthShellCardColumn
        className={cm.cn(
          cm.w('full'),
          cm.when({ from: 'lg' }).w('1/2'),
          cm.minH('screen'),
          cm.bgColor('surface'),
          cm.sp('p', 8),
        )}
      >
        <div
          className={cm.cn(
            cm.hiddenFrom('lg'),
            cm.sp('mb', 8),
            cm.textAlign('center'),
            cm.w('full'),
            cm.maxW({ px: 440 }),
          )}
        >
          <h1 className={cm.cn(cm.lineHeight('none'))}>
            <BrandWordmark as="span" />
          </h1>
        </div>
        <div
          className={cm.cn(
            cm.sp('p', 10),
            cm.maxW('md'),
            cm.w('full'),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.shadow({ x: 0, y: 12, blur: 32, color: { rgb: [75, 8, 201], alpha: 0.06 } }),
            cm.display('flex'),
            cm.flexDirection('col'),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('bold'),
              cm.sp('mb', 2),
              cm.textColor('on-surface'),
              cm.letterSpacing('tight'),
            )}
          >
            {props.heading}
          </h2>
          {props.subheading && (
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.sp('mb', 8),
                cm.textColor('on-surface-variant'),
              )}
            >
              {props.subheading}
            </p>
          )}
          {props.children}
        </div>
        {props.footer && (
          <div
            className={cm.cn(
              cm.sp('mt', 8),
              cm.textAlign('center'),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
            )}
          >
            {props.footer}
          </div>
        )}
      </AuthShellCardColumn>
    </div>
  )
}

export default AuthShell
