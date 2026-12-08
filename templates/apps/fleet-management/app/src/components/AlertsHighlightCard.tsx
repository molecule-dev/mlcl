import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface Alert {
  id: string
  vehicle_id: string
  vehicle_plate: string
  driver?: string
  type: string
  message: string
  severity: 'low' | 'medium' | 'high'
  created_at: string
}

interface AlertsHighlightCardProps {
  alerts: Alert[]
}

const SEVERITY_PILL: Record<Alert['severity'], string> = {
  get low() {
    return getClassMap().cn(
      getClassMap().bgColor('info-container'),
      getClassMap().textColor('on-info-container'),
    )
  },
  get medium() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-container'),
      getClassMap().textColor('on-warning-container'),
    )
  },
  get high() {
    return getClassMap().cn(
      getClassMap().bgColor('error-container'),
      getClassMap().textColor('on-error-container'),
    )
  },
}

/**
 * Gradient highlight card translated from crm's "AI Insight" pattern.
 * Uses the alert/warning palette instead of CRM's purple/blue.
 * Lists the top alerts inline with severity pills + per-alert link.
 */
export function AlertsHighlightCard({ alerts }: AlertsHighlightCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const top = alerts.slice(0, 3)

  return (
    <div
      className={cm.cn(
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius('2xl'),
        cm.sp('p', 6),
        cm.textColor('white'),
        cm.shadow('xl'),
        cm.shadowColor('error', 10),
      )}
      style={{
        background: 'linear-gradient(135deg, var(--color-danger) 0%, #f97316 100%)',
      }}
    >
      <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
        <div className={cm.flex({ align: 'center', justify: 'between' })}>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.opacity(90),
            )}
          >
            {t('alertsHighlightCard.title', {}, { defaultValue: 'Active alerts' })}
          </p>
          <span
            className={cm.cn(
              cm.sp('px', 2),
              cm.sp('py', 0.5),
              cm.cornerRadius('full'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.bgColor('surface', 20),
              cm.backdropBlur('md'),
              cm.tabularNumbers,
            )}
          >
            {alerts.length}
          </span>
        </div>

        {top.length === 0 ? (
          <div className={cm.sp('mt', 4)}>
            <p className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
              {t(
                'alertsHighlightCard.allClear',
                {},
                { defaultValue: 'All clear · no active alerts' },
              )}
            </p>
          </div>
        ) : (
          <ul className={cm.cn(cm.sp('mt', 4), cm.spaceBetween(2, 'vertical'))}>
            {top.map((a) => (
              <li key={a.id}>
                <Link
                  to={`/vehicles/${a.vehicle_id}`}
                  className={cm.cn(
                    cm.display('block'),
                    cm.bgColor('surface', 15),
                    cm.backdropBlur('md'),
                    cm.cornerRadius('xl'),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.when({ on: 'hover' }).bgColor('surface', 25),
                    cm.transition('colors'),
                  )}
                >
                  <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
                    <span
                      className={cm.cn(
                        cm.textSize({ px: 10 }),
                        cm.fontFamily('mono'),
                        cm.opacity(80),
                      )}
                    >
                      {a.vehicle_plate}
                    </span>
                    <span
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.sp('py', 0.5),
                        cm.cornerRadius('full'),
                        cm.textSize({ px: 9 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        SEVERITY_PILL[a.severity],
                      )}
                    >
                      {t(`alerts.severity.${a.severity}`, {}, { defaultValue: a.severity })}
                    </span>
                  </div>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.sp('mt', 1),
                      cm.lineClamp(1),
                    )}
                  >
                    {a.message}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}

        <Link
          to="/alerts"
          className={cm.cn(
            cm.sp('mt', 5),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(1),
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.cornerRadius('full'),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.bgColor('surface', 20),
            cm.backdropBlur('md'),
            cm.when({ on: 'hover' }).bgColor('surface', 30),
            cm.transition('colors'),
          )}
        >
          {t('alertsHighlightCard.viewAll', {}, { defaultValue: 'View all alerts' })}
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
            arrow_forward
          </span>
        </Link>
      </div>

      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -12),
          cm.offset('bottom', -12),
          cm.w(48),
          cm.h(48),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 10),
          cm.blur('3xl'),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', 8),
          cm.offset('top', 8),
          cm.w(12),
          cm.h(12),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 15),
          cm.blur('xl'),
        )}
        aria-hidden="true"
      />
    </div>
  )
}
