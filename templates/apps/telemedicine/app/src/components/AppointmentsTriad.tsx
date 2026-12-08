import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface Appointment {
  id: string
  patient_id: string
  patient_name: string
  patient_age: number
  type: 'video' | 'phone' | 'in_person'
  reason: string
  scheduled_for: string
  duration_minutes: number
  status: 'scheduled' | 'in_progress' | 'completed' | 'cancelled'
}

interface AppointmentsTriadProps {
  appointments: Appointment[]
}

const TYPE_TINT: Record<Appointment['type'], string> = {
  get video() {
    return getClassMap().textColor('primary')
  },
  get phone() {
    return getClassMap().textColor('info')
  },
  get in_person() {
    return getClassMap().textColor('tertiary')
  },
}

const TYPE_ICON: Record<Appointment['type'], string> = {
  video: 'video_call',
  phone: 'phone',
  in_person: 'meeting_room',
}

const STATUS_PILL: Record<Appointment['status'], string> = {
  get scheduled() {
    return getClassMap().cn(getClassMap().bgColor('info', 10), getClassMap().textColor('info'))
  },
  get in_progress() {
    return getClassMap().cn(
      getClassMap().bgColor('success', 10),
      getClassMap().textColor('success'),
    )
  },
  get completed() {
    return getClassMap().cn(
      getClassMap().bgColor('on-surface-variant', 10),
      getClassMap().textColor('on-surface-variant'),
    )
  },
  get cancelled() {
    return getClassMap().cn(getClassMap().bgColor('error', 10), getClassMap().textColor('error'))
  },
}

function fmtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}

/**
 * Three-up next-up appointment cards. Translated from banking's
 * AccountsTriad pattern with Solace's medical density: type icon chip,
 * tiny age/sex meta, primary concern as truncated body, scheduled-time
 * + duration + status pill.
 */
export function AppointmentsTriad({ appointments }: AppointmentsTriadProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const featured = appointments.slice(0, 3)

  if (featured.length === 0) {
    return (
      <p
        className={cm.cn(
          cm.sp('py', 8),
          cm.textCenter,
          cm.textColor('on-surface-variant'),
          cm.textSize('sm'),
        )}
      >
        {t('appointmentsTriad.empty', {}, { defaultValue: 'No more appointments today.' })}
      </p>
    )
  }

  return (
    <section
      className={cm.cn(
        cm.grid({ gap: 'lg' }),
        cm.gridColumns(1),
        cm.when({ from: 'md' }).gridColumns(3),
      )}
    >
      {featured.map((a) => (
        <Link
          key={a.id}
          to={`/consult/${a.id}`}
          className={cm.cn(
            'group',
            cm.display('block'),
            cm.bgColor('surface-container-low'),
            cm.cornerRadius('2xl'),
            cm.sp('p', 6),
            cm.when({ on: 'hover' }).bgColor('surface-container-lowest'),
            cm.when({ on: 'hover' }).shadow('2xl'),
            cm.when({ on: 'hover' }).shadowColor('on-surface', 5),
            cm.transition('all'),
          )}
        >
          <div className={cm.cn(cm.flex({ justify: 'between', align: 'start' }), cm.sp('mb', 4))}>
            <div
              className={cm.cn(
                cm.sp('p', 3),
                TYPE_TINT[a.type],
                cm.bgColor('surface'),
                cm.cornerRadius('xl'),
                cm.shadow('sm'),
                cm.when({ group: 'hover' }).scale(110),
                cm.transition('transform'),
              )}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                {TYPE_ICON[a.type]}
              </span>
            </div>
            <span
              className={cm.cn(
                cm.sp('px', 2),
                cm.sp('py', 0.5),
                cm.cornerRadius('full'),
                cm.textSize({ px: 9 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                STATUS_PILL[a.status],
              )}
            >
              {a.status.replace('_', ' ')}
            </span>
          </div>

          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.sp('mb', 1),
            )}
          >
            {fmtTime(a.scheduled_for)} · {a.duration_minutes} min
          </p>
          <h3
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
              cm.lineClamp(1),
              cm.when({ group: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {a.patient_name}
          </h3>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontFamily('mono'),
              cm.textColor('on-surface-variant'),
              cm.sp('mt', 0.5),
              cm.tabularNumbers,
            )}
          >
            {t(
              'appointmentsTriad.patientMeta',
              { age: a.patient_age, type: a.type },
              { defaultValue: 'age {{age}} · {{type}}' },
            )}
          </p>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.lineClamp(2),
              cm.lineHeight('relaxed'),
              cm.sp('mt', 3),
            )}
          >
            {a.reason}
          </p>

          <div
            className={cm.cn(
              cm.sp('mt', 4),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(1),
              cm.textSize({ px: 12 }),
              cm.fontWeight('bold'),
              cm.textColor('primary'),
              cm.when({ group: 'hover' }).textDecoration('underline'),
            )}
          >
            {a.status === 'in_progress'
              ? t('appointmentsTriad.joinCta', {}, { defaultValue: 'Join consult →' })
              : a.status === 'scheduled'
                ? t('appointmentsTriad.openCta', {}, { defaultValue: 'Open chart →' })
                : t('appointmentsTriad.reviewCta', {}, { defaultValue: 'Review notes →' })}
          </div>
        </Link>
      ))}
    </section>
  )
}
