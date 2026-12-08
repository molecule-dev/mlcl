/**
 * Gradient hero card — primary→secondary indigo/cyan gradient, large meeting
 * title in 5xl-extrabold, frosted-glass "starts in" pill, decorative blurred
 * orbs, attendee avatar stack, and join/details CTAs.
 *
 * Translated from personal-finance/NetWorthCard.tsx (gradient hero pattern)
 * and team-chat/ActivityCard.tsx (frosted-glass overlay pattern).
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface MeetingHeroCardProps {
  title: string
  startsAtLabel: string
  startsInLabel?: string
  attendees: ReadonlyArray<{ id: string; name: string; avatarUrl?: string }>
  status: 'starting' | 'upcoming' | 'live'
  onJoin: () => void
  onDetails: () => void
}

export function MeetingHeroCard({
  title,
  startsAtLabel,
  startsInLabel,
  attendees,
  status,
  onJoin,
  onDetails,
}: MeetingHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const visibleAttendees = attendees.slice(0, 4)
  const overflow = Math.max(0, attendees.length - visibleAttendees.length)

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between', gap: 8 }),
        cm.sp('p', 10),
        cm.minH({ px: 280 }),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientVia('primary-dark'),
        cm.gradientTo('secondary'),
        cm.cornerRadius({ rem: 2 }),
        cm.textColor('on-primary'),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.shadow('xl'),
        cm.shadowColor('primary', 20),
      )}
    >
      <div className={cm.cn(cm.position('relative'), cm.zIndex(10), cm.stack(3))}>
        <div className={cm.flex({ align: 'center', gap: 3 })}>
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 1 }),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.roundedFull,
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.bgColor('surface', 20),
              cm.backdropBlur('md'),
            )}
          >
            {status === 'live' && (
              <span
                className={cm.cn(
                  cm.w(2),
                  cm.h(2),
                  cm.cornerRadius('full'),
                  cm.bgColor('success'),
                  cm.animation('pulse'),
                )}
              />
            )}
            {t('status.upNext', {}, { defaultValue: 'Up next' })}
          </span>
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 1 }),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.roundedFull,
              cm.bgColor('surface', 15),
              cm.backdropBlur('md'),
            )}
          >
            <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>schedule</span>
            {status === 'starting'
              ? t('meetingHeroCard.starting', {}, { defaultValue: 'Starting now' })
              : startsInLabel
                ? t(
                    'meetingHeroCard.startsIn',
                    { time: startsInLabel },
                    { defaultValue: 'Starts in {{time}}' },
                  )
                : startsAtLabel}
          </span>
        </div>
        <h2
          className={cm.cn(
            cm.textSize('5xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.lineHeight({ ratio: 1.05 }),
          )}
        >
          {title}
        </h2>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('white', 80))}>{startsAtLabel}</p>
      </div>
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 6 }),
          cm.position('relative'),
          cm.zIndex(10),
          cm.flexWrap('wrap'),
        )}
      >
        <div className={cm.flex({ align: 'center', gap: 4 })}>
          <div className={cm.cn(cm.display('flex'), cm.spaceBetween(-3, 'horizontal'))}>
            {visibleAttendees.map((a) => (
              <div
                key={a.id}
                className={cm.cn(
                  cm.w(10),
                  cm.h(10),
                  cm.cornerRadius('full'),
                  cm.borderWidth(2),
                  cm.borderColor('surface', undefined, 40),
                  cm.bgColor('surface', 20),
                  cm.backdropBlur('md'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textColor('white'),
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
                  cm.w(10),
                  cm.h(10),
                  cm.cornerRadius('full'),
                  cm.borderWidth(2),
                  cm.borderColor('surface', undefined, 40),
                  cm.bgColor('surface', 20),
                  cm.backdropBlur('md'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textColor('white'),
                )}
              >
                +{overflow}
              </div>
            )}
          </div>
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-primary', 90),
            )}
          >
            {t(
              'meetingHeroCard.attendees',
              { count: attendees.length },
              { defaultValue: '{{count}} attendees' },
            )}
          </span>
        </div>
        <div className={cm.flex({ align: 'center', gap: 3 })}>
          <button
            type="button"
            onClick={onDetails}
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.roundedFull,
              cm.bgColor('surface', 15),
              cm.backdropBlur('md'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).bgColor('surface', 25),
              cm.transition('colors'),
            )}
          >
            {t('meetingHeroCard.detailsCta', {}, { defaultValue: 'View details' })}
          </button>
          <button
            type="button"
            onClick={onJoin}
            className={cm.cn(
              cm.flex({ align: 'center', gap: 2 }),
              cm.sp('px', 6),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.roundedFull,
              cm.bgColor('surface'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).bgColor('surface', 90),
              cm.transition('all'),
              cm.shadow('lg'),
              cm.shadowColor('black', 10),
            )}
          >
            <span className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}>videocam</span>
            {t('meetingHeroCard.joinCta', {}, { defaultValue: 'Join meeting' })}
          </button>
        </div>
      </div>
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -24),
          cm.offset('bottom', -24),
          cm.w(80),
          cm.h(80),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 15),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', 16),
          cm.offset('top', 8),
          cm.w(24),
          cm.h(24),
          cm.cornerRadius('full'),
          cm.bgColor('secondary', 40),
          cm.blur('2xl'),
          cm.pointerEvents('none'),
        )}
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('left', -12),
          cm.offset('top', -12),
          cm.w(40),
          cm.h(40),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 10),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
      />
    </div>
  )
}
