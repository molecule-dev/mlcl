import { useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import TicketsTableHeader from './TicketsTableHeader.js'

interface Ticket {
  id: string
  subject: string
  status: string
  priority: string
  category?: string | null
  created_at: string
  updated_at?: string
  requester_name?: string
  assignee_name?: string
  assignee_avatar?: string
  sla?: string
}

type TranslateFn = (
  key: string,
  values?: Record<string, string | number | boolean>,
  options?: { defaultValue?: string },
) => string

function timeAgo(dateStr: string, t: TranslateFn): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const m = Math.floor(diff / 60000)
  if (m < 1) return t('common.justNow', {}, { defaultValue: 'just now' })
  if (m < 60)
    return t('common.timeAgo.minutes', { minutes: m }, { defaultValue: '{{minutes}}m ago' })
  const h = Math.floor(m / 60)
  if (h < 24) return t('common.timeAgo.hours', { hours: h }, { defaultValue: '{{hours}}h ago' })
  return t('common.timeAgo.days', { days: Math.floor(h / 24) }, { defaultValue: '{{days}}d ago' })
}

const PRIORITY_DOT: Record<string, string> = {
  get urgent() {
    return getClassMap().cn(
      getClassMap().w(2.5),
      getClassMap().h(2.5),
      getClassMap().cornerRadius('full'),
      getClassMap().bgColor('error'),
      getClassMap().display('inline-block'),
      getClassMap().ring(4),
      getClassMap().ringColor('error-container', 30),
    )
  },
  get high() {
    return getClassMap().cn(
      getClassMap().w(2.5),
      getClassMap().h(2.5),
      getClassMap().cornerRadius('full'),
      getClassMap().bgColor('error'),
      getClassMap().display('inline-block'),
    )
  },
  get medium() {
    return getClassMap().cn(
      getClassMap().w(2.5),
      getClassMap().h(2.5),
      getClassMap().cornerRadius('full'),
      getClassMap().bgColor('primary'),
      getClassMap().display('inline-block'),
    )
  },
  get low() {
    return getClassMap().cn(
      getClassMap().w(2.5),
      getClassMap().h(2.5),
      getClassMap().cornerRadius('full'),
      getClassMap().bgColor('outline-variant'),
      getClassMap().display('inline-block'),
    )
  },
}

const STATUS_BADGE: Record<string, string> = {
  get open() {
    return getClassMap().cn(
      getClassMap().sp('px', 2.5),
      getClassMap().sp('py', 1),
      getClassMap().cornerRadius('full'),
      getClassMap().textSize({ px: 10 }),
      getClassMap().fontWeight('bold'),
      getClassMap().textTransform('uppercase'),
      getClassMap().bgColor('primary-fixed'),
      getClassMap().textColor('on-primary-fixed'),
    )
  },
  get pending() {
    return getClassMap().cn(
      getClassMap().sp('px', 2.5),
      getClassMap().sp('py', 1),
      getClassMap().cornerRadius('full'),
      getClassMap().textSize({ px: 10 }),
      getClassMap().fontWeight('bold'),
      getClassMap().textTransform('uppercase'),
      getClassMap().bgColor('surface-container-highest'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
  get on_hold() {
    return getClassMap().cn(
      getClassMap().sp('px', 2.5),
      getClassMap().sp('py', 1),
      getClassMap().cornerRadius('full'),
      getClassMap().textSize({ px: 10 }),
      getClassMap().fontWeight('bold'),
      getClassMap().textTransform('uppercase'),
      getClassMap().bgColor('primary-fixed', 25),
      getClassMap().textColor('primary'),
    )
  },
  get resolved() {
    return getClassMap().cn(
      getClassMap().sp('px', 2.5),
      getClassMap().sp('py', 1),
      getClassMap().cornerRadius('full'),
      getClassMap().textSize({ px: 10 }),
      getClassMap().fontWeight('bold'),
      getClassMap().textTransform('uppercase'),
      getClassMap().bgColor('tertiary-container'),
      getClassMap().textColor('on-tertiary-container'),
    )
  },
  get closed() {
    return getClassMap().cn(
      getClassMap().sp('px', 2.5),
      getClassMap().sp('py', 1),
      getClassMap().cornerRadius('full'),
      getClassMap().textSize({ px: 10 }),
      getClassMap().fontWeight('bold'),
      getClassMap().textTransform('uppercase'),
      getClassMap().bgColor('surface-container-highest'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
}

interface TicketsTableProps {
  tickets: Ticket[]
  loading: boolean
  onRowClick?: (ticket: Ticket) => void
}

function TicketsTable({ tickets, loading, onRowClick }: TicketsTableProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  return (
    <div
      className={cm.cn(
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.shadow('sm'),
        cm.overflow('hidden'),
      )}
      data-mol-id="ticket-table"
    >
      {/* 8 columns cannot fit 390px — scroll horizontally instead of overflowing. */}
      <div className={cm.cn(cm.overflow('auto', 'x'))}>
        <table
          className={cm.cn(
            cm.w('full'),
            cm.textAlign('left'),
            cm.tableBorders('collapse'),
            cm.minW({ px: 720 }),
          )}
        >
          <TicketsTableHeader />
          <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('surface-container-low'))}>
            {loading
              ? Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} aria-hidden="true">
                    <td colSpan={8} className={cm.cn(cm.sp('px', 6), cm.sp('py', 5))}>
                      <div
                        className={cm.cn(
                          cm.h(4),
                          cm.cornerRadius('default'),
                          cm.bgColor('surface-container-high'),
                          cm.animation('pulse'),
                        )}
                      />
                    </td>
                  </tr>
                ))
              : tickets.map((ticket) => (
                  <tr
                    key={ticket.id}
                    className={cm.cn(
                      cm.cursorPointer,
                      cm.when({ on: 'hover' }).bgColor('primary-fixed', 20),
                      cm.transition('colors'),
                      'group',
                    )}
                    onClick={() => onRowClick?.(ticket)}
                  >
                    <td className={cm.cn(cm.sp('px', 6), cm.sp('py', 5))}>
                      <input
                        className={cm.cn(cm.cornerRadius('default'), cm.textPrimary)}
                        type="checkbox"
                        aria-label={t(
                          'ticketsTable.selectRow',
                          { id: ticket.id },
                          { defaultValue: 'Select ticket {{id}}' },
                        )}
                        checked={selectedIds.has(ticket.id)}
                        onChange={(e) => {
                          e.stopPropagation()
                          setSelectedIds((prev) => {
                            const next = new Set(prev)
                            if (e.target.checked) {
                              next.add(ticket.id)
                            } else {
                              next.delete(ticket.id)
                            }
                            return next
                          })
                        }}
                        onClick={(e) => e.stopPropagation()}
                      />
                    </td>
                    <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 5))}>
                      <span
                        className={
                          PRIORITY_DOT[ticket.priority] ??
                          cm.cn(
                            cm.w(2.5),
                            cm.h(2.5),
                            cm.cornerRadius('full'),
                            cm.bgColor('outline-variant'),
                            cm.display('inline-block'),
                          )
                        }
                      />
                    </td>
                    <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 5))}>
                      <div className={cm.flex({ direction: 'col' })}>
                        <span
                          className={cm.cn(
                            cm.textSize('sm'),
                            cm.fontWeight('bold'),
                            cm.textColor('on-surface'),
                            cm.lineHeight('tight'),
                            cm.when({ group: 'hover' }).textColor('primary'),
                            cm.transition('colors'),
                          )}
                        >
                          {ticket.subject}
                        </span>
                        <span
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.sp('mt', 1),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {t(
                            'ticketsTable.ticketMeta',
                            { id: ticket.id, category: ticket.category ?? '' },
                            { defaultValue: '#{{id}} • {{category}}' },
                          )}
                        </span>
                      </div>
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 5),
                        cm.textSize('sm'),
                        cm.fontWeight('medium'),
                      )}
                    >
                      {ticket.requester_name ?? t('common.notAvailable', {}, { defaultValue: '—' })}
                    </td>
                    <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 5))}>
                      <span className={STATUS_BADGE[ticket.status] ?? STATUS_BADGE.open}>
                        {ticket.status === 'on_hold'
                          ? t('common.statusOnHold', {}, { defaultValue: 'On hold' })
                          : ticket.status}
                      </span>
                    </td>
                    <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 5))}>
                      {ticket.assignee_name ? (
                        <div className={cm.flex({ align: 'center', gap: 2 })}>
                          {ticket.assignee_avatar ? (
                            <img
                              alt={t(
                                'ticketsTable.assigneeAvatarAlt',
                                {},
                                { defaultValue: 'Avatar' },
                              )}
                              className={cm.cn(
                                cm.w(6),
                                cm.h(6),
                                cm.roundedFull,
                                cm.objectFit('cover'),
                              )}
                              src={ticket.assignee_avatar}
                            />
                          ) : (
                            <div
                              className={cm.cn(
                                cm.w(6),
                                cm.h(6),
                                cm.roundedFull,
                                cm.flex({ align: 'center', justify: 'center' }),
                                cm.textSize('xs'),
                                cm.fontWeight('bold'),
                                cm.bgColor('primary'),
                                cm.textColor('on-primary'),
                              )}
                            >
                              {ticket.assignee_name.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <span className={cm.cn(cm.textSize('xs'), cm.fontWeight('medium'))}>
                            {ticket.assignee_name}
                          </span>
                        </div>
                      ) : (
                        <span
                          className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                        >
                          {t('common.notAvailable', {}, { defaultValue: '—' })}
                        </span>
                      )}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 5),
                        cm.textSize('xs'),
                        cm.textRight,
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {timeAgo(ticket.updated_at || ticket.created_at, t)}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 5),
                        cm.textRight,
                        cm.fontWeight('bold'),
                        cm.textSize('xs'),
                      )}
                    >
                      {ticket.sla === 'expired' ? (
                        <span className={cm.cn(cm.textColor('error'))}>
                          {t('ticketsTable.sla.expired', {}, { defaultValue: 'EXPIRED' })}
                        </span>
                      ) : ticket.sla === 'on_track' ? (
                        <span className={cm.cn(cm.textColor('success'))}>
                          {t('ticketsTable.sla.onTime', {}, { defaultValue: 'On time' })}
                        </span>
                      ) : (
                        <span className={cm.cn(cm.textColor('on-surface'))}>
                          {ticket.sla ?? t('common.notAvailable', {}, { defaultValue: '—' })}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
            {!loading && !tickets.length && (
              <tr>
                <td
                  colSpan={8}
                  className={cm.cn(cm.sp('px', 6), cm.sp('py', 12), cm.textAlign('center'))}
                >
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t(
                      'ticketsTable.emptyTitle',
                      {},
                      { defaultValue: 'No tickets match these filters' },
                    )}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.sp('mt', 1),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(
                      'ticketsTable.emptyBody',
                      {},
                      { defaultValue: 'Try clearing a filter, or create a new ticket.' },
                    )}
                  </p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default TicketsTable
export { TicketsTable }
