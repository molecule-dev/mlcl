import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Session card — left-border accent in the status color, tutor avatar
 * inline with subject + datetime, status pill, action button.
 *
 * Translated from personal-finance ActivityRow + lms DeadlineItem (left
 * accent + tone matrix), tuned for tutoring-session statuses.
 */

export type SessionStatus = 'upcoming' | 'in_progress' | 'completed' | 'cancelled'

const statusBorder: Record<SessionStatus, string> = {
  upcoming: 'var(--chalk-booked)',
  in_progress: 'var(--chalk-in-session)',
  completed: 'var(--chalk-available)',
  cancelled: 'var(--chalk-cancelled)',
}

const statusBg: Record<SessionStatus, string> = {
  upcoming: 'var(--chalk-booked-light)',
  in_progress: 'var(--chalk-in-session-light)',
  completed: 'var(--chalk-available-light)',
  cancelled: 'var(--chalk-cancelled-light)',
}

const statusFg: Record<SessionStatus, string> = {
  upcoming: 'var(--chalk-booked)',
  in_progress: 'var(--chalk-in-session)',
  completed: 'var(--chalk-available)',
  cancelled: 'var(--chalk-cancelled)',
}

export type SessionCardProps = {
  id: string
  tutorId: string
  tutorName: string
  tutorAvatarSeed?: string
  subject: string
  startsAt: string
  durationMinutes: number
  status: SessionStatus
}

export function SessionCard({
  id,
  tutorId,
  tutorName,
  tutorAvatarSeed,
  subject,
  startsAt,
  durationMinutes,
  status,
}: SessionCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const seed = tutorAvatarSeed ?? tutorId
  const statusLabel = t(
    `sessionCard.status.${status}`,
    {},
    {
      defaultValue: {
        upcoming: 'Upcoming',
        in_progress: 'In session',
        completed: 'Completed',
        cancelled: 'Cancelled',
      }[status],
    },
  )

  return (
    <article
      data-mol-id={`session-${id}`}
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'md' }),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.shadow('sm'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 10),
        cm.sp('pr', 4),
        cm.sp('py', 4),
        cm.transition('all'),
        cm.when({ on: 'hover' }).translateX(1),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.accentCard({ tone: 'custom' }),
      )}
      style={{ ['--mol-accent' as string]: statusBorder[status] }}
    >
      <div
        className={cm.cn(
          cm.cornerRadius('full'),
          cm.overflow('hidden'),
          cm.ring(2),
          cm.ringColor('surface-container-lowest'),
          cm.shadow('sm'),
          cm.flexShrink(0),
        )}
        style={{ width: 48, height: 48 }}
      >
        <img
          src={`https://i.pravatar.cc/96?u=${encodeURIComponent(seed)}`}
          alt={t('sessionCard.avatarAlt', { name: tutorName }, { defaultValue: '{{name}} avatar' })}
          className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
        />
      </div>

      <div className={cm.cn(cm.flex1, cm.stack(1))}>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.fontFamily('display'),
            cm.letterSpacing('tight'),
          )}
        >
          {subject}
        </p>
        <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
          {t(
            'sessionCard.line',
            { name: tutorName, when: startsAt, mins: durationMinutes },
            { defaultValue: 'with {{name}} • {{when}} • {{mins}} min' },
          )}
        </p>
      </div>

      <span
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('bold'),
          cm.cornerRadius('full'),
          cm.sp('px', 3),
          cm.sp('py', 1),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.flexShrink(0),
        )}
        style={{
          backgroundColor: statusBg[status],
          color: statusFg[status],
          fontSize: '0.625rem',
        }}
      >
        {status === 'in_progress' && (
          <span
            aria-hidden="true"
            className={cm.cn(
              cm.display('inline-block'),
              cm.w(1.5),
              cm.h(1.5),
              cm.cornerRadius('full'),
              cm.sp('mr', 1),
              cm.verticalAlign('middle'),
              cm.animation('pulse'),
            )}
            style={{ backgroundColor: statusFg[status] }}
          />
        )}
        {statusLabel}
      </span>

      <Link
        to={`/sessions/${id}`}
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.cornerRadius('full'),
          cm.w(9),
          cm.h(9),
          cm.when({ on: 'hover' }).bgColor('surface-container'),
          cm.transition('colors'),
          cm.textColor('on-surface-variant'),
          cm.flexShrink(0),
        )}
        aria-label={t('sessionCard.openCta', {}, { defaultValue: 'Open session' })}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}>arrow_forward</span>
      </Link>
    </article>
  )
}

export default SessionCard
