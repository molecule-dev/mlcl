import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface ThreadLabel {
  name: string
  /** Tailwind tone — drives the background+text color of the chip. */
  tone?: 'work' | 'travel' | 'newsletter' | 'urgent' | 'personal' | 'receipt'
}

export interface ThreadRowData {
  id: string
  sender: string
  /** Two-letter avatar fallback initials (used when no avatar URL). */
  initials?: string
  subject: string
  snippet: string
  timestamp: string
  unread?: boolean
  starred?: boolean
  hasAttachment?: boolean
  labels?: ThreadLabel[]
}

interface MeridianThreadRowProps {
  thread: ThreadRowData
  active?: boolean
  /** Tighter vertical density — the user's "Compact thread rows" preference. */
  compact?: boolean
  onClick?: () => void
  onToggleStar?: () => void
}

const LABEL_TONES: Record<NonNullable<ThreadLabel['tone']>, string> = {
  get work() {
    return getClassMap().cn(
      getClassMap().bgColor('primary', 10),
      getClassMap().textColor('primary-dark'),
    )
  },
  get travel() {
    return getClassMap().cn(
      getClassMap().bgColor('success-light'),
      getClassMap().textColor('success'),
    )
  },
  get newsletter() {
    return getClassMap().cn(
      getClassMap().bgColor('secondary', 10),
      getClassMap().textColor('secondary'),
    )
  },
  get urgent() {
    return getClassMap().cn(getClassMap().bgColor('error-light'), getClassMap().textColor('error'))
  },
  get personal() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-light'),
      getClassMap().textColor('warning'),
    )
  },
  get receipt() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
}

const AVATAR_TONES = [
  () =>
    getClassMap().cn(getClassMap().bgColor('primary', 10), getClassMap().textColor('primary-dark')),
  () =>
    getClassMap().cn(getClassMap().bgColor('secondary', 10), getClassMap().textColor('secondary')),
  () =>
    getClassMap().cn(getClassMap().bgColor('success-light'), getClassMap().textColor('success')),
  () =>
    getClassMap().cn(getClassMap().bgColor('warning-light'), getClassMap().textColor('warning')),
  () => getClassMap().cn(getClassMap().bgColor('error-light'), getClassMap().textColor('error')),
]

function avatarTone(seed: string): string {
  let h = 0
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0
  return AVATAR_TONES[h % AVATAR_TONES.length]()!
}

/**
 * Editorial thread-list row with avatar chip, sender + timestamp, subject,
 * snippet, optional inline label chips, attachment glyph, and a left
 * brand-blue rail when unread or active.
 *
 * Translated from personal-finance's AccountRecentTransactions row +
 * crm's ActivityFeed item, adapted to email-thread vocabulary.
 */
export function MeridianThreadRow({
  thread,
  active,
  compact,
  onClick,
  onToggleStar,
}: MeridianThreadRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const initials = thread.initials || thread.sender.slice(0, 2).toUpperCase()

  const starIcon = (
    <span
      className={cm.cn(
        cm.iconGlyphFont,
        cm.textSize('base'),
        cm.transition('colors'),
        thread.starred
          ? cm.textColor('warning')
          : cm.cn(
              cm.textColor('on-surface-variant', 40),
              cm.when({ group: 'hover' }).textColor('warning', 60),
            ),
      )}
      style={thread.starred ? { fontVariationSettings: "'FILL' 1" } : undefined}
    >
      star
    </span>
  )
  const starColumnClass = cm.cn(
    cm.flex({ direction: 'col', align: 'center', gap: 'xs' }),
    cm.sp('mt', 1),
    cm.flexShrink(0),
  )

  return (
    // The row contains its own interactive star button, so it must not itself
    // be interactive (axe `nested-interactive`: no focusable descendants inside
    // a role="button"). Instead a transparent "stretched" button overlays the
    // row for the open-thread action; the star button is a positioned sibling
    // rendered later, so it paints above the overlay and stays independently
    // clickable and keyboard-reachable.
    <div
      className={cm.cn(
        cm.flex({ align: 'start', gap: 'sm' }),
        cm.sp('px', 4),
        cm.sp('py', compact ? 2 : 3),
        cm.w('full'),
        'group',
        cm.position('relative'),
        cm.textAlign('left'),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('outline-variant', undefined, 40),
        cm.transition('colors'),
        active
          ? cm.bgColor('thread-active')
          : thread.unread
            ? cm.cn(
                cm.bgColor('unread-light', 40),
                cm.when({ on: 'hover' }).bgColor('unread-light', 60),
              )
            : cm.when({ on: 'hover' }).bgColor('surface-container-low'),
      )}
    >
      <button
        type="button"
        onClick={onClick}
        className={cm.cn(cm.cursorPointer, cm.position('absolute'), cm.inset(0), cm.w('full'))}
        aria-current={active ? 'true' : undefined}
        aria-label={t(
          'meridian.thread.open',
          { subject: thread.subject, sender: thread.sender },
          { defaultValue: 'Open thread: {{subject}} from {{sender}}' },
        )}
      />
      {(thread.unread || active) && (
        <span
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('left', 0),
            cm.offset('top', 0),
            cm.offset('bottom', 0),
            cm.w(1),
            cm.bgColor('primary'),
            cm.cornerRadius('default', 'right'),
            cm.pointerEvents('none'),
          )}
          aria-hidden="true"
        />
      )}

      {onToggleStar ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onToggleStar()
          }}
          className={cm.cn(starColumnClass, cm.position('relative'))}
          aria-pressed={thread.starred ?? false}
          aria-label={
            thread.starred
              ? t('meridian.thread.unstar', {}, { defaultValue: 'Remove star' })
              : t('meridian.thread.star', {}, { defaultValue: 'Add star' })
          }
        >
          {starIcon}
        </button>
      ) : (
        <span className={starColumnClass} aria-hidden="true">
          {starIcon}
        </span>
      )}

      <span
        className={cm.cn(
          cm.w(10),
          cm.h(10),
          cm.flex({ align: 'center', justify: 'center' }),
          cm.fontWeight('bold'),
          cm.textSize('sm'),
          cm.roundedFull,
          cm.flexShrink(0),
          avatarTone(thread.sender),
        )}
        aria-hidden="true"
      >
        {initials}
      </span>

      <span className={cm.cn(cm.flex({ direction: 'col' }), cm.flex1, cm.minW(0), cm.gap(0.5))}>
        <span className={cm.flex({ align: 'center', justify: 'between' })}>
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight(thread.unread ? 'bold' : 'medium'),
              cm.textTruncate,
              cm.textColor('on-surface'),
            )}
          >
            {thread.sender}
          </span>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.sp('ml', 2),
              cm.flexShrink(0),
              cm.tabularNumbers,
              thread.unread
                ? cm.cn(cm.textColor('primary'), cm.fontWeight('bold'))
                : cm.textColor('on-surface-variant'),
            )}
          >
            {thread.timestamp}
          </span>
        </span>
        <span
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight(thread.unread ? 'semibold' : 'medium'),
            cm.textTruncate,
            cm.textColor('on-surface'),
          )}
        >
          {thread.subject}
        </span>
        <span
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('xs'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {thread.hasAttachment && (
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
              attach_file
            </span>
          )}
          <span className={cm.cn(cm.textTruncate, cm.flexFactor(1))}>{thread.snippet}</span>
        </span>
        {thread.labels && thread.labels.length > 0 && (
          <span className={cm.cn(cm.flex({ gap: 'xs' }), cm.sp('mt', 1))}>
            {thread.labels.map((l) => (
              <span
                key={l.name}
                className={cm.cn(
                  cm.sp('px', 2),
                  cm.fontWeight('bold'),
                  cm.roundedFull,
                  cm.textSize({ px: 10 }),
                  cm.sp('py', 0.5),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  LABEL_TONES[l.tone ?? 'receipt'],
                )}
              >
                {l.name}
              </span>
            ))}
          </span>
        )}
      </span>
    </div>
  )
}
