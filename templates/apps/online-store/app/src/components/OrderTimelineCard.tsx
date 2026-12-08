import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface TimelineEvent {
  status: string
  label: string
  date: string
  completed: boolean
}

function OrderTimelineCard({ timeline }: { timeline: TimelineEvent[] }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.stack(6),
        cm.bgColor('surface'),
        cm.cornerRadius('xl'),
        cm.shadow('sm'),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }), cm.sp('mb', 2))}>
        <span className={cm.cn(cm.iconGlyphFont, cm.textColor('success'))}>history</span>
        <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
          {t('orderTimelineCard.heading', {}, { defaultValue: 'Order Timeline' })}
        </h2>
      </div>
      <div
        className={cm.cn(
          cm.stack(4),
          cm.position('relative'),
          cm.when({ part: 'before' }).position('absolute'),
          cm.when({ part: 'before' }).offset('left', 2),
          cm.when({ part: 'before' }).offset('top', 2),
          cm.when({ part: 'before' }).offset('bottom', 2),
          cm.when({ part: 'before' }).w({ px: 2 }),
          cm.when({ part: 'before' }).bgColor('border'),
        )}
      >
        {timeline.map((event, i) => (
          <div key={i} className={cm.cn(cm.sp('pl', 8), cm.position('relative'))}>
            <span
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('left', 0),
                cm.offset('top', 0),
                cm.w(4),
                cm.h(4),
                cm.cornerRadius('full'),
                event.completed
                  ? cm.cn(
                      cm.bgColor('primary'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                    )
                  : cm.bgColor('border'),
              )}
            >
              {event.completed && (
                <span
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.iconGlyphFont,
                    cm.textColor('white'),
                    cm.textSize({ px: 10 }),
                  )}
                >
                  check
                </span>
              )}
            </span>
            <div>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  event.completed ? '' : cm.textColor('foreground-secondary'),
                )}
              >
                {event.label}
              </p>
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('foreground-secondary'))}>
                {event.date}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default OrderTimelineCard
export { OrderTimelineCard }
