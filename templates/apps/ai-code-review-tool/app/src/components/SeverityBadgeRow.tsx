import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type Severity = 'critical' | 'changes_requested' | 'suggestion' | 'approved'

interface SeverityCount {
  severity: Severity
  count: number
}

interface SeverityBadgeRowProps {
  counts: ReadonlyArray<SeverityCount>
}

const SEVERITY_TINT: Record<Severity, { bg: string; text: string; label: string }> = {
  critical: {
    get bg() {
      return getClassMap().bgColor('red-500', 15)
    },
    get text() {
      return getClassMap().textColor('error')
    },
    label: 'Critical',
  },
  changes_requested: {
    get bg() {
      return getClassMap().bgColor('amber-500', 15)
    },
    get text() {
      return getClassMap().textColor('warning')
    },
    label: 'Changes',
  },
  // violet-400, not -500: the label renders at 10px bold on the dark surface
  // (#16102e), where violet-500 measures 4.15:1 — under the 4.5:1 WCAG AA floor
  // for text this size. violet-400 measures 6.42:1 and keeps the hue.
  suggestion: {
    get bg() {
      return getClassMap().bgColor('violet-500', 15)
    },
    get text() {
      return getClassMap().textColor('violet-400')
    },
    label: 'Suggest',
  },
  approved: {
    get bg() {
      return getClassMap().bgColor('emerald-500', 15)
    },
    get text() {
      return getClassMap().textColor('success')
    },
    label: 'Approved',
  },
}

const ORDER: Severity[] = ['critical', 'changes_requested', 'suggestion', 'approved']

/**
 * Strip of severity-count pills — one per AI review severity level,
 * count rendered tabular-nums in JetBrains Mono.
 *
 * Translated from api-documentation's MethodBadgeRow pattern, recoloured
 * to Refract's review-severity scale (red/amber/violet/emerald per
 * DESIGN.md Review Comment "Severity colors").
 */
export function SeverityBadgeRow({ counts }: SeverityBadgeRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const map = new Map<Severity, number>()
  for (const c of counts) map.set(c.severity, c.count)

  return (
    <div
      className={cm.cn(
        cm.flex({ gap: 'sm', wrap: 'wrap' }),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
        cm.sp('p', 4),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 40),
      )}
    >
      {ORDER.map((severity) => {
        const tint = SEVERITY_TINT[severity]
        const count = map.get(severity) ?? 0
        return (
          <div
            key={severity}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('xl'),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(3),
              cm.flexFactor(1),
              cm.minW({ px: 120 }),
              tint.bg,
            )}
          >
            <span
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('widest'),
                cm.fontFamily('mono'),
                cm.textTransform('uppercase'),
                tint.text,
              )}
            >
              {t(`severityBadgeRow.${severity}`, {}, { defaultValue: tint.label })}
            </span>
            <span
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('extrabold'),
                cm.tabularNumbers,
                cm.fontFamily('mono'),
                cm.sp('ml', 'auto'),
                tint.text,
              )}
            >
              {count}
            </span>
          </div>
        )
      })}
    </div>
  )
}
