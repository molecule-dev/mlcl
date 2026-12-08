import { getClassMap } from '@molecule/app-ui'

interface LanguagePairBadgeProps {
  source: string
  target: string
  /** Visual size — 'sm' for table rows, 'md' (default) for cards. */
  size?: 'sm' | 'md'
}

/**
 * Pill chip rendering `source → target` ISO code pair (e.g. `en → es`).
 *
 * Translated from the bespoke `bg-secondary-fixed/50` chip pattern in
 * the dashboard fixture — uses indigo secondary tokens with a mono
 * face per Rendition's DESIGN.md.
 */
export function LanguagePairBadge({ source, target, size = 'md' }: LanguagePairBadgeProps) {
  const cm = getClassMap()
  const padding =
    size === 'sm'
      ? cm.cn(cm.sp('px', 2), cm.sp('py', 0.5), cm.textSize({ px: 11 }))
      : cm.cn(cm.sp('px', 2.5), cm.sp('py', 1), cm.textSize('xs'))

  return (
    <span
      className={cm.cn(
        cm.fontWeight('medium'),
        cm.display('inline-flex'),
        cm.alignItems('center'),
        cm.gap(1),
        cm.cornerRadius('md'),
        cm.bgColor('secondary-fixed', 50),
        cm.textColor('on-secondary-fixed'),
        cm.fontFamily('mono'),
        padding,
      )}
    >
      <span>{source}</span>
      <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
        arrow_forward
      </span>
      <span>{target}</span>
    </span>
  )
}
