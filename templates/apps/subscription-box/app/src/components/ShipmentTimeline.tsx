import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Vertical timeline of shipment events. Left-aligned status dots
 * connected by a dashed/solid spine; completed steps render an emerald
 * dot with a checkmark, in-flight steps render the brand-orange dot,
 * upcoming steps render an outlined dot.
 *
 * Translated from project-management/EventItem + crm/ActivitiesTimelineFeed
 * (avatar-replaced-by-status-dot pattern, §3.2) and DESIGN.md Shipment
 * Tracker spec (4-state dot palette, dashed connecting lines, dated step
 * captions).
 */
export type ShipmentStepStatus = 'completed' | 'current' | 'upcoming'

export interface ShipmentStep {
  id: string
  title: string
  description: string
  date: string
  status: ShipmentStepStatus
  carrier?: string
  trackingNumber?: string
}

const dotStyles: Record<ShipmentStepStatus, string> = {
  get completed() {
    return getClassMap().cn(
      getClassMap().bgColor('success'),
      getClassMap().borderColor('success'),
      getClassMap().textColor('on-success'),
    )
  },
  get current() {
    return getClassMap().cn(
      getClassMap().bgColor('primary'),
      getClassMap().borderColor('primary'),
      getClassMap().textColor('on-primary'),
      getClassMap().animation('pulse'),
    )
  },
  get upcoming() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container-lowest'),
      getClassMap().borderColor('outline-variant'),
      getClassMap().textColor('outline-variant'),
    )
  },
}

const stepIcons: Record<ShipmentStepStatus, string> = {
  completed: 'check',
  current: 'local_shipping',
  upcoming: 'pending',
}

export function ShipmentTimeline({ steps }: { steps: ShipmentStep[] }) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <ol className={cm.cn(cm.flex({ direction: 'col' }), cm.position('relative'))}>
      {steps.map((step, idx) => {
        const isLast = idx === steps.length - 1
        const lineClass =
          step.status === 'completed' || step.status === 'current'
            ? cm.bgColor('success', 40)
            : cm.cn(cm.bgColor('outline-variant', 40), cm.appStyle('timeline-dashed-rail'))
        return (
          <li
            key={step.id}
            className={cm.cn(
              cm.position('relative'),
              cm.sp('pl', 12),
              cm.sp('pb', 8),
              cm.when({ last: true }).sp('pb', 0),
            )}
          >
            {!isLast && (
              <span
                aria-hidden="true"
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('left', { px: 14 }),
                  cm.offset('top', 8),
                  cm.offset('bottom', 0),
                  cm.w(0.5),
                  lineClass,
                )}
              />
            )}
            <span
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.position('absolute'),
                cm.offset('left', 0),
                cm.offset('top', 0),
                cm.w(8),
                cm.h(8),
                cm.cornerRadius('full'),
                cm.borderWidth(2),
                cm.shadow('sm'),
                dotStyles[step.status],
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                {stepIcons[step.status]}
              </span>
            </span>
            <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
              <div className={cm.cn(cm.flex({ align: 'center', wrap: 'wrap', gap: 'sm' }))}>
                <h3
                  className={cm.cn(
                    cm.textSize('base'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('tight'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {step.title}
                </h3>
                <span
                  className={cm.cn(
                    cm.sp('px', 2),
                    cm.sp('py', 0),
                    cm.fontWeight('bold'),
                    cm.roundedFull,
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    step.status === 'completed'
                      ? cm.cn(cm.bgColor('success-light'), cm.textColor('success'))
                      : step.status === 'current'
                        ? cm.cn(cm.bgColor('primary-fixed', 30), cm.textColor('primary'))
                        : cm.cn(
                            cm.bgColor('surface-container-low'),
                            cm.textColor('on-surface-variant'),
                          ),
                  )}
                >
                  {t(
                    `shipmentTimeline.status.${step.status}`,
                    {},
                    {
                      defaultValue:
                        step.status === 'completed'
                          ? 'Done'
                          : step.status === 'current'
                            ? 'In transit'
                            : 'Upcoming',
                    },
                  )}
                </span>
              </div>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.maxW('xl'),
                )}
              >
                {step.description}
              </p>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', wrap: 'wrap', gap: 'md' }),
                  cm.sp('mt', 1),
                )}
              >
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
                    calendar_month
                  </span>
                  {step.date}
                </span>
                {step.carrier && (
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
                      local_shipping
                    </span>
                    {step.carrier}
                  </span>
                )}
                {step.trackingNumber && (
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontFamily('mono'),
                      cm.fontWeight('bold'),
                      cm.textColor('primary'),
                    )}
                  >
                    {step.trackingNumber}
                  </span>
                )}
              </div>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

export default ShipmentTimeline
