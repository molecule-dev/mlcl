import { Link } from 'react-router'

import { useGet, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import FinanceShell from '../components/FinanceShell.js'

interface NotificationItem {
  id: string
  type:
    | 'budget_exceeded'
    | 'budget_at_risk'
    | 'goal_milestone'
    | 'low_account_balance'
    | 'large_transaction'
  title: string
  body: string
  severity: 'info' | 'warning' | 'critical' | 'success'
  link: string
  ts: string
}

const severityIcon = (s: NotificationItem['severity']): string => {
  if (s === 'critical') return 'priority_high'
  if (s === 'warning') return 'warning'
  if (s === 'success') return 'celebration'
  return 'info'
}

const severityToneClass = (s: NotificationItem['severity']): string => {
  const cm = getClassMap()
  if (s === 'critical')
    return cm.cn(
      cm.bgColor('error-light'),
      cm.textColor('error'),
      cm.borderColor('error', undefined, 30),
    )
  if (s === 'warning')
    return cm.cn(
      cm.bgColor('warning-light'),
      cm.textColor('warning'),
      cm.borderColor('warning', undefined, 30),
    )
  if (s === 'success')
    return cm.cn(
      cm.bgColor('success-light'),
      cm.textColor('success'),
      cm.borderColor('success', undefined, 30),
    )
  return cm.cn(
    cm.bgColor('surface-secondary'),
    cm.textColor('foreground'),
    cm.borderColor('border'),
  )
}

const severityLabelKey = (s: NotificationItem['severity']): string => `notifications.severity.${s}`
const severityLabelDefault = (s: NotificationItem['severity']): string => {
  if (s === 'critical') return 'Critical'
  if (s === 'warning') return 'Warning'
  if (s === 'success') return 'Milestone'
  return 'Info'
}

export function Notifications() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { data, loading, error } = useGet<{ data: NotificationItem[]; count: number }>(
    '/notifications',
    { immediate: true },
  )

  const items: NotificationItem[] = data?.data ?? []

  return (
    <FinanceShell>
      <div className={cm.textColor('on-surface')}>
        <div
          data-mol-id="page-notifications"
          className={cm.cn(cm.mxAuto, cm.maxW('3xl'), cm.sp('px', 6), cm.sp('py', 8))}
        >
          <h1
            className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.sp('mb', 6))}
            data-mol-id="notifications-title"
          >
            {t('settings.notifications', {}, { defaultValue: 'Notifications' })}
          </h1>
          {loading && (
            <p className={cm.textMuted} data-mol-id="notifications-loading">
              {t('nav.loadingNotifications', {}, { defaultValue: 'Loading notifications…' })}
            </p>
          )}
          {error && (
            <p className={cm.formError} role="alert" data-mol-id="notifications-error">
              {t(
                'notifications.error',
                {},
                { defaultValue: 'Could not load notifications. Try again later.' },
              )}
            </p>
          )}
          {!loading && !error && items.length === 0 && (
            <p className={cm.textMuted} data-mol-id="notifications-empty">
              {t('notifications.empty', {}, { defaultValue: "You're all caught up." })}
            </p>
          )}
          {!loading && !error && items.length > 0 && (
            <ul
              className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}
              data-mol-id="notifications-list"
            >
              {items.map((n) => (
                <li
                  key={n.id}
                  data-mol-id={`notification-${n.id}`}
                  data-mol-type={n.type}
                  data-mol-severity={n.severity}
                  className={cm.cn(
                    cm.sp('p', 4),
                    cm.flex({ direction: 'row', gap: 'md', align: 'start' }),
                    cm.cn(cm.cornerRadius('xl'), cm.borderWidth()) +
                      ' ' +
                      severityToneClass(n.severity),
                  )}
                >
                  <span
                    className={cm.cn(cm.textSize('lg'), cm.iconGlyphFont, cm.flexShrink(0))}
                    aria-hidden
                  >
                    {severityIcon(n.severity)}
                  </span>
                  <div
                    className={cm.cn(
                      cm.flex({ direction: 'col', gap: 'xs' }),
                      cm.flexFactor(1),
                      cm.minW(0),
                    )}
                  >
                    <div className={cm.cn(cm.flex({ align: 'baseline', gap: 'sm' }))}>
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontWeight('semibold'),
                          cm.textTransform('uppercase'),
                        )}
                      >
                        {t(
                          severityLabelKey(n.severity),
                          {},
                          { defaultValue: severityLabelDefault(n.severity) },
                        )}
                      </span>
                      <time className={cm.cn(cm.textSize('xs'), cm.textMuted)} dateTime={n.ts}>
                        {new Date(n.ts).toLocaleDateString()}
                      </time>
                    </div>
                    <h2 className={cm.cn(cm.textSize('base'), cm.fontWeight('bold'))}>{n.title}</h2>
                    <p className={cm.cn(cm.textSize('sm'))}>{n.body}</p>
                    {n.link && (
                      <Link
                        to={n.link}
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontWeight('semibold'),
                          cm.textDecoration('underline'),
                          cm.underlineOffset(2),
                          cm.sp('mt', 1),
                        )}
                        data-mol-id={`notification-link-${n.id}`}
                      >
                        {t('notifications.viewDetails', {}, { defaultValue: 'View details →' })}
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </FinanceShell>
  )
}
export default Notifications
