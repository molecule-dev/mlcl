import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

/**
 * Single calendar/agenda row — left-edge color accent for class colour,
 * time block, course/title, instructor + action chip.
 *
 * Translated from lms/DeadlineItem.tsx — same hover-list shape with a
 * left-rail tint indicating the breakout colour for a given course.
 */
export type ScheduleTone =
  'primary' | 'secondary' | 'success' | 'tertiary' | 'breakout-a' | 'breakout-b'

const TONE_BG: Record<ScheduleTone, string> = {
  get primary() {
    return getClassMap().bgColor('primary')
  },
  get secondary() {
    return getClassMap().bgColor('secondary')
  },
  get success() {
    return getClassMap().bgColor('success')
  },
  get tertiary() {
    return getClassMap().bgColor('tertiary')
  },
  get 'breakout-a'() {
    return getClassMap().bgColor('violet-500')
  },
  get 'breakout-b'() {
    return getClassMap().bgColor('cyan-500')
  },
}

const TONE_TEXT: Record<ScheduleTone, string> = {
  get primary() {
    return getClassMap().textColor('primary')
  },
  get secondary() {
    return getClassMap().textColor('secondary-dark')
  },
  get success() {
    return getClassMap().textColor('success')
  },
  get tertiary() {
    return getClassMap().textColor('tertiary')
  },
  get 'breakout-a'() {
    return getClassMap().textColor('violet-700')
  },
  get 'breakout-b'() {
    return getClassMap().textColor('cyan-700')
  },
}

export interface ScheduleItemProps {
  id?: string
  title?: string
  course?: string
  instructor?: string
  startTime?: string
  endTime?: string
  location?: string
  tone?: ScheduleTone
  status?: 'live' | 'upcoming' | 'completed'
}

export function ScheduleItem({
  id = 'demo-class-1',
  title,
  course,
  instructor,
  startTime,
  endTime,
  location,
  tone = 'primary',
  status = 'upcoming',
}: ScheduleItemProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const heading = title ?? t('scheduleItem.title', {}, { defaultValue: 'Workshop — Sonnet form' })
  const courseName =
    course ?? t('scheduleItem.course', {}, { defaultValue: 'Creative Writing · ENG 220' })
  const teacher =
    instructor ?? t('scheduleItem.instructor', {}, { defaultValue: 'Dr. Yusuf Adelana' })
  const start = startTime ?? t('scheduleItem.startTime', {}, { defaultValue: '2:00 PM' })
  const end = endTime ?? t('scheduleItem.endTime', {}, { defaultValue: '3:30 PM' })
  const room =
    location ??
    t(
      'scheduleItem.location',
      { appName: APP_NAME },
      { defaultValue: '{{appName}} room · Lavender' },
    )

  const ctaLabel =
    status === 'live'
      ? t('scheduleItem.joinLive', {}, { defaultValue: 'Join now' })
      : status === 'completed'
        ? t('scheduleItem.viewRecording', {}, { defaultValue: 'Recording' })
        : t('scheduleItem.openRoom', {}, { defaultValue: 'Open room' })

  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'stretch' }),
        'group',
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 10),
        cm.overflow('hidden'),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('all'),
      )}
      data-mol-id={`schedule-item-${id}`}
    >
      <div className={cm.cn(cm.w(1.5), cm.flexShrink(0), TONE_BG[tone])} aria-hidden="true"></div>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }), cm.sp('p', 5), cm.flex1)}>
        <div className={cm.cn(cm.stack(0), cm.minW({ px: 80 }), cm.flexShrink(0))}>
          <span
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('bold'),
              cm.tabularNumbers,
              cm.lineHeight('none'),
              TONE_TEXT[tone],
            )}
          >
            {start}
          </span>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.tabularNumbers,
            )}
          >
            {t('scheduleItem.until', { end }, { defaultValue: 'until {{end}}' })}
          </span>
        </div>
        <div className={cm.cn(cm.flex1, cm.stack(1), cm.minW(0))}>
          <h3
            className={cm.cn(
              cm.textSize('base'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface'),
              cm.when({ group: 'hover' }).textColor('primary'),
              cm.transition('colors'),
              cm.textTruncate,
            )}
          >
            {heading}
          </h3>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 2 }),
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>school</span>
            <span className={cm.cn(cm.textTruncate)}>{courseName}</span>
            <span aria-hidden="true">·</span>
            <span className={cm.cn(cm.textTruncate)}>{teacher}</span>
          </div>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 1 }),
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>place</span>
            <span className={cm.cn(cm.textTruncate)}>{room}</span>
          </div>
        </div>
        <Link
          to={`/class/${id}`}
          className={cm.cn(
            cm.flex({ align: 'center', gap: 1 }),
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.fontWeight('bold'),
            cm.textSize('xs'),
            cm.cornerRadius('full'),
            cm.transition('colors'),
            cm.flexShrink(0),
            status === 'live'
              ? cm.cn(
                  cm.bgColor('error'),
                  cm.textColor('on-error'),
                  cm.when({ on: 'hover' }).bgColor('error', 90),
                )
              : status === 'completed'
                ? cm.cn(
                    cm.bgColor('surface-container-low'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                  )
                : cm.cn(
                    cm.bgColor('primary-container'),
                    cm.textColor('on-primary-container'),
                    cm.when({ on: 'hover' }).bgColor('primary'),
                    cm.when({ on: 'hover' }).textColor('on-primary'),
                  ),
          )}
        >
          {status === 'live' && (
            <span
              className={cm.cn(
                cm.h(1.5),
                cm.w(1.5),
                cm.cornerRadius('full'),
                cm.bgColor('surface'),
                cm.animation('pulse'),
              )}
              aria-hidden="true"
            ></span>
          )}
          {ctaLabel}
        </Link>
      </div>
    </div>
  )
}

export default ScheduleItem
