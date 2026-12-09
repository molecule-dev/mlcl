// Pattern source: bespoke per Neuron DESIGN.md "Execution Log Entry".
// Terminal-styled scrolling panel with timestamp, level chip, and on-surface message.
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type LogLevel = 'INFO' | 'WARN' | 'ERROR' | 'SUCCESS'

export interface LogEntry {
  timestamp: string
  level: LogLevel
  message: string
}

interface ExecutionLogPanelProps {
  entries: LogEntry[]
  live?: boolean
  title?: string
}

const LEVEL_COLOR: Record<LogLevel, string> = {
  get INFO() {
    return getClassMap().textColor('secondary')
  },
  get WARN() {
    return getClassMap().textColor('primary')
  },
  get ERROR() {
    return getClassMap().textColor('error')
  },
  get SUCCESS() {
    return getClassMap().textColor('success')
  },
}

export function ExecutionLogPanel({ entries, live = false, title }: ExecutionLogPanelProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const heading = title ?? t('executionLog.title', {}, { defaultValue: 'Live Execution Log' })

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.bgColor('background'),
        cm.cornerRadius('default'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 15),
        cm.overflow('hidden'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 4),
          cm.sp('py', 2),
          cm.bgColor('surface-container-highest'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('surface', undefined, 5),
        )}
      >
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontFamily('mono'),
            cm.textColor('tertiary'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wider'),
          )}
        >
          {heading}
        </span>
        {live && (
          <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
            <span
              className={cm.cn(
                cm.w(2),
                cm.h(2),
                cm.roundedFull,
                cm.bgColor('secondary'),
                cm.animation('pulse'),
              )}
            />
          </div>
        )}
      </div>
      <div
        className={cm.cn(
          cm.sp('p', 4),
          cm.textSize('xs'),
          cm.fontFamily('mono'),
          cm.spaceBetween(1, 'vertical'),
          cm.overflow('auto', 'y'),
          cm.maxH({ px: 260 }),
        )}
      >
        {entries.map((entry, idx) => (
          <div
            key={`${entry.timestamp}-${idx}`}
            className={cm.cn(
              cm.flex({}),
              cm.sp('px', 2),
              idx % 2 === 0
                ? cm.cn(
                    cm.when({ on: 'hover' }).bgColor('surface', 5),
                    cm.sp('py', 0.5),
                    cm.cornerRadius('default'),
                    cm.transition('colors'),
                  )
                : cm.cn(
                    cm.bgColor('surface-container-lowest'),
                    cm.sp('py', 0.5),
                    cm.cornerRadius('default'),
                  ),
            )}
          >
            <span
              className={cm.cn(
                cm.shrink0,
                cm.w({ px: 80 }),
                cm.textColor('tertiary'),
                cm.tabularNumbers,
              )}
            >
              {entry.timestamp}
            </span>
            <span className={cm.cn(cm.sp('mr', 2), LEVEL_COLOR[entry.level])}>[{entry.level}]</span>
            <span className={cm.textColor('on-surface')}>{entry.message}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export default ExecutionLogPanel
