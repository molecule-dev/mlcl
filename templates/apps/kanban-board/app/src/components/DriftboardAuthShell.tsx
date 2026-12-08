import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'
import { ThemeToggle } from './ThemeToggle.js'

/**
 * Decorated brand-panel auth shell — left brand panel with the Driftboard
 * gradient, decorative orbs, and a sample-card preview; right card slot
 * receives the form (login / signup / forgot / reset).
 *
 * Translated from catalog §13.3 (Decorated-Card with Brand Panel) +
 * crm/property-listing brand-panel pattern. Holds Driftboard's primary→
 * primary-container gradient and a sample card "Migrate dashboard charts"
 * so visitors see what the app looks like inside.
 */
interface DriftboardAuthShellProps {
  /** Eyebrow above heading on brand panel ("welcome back", "join your team"). */
  eyebrow: string
  /** Main brand-panel headline. */
  headline: string
  /** Supporting copy under the headline. */
  subline: string
  /** Title shown above the form on the right. */
  formTitle: string
  /** Subtitle shown above the form on the right. */
  formSubtitle: string
  /** Form contents — typically <form> + OAuthButtons. */
  children: ReactNode
  /** Footer below the form (e.g., "Don't have an account? Sign up"). */
  footer?: ReactNode
}

export function DriftboardAuthShell({
  eyebrow,
  headline,
  subline,
  formTitle,
  formSubtitle,
  children,
  footer,
}: DriftboardAuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.display('flex'),
        cm.flexDirection('col'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
      )}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 6),
          cm.sp('py', 4),
        )}
      >
        <Link to="/" className={cm.flex({ align: 'center', gap: 'sm' })}>
          <BrandWordmark as="span" />
        </Link>
        <ThemeToggle />
      </header>

      <main
        className={cm.cn(
          cm.flex1,
          cm.flex({ align: 'center', justify: 'center' }),
          cm.sp('px', 6),
          cm.sp('py', 6),
        )}
      >
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.w('full'),
            cm.maxW('6xl'),
            cm.gridColumns(1),
            cm.when({ from: 'lg' }).gridColumns(2),
            cm.gap(8),
            cm.alignItems('stretch'),
          )}
        >
          <section
            className={cm.cn(
              cm.sp('p', 10),
              cm.flex({ direction: 'col', justify: 'between' }),
              cm.stack(8),
              cm.position('relative'),
              cm.overflow('hidden'),
              cm.cornerRadius({ rem: 2 }),
              cm.textColor('white'),
              cm.minH({ px: 520 }),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientVia('primary'),
              cm.gradientTo('primary-container'),
              cm.shadow({
                x: 0,
                y: 30,
                blur: 70,
                spread: -30,
                color: { rgb: [37, 99, 235], alpha: 0.55 },
              }),
            )}
            aria-hidden="false"
          >
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('right', -24),
                cm.offset('bottom', -28),
                cm.h(80),
                cm.w(80),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 15),
                cm.blur('3xl'),
                cm.pointerEvents('none'),
              )}
            />
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('left', -20),
                cm.offset('top', -24),
                cm.h(72),
                cm.w(72),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 10),
                cm.blur('3xl'),
                cm.pointerEvents('none'),
              )}
            />

            <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing({ em: 0.32 }),
                  cm.textColor('white', 70),
                  cm.sp('mb', 3),
                )}
              >
                {eyebrow}
              </p>
              <h1
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.when({ from: 'md' }).textSize('5xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.lineHeight({ ratio: 1.05 }),
                  cm.sp('mb', 4),
                )}
              >
                {headline}
              </h1>
              <p className={cm.cn(cm.textColor('white', 85), cm.maxW('md'))}>{subline}</p>
            </div>

            <div
              className={cm.cn(
                cm.sp('p', 5),
                cm.position('relative'),
                cm.zIndex(10),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface', 15),
                cm.backdropBlur('md'),
                cm.textColor('white'),
                cm.shadow('lg'),
              )}
            >
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('between'),
                  cm.sp('mb', 3),
                )}
              >
                <span
                  className={cm.cn(
                    cm.sp('px', 2),
                    cm.sp('py', 0.5),
                    cm.cornerRadius('full'),
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.bgColor('amber-300', 30),
                  )}
                >
                  {t('driftboardAuthShell.sample.label', {}, { defaultValue: 'Frontend' })}
                </span>
                <span
                  className={cm.cn(
                    cm.textSize({ px: 11 }),
                    cm.fontWeight('semibold'),
                    cm.textColor('white', 80),
                  )}
                >
                  {t('driftboardAuthShell.sample.status', {}, { defaultValue: 'In Progress' })}
                </span>
              </div>
              <p className={cm.cn(cm.fontWeight('bold'), cm.lineHeight('snug'), cm.sp('mb', 2))}>
                {t(
                  'driftboardAuthShell.sample.title',
                  {},
                  { defaultValue: 'Migrate dashboard charts to the new color tokens' },
                )}
              </p>
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('between'),
                  cm.textSize({ px: 11 }),
                  cm.textColor('white', 80),
                  cm.fontWeight('semibold'),
                )}
              >
                <span className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(1))}>
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>
                    checklist
                  </span>
                  5/8
                </span>
                <span className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(1))}>
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>
                    chat_bubble
                  </span>
                  7
                </span>
                <span className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(1))}>
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>event</span>Apr
                  30
                </span>
                <div className={cm.cn(cm.display('flex'), cm.spaceBetween(-2, 'horizontal'))}>
                  <img
                    src="https://i.pravatar.cc/64?img=12"
                    alt=""
                    className={cm.cn(
                      cm.w(6),
                      cm.h(6),
                      cm.cornerRadius('full'),
                      cm.ring(2),
                      cm.ringColor('white', 40),
                      cm.objectFit('cover'),
                    )}
                  />
                  <img
                    src="https://i.pravatar.cc/64?img=1"
                    alt=""
                    className={cm.cn(
                      cm.w(6),
                      cm.h(6),
                      cm.cornerRadius('full'),
                      cm.ring(2),
                      cm.ringColor('white', 40),
                      cm.objectFit('cover'),
                    )}
                  />
                </div>
              </div>
            </div>

            <p
              className={cm.cn(
                cm.position('relative'),
                cm.zIndex(10),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.32 }),
                cm.textColor('white', 65),
                cm.fontWeight('black'),
              )}
            >
              {APP_TAGLINE}
            </p>
          </section>

          <section
            className={cm.cn(
              cm.sp('p', 10),
              cm.flex({ direction: 'col', justify: 'center' }),
              cm.stack(6),
              cm.cornerRadius({ rem: 2 }),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 20),
              cm.shadow('sm'),
            )}
          >
            <div>
              <h2
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {formTitle}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.sp('mt', 2),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {formSubtitle}
              </p>
            </div>
            {children}
            {footer ? <div className={cm.textSize('sm')}>{footer}</div> : null}
          </section>
        </div>
      </main>
    </div>
  )
}

export default DriftboardAuthShell
