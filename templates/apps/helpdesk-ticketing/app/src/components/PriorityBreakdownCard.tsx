import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface PriPoint {
  priority: string
  count: number
}
const PRI_STYLES: Record<string, { label: string; bar: string; track: string }> = {
  urgent: {
    get label() {
      return getClassMap().textColor('error')
    },
    get bar() {
      return getClassMap().bgColor('error')
    },
    get track() {
      return getClassMap().bgColor('error-container', 20)
    },
  },
  critical: {
    get label() {
      return getClassMap().textColor('error')
    },
    get bar() {
      return getClassMap().bgColor('error')
    },
    get track() {
      return getClassMap().bgColor('error-container', 20)
    },
  },
  high: {
    get label() {
      return getClassMap().textColor('tertiary')
    },
    get bar() {
      return getClassMap().bgColor('tertiary-container')
    },
    get track() {
      return getClassMap().bgColor('tertiary-fixed', 20)
    },
  },
  medium: {
    get label() {
      return getClassMap().textColor('primary')
    },
    get bar() {
      return getClassMap().bgColor('primary')
    },
    get track() {
      return getClassMap().bgColor('primary-container', 20)
    },
  },
  low: {
    get label() {
      return getClassMap().textColor('secondary')
    },
    get bar() {
      return getClassMap().bgColor('secondary')
    },
    get track() {
      return getClassMap().bgColor('secondary-fixed', 20)
    },
  },
}
const DEFAULT_PRIORITIES: PriPoint[] = [
  { priority: 'critical', count: 8 },
  { priority: 'high', count: 24 },
  { priority: 'medium', count: 36 },
  { priority: 'low', count: 19 },
]
function PriorityBreakdownCard({
  priorityData = [],
  loading = false,
}: {
  priorityData?: PriPoint[]
  loading?: boolean
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.sp('p', 8),
        cm.stack(6),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 10),
        cm.shadow('sm'),
      )}
    >
      <div className={cm.cn(cm.stack(2), cm.sp('mb', 8))}>
        <h3
          className={cm.cn(
            cm.textSize('xl'),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('priorityBreakdownCard.title', {}, { defaultValue: 'By Priority' })}
        </h3>
        <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
          {t(
            'priorityBreakdownCard.subtitle',
            {},
            { defaultValue: 'Urgency distribution of active load' },
          )}
        </p>
      </div>
      {(() => {
        if (loading)
          return (
            <div
              className={cm.cn(
                cm.stack(6),
                cm.flex({ align: 'center', justify: 'center' }),
                cm.flex1,
              )}
            >
              <span
                className={cm.cn(
                  cm.fontWeight('medium'),
                  cm.textSize({ px: 10 }),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
              </span>
            </div>
          )
        const rows = priorityData.length > 0 ? priorityData : DEFAULT_PRIORITIES
        const maxCount = Math.max(...rows.map((p) => p.count), 1)
        return (
          <div className={cm.cn(cm.stack(6), cm.flex1)}>
            {rows.map((item) => {
              const key = item.priority.toLowerCase()
              const st = PRI_STYLES[key] || PRI_STYLES.low
              return (
                <div key={key} className={cm.stack(2)}>
                  <div
                    className={cm.cn(
                      cm.flex({ justify: 'between', align: 'center' }),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        st.label,
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                      )}
                    >
                      {t(
                        `priorityBreakdownCard.priority.${key}`,
                        {},
                        {
                          defaultValue:
                            { critical: 'Critical', high: 'High', medium: 'Medium', low: 'Low' }[
                              key
                            ] || key.charAt(0).toUpperCase() + key.slice(1),
                        },
                      )}
                    </span>
                    <span className={cm.cn(cm.textColor('on-surface'))}>
                      {String(item.count).padStart(2, '0')}
                    </span>
                  </div>
                  <div className={cm.cn(cm.h(2), cm.roundedFull, st.track, cm.overflow('hidden'))}>
                    <div
                      className={cm.cn(cm.h('full'), cm.roundedFull, st.bar)}
                      style={{ width: `${Math.round((item.count / maxCount) * 100)}%` }}
                    ></div>
                  </div>
                </div>
              )
            })}
          </div>
        )
      })()}
    </div>
  )
}
export default PriorityBreakdownCard
export { PriorityBreakdownCard }
