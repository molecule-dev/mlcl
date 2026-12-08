import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

type Status = 'planned' | 'booked' | 'delayed' | 'rebooked' | 'cancelled'

/** Colour-coded status of a booking or trip. */
export function BookingStatusPill({
  status,
  delayMinutes,
}: {
  status: Status
  delayMinutes?: number
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const label: Record<Status, string> = {
    planned: t('status.planned', {}, { defaultValue: 'Planned' }),
    booked: t('status.booked', {}, { defaultValue: 'Booked' }),
    delayed: t(
      'status.delayed',
      { minutes: delayMinutes ?? 0 },
      { defaultValue: 'Delayed {{minutes}} min' },
    ),
    rebooked: t('status.rebooked', {}, { defaultValue: 'Rebooked' }),
    cancelled: t('status.cancelled', {}, { defaultValue: 'Cancelled' }),
  }
  const tone: Record<Status, string> = {
    planned: cm.cn(
      cm.bgColor('surface-secondary'),
      cm.textColor('foreground'),
      cm.borderColor('border'),
    ),
    booked: cm.cn(
      cm.bgColor('success', 15),
      cm.textColor('success'),
      cm.borderColor('success', undefined, 30),
    ),
    delayed: cm.cn(
      cm.bgColor('warning', 15),
      cm.textColor('warning'),
      cm.borderColor('warning', undefined, 30),
    ),
    rebooked: cm.cn(
      cm.bgColor('primary', 15),
      cm.textColor('primary'),
      cm.borderColor('primary', undefined, 30),
    ),
    cancelled: cm.cn(
      cm.bgColor('error', 15),
      cm.textColor('error'),
      cm.borderColor('error', undefined, 30),
    ),
  }
  return (
    <span
      data-mol-id={`status-${status}`}
      className={cm.cn(
        cm.roundedFull,
        cm.textSize('xs'),
        cm.fontWeight('bold'),
        cm.sp('px', 3),
        cm.sp('py', 1),
        cm.textTransform('uppercase'),
        cm.letterSpacing('widest'),
        cm.borderWidth(),
        tone[status],
      )}
    >
      {label[status]}
    </span>
  )
}
