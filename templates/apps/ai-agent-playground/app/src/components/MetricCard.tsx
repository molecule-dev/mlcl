// Pattern source: ai-chatbot-builder/components/BotAnalyticsKPICard.tsx
// Compact metric tile — uppercase mono label, bold tabular numeric value, optional live pulse.
import { getClassMap } from '@molecule/app-ui'

interface MetricCardProps {
  label: string
  value: string
  unit?: string
  live?: boolean
  liveLabel?: string
}

export function MetricCard({ label, value, unit, live, liveLabel }: MetricCardProps) {
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.sp('p', 4),
        cm.bgColor('surface-container-high'),
        cm.cornerRadius('default'),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 15),
      )}
    >
      {live && (
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 1 }),
            cm.position('absolute'),
            cm.offset('top', 4),
            cm.offset('right', 4),
          )}
        >
          <div
            className={cm.cn(
              cm.w(2),
              cm.h(2),
              cm.roundedFull,
              cm.bgColor('secondary'),
              cm.animation('pulse'),
            )}
          />
          <span
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize({ px: 10 }),
              cm.textColor('secondary'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            {liveLabel}
          </span>
        </div>
      )}
      <span
        className={cm.cn(
          cm.textSize('xs'),
          cm.sp('mb', 1),
          cm.textColor('tertiary'),
          cm.fontFamily('headline'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('wider'),
          cm.display('block'),
        )}
      >
        {label}
      </span>
      <div
        className={cm.cn(
          cm.textSize('2xl'),
          cm.fontWeight('bold'),
          cm.fontFamily('mono'),
          cm.tabularNumbers,
          cm.textColor('on-surface'),
        )}
      >
        {value}
        {unit && (
          <span className={cm.cn(cm.textSize('sm'), cm.sp('ml', 1), cm.textColor('tertiary'))}>
            {unit}
          </span>
        )}
      </div>
    </div>
  )
}

export default MetricCard
