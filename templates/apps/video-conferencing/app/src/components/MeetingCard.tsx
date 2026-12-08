/**
 * Editorial meeting list item — inset primary accent bar with the time label in its color,
 * title in semibold, attendee avatar stack, status pill, and primary
 * Join/Start CTA aligned right. Hover lift + transition.
 *
 * Translated from personal-finance/ActivityRow.tsx (left accent bar +
 * editorial row pattern) and team-chat/MessagePreviewCard.tsx (avatar stack).
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type MeetingCardStatus = 'upcoming' | 'live' | 'ended' | 'recurring'

export interface MeetingCardProps {
  id: string
  title: string
  subtitle?: string
  timeLabel: string
  durationLabel?: string
  attendees: ReadonlyArray<{ id: string; name: string; avatarUrl?: string }>
  status: MeetingCardStatus
  onPrimary: () => void
  onSecondary?: () => void
}

const STATUS_STYLES: Record<MeetingCardStatus, { dot: string; pill: string; label: string }> = {
  upcoming: {
    get dot() {
      return getClassMap().bgColor('secondary')
    },
    get pill() {
      return getClassMap().cn(
        getClassMap().bgColor('secondary', 10),
        getClassMap().textColor('secondary'),
      )
    },
    label: 'Upcoming',
  },
  live: {
    get dot() {
      return getClassMap().cn(getClassMap().bgColor('success'), getClassMap().animation('pulse'))
    },
    get pill() {
      return getClassMap().cn(
        getClassMap().bgColor('success', 15),
        getClassMap().textColor('success'),
      )
    },
    label: 'Live now',
  },
  ended: {
    get dot() {
      return getClassMap().bgColor('on-surface-variant', 40)
    },
    get pill() {
      return getClassMap().cn(
        getClassMap().bgColor('on-surface-variant', 10),
        getClassMap().textColor('on-surface-variant'),
      )
    },
    label: 'Ended',
  },
  recurring: {
    get dot() {
      return getClassMap().bgColor('tertiary')
    },
    get pill() {
      return getClassMap().cn(
        getClassMap().bgColor('tertiary', 10),
        getClassMap().textColor('tertiary'),
      )
    },
    label: 'Recurring',
  },
}

export function MeetingCard({
  title,
  subtitle,
  timeLabel,
  durationLabel,
  attendees,
  status,
  onPrimary,
  onSecondary,
}: MeetingCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const visible = attendees.slice(0, 4)
  const overflow = Math.max(0, attendees.length - visible.length)
  const styles = STATUS_STYLES[status] ?? STATUS_STYLES.upcoming
  const primaryLabel =
    status === 'live'
      ? t('meetingCard.join', {}, { defaultValue: 'Join' })
      : t('common.start', {}, { defaultValue: 'Start' })

  return (
    <article
      className={cm.cn(
        cm.flex({ gap: 6 }),
        cm.sp('p', 5),
        // Stack vertically on phones (time above, actions below-right);
        // editorial row from sm up.
        cm.flexDirection('col'),
        cm.alignItems('start'),
        cm.gap(3),
        cm.when({ from: 'sm' }).flexDirection('row'),
        cm.when({ from: 'sm' }).alignItems('center'),
        cm.when({ from: 'sm' }).gap(6),
        cm.accentCard({ tone: 'primary' }),
        'group',
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('all'),
      )}
    >
      <div className={cm.cn(cm.flex({ direction: 'col' }), cm.minW({ px: 88 }), cm.flexShrink(0))}>
        <span className={cm.accentCardLabel({ tone: 'primary' })}>{timeLabel}</span>
        {durationLabel && (
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
              cm.sp('mt', 1),
            )}
          >
            {durationLabel}
          </span>
        )}
      </div>
      <div className={cm.cn(cm.flex1, cm.stack(1), cm.minW(0))}>
        <div className={cm.flex({ align: 'center', gap: 3 })}>
          <h3
            className={cm.cn(
              cm.textSize('base'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface'),
              cm.textTruncate,
            )}
          >
            {title}
          </h3>
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 1 }),
              cm.sp('px', 2),
              cm.sp('py', 0.5),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.cornerRadius('full'),
              cm.flexShrink(0),
              styles.pill,
            )}
          >
            <span className={cm.cn(cm.w(1.5), cm.h(1.5), cm.cornerRadius('full'), styles.dot)} />
            {styles.label}
          </span>
        </div>
        {subtitle && (
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.textTruncate,
            )}
          >
            {subtitle}
          </p>
        )}
      </div>
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 4 }),
          cm.alignSelf('end'),
          cm.when({ from: 'sm' }).alignSelf('auto'),
          cm.flexShrink(0),
        )}
      >
        <div className={cm.cn(cm.display('flex'), cm.spaceBetween(-2, 'horizontal'))}>
          {visible.map((a) => (
            <div
              key={a.id}
              className={cm.cn(
                cm.w(7),
                cm.h(7),
                cm.cornerRadius('full'),
                cm.borderWidth(2),
                cm.borderColor('surface'),
                cm.bgColor('primary-container'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.textColor('on-primary-container'),
              )}
              title={a.name}
            >
              {a.avatarUrl ? (
                <img
                  src={a.avatarUrl}
                  alt=""
                  className={cm.cn(
                    cm.w('full'),
                    cm.h('full'),
                    cm.cornerRadius('full'),
                    cm.objectFit('cover'),
                  )}
                />
              ) : (
                a.name.charAt(0)
              )}
            </div>
          ))}
          {overflow > 0 && (
            <div
              className={cm.cn(
                cm.w(7),
                cm.h(7),
                cm.cornerRadius('full'),
                cm.borderWidth(2),
                cm.borderColor('surface'),
                cm.bgColor('surface-container'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.textColor('on-surface-variant'),
              )}
            >
              +{overflow}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onPrimary}
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.roundedFull,
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.when({ on: 'hover' }).bgColor('primary-dark'),
            cm.transition('colors'),
          )}
        >
          {primaryLabel}
        </button>
        {onSecondary && (
          <button
            type="button"
            onClick={onSecondary}
            aria-label={t('nav.details', {}, { defaultValue: 'Details' })}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(9),
              cm.h(9),
              cm.cornerRadius('full'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('colors'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}>arrow_forward</span>
          </button>
        )}
      </div>
    </article>
  )
}
