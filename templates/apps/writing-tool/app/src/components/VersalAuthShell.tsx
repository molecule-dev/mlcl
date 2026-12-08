import type { ReactNode } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'
import { ThemeToggle } from './ThemeToggle.js'

/**
 * Decorated brand-panel auth shell — left brand panel with Versal's
 * violet gradient, decorative blurred orbs and a sample manuscript
 * preview; right card slot receives the form (login/signup/forgot/reset).
 *
 * Translated from note-taking's VersoAuthShell (catalog §13.3 Decorated
 * Card with Brand Panel). The sample card mirrors the editor surface a
 * logged-in writer sees — Charter-Georgia headline, serif body excerpt,
 * a tag pill row, and the literary tagline pinned bottom-right so the
 * brand promise lands before the form does.
 */
interface VersalAuthShellProps {
  /** Eyebrow above the brand-panel headline. */
  eyebrow: string
  /** Main brand-panel headline (rendered as h1, serif, extrabold). */
  headline: string
  /** Supporting copy beneath the headline. */
  subline: string
  /** Title shown above the form on the right. */
  formTitle: string
  /** Subtitle shown above the form on the right. */
  formSubtitle: string
  /** Form contents — typically <form> + OAuthButtons. */
  children: ReactNode
  /** Footer block under the form (sign-in / sign-up cross-link). */
  footer?: ReactNode
}

export function VersalAuthShell({
  eyebrow,
  headline,
  subline,
  formTitle,
  formSubtitle,
  children,
  footer,
}: VersalAuthShellProps) {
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
        <BrandWordmark />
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
                color: { rgb: [124, 58, 237], alpha: 0.55 },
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
                    'Charter, Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
                }}
              >
                {headline}
              </h1>
              <p
                className={cm.cn(
                  cm.textColor('white', 85),
                  cm.maxW('md'),
                  cm.lineHeight('relaxed'),
                )}
              >
                {subline}
              </p>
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
                  {t('versalAuthShell.sample.label', {}, { defaultValue: 'Manuscript · Draft 7' })}
                </span>
                <span
                  className={cm.cn(
                    cm.textSize({ px: 11 }),
                    cm.fontWeight('semibold'),
                    cm.textColor('white', 80),
                  )}
                >
                  {t('versalAuthShell.sample.timestamp', {}, { defaultValue: 'Today · 9:14am' })}
                </span>
              </div>
              <p
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('extrabold'),
                  cm.lineHeight('snug'),
                  cm.sp('mb', 2),
                )}
                style={{
                  fontFamily:
                    'Charter, Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
                }}
              >
                {t(
                  'versalAuthShell.sample.title',
                  {},
                  { defaultValue: 'Chapter Three — A Quiet Hour Before Sunrise' },
                )}
              </p>
              <p
                className={cm.cn(
                  cm.textSize({ px: 13 }),
                  cm.lineHeight({ ratio: 1.7 }),
                  cm.textColor('white', 90),
                  cm.sp('mb', 3),
                )}
                style={{
                  fontFamily:
                    'Charter, Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
                }}
              >
                {t(
                  'versalAuthShell.sample.body',
                  {},
                  {
                    defaultValue:
                      'The kettle finally settled, and the words came in the order they had been waiting for. She set the page down once, twice — then trusted the line and let it stand.',
                  },
                )}
              </p>
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.textSize({ px: 11 }),
                  cm.textColor('white', 85),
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
                  #novel
                </span>
                <span
                  className={cm.cn(
                    cm.sp('px', 2),
                    cm.sp('py', 0.5),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface', 15),
                  )}
                >
                  #chapter-3
                </span>
                <span
                  className={cm.cn(
                    cm.sp('ml', 'auto'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(1),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                    aria-hidden="true"
                  >
                    edit_note
                  </span>
                  <span className={cm.cn(cm.whiteSpace('nowrap'))}>248 words</span>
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
                  'Charter, Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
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
                    'Charter, Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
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

export default VersalAuthShell
