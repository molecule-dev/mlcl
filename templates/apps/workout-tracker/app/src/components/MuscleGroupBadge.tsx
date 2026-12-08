import { getClassMap } from '@molecule/app-ui'

export type MuscleGroup = 'chest' | 'back' | 'legs' | 'shoulders' | 'arms' | 'core' | 'cardio'

interface MuscleGroupBadgeProps {
  group: MuscleGroup
  /** Optional translated label override; defaults to the capitalised key. */
  label?: string
  /** When true, render a tighter compact pill (used inline with text). */
  compact?: boolean
}

const TONE: Record<MuscleGroup, { bg: string; fg: string }> = {
  chest: {
    get bg() {
      return getClassMap().bgColor('muscle-chest-bg')
    },
    get fg() {
      return getClassMap().textColor('muscle-chest')
    },
  },
  back: {
    get bg() {
      return getClassMap().bgColor('muscle-back-bg')
    },
    get fg() {
      return getClassMap().textColor('muscle-back')
    },
  },
  legs: {
    get bg() {
      return getClassMap().bgColor('muscle-legs-bg')
    },
    get fg() {
      return getClassMap().textColor('muscle-legs')
    },
  },
  shoulders: {
    get bg() {
      return getClassMap().bgColor('muscle-shoulders-bg')
    },
    get fg() {
      return getClassMap().textColor('muscle-shoulders')
    },
  },
  arms: {
    get bg() {
      return getClassMap().bgColor('muscle-arms-bg')
    },
    get fg() {
      return getClassMap().textColor('muscle-arms')
    },
  },
  core: {
    get bg() {
      return getClassMap().bgColor('muscle-core-bg')
    },
    get fg() {
      return getClassMap().textColor('muscle-core')
    },
  },
  cardio: {
    get bg() {
      return getClassMap().bgColor('muscle-cardio-bg')
    },
    get fg() {
      return getClassMap().textColor('muscle-cardio')
    },
  },
}

const DEFAULT_LABELS: Record<MuscleGroup, string> = {
  chest: 'Chest',
  back: 'Back',
  legs: 'Legs',
  shoulders: 'Shoulders',
  arms: 'Arms',
  core: 'Core',
  cardio: 'Cardio',
}

/**
 * Color-coded muscle-group pill — matches the DESIGN.md table verbatim
 * (chest red, back blue, legs green, shoulders amber, arms violet, core
 * pink, cardio cyan). Each pill draws its bg + fg from the registered
 * --color-muscle-* tokens in theme.css.
 */
export function MuscleGroupBadge({ group, label, compact }: MuscleGroupBadgeProps) {
  const cm = getClassMap()
  const tone = TONE[group]
  return (
    <span
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'xs' }),
        compact ? cm.sp('px', 2) : cm.sp('px', 3),
        compact ? cm.sp('py', 0) : cm.sp('py', 1),
        compact ? cm.textSize('xs') : cm.textSize({ px: 11 }),
        cm.display('inline-flex'),
        cm.w('fit'),
        cm.cornerRadius('full'),
        cm.fontWeight('bold'),
        cm.textTransform('uppercase'),
        cm.letterSpacing('widest'),
        tone.bg,
        tone.fg,
      )}
    >
      {label ?? DEFAULT_LABELS[group]}
    </span>
  )
}
