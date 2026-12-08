import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'
import { ThemeToggle } from './ThemeToggle.js'

/**
 * Decorated brand-panel auth shell — left brand panel with Verso's
 * indigo gradient + decorative orbs + sample note preview; right card
 * slot receives the form (login / signup / forgot / reset).
 *
 * Translated from kanban-board's DriftboardAuthShell (catalog §13.3
 * Decorated-Card with Brand Panel). Adapted for Verso: serif accent
 * line on the headline, "today's daily note" sample card, and the
 * tagline "Where thoughts take shape" pinned to the bottom of the
 * brand panel.
 */
interface VersoAuthShellProps {
  /** Eyebrow above headline on brand panel. */
  eyebrow: string
  /** Main brand-panel headline. */
  headline: string
  /** Supporting copy under headline. */
  subline: string
  /** Title shown above the form on the right. */
  formTitle: string
  /** Subtitle shown above the form on the right. */
  formSubtitle: string
  /** Form contents — typically <form> + OAuthButtons. */
  children: ReactNode
  /** Footer below the form. */
  footer?: ReactNode
}

export function VersoAuthShell({
  eyebrow,
  headline,
  subline,
  formTitle,
  formSubtitle,
  children,
  footer,
}: VersoAuthShellProps) {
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
          <BrandWordmark as="span" size="sm" />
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
                color: { rgb: [59, 95, 192], alpha: 0.55 },
              }),
            )}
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
                style={{
                  fontFamily:
                    'Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
                }}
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
                    cm.bgColor('emerald-300', 30),
                  )}
                >
                  {t('versoAuthShell.sample.label', {}, { defaultValue: 'Daily note' })}
                </span>
                <span
                  className={cm.cn(
                    cm.textSize({ px: 11 }),
                    cm.fontWeight('semibold'),
                    cm.textColor('white', 80),
                  )}
                >
                  {t('versoAuthShell.sample.timestamp', {}, { defaultValue: 'Today · 9:14am' })}
                </span>
              </div>
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('bold'),
                  cm.lineHeight('snug'),
                  cm.sp('mb', 2),
                )}
                style={{
                  fontFamily:
                    'Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
                }}
              >
                {t(
                  'versoAuthShell.sample.title',
                  {},
                  { defaultValue: 'On letting drafts breathe' },
                )}
              </p>
              <p
                className={cm.cn(
                  cm.textSize({ px: 13 }),
                  cm.lineHeight('relaxed'),
                  cm.textColor('white', 85),
                  cm.sp('mb', 3),
                )}
              >
                {t(
                  'versoAuthShell.sample.body',
                  {},
                  {
                    defaultValue:
                      'A second pass tomorrow always reads better than a first pass tonight. Park the rough cut in the deep work folder…',
                  },
                )}
              </p>
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.textSize({ px: 11 }),
                  cm.textColor('white', 80),
                  cm.fontWeight('semibold'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.sp('px', 2),
                    cm.sp('py', 0.5),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface', 15),
                  )}
                >
                  #writing
                </span>
                <span
                  className={cm.cn(
                    cm.sp('px', 2),
                    cm.sp('py', 0.5),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface', 15),
                  )}
                >
                  #process
                </span>
                <span
                  className={cm.cn(
                    cm.sp('ml', 'auto'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(1),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>link</span>3
                </span>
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
              style={{
                fontFamily:
                  'Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
              }}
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
                style={{
                  fontFamily:
                    'Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
                }}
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

export default VersoAuthShell
