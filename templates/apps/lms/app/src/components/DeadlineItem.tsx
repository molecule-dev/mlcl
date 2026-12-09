import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type DeadlineTone = 'error' | 'warning' | 'success' | 'neutral'

export type DeadlineItemProps = {
  tone?: DeadlineTone
  title?: string
  courseName?: string
  dueLine?: string
  statusLine?: string
  icon?: 'error' | 'schedule' | 'event' | 'check_circle'
}

const toneIconWrap: Record<DeadlineTone, string> = {
  get error() {
    return getClassMap().cn(
      getClassMap().bgColor('error-container'),
      getClassMap().textColor('error'),
    )
  },
  get warning() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-light'),
      getClassMap().textColor('warning'),
    )
  },
  get success() {
    return getClassMap().cn(
      getClassMap().bgColor('success-light'),
      getClassMap().textColor('success'),
    )
  },
  get neutral() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container-high'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
}

const toneDueText: Record<DeadlineTone, string> = {
  get error() {
    return getClassMap().textColor('error')
  },
  get warning() {
    return getClassMap().textColor('warning')
  },
  get success() {
    return getClassMap().textColor('success')
  },
  get neutral() {
    return getClassMap().textColor('on-surface-variant')
  },
}

function DeadlineItem({
  tone = 'error',
  title,
  courseName,
  dueLine,
  statusLine,
  icon = 'error',
}: DeadlineItemProps) {
  const { t } = useTranslation()
  const cm = getClassMap()
  const resolvedTitle =
    title ??
    t(
      'deadlineItem.title',
      {
        type: t('deadlineItem.assignmentType', {}, { defaultValue: 'Final Project' }),
        name: t('deadlineItem.assignmentName', {}, { defaultValue: 'Hook Implementation' }),
      },
      { defaultValue: '{{type}}: {{name}}' },
    )
  const resolvedCourse =
    courseName ?? t('deadlineItem.courseName', {}, { defaultValue: 'Advanced React Patterns' })
  const resolvedDue =
    dueLine ??
    t(
      'deadlineItem.due',
      { date: t('common.yesterday', {}, { defaultValue: 'Yesterday' }) },
      { defaultValue: '{{date}}' },
    )
  const resolvedStatus =
    statusLine ??
    t(
      'status.overdue',
      { status: t('common.overdue', {}, { defaultValue: 'Overdue' }) },
      { defaultValue: '{{status}}' },
    )
  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center' }),
        cm.sp('p', 5),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 10),
        cm.shadow('sm'),
        cm.transition('all'),
        cm.when({ on: 'hover' }).translateX(1),
      )}
    >
      <div
        className={cm.cn(
          cm.shrink0,
          cm.w(12),
          cm.h(12),
          cm.flex({ align: 'center', justify: 'center' }),
          cm.sp('mr', 6),
          cm.cornerRadius('xl'),
          toneIconWrap[tone],
        )}
      >
        <span className={cm.cn('material-symbols-outlined')} data-icon={icon}>
          {icon}
        </span>
      </div>
      <div className={cm.flex1}>
        <h4 className={cm.cn(cm.fontWeight('bold'), cm.textSize('sm'))}>{resolvedTitle}</h4>
        <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
          {t('deadlineItem.course', { name: resolvedCourse }, { defaultValue: '{{name}}' })}
        </p>
      </div>
      <div className={cm.textRight}>
        <p className={cm.cn(cm.textSize('xs'), cm.fontWeight('bold'), toneDueText[tone])}>
          {resolvedDue}
        </p>
        <p
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.fontFamily('label'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {resolvedStatus}
        </p>
      </div>
    </div>
  )
}

export default DeadlineItem
export { DeadlineItem }
