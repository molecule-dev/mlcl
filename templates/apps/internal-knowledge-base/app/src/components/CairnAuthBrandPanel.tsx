import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from './BrandWordmark.js'

/**
 * Editorial brand panel for Cairn's auth split-screen layout —
 * deep-teal-to-cyan gradient with a warm amber under-glow,
 * stacked stones glyph, an enduring quote about durable
 * documentation, and a small editor presence row.
 *
 * Translated from §13.3 (Decorated-Card with Brand Panel) and the
 * document-collaboration QuillonAuthBrandPanel — adapted to Cairn's
 * library voice (Georgia serif quote, no exclamation points).
 */
export interface CairnAuthBrandPanelProps {
  quote?: string
  attribution?: string
  /** Number of editors actively maintaining knowledge spaces. */
  activeEditors?: number
}

// Avatar fills sit under white bold initials — amber/green were 3.2-3.3:1
// (axe serious on /login); stepped to the same hue one shade darker.
const STONE_AVATARS = [
  { color: '#0f766e', initials: 'MP' },
  { color: '#b45309', initials: 'JL' }, // was #d97706 (3.18:1); amber-700 = 5.0:1 under white
  { color: '#7c3aed', initials: 'AK' },
  { color: '#166534', initials: 'RS' }, // was #16a34a (3.29:1); green-800 = 7.1:1 under white
] as const

export function CairnAuthBrandPanel({
  quote,
  attribution,
  activeEditors = 18,
}: CairnAuthBrandPanelProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const resolvedQuote =
    quote ??
    t(
      'cairnAuthBrandPanel.quote',
      {},
      {
        defaultValue: '“The job of the writer is to make revolution irresistible.”',
      },
    )
  const resolvedAttribution =
    attribution ?? t('cairnAuthBrandPanel.attribution', {}, { defaultValue: 'Toni Cade Bambara' })
  const presenceLabel = t(
    'cairnAuthBrandPanel.presence',
    { count: activeEditors },
    { defaultValue: '{{count}} editors maintaining the trail this week' },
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
        cm.gradientDirection('br'),
        cm.gradientFrom({ var: '--mol-color-primary' }),
        cm.gradientVia({ var: '--mol-color-primary-hover' }),
        cm.gradientTo('#0d9488'),
        cm.textColor('white'),
        cm.when({ from: 'lg' }).display('flex'),
      )}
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
          cm.bgColor({ var: '--mol-color-secondary' }, 30),
          cm.blur('3xl'),
        )}
      />

      <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
        <BrandWordmark as="span" size="lg" invert withTagline />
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
            cm.italic,
            cm.lineHeight('snug'),
            cm.textColor('white'),
          )}
          style={{ fontFamily: 'Georgia, "Iowan Old Style", serif' }}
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
          {STONE_AVATARS.map((a, i) => (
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
              style={{ backgroundColor: a.color }}
            >
              {a.initials}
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
            +{Math.max(0, activeEditors - STONE_AVATARS.length)}
          </span>
        </div>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('white', 85))}>{presenceLabel}</p>
      </div>
    </aside>
  )
}
