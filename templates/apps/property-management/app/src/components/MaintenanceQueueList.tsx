import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Editorial list of recent open work-order tickets — left status
 * accent, priority pill, monospace unit number, hover lift. The
 * Hearthstone equivalent of a transaction-feed component.
 *
 * Translated from personal-finance/AccountRecentTransactions.tsx
 * and crm/ActivityFeed-style rows; priority palette from DESIGN.md
 * (high → error, medium → accent, low → secondary).
 */
export interface MaintenanceTicket {
  id: string
  title: string
  unit_number: string
  property_name: string
  priority: 'high' | 'medium' | 'low'
  status: 'open' | 'in_progress' | 'completed'
  submitted_at: string
}

const PRIORITY_STYLES: Record<
  MaintenanceTicket['priority'],
  { accent: string; pill: string; icon: string }
> = {
  high: {
    accent: 'var(--color-red-500)',
    get pill() {
      return getClassMap().cn(
        getClassMap().bgColor('error-light'),
        getClassMap().textColor('error'),
      )
    },
    icon: 'priority_high',
  },
  medium: {
    accent: 'var(--color-amber-500)',
    get pill() {
      return getClassMap().cn(
        getClassMap().bgColor('warning-light'),
        getClassMap().textColor('warning'),
      )
    },
    icon: 'flag',
  },
  low: {
    accent: 'var(--color-slate-400)',
    get pill() {
      return getClassMap().cn(
        getClassMap().bgColor('surface-secondary'),
        getClassMap().textColor('foreground'),
      )
    },
    icon: 'low_priority',
  },
}

const STATUS_STYLES: Record<MaintenanceTicket['status'], { label: string; pill: string }> = {
  open: {
    label: 'Open',
    get pill() {
      return getClassMap().cn(
        getClassMap().bgColor('warning-container'),
        getClassMap().textColor('on-warning-container'),
      )
    },
  },
  in_progress: {
    label: 'In Progress',
    get pill() {
      return getClassMap().cn(
        getClassMap().bgColor('info-container'),
        getClassMap().textColor('on-info-container'),
      )
    },
  },
  completed: {
    label: 'Completed',
    get pill() {
      return getClassMap().cn(
        getClassMap().bgColor('success-light'),
        getClassMap().textColor('success'),
      )
    },
  },
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export function MaintenanceQueueList({
  tickets,
  viewAllHref = '/maintenance',
  emptyHint,
}: {
  tickets: ReadonlyArray<MaintenanceTicket>
  viewAllHref?: string
  emptyHint?: string
}) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <section
      className={cm.cn(
        cm.sp('p', 8),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius({ rem: 2 }),
      )}
      data-mol-id="maintenance-queue-list"
    >
      <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 6))}>
        <div>
          <h3
            className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.textColor('on-surface'))}
          >
            {t('maintenanceQueueList.title', {}, { defaultValue: 'Maintenance Queue' })}
          </h3>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'maintenanceQueueList.subtitle',
              { count: tickets.length },
              { defaultValue: '{{count}} open work orders, ordered by priority' },
            )}
          </p>
        </div>
        <Link
          to={viewAllHref}
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          {t('common.viewAllArrow', {}, { defaultValue: 'View all →' })}
        </Link>
      </div>

      {tickets.length === 0 ? (
        <p
          className={cm.cn(
            cm.sp('py', 12),
            cm.textCenter,
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {emptyHint ??
            t('maintenanceQueueList.empty', {}, { defaultValue: 'No open maintenance requests.' })}
        </p>
      ) : (
        <ul className={cm.stack(3)}>
          {tickets.map((ticket) => {
            const p = PRIORITY_STYLES[ticket.priority]
            const s = STATUS_STYLES[ticket.status]
            return (
              <li key={ticket.id}>
                <Link
                  to={`/maintenance/${ticket.id}`}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
                    cm.sp('p', 4),
                    cm.accentCard({ tone: 'custom' }),
                    cm.bgColor('surface-container-low'),
                    cm.cornerRadius('xl'),
                    cm.when({ on: 'hover' }).translateY(-0.5),
                    cm.when({ on: 'hover' }).shadow('md'),
                    cm.transition('all'),
                  )}
                  style={{ ['--mol-accent' as string]: p.accent }}
                >
                  <div
                    className={cm.cn(cm.flex({ align: 'start', gap: 'md' }), cm.flex1, cm.minW(0))}
                  >
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.w(10),
                        cm.h(10),
                        cm.cornerRadius('lg'),
                        cm.flexShrink(0),
                        p.pill,
                      )}
                      aria-hidden="true"
                    >
                      <span className="material-symbols-outlined">{p.icon}</span>
                    </span>
                    <div className={cm.cn(cm.minW(0), cm.flex1)}>
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('bold'),
                          cm.textColor('on-surface'),
                          cm.lineClamp(1),
                        )}
                      >
                        {ticket.title}
                      </p>
                      <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                        {t(
                          'maintenanceQueueList.meta',
                          {
                            property: ticket.property_name,
                            unit: ticket.unit_number,
                            date: fmtDate(ticket.submitted_at),
                          },
                          { defaultValue: '{{property}} · Unit {{unit}} · {{date}}' },
                        )}
                      </p>
                    </div>
                  </div>
                  <span
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.roundedFull,
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.flexShrink(0),
                      s.pill,
                    )}
                  >
                    {t(
                      `maintenanceQueueList.status.${ticket.status}`,
                      {},
                      { defaultValue: s.label },
                    )}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

export default MaintenanceQueueList
