import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type ActivityKind =
  'approved' | 'commented' | 'uploaded' | 'mt_pass' | 'review_requested' | 'glossary_updated'

export interface ActivityEvent {
  id: string
  actor: string
  actor_initials: string
  kind: ActivityKind
  /** Message body, may include `<strong>` markers (rendered safely as <strong>). */
  text: string
  project?: { id: string; name: string }
  timestamp: string
}

interface TranslationActivityTimelineProps {
  events: ReadonlyArray<ActivityEvent>
}

const KIND_ICON: Record<ActivityKind, string> = {
  approved: 'check_circle',
  commented: 'chat',
  uploaded: 'upload_file',
  mt_pass: 'smart_toy',
  review_requested: 'rate_review',
  glossary_updated: 'menu_book',
}

const KIND_TINT: Record<ActivityKind, string> = {
  get approved() {
    return getClassMap().cn(getClassMap().bgColor('success'), getClassMap().textColor('on-primary'))
  },
  get commented() {
    return getClassMap().cn(
      getClassMap().bgColor('secondary'),
      getClassMap().textColor('on-secondary'),
    )
  },
  get uploaded() {
    return getClassMap().cn(getClassMap().bgColor('primary'), getClassMap().textColor('on-primary'))
  },
  get mt_pass() {
    return getClassMap().cn(
      getClassMap().bgColor('tertiary-container'),
      getClassMap().textColor('tertiary'),
    )
  },
  get review_requested() {
    return getClassMap().cn(
      getClassMap().bgColor('tertiary'),
      getClassMap().textColor('on-tertiary'),
    )
  },
  get glossary_updated() {
    return getClassMap().cn(
      getClassMap().bgColor('secondary-container'),
      getClassMap().textColor('on-secondary-container'),
    )
  },
}

/**
 * Vertical activity feed — left rail with iconographic dots/avatars,
 * editorial text + timestamp pair per row.
 *
 * Translated from the dashboard fixture's `Recent activity` right rail
 * pattern; we keep the avatar + dot mix for variety.
 */
export function TranslationActivityTimeline({ events }: TranslationActivityTimelineProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  if (events.length === 0) {
    return (
      <p
        className={cm.cn(
          cm.textSize('sm'),
          cm.textCenter,
          cm.sp('py', 8),
          cm.textColor('on-surface-variant'),
        )}
      >
        {t('translationActivityTimeline.empty', {}, { defaultValue: 'No recent activity yet.' })}
      </p>
    )
  }

  return (
    <div
      className={cm.cn(
        cm.position('relative'),
        cm.borderWidth(2, 'left'),
        cm.borderColor('surface-container-highest'),
        cm.sp('ml', 3),
        cm.spaceBetween(6, 'vertical'),
        cm.sp('pb', 4),
      )}
    >
      {events.map((ev) => (
        <div key={ev.id} className={cm.cn(cm.position('relative'), cm.sp('pl', 6))}>
          {ev.actor_initials ? (
            <span
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.position('absolute'),
                cm.offset('left', { px: -15 }),
                cm.offset('top', 0),
                cm.w(7),
                cm.h(7),
                cm.cornerRadius('full'),
                cm.borderWidth(2),
                cm.borderColor('surface-container-high'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
              )}
            >
              {ev.actor_initials}
            </span>
          ) : (
            <span
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.position('absolute'),
                cm.offset('left', { px: -11 }),
                cm.offset('top', 1),
                cm.w(5),
                cm.h(5),
                cm.cornerRadius('full'),
                cm.borderWidth(2),
                cm.borderColor('surface-container-high'),
                KIND_TINT[ev.kind],
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))} aria-hidden="true">
                {KIND_ICON[ev.kind]}
              </span>
            </span>
          )}
          <div
            className={cm.cn(
              cm.sp('p', 3),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('lg'),
              cm.shadow('sm'),
              cm.borderWidth(),
              cm.borderColor('surface-container-lowest', undefined, 50),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-background'),
                cm.lineHeight('tight'),
                cm.sp('mb', 1),
              )}
            >
              <span className={cm.fontWeight('medium')}>{ev.actor}</span> {ev.text}
              {ev.project && (
                <>
                  {' '}
                  <span className={cm.cn(cm.fontWeight('medium'), cm.textColor('primary'))}>
                    {ev.project.name}
                  </span>
                </>
              )}
            </p>
            <p className={cm.cn(cm.textSize('xs'), cm.textColor('outline'), cm.fontFamily('mono'))}>
              {ev.timestamp}
            </p>
          </div>
        </div>
      ))}
    </div>
  )
}
