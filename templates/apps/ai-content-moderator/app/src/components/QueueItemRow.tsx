import { useEffect, useRef } from 'react'
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { ConfidenceMeter } from './ConfidenceMeter.js'
import type { Verdict } from './VerdictBadge.js'
import { VerdictBadge } from './VerdictBadge.js'

export interface QueueItem {
  id: string
  preview: string
  source: string
  verdict: Verdict
  /** AI confidence in [0, 1]. */
  confidence: number
  /** Time since submission (e.g. "2m ago"). */
  age: string
  /** Priority level controls the colored dot. */
  priority?: 'urgent' | 'high' | 'normal' | 'low'
}

interface QueueItemRowProps {
  item: QueueItem
  /** Show selection checkbox column. */
  selectable?: boolean
  selected?: boolean
  onToggleSelect?: (id: string) => void
  /** Highlight as the keyboard-cursor row (J/K navigation). */
  active?: boolean
}

const PRIORITY_DOT: Record<NonNullable<QueueItem['priority']>, string> = {
  get urgent() {
    return getClassMap().bgColor('red-500')
  },
  get high() {
    return getClassMap().bgColor('amber-500')
  },
  get normal() {
    return getClassMap().bgColor('sky-500')
  },
  get low() {
    return getClassMap().cn(
      getClassMap().bgColor('border-secondary'),
      getClassMap().borderWidth(),
      getClassMap().borderColor('outline-variant'),
    )
  },
}

/**
 * One row in the moderation queue table — colored priority dot,
 * 2-line content preview, source, verdict pill, AI confidence meter,
 * relative timestamp.
 */
export function QueueItemRow({
  item,
  selectable,
  selected,
  onToggleSelect,
  active,
}: QueueItemRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const dot = PRIORITY_DOT[item.priority ?? 'normal']
  const rowRef = useRef<HTMLTableRowElement>(null)

  // Keep the keyboard-cursor row in view while navigating with J/K.
  useEffect(() => {
    if (active) rowRef.current?.scrollIntoView({ block: 'nearest' })
  }, [active])

  return (
    <tr
      ref={rowRef}
      data-mol-id={`queue-row-${item.id}`}
      data-active={active || undefined}
      className={cm.cn(
        cm.h({ px: 56 }),
        cm.when({ on: 'hover' }).bgColor('surface-container-low', 50),
        cm.transition('colors'),
        'group',
        active ? cm.bgColor('primary', 10) : '',
      )}
    >
      {selectable && (
        <td
          className={cm.cn(
            cm.sp('px', 4),
            cm.textAlign('center'),
            cm.verticalAlign('middle'),
            cm.w(10),
          )}
        >
          <input
            type="checkbox"
            aria-label={t(
              'queue.selectItem',
              { id: item.id },
              { defaultValue: `Select item ${item.id}` },
            )}
            checked={!!selected}
            onChange={() => onToggleSelect?.(item.id)}
            className={cm.cn(
              cm.w(4),
              cm.h(4),
              cm.cornerRadius('default'),
              cm.textColor('primary'),
              cm.when({ on: 'focus' }).ringColor('primary'),
            )}
          />
        </td>
      )}
      <td
        className={cm.cn(
          cm.sp('px', 4),
          cm.textAlign('center'),
          cm.verticalAlign('middle'),
          cm.w(12),
        )}
      >
        <span
          aria-label={t(
            'queue.priorityLabel',
            { priority: item.priority ?? 'normal' },
            { defaultValue: `Priority ${item.priority ?? 'normal'}` },
          )}
          className={cm.cn(
            cm.display('inline-block'),
            cm.w(2),
            cm.h(2),
            cm.cornerRadius('full'),
            dot,
          )}
        />
      </td>
      <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 2), cm.verticalAlign('middle'))}>
        <Link
          to={`/queue/${item.id}`}
          className={cm.cn(
            cm.lineClamp(2),
            cm.textSize('xs'),
            cm.lineHeight('snug'),
            cm.textColor('on-surface'),
            cm.fontWeight('medium'),
            cm.when({ on: 'hover' }).textColor('primary'),
            cm.transition('colors'),
          )}
        >
          {item.preview}
        </Link>
      </td>
      <td
        className={cm.cn(
          cm.sp('px', 4),
          cm.textSize('xs'),
          cm.textColor('on-surface-variant'),
          cm.verticalAlign('middle'),
          cm.whiteSpace('nowrap'),
        )}
      >
        {item.source}
      </td>
      <td className={cm.cn(cm.sp('px', 4), cm.verticalAlign('middle'))}>
        <VerdictBadge verdict={item.verdict} />
      </td>
      <td className={cm.cn(cm.sp('px', 4), cm.verticalAlign('middle'), cm.w(32))}>
        <ConfidenceMeter value={item.confidence} variant="compact" />
      </td>
      <td
        className={cm.cn(
          cm.sp('px', 4),
          cm.textAlign('right'),
          cm.textSize('xs'),
          cm.textColor('on-surface-variant'),
          cm.whiteSpace('nowrap'),
          cm.verticalAlign('middle'),
        )}
      >
        {item.age}
      </td>
    </tr>
  )
}
