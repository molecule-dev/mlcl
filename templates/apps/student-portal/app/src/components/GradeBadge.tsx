import { getClassMap } from '@molecule/app-ui'

/**
 * Letter + percentage grade pill — semantic coloured background per
 * letter (A green, B blue, C amber, D orange, F red) per DESIGN.md
 * Grade Badge spec.
 *
 * Bespoke to Chalk's grading vocabulary. No direct sibling component;
 * the visual treatment (rounded-full pill with split-color label) is a
 * specialisation of the §13.5 status-pill pattern.
 */
export type GradeLetter = 'A' | 'B' | 'C' | 'D' | 'F'

export interface GradeBadgeProps {
  letter: GradeLetter
  percentage?: number | string
  size?: 'sm' | 'md'
}

const GRADE_TONE: Record<GradeLetter, string> = {
  get A() {
    return getClassMap().cn(
      getClassMap().bgColor('success-light'),
      getClassMap().textColor('success'),
    )
  },
  get B() {
    return getClassMap().cn(getClassMap().bgColor('blue-100'), getClassMap().textColor('blue-700'))
  },
  get C() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-light'),
      getClassMap().textColor('warning'),
    )
  },
  get D() {
    return getClassMap().cn(
      getClassMap().bgColor('orange-100'),
      getClassMap().textColor('orange-700'),
    )
  },
  get F() {
    return getClassMap().cn(getClassMap().bgColor('rose-100'), getClassMap().textColor('error'))
  },
}

export function GradeBadge({ letter, percentage, size = 'md' }: GradeBadgeProps) {
  const cm = getClassMap()
  const padding = size === 'sm' ? cm.sp('px', 2) : cm.sp('px', 3)
  const text = size === 'sm' ? cm.textSize('xs') : cm.textSize('sm')
  const tone = GRADE_TONE[letter]

  return (
    <span
      data-mol-id="grade-badge"
      data-grade-letter={letter}
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'xs' }),
        padding,
        cm.sp('py', 1),
        cm.roundedFull,
        text,
        cm.fontWeight('bold'),
        cm.display('inline-flex'),
        cm.tabularNumbers,
        tone,
      )}
    >
      <span className={cm.cn(cm.fontWeight('extrabold'))}>{letter}</span>
      {percentage !== undefined && (
        <span className={cm.cn(cm.fontWeight('medium'), cm.opacity(80))}>
          {typeof percentage === 'number' ? `${percentage}%` : percentage}
        </span>
      )}
    </span>
  )
}

export default GradeBadge
