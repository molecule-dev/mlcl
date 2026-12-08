import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface Appointment {
  id: string
  patient_name: string
  patient_age: number
  type: 'video' | 'phone' | 'in_person'
  reason: string
  scheduled_for: string
  duration_minutes: number
  status: 'scheduled' | 'in_progress' | 'completed' | 'cancelled'
}

interface NextAppointmentCardProps {
  appointment: Appointment | null
  /** How many minutes from now the appt is. Negative = in progress / past. */
  minutesUntil?: number
}

function fmtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}

/**
 * Gradient highlight card pinned to the right of the dashboard with the
 * very next consult — large patient name, video CTA, vitals snapshot
 * link. Translated from fleet/crm's "AlertsHighlightCard" / "AiInsightCard"
 * pattern, recoloured to Solace's teal-indigo gradient.
 */
export function NextAppointmentCard({ appointment, minutesUntil }: NextAppointmentCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  if (!appointment) {
    return (
      <div
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius('2xl'),
          cm.sp('p', 6),
          cm.textColor('on-primary'),
          cm.shadow('xl'),
          cm.shadowColor('primary', 10),
        )}
        style={{
          background: 'linear-gradient(135deg, var(--color-primary) 0%, var(--color-accent) 100%)',
        }}
      >
        <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.opacity(90),
            )}
          >
            {t('nextAppointmentCard.noneTitle', {}, { defaultValue: 'No more appointments' })}
          </p>
          <p className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.sp('mt', 3))}>
            {t(
              'nextAppointmentCard.noneBody',
              {},
              { defaultValue: 'Schedule clear · catch up on charts' },
            )}
          </p>
        </div>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -12),
            cm.offset('bottom', -12),
            cm.w(48),
            cm.h(48),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 10),
            cm.blur('3xl'),
          )}
        />
      </div>
    )
  }

  const isLive = appointment.status === 'in_progress'
  const inProgress =
    isLive ||
    (typeof minutesUntil === 'number' &&
      minutesUntil < 0 &&
      minutesUntil > -appointment.duration_minutes)

  return (
    <div
      className={cm.cn(
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius('2xl'),
        cm.sp('p', 6),
        cm.textColor('on-primary'),
        cm.shadow('xl'),
        cm.shadowColor('primary', 10),
      )}
      style={{
        background:
          'linear-gradient(135deg, var(--color-primary) 0%, var(--color-secondary) 50%, var(--color-accent) 100%)',
      }}
    >
      <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
        <div className={cm.flex({ align: 'center', justify: 'between' })}>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.opacity(90),
            )}
          >
            {inProgress
              ? t('status.inProgress', {}, { defaultValue: 'In progress' })
              : t('status.upNext', {}, { defaultValue: 'Up next' })}
          </p>
          {inProgress && (
            <span
              className={cm.cn(cm.position('relative'), cm.display('flex'), cm.h(2.5), cm.w(2.5))}
              aria-hidden="true"
            >
              <span
                className={cm.cn(
                  cm.position('absolute'),
                  cm.display('inline-flex'),
                  cm.h('full'),
                  cm.w('full'),
                  cm.cornerRadius('full'),
                  cm.bgColor('red-400'),
                  cm.opacity(75),
                  cm.animation('ping'),
                )}
              />
              <span
                className={cm.cn(
                  cm.position('relative'),
                  cm.display('inline-flex'),
                  cm.cornerRadius('full'),
                  cm.h(2.5),
                  cm.w(2.5),
                  cm.bgColor('red-500'),
                )}
              />
            </span>
          )}
        </div>

        <h3
          className={cm.cn(
            cm.textSize('2xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.sp('mt', 3),
            cm.lineHeight('tight'),
          )}
        >
          {appointment.patient_name}
        </h3>
        <p
          className={cm.cn(
            cm.textSize({ px: 11 }),
            cm.fontFamily('mono'),
            cm.opacity(90),
            cm.tabularNumbers,
            cm.sp('mt', 0.5),
          )}
        >
          {t(
            'nextAppointmentCard.patientMeta',
            {
              age: appointment.patient_age,
              type: appointment.type,
              time: fmtTime(appointment.scheduled_for),
              duration: appointment.duration_minutes,
            },
            { defaultValue: 'age {{age}} · {{type}} · {{time}} · {{duration}} min' },
          )}
        </p>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.sp('mt', 3),
            cm.opacity(90),
            cm.lineClamp(2),
            cm.lineHeight('relaxed'),
          )}
        >
          {appointment.reason}
        </p>

        {typeof minutesUntil === 'number' && !inProgress && (
          <p
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.sp('mt', 3),
              cm.bgColor('surface', 15),
              cm.backdropBlur('md'),
              cm.display('inline-block'),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.cornerRadius('full'),
            )}
          >
            {minutesUntil <= 0
              ? t('nextAppointmentCard.startingNow', {}, { defaultValue: 'Starting now' })
              : t(
                  'nextAppointmentCard.startsIn',
                  { mins: minutesUntil },
                  { defaultValue: 'Starts in {{mins}} min' },
                )}
          </p>
        )}

        <Link
          to={`/consult/${appointment.id}`}
          className={cm.cn(
            cm.sp('mt', 5),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.sp('px', 5),
            cm.sp('py', 2.5),
            cm.cornerRadius('full'),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.bgColor('surface'),
            cm.textColor('on-surface'),
            cm.when({ on: 'hover' }).bgColor('surface', 90),
            cm.transition('colors'),
            cm.shadow('lg'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            {appointment.type === 'video'
              ? 'video_call'
              : appointment.type === 'phone'
                ? 'phone'
                : 'meeting_room'}
          </span>
          {inProgress
            ? t('nextAppointmentCard.rejoinCta', {}, { defaultValue: 'Rejoin consult' })
            : t('nextAppointmentCard.joinCta', {}, { defaultValue: 'Join consult' })}
        </Link>
      </div>

      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -12),
          cm.offset('bottom', -12),
          cm.w(48),
          cm.h(48),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 10),
          cm.blur('3xl'),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', 8),
          cm.offset('top', 8),
          cm.w(12),
          cm.h(12),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 15),
          cm.blur('xl'),
        )}
        aria-hidden="true"
      />
    </div>
  )
}
