/**
 * Brand-panel auth shell — Catalog §13.3 Decorated-Card with Brand Panel.
 * Editorial photograph on the left (with overlaid Alcove brand mark,
 * editorial pull-quote, and a glass testimonial card) + a centered card
 * on the right for the form. Layout collapses to a single column under
 * `lg`.
 *
 * Used by Login / Signup / ForgotPassword / ResetPassword. Form contents
 * vary per screen-map.json's `derivationNotes`.
 *
 * Translated from hotel-booking's SojournAuthShell.tsx — same anatomy,
 * with Alcove forest/copper palette and a venue-bookings testimonial.
 */

import type { ReactNode } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from './BrandWordmark.js'
import { ThemeToggle } from './ThemeToggle.js'

interface AlcoveAuthShellProps {
  eyebrow: string
  heading: string
  subheading: string
  children: ReactNode
  footer?: ReactNode
  brandImage?: string
  testimonial?: { quote: string; author: string }
}

const DEFAULT_TESTIMONIAL = {
  quote:
    'We booked Alcove for a brand shoot, our holiday party, and a 60-person workshop in the same year. The hosts feel like collaborators, not vendors.',
  author: 'Anika R. · Alcove member since 2024',
}

const DEFAULT_BRAND_IMAGE = 'https://picsum.photos/seed/alcove-auth/1200/1600'

export function AlcoveAuthShell({
  eyebrow,
  heading,
  subheading,
  children,
  footer,
  brandImage = DEFAULT_BRAND_IMAGE,
  testimonial = DEFAULT_TESTIMONIAL,
}: AlcoveAuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
        cm.display('flex'),
        cm.flexDirection('col'),
      )}
    >
      <header
        className={cm.cn(
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 40),
          cm.bgColor('surface', 95),
          cm.backdropBlur('md'),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.sp('py', 4),
            cm.flex({ align: 'center', justify: 'between' }),
            cm.mxAuto,
          )}
        >
          <BrandWordmark size="lg" />
          <ThemeToggle />
        </div>
      </header>

      <div
        className={cm.cn(
          cm.flexFactor(1),
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(2),
        )}
      >
        <aside
          className={cm.cn(
            cm.position('relative'),
            cm.display('hidden'),
            cm.when({ from: 'lg' }).display('block'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.overflow('hidden'),
          )}
        >
          <img
            src={brandImage}
            alt=""
            className={cm.cn(
              cm.w('full'),
              cm.h('full'),
              cm.position('absolute'),
              cm.inset(0),
              cm.objectFit('cover'),
              cm.opacity(70),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary', 95),
              cm.gradientVia('primary', 70),
              cm.gradientTo('primary-container', 80),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.w(80),
              cm.h(80),
              cm.roundedFull,
              cm.position('absolute'),
              cm.offset('right', -20),
              cm.offset('top', -20),
              cm.bgColor('accent', 30),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.w(64),
              cm.h(64),
              cm.roundedFull,
              cm.position('absolute'),
              cm.offset('left', -16),
              cm.offset('bottom', -16),
              cm.bgColor('surface', 10),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />

          <div
            className={cm.cn(
              cm.position('relative'),
              cm.zIndex(10),
              cm.h('full'),
              cm.sp('p', 12),
              cm.flex({ direction: 'col', justify: 'between' }),
            )}
          >
            <div>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing({ em: 0.25 }),
                  cm.textColor('accent-bright'),
                )}
              >
                {t('alcoveAuthShell.brand.eyebrow', {}, { defaultValue: 'Every space, a story' })}
              </p>
              <h2
                className={cm.cn(
                  cm.textSize('5xl'),
                  cm.fontWeight('extrabold'),
                  cm.sp('mt', 4),
                  cm.lineHeight({ ratio: 0.95 }),
                  cm.textColor('on-primary'),
                )}
                style={{ fontFamily: '"DM Sans", system-ui, sans-serif', letterSpacing: '-0.02em' }}
              >
                {t(
                  'alcoveAuthShell.brand.heading',
                  {},
                  {
                    defaultValue:
                      'A curated collection of distinctive venues — for the events that matter.',
                  },
                )}
              </h2>
            </div>

            <figure
              className={cm.cn(
                cm.sp('p', 6),
                cm.bgColor('surface', 15),
                cm.backdropBlur('xl'),
                cm.cornerRadius('2xl'),
                cm.ring(1),
                cm.ringColor('white', 20),
              )}
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize('3xl'),
                  cm.textColor('accent-bright'),
                )}
                aria-hidden="true"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                format_quote
              </span>
              <blockquote
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.sp('mt', 3),
                  cm.textColor('on-primary'),
                  cm.lineHeight('snug'),
                  cm.fontWeight('medium'),
                )}
              >
                {testimonial.quote}
              </blockquote>
              <figcaption
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.sp('mt', 4),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-primary', 80),
                )}
              >
                {testimonial.author}
              </figcaption>
            </figure>
          </div>
        </aside>

        <main
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.sp('px', 6),
            cm.sp('py', 12),
          )}
        >
          <div className={cm.cn(cm.w('full'), cm.maxW('md'))}>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.25 }),
                cm.textColor('primary'),
              )}
            >
              {eyebrow}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.sp('mt', 2),
                cm.lineHeight('tight'),
              )}
              style={{ fontFamily: '"DM Sans", system-ui, sans-serif', letterSpacing: '-0.02em' }}
            >
              {heading}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.sp('mt', 3),
                cm.textColor('on-surface-variant'),
                cm.lineHeight('relaxed'),
              )}
            >
              {subheading}
            </p>

            <div className={cm.sp('mt', 8)}>{children}</div>

            {footer ? (
              <div className={cm.cn(cm.sp('mt', 8), cm.textSize('sm'), cm.textCenter)}>
                {footer}
              </div>
            ) : null}
          </div>
        </main>
      </div>
    </div>
  )
}
