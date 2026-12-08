import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface StylePreset {
  id: string
  label: string
  /** One-line description shown beneath the title. */
  description: string
  /** Tailwind gradient classes for the hero strip (uses the dreamscape palette). */
  gradient: string
  /** Material symbol glyph name. */
  icon: string
  /** Tag chips. */
  tags: string[]
}

export interface StylePresetCardProps {
  preset: StylePreset
  /** Active state — adds a primary ring + filled icon. */
  active?: boolean
  /** True while an activate request is in flight. */
  pending?: boolean
  onSelect?: (id: string) => void
}

/**
 * Tile used by the Styles index — gradient hero strip + glyph + label/description
 * + tag chips. Hover lift mirrors the GenerationCard for visual consistency.
 */
export function StylePresetCard({
  preset,
  active = false,
  pending = false,
  onSelect,
}: StylePresetCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <button
      type="button"
      onClick={() => onSelect?.(preset.id)}
      disabled={pending}
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        'group',
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius('2xl'),
        cm.borderWidth(),
        cm.bgColor('surface-container-lowest'),
        cm.textAlign('left'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).shadow('lg'),
        cm.when({ on: 'hover' }).shadowColor('primary', 10),
        cm.transition('all'),
        cm.when({ on: 'disabled' }).opacity(60),
        active
          ? cm.cn(cm.borderColor('primary'), cm.ring(2), cm.ringColor('primary', 30))
          : cm.borderColor('outline-variant', undefined, 15),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.position('relative'),
          cm.h(32),
          cm.textColor('white'),
          preset.gradient,
        )}
      >
        <span
          className={cm.cn(cm.iconGlyphFont, cm.textSize('5xl'), cm.dropShadow('lg'))}
          style={active ? { fontVariationSettings: "'FILL' 1" } : undefined}
        >
          {preset.icon}
        </span>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.inset(0),
            cm.gradientDirection('t'),
            cm.gradientFrom('black', 30),
            cm.gradientTo('transparent'),
          )}
        />
        {active && (
          <span
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.fontWeight('bold'),
              cm.textSize('xs'),
              cm.position('absolute'),
              cm.offset('top', 3),
              cm.offset('right', 3),
              cm.sp('px', 2),
              cm.sp('py', 0.5),
              cm.cornerRadius('full'),
              cm.bgColor('surface'),
              cm.textColor('primary'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            {t('status.active', {}, { defaultValue: 'Active' })}
          </span>
        )}
      </div>
      <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), cm.sp('p', 4))}>
        <h3
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('lg'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {preset.label}
        </h3>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
            cm.lineHeight('relaxed'),
          )}
        >
          {preset.description}
        </p>
        <div className={cm.cn(cm.flex({ gap: 'xs' }), cm.flexWrap('wrap'), cm.sp('pt', 2))}>
          {preset.tags.map((tag) => (
            <span
              key={tag}
              className={cm.cn(
                cm.sp('px', 2),
                cm.fontWeight('semibold'),
                cm.textSize('xs'),
                cm.cornerRadius('full'),
                cm.bgColor('primary-container', 30),
                cm.textColor('primary'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              {tag}
            </span>
          ))}
        </div>
      </div>
    </button>
  )
}
