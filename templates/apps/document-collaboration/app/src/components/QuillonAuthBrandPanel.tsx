import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'

/**
 * Editorial brand panel for Quillon's auth split-screen layout —
 * indigo-to-cyan gradient, blurred orbs, voice-of-the-writer quote,
 * and a stack of avatars hinting at ambient collaborator presence.
 *
 * Translated from catalog §13.3 (Decorated-Card with Brand Panel) and
 * the contract-management AuthBrandPanel — adapted to Quillon's
 * literary indigo (#4f46e5) + cyan accent (#06b6d4).
 */
export interface QuillonAuthBrandPanelProps {
  /** Optional writer testimonial / quote. */
  quote?: string
  /** Attribution under the quote. */
  attribution?: string
  /** Number of writers shown as actively collaborating. */
  activeCount?: number
}

const AVATAR_COLORS = ['#4f46e5', '#e11d48', '#16a34a', '#d97706'] as const

export function QuillonAuthBrandPanel({
  quote,
  attribution,
  activeCount = 12,
}: QuillonAuthBrandPanelProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const resolvedQuote =
    quote ??
    t(
      'quillonAuthBrandPanel.quote',
      {},
      {
        defaultValue:
          '“Writing is the only thing that, when I do it, I don\u2019t feel I should be doing something else.”',
      },
    )
  const resolvedAttribution =
    attribution ?? t('quillonAuthBrandPanel.attribution', {}, { defaultValue: 'Gloria Steinem' })
  const presenceLabel = t(
    'quillonAuthBrandPanel.presence',
    { count: activeCount },
    { defaultValue: '{{count}} writers active in the studio' },
  )

  return (
    <aside
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.sp('p', 12),
        cm.position('relative'),
        cm.display('hidden'),
        cm.w('1/2'),
        cm.overflow('hidden'),
        cm.textColor('white'),
        cm.when({ from: 'lg' }).display('flex'),
      )}
      style={{
        background:
          'linear-gradient(to bottom right, var(--color-brand-gradient-from), var(--color-brand-gradient-via), var(--color-brand-gradient-to))',
      }}
    >
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.pointerEvents('none'),
          cm.position('absolute'),
          cm.offset('right', -24),
          cm.offset('top', -32),
          cm.h(80),
          cm.w(80),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 15),
          cm.blur('3xl'),
        )}
      />
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.pointerEvents('none'),
          cm.position('absolute'),
          cm.offset('left', -20),
          cm.offset('bottom', -32),
          cm.h(80),
          cm.w(80),
          cm.cornerRadius('full'),
          cm.blur('3xl'),
        )}
        style={{
          backgroundColor: 'color-mix(in srgb, var(--color-brand-gradient-to) 30%, transparent)',
        }}
      />

      <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
        <BrandWordmark as="span" size="lg" invert />
        <p className={cm.cn(cm.sp('mt', 3), cm.textSize('xl'), cm.textColor('white', 85))}>
          {APP_TAGLINE}.
        </p>
      </div>

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.sp('mx', 'auto'),
          cm.maxW('md'),
        )}
      >
        <blockquote
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontFamily('serif'),
            cm.italic,
            cm.lineHeight('snug'),
            cm.textColor('white'),
          )}
          style={{ fontFamily: 'Charter, Georgia, serif' }}
        >
          {resolvedQuote}
        </blockquote>
        <p
          className={cm.cn(
            cm.sp('mt', 6),
            cm.textSize('xs'),
            cm.fontWeight('extrabold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('white', 70),
          )}
        >
          — {resolvedAttribution}
        </p>
      </div>

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.flex({ align: 'center', gap: 'md' }),
        )}
      >
        <div className={cm.cn(cm.display('flex'), cm.spaceBetween(-3, 'horizontal'))}>
          {AVATAR_COLORS.map((color, i) => (
            <span
              key={i}
              aria-hidden="true"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.h(10),
                cm.w(10),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.cornerRadius('full'),
                cm.borderWidth(2),
                cm.borderColor('surface', undefined, 40),
                cm.textSize('sm'),
                cm.fontWeight('extrabold'),
                cm.textColor('white'),
              )}
              style={{ backgroundColor: color }}
            >
              {String.fromCharCode(65 + i)}
            </span>
          ))}
          <span
            className={cm.cn(
              cm.display('inline-flex'),
              cm.h(10),
              cm.w(10),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.cornerRadius('full'),
              cm.borderWidth(2),
              cm.borderColor('surface', undefined, 40),
              cm.bgColor('surface', 15),
              cm.textSize('xs'),
              cm.fontWeight('extrabold'),
              cm.textColor('white'),
              cm.backdropBlur('md'),
            )}
          >
            +{Math.max(0, activeCount - AVATAR_COLORS.length)}
          </span>
        </div>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('white', 85))}>{presenceLabel}</p>
      </div>
    </aside>
  )
}
