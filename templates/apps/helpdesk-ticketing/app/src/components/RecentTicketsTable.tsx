import { Link, useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface Ticket {
  id: string
  subject: string
  status: string
  priority: string
  category?: string | null
  requester?: string
  created_at: string
  updated_at?: string
}

const PRIORITY_BADGE: Record<
  string,
  { cls: string; style?: { backgroundColor: string; color: string } }
> = {
  critical: {
    get cls() {
      return getClassMap().cn(
        getClassMap().bgColor('error-container'),
        getClassMap().textColor('on-error-container'),
      )
    },
  },
  high: {
    get cls() {
      return getClassMap().cn(
        getClassMap().bgColor('tertiary-fixed'),
        getClassMap().textColor('on-tertiary-fixed-variant'),
      )
    },
  },
  medium: {
    cls: '',
    style: {
      backgroundColor: 'var(--color-priority-medium-bg)',
      color: 'var(--color-priority-medium-text)',
    },
  },
  low: {
    get cls() {
      return getClassMap().cn(
        getClassMap().bgColor('success-light'),
        getClassMap().textColor('success'),
      )
    },
  },
}
const STATUS_BADGE: Record<string, string> = {
  get open() {
    return getClassMap().cn(getClassMap().bgColor('primary'), getClassMap().textColor('on-primary'))
  },
  get pending() {
    return getClassMap().cn(
      getClassMap().bgColor('primary', 20),
      getClassMap().textColor('primary'),
    )
  },
  get on_hold() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container-high'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
  get resolved() {
    return getClassMap().cn(
      getClassMap().bgColor('secondary'),
      getClassMap().textColor('on-secondary'),
    )
  },
  get solved() {
    return getClassMap().cn(
      getClassMap().bgColor('secondary'),
      getClassMap().textColor('on-secondary'),
    )
  },
  get closed() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container-high'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
}

type TranslateFn = (
  key: string,
  values?: Record<string, string | number | boolean>,
  options?: { defaultValue?: string },
) => string

function formatTimeAgo(dateString: string, t: TranslateFn): string {
  const diffMs = Date.now() - new Date(dateString).getTime()
  const diffMins = Math.floor(diffMs / 60000)
  if (diffMins < 1) return t('recentTicketsTable.timeJustNow', {}, { defaultValue: 'Just now' })
  if (diffMins < 60)
    return t(
      'recentTicketsTable.timeMinutesAgo',
      { count: diffMins },
      { defaultValue: '{{count}}m ago' },
    )
  const diffHours = Math.floor(diffMins / 60)
  if (diffHours < 24)
    return t(
      'recentTicketsTable.timeHoursAgo',
      { count: diffHours },
      { defaultValue: '{{count}}h ago' },
    )
  return t(
    'recentTicketsTable.timeDaysAgo',
    { count: Math.floor(diffHours / 24) },
    { defaultValue: '{{count}}d ago' },
  )
}

function RecentTicketsTable({
  tickets = [],
  loading = false,
}: {
  tickets?: Ticket[]
  loading?: boolean
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  return (
    <section
      className={cm.cn(
        cm.stack(4),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.overflow('hidden'),
        cm.shadow('sm'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ justify: 'between', align: 'center' }),
          cm.sp('px', 8),
          cm.sp('pt', 8),
        )}
      >
        <h3 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.textColor('on-surface'))}>
          {t('recentTicketsTable.title', {}, { defaultValue: 'Recent Tickets' })}
        </h3>
        <Link
          to="/tickets"
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          {t('recentTicketsTable.viewAll', {}, { defaultValue: 'View All' })}
        </Link>
      </div>
      <div className={cm.cn(cm.overflow('auto', 'x'))}>
        <table className={cm.cn(cm.w('full'), cm.textAlign('left'), cm.tableBorders('collapse'))}>
          <thead>
            <tr
              className={cm.cn(
                cm.bgColor('surface-container-low'),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor('outline-variant', undefined, 10),
              )}
            >
              <th
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textColor('on-surface-variant'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                {t('recentTicketsTable.colTicketId', {}, { defaultValue: 'Ticket #' })}
              </th>
              <th
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 4),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textColor('on-surface-variant'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                {t('recentTicketsTable.colSubject', {}, { defaultValue: 'Subject' })}
              </th>
              <th
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 4),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textColor('on-surface-variant'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                {t('recentTicketsTable.colRequester', {}, { defaultValue: 'Requester' })}
              </th>
              <th
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 4),
                  cm.textCenter,
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textColor('on-surface-variant'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                {t('form.priority', {}, { defaultValue: 'Priority' })}
              </th>
              <th
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 4),
                  cm.textCenter,
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textColor('on-surface-variant'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                {t('nav.status', {}, { defaultValue: 'Status' })}
              </th>
              <th
                className={cm.cn(
                  cm.sp('px', 8),
                  cm.sp('py', 4),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textColor('on-surface-variant'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                {t('recentTicketsTable.colUpdated', {}, { defaultValue: 'Updated' })}
              </th>
            </tr>
          </thead>
          <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('surface-container'))}>
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} aria-hidden="true">
                  <td colSpan={6} className={cm.cn(cm.sp('px', 8), cm.sp('py', 5))}>
                    <div
                      className={cm.cn(
                        cm.h(4),
                        cm.bgColor('surface-container-low'),
                        cm.cornerRadius('default'),
                        cm.animation('pulse'),
                      )}
                    />
                  </td>
                </tr>
              ))
            ) : tickets.length > 0 ? (
              tickets.map((ticket) => {
                const p = ticket.priority?.toLowerCase() || 'medium'
                const s = ticket.status?.toLowerCase() || 'open'
                const pb = PRIORITY_BADGE[p] || {
                  cls: cm.cn(
                    cm.bgColor('surface-container-high'),
                    cm.textColor('on-surface-variant'),
                  ),
                }
                const sc =
                  STATUS_BADGE[s] ||
                  cm.cn(cm.bgColor('surface-container-high'), cm.textColor('on-surface-variant'))
                return (
                  <tr
                    key={ticket.id}
                    className={cm.cn(
                      cm.cursorPointer,
                      cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                      cm.transition('colors'),
                      'group',
                    )}
                    onClick={() => navigate(`/tickets/${ticket.id}`)}
                  >
                    <td
                      className={cm.cn(
                        cm.sp('px', 8),
                        cm.sp('py', 5),
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.textColor('foreground-tertiary'),
                      )}
                    >
                      {t(
                        'recentTicketsTable.ticketId',
                        { id: ticket.id },
                        { defaultValue: '#{{id}}' },
                      )}
                    </td>
                    <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 5))}>
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('bold'),
                          cm.textColor('on-surface'),
                          cm.lineClamp(1),
                        )}
                      >
                        {ticket.subject}
                      </p>
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 5),
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {ticket.requester || t('common.notAvailable', {}, { defaultValue: '—' })}
                    </td>
                    <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 5), cm.textCenter)}>
                      <span
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.sp('py', 1),
                          cm.roundedFull,
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('black'),
                          cm.textTransform('uppercase'),
                          pb.cls,
                        )}
                        style={pb.style}
                      >
                        {t(
                          `common.priority${p.charAt(0).toUpperCase() + p.slice(1)}`,
                          {},
                          { defaultValue: p.charAt(0).toUpperCase() + p.slice(1) },
                        )}
                      </span>
                    </td>
                    <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 5), cm.textCenter)}>
                      <span
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.sp('py', 1),
                          cm.roundedFull,
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('black'),
                          cm.textTransform('uppercase'),
                          sc,
                        )}
                      >
                        {s === 'on_hold'
                          ? t('common.statusOnHold', {}, { defaultValue: 'On hold' })
                          : t(
                              `common.status${s.charAt(0).toUpperCase() + s.slice(1)}`,
                              {},
                              { defaultValue: s.charAt(0).toUpperCase() + s.slice(1) },
                            )}
                      </span>
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 8),
                        cm.sp('py', 5),
                        cm.textSize('sm'),
                        cm.fontWeight('medium'),
                        cm.textColor('foreground-secondary'),
                      )}
                    >
                      {formatTimeAgo(ticket.updated_at || ticket.created_at, t)}
                    </td>
                  </tr>
                )
              })
            ) : (
              <tr>
                <td
                  colSpan={6}
                  className={cm.cn(
                    cm.sp('px', 8),
                    cm.sp('py', 10),
                    cm.textCenter,
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    'recentTicketsTable.empty',
                    {},
                    { defaultValue: 'No recent tickets to show.' },
                  )}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export default RecentTicketsTable
export { RecentTicketsTable }
