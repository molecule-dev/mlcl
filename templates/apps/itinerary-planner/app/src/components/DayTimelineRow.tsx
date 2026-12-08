/**
 * Day-timeline activity row — fixed-width tabular time column on the left
 * (per DESIGN.md "Time display: 600 weight, time color, left-aligned
 * fixed 72px column"), inset category accent bar whose color
 * comes from the activity category, duration pill, and a circular
 * timeline node aligned to the rail. Hover lifts a half-step.
 *
 * Translated from personal-finance's ActivityRow.tsx (accent bar +
 * timestamp + tabular nums) and crm/ActivityFeed.tsx (rail + node +
 * connector treatment) — adapted for trip-planning's day-by-day cadence
 * and the six DESIGN.md category colors (accommodation, food,
 * sightseeing, transport, activity, shopping).
 */

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type ActivityCategory =
  'accommodation' | 'food' | 'sightseeing' | 'transport' | 'activity' | 'shopping'

export interface ActivityItem {
  id: string
  title: string
  category: ActivityCategory
  start_time: string
  duration_minutes: number
  location?: string
  notes?: string
  transport_mode?: 'flight' | 'train' | 'car' | 'walking' | 'bus' | 'ferry'
  confirmation_code?: string
}

const CATEGORY_THEME: Record<
  ActivityCategory,
  { stripe: string; chip: string; chipText: string; icon: string; defaultLabel: string }
> = {
  accommodation: {
    stripe: 'var(--color-cyan-700)',
    get chip() {
      return getClassMap().cn(
        getClassMap().bgColor('cyan-100'),
        getClassMap().when({ dark: true }).bgColor('cyan-900', 40),
      )
    },
    get chipText() {
      return getClassMap().cn(
        getClassMap().textColor('cyan-800'),
        getClassMap().when({ dark: true }).textColor('cyan-200'),
      )
    },
    icon: 'hotel',
    defaultLabel: 'Stay',
  },
  food: {
    stripe: 'var(--color-orange-600)',
    get chip() {
      return getClassMap().cn(
        getClassMap().bgColor('orange-100'),
        getClassMap().when({ dark: true }).bgColor('orange-900', 40),
      )
    },
    get chipText() {
      return getClassMap().cn(
        getClassMap().textColor('orange-800'),
        getClassMap().when({ dark: true }).textColor('orange-200'),
      )
    },
    icon: 'restaurant',
    defaultLabel: 'Food & drink',
  },
  sightseeing: {
    stripe: 'var(--color-violet-500)',
    get chip() {
      return getClassMap().cn(
        getClassMap().bgColor('violet-100'),
        getClassMap().when({ dark: true }).bgColor('violet-900', 40),
      )
    },
    get chipText() {
      return getClassMap().cn(
        getClassMap().textColor('violet-800'),
        getClassMap().when({ dark: true }).textColor('violet-200'),
      )
    },
    icon: 'photo_camera',
    defaultLabel: 'Sightseeing',
  },
  transport: {
    stripe: 'var(--color-border-secondary)',
    get chip() {
      return getClassMap().bgColor('surface-secondary')
    },
    get chipText() {
      return getClassMap().textColor('foreground')
    },
    icon: 'directions',
    defaultLabel: 'Transport',
  },
  activity: {
    stripe: 'var(--color-emerald-600)',
    get chip() {
      return getClassMap().bgColor('success-light')
    },
    get chipText() {
      return getClassMap().textColor('success')
    },
    icon: 'hiking',
    defaultLabel: 'Activity',
  },
  shopping: {
    stripe: 'var(--color-pink-500)',
    get chip() {
      return getClassMap().cn(
        getClassMap().bgColor('pink-100'),
        getClassMap().when({ dark: true }).bgColor('pink-900', 40),
      )
    },
    get chipText() {
      return getClassMap().cn(
        getClassMap().textColor('pink-800'),
        getClassMap().when({ dark: true }).textColor('pink-200'),
      )
    },
    icon: 'shopping_bag',
    defaultLabel: 'Shopping',
  },
}

const TRANSPORT_ICONS: Record<NonNullable<ActivityItem['transport_mode']>, string> = {
  flight: 'flight',
  train: 'train',
  car: 'directions_car',
  walking: 'directions_walk',
  bus: 'directions_bus',
  ferry: 'directions_boat',
}

function fmtDuration(mins: number): string {
  if (mins < 60) return `${mins}m`
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return m === 0 ? `${h}h` : `${h}h ${m}m`
}

export function DayTimelineRow({
  activity,
  isLast = false,
}: {
  activity: ActivityItem
  isLast?: boolean
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const theme = CATEGORY_THEME[activity.category]
  const transportIcon = activity.transport_mode ? TRANSPORT_ICONS[activity.transport_mode] : null

  return (
    <li className={cm.cn(cm.position('relative'), cm.flex({ gap: 'md' }))}>
      <div className={cm.cn(cm.flexShrink(0), cm.w(16), cm.textAlign('right'), cm.sp('pt', 4))}>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.textColor('primary'),
            cm.tabularNumbers,
          )}
        >
          {activity.start_time}
        </p>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.sp('mt', 0.5),
            cm.textColor('on-surface-variant'),
            cm.tabularNumbers,
          )}
        >
          {fmtDuration(activity.duration_minutes)}
        </p>
      </div>

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.flexShrink(0),
          cm.flex({ direction: 'col', align: 'center' }),
        )}
      >
        <span
          className={cm.cn(
            cm.iconGlyphFont,
            cm.textSize('base'),
            cm.textColor('primary'),
            cm.zIndex(10),
            cm.bgColor('surface'),
            cm.cornerRadius('full'),
          )}
          aria-hidden="true"
          style={{ fontVariationSettings: "'FILL' 1" }}
        >
          {transportIcon ?? theme.icon}
        </span>
        {!isLast ? (
          <span
            aria-hidden="true"
            className={cm.cn(
              cm.flexFactor(1),
              cm.w(0.5),
              cm.bgColor('cyan-100'),
              cm.when({ dark: true }).bgColor('cyan-900', 40),
              cm.sp('mt', 1),
            )}
            style={{ minHeight: '2.5rem' }}
          />
        ) : null}
      </div>

      <div
        className={cm.cn(
          cm.sp('p', 4),
          cm.sp('mb', 3),
          cm.accentCard({ tone: 'custom' }),
          cm.flexFactor(1),
          cm.bgColor('surface'),
          cm.cornerRadius('xl'),
          cm.shadow('sm'),
          cm.when({ on: 'hover' }).shadow('md'),
          cm.when({ on: 'hover' }).translateY(-0.5),
          cm.transition('all'),
        )}
        style={{ ['--mol-accent' as string]: theme.stripe }}
      >
        <div className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
          <span
            className={cm.cn(
              cm.sp('px', 2),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.sp('py', 0.5),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.cornerRadius('full'),
              theme.chip,
              theme.chipText,
            )}
          >
            {t(
              `dayTimelineRow.category.${activity.category}`,
              {},
              { defaultValue: theme.defaultLabel },
            )}
          </span>
          {activity.confirmation_code ? (
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.tabularNumbers,
                cm.textColor('on-surface-variant'),
              )}
            >
              #{activity.confirmation_code}
            </span>
          ) : null}
        </div>
        <h4
          className={cm.cn(
            cm.textSize('base'),
            cm.fontWeight('bold'),
            cm.sp('mt', 2),
            cm.lineHeight('snug'),
          )}
          style={{ fontFamily: 'var(--font-headline)' }}
        >
          {activity.title}
        </h4>
        {activity.location ? (
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('mt', 1),
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
              place
            </span>
            {activity.location}
          </p>
        ) : null}
        {activity.notes ? (
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('mt', 2),
              cm.textColor('on-surface-variant'),
              cm.lineHeight('relaxed'),
            )}
          >
            {activity.notes}
          </p>
        ) : null}
      </div>
    </li>
  )
}
