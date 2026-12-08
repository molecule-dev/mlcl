/**
 * Brand-panel auth shell — Catalog §13.3 Decorated-Card with Brand
 * Panel. Sky-lit cloud photograph on the left with a Skylark gradient
 * overlay (`from-primary` deep navy to `primary-container` slate-blue),
 * a glass testimonial pill, and decorative blurred orbs in the corners.
 * The form-card on the right collapses to a single column under `lg`.
 *
 * Used by Login / Signup / ForgotPassword / ResetPassword. Form
 * contents vary per screen-map.json's `derivationNotes`.
 *
 * Translated from hotel-booking's SojournAuthShell.tsx with the photo
 * swapped for a sky/clouds image and the eyebrow/headline copy mapped
 * to Skylark's flight-search brand voice.
 */

import type { ReactNode } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'
import { ThemeToggle } from './ThemeToggle.js'

interface SkylarkAuthShellProps {
  eyebrow: string
  heading: string
  subheading: string
  children: ReactNode
  footer?: ReactNode
  brandImage?: string
  testimonial?: { quote: string; author: string }
}

const DEFAULT_BRAND_IMAGE = 'https://picsum.photos/seed/skylark-clouds/1200/1600'

export function SkylarkAuthShell({
  eyebrow,
  heading,
  subheading,
  children,
  footer,
  brandImage = DEFAULT_BRAND_IMAGE,
  testimonial,
}: SkylarkAuthShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const resolvedTestimonial = testimonial ?? {
    quote: t(
      'skylarkAuthShell.testimonial.quote',
      {},
      {
        defaultValue:
          'Saved $480 on a Tokyo trip in five minutes — the price alerts pinged me when JFK→HND dropped overnight.',
      },
    ),
    author: t(
      'skylarkAuthShell.testimonial.author',
      { app: APP_NAME },
      { defaultValue: 'Maya R. · {{app}} member since 2024' },
    ),
  }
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
      {/* Slim top header */}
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
          <BrandWordmark />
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
        {/* Brand panel */}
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
              cm.opacity(50),
            )}
            aria-hidden="true"
          />
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary', 95),
              cm.gradientVia('secondary', 85),
              cm.gradientTo('primary-container', 85),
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
                  cm.textColor('accent'),
                )}
              >
                {t(
                  'skylarkAuthShell.brand.eyebrow',
                  {},
                  { defaultValue: 'Every route, one search' },
                )}
              </p>
              <h2
                className={cm.cn(
                  cm.textSize('5xl'),
                  cm.fontWeight('bold'),
                  cm.sp('mt', 4),
                  cm.lineHeight({ ratio: 0.95 }),
                  cm.textColor('white'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t(
                  'skylarkAuthShell.brand.heading',
                  {},
                  { defaultValue: 'Compare every airline. Track every fare. Book the best one.' },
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
                className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'), cm.textColor('accent'))}
                aria-hidden="true"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                format_quote
              </span>
              <blockquote
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.sp('mt', 3),
                  cm.textColor('white'),
                  cm.lineHeight('snug'),
                  cm.fontWeight('medium'),
                )}
              >
                {resolvedTestimonial.quote}
              </blockquote>
              <figcaption
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.sp('mt', 4),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('white', 80),
                )}
              >
                {resolvedTestimonial.author}
              </figcaption>
            </figure>
          </div>
        </aside>

        {/* Form panel */}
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
                cm.fontWeight('bold'),
                cm.sp('mt', 2),
                cm.lineHeight('tight'),
                cm.letterSpacing('tight'),
              )}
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
