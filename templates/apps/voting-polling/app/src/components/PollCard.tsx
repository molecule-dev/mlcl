/**
 * Poll feed card — 4px-solid left status border keyed to poll lifecycle, top
 * row with title + question type + status pill, body line with question /
 * response counts, footer with creator avatar, timestamp, and quorum % bar.
 *
 * Translated from crm's RecentActivityCard (avatar + meta line + tinted left
 * border) and personal-finance's ActivityRow (footer separator with bullets).
 * Status border colors come directly from DESIGN.md "Poll Card".
 */
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { type PollStatus, PollStatusPill } from './PollStatusPill.js'

export interface PollCardData {
  id: string
  title: string
  type: 'single-choice' | 'multiple-choice' | 'ranked' | 'open-text' | 'rating'
  status: PollStatus
  question_count: number
  response_count: number
  /** Quorum % met, 0-100. */
  quorum_pct?: number
  creator_initial: string
  creator_name: string
  /** ISO date the poll was created or scheduled. */
  timestamp: string
  /** Optional caption (e.g. "closes in 2h", "open until Mar 14"). */
  caption?: string
}

const STATUS_BORDER: Record<PollStatus, string> = {
  live: 'var(--mol-color-success)',
  scheduled: 'var(--mol-color-warning)',
  closed: 'var(--color-outline)',
  draft: 'var(--mol-color-primary)',
  archived: 'var(--color-on-surface-variant)',
}

const TYPE_LABEL: Record<PollCardData['type'], string> = {
  'single-choice': 'Single choice',
  'multiple-choice': 'Multiple choice',
  ranked: 'Ranked',
  'open-text': 'Open text',
  rating: 'Rating',
}

function fmtRelative(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime()
  if (Number.isNaN(ms)) return iso
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return new Date(iso).toLocaleDateString()
}

interface PollCardProps {
  poll: PollCardData
  /** Override the link target — defaults to /polls/:id. */
  to?: string
}

export function PollCard({ poll, to }: PollCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const href = to ?? `/polls/${poll.id}`
  return (
    <Link
      to={href}
      className={cm.cn(
        cm.sp('p', 5),
        cm.flex({ direction: 'col', gap: 'sm' }),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 20),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.transition('all'),
        cm.accentCard({ tone: 'custom' }),
      )}
      style={{ ['--mol-accent' as string]: STATUS_BORDER[poll.status] }}
      data-mol-id={`poll-card-${poll.id}`}
    >
      <div className={cm.flex({ align: 'start', justify: 'between', gap: 'sm' })}>
        <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
          <p
            className={cm.cn(
              cm.accentCardLabel({ tone: 'custom' }),
              cm.fontWeight('black'),
              cm.letterSpacing('widest'),
            )}
          >
            {t(`pollCard.type.${poll.type}`, {}, { defaultValue: TYPE_LABEL[poll.type] })}
          </p>
          <h3
            className={cm.cn(
              cm.sp('mt', 1),
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
              cm.lineClamp(2),
            )}
          >
            {poll.title}
          </h3>
        </div>
        <PollStatusPill status={poll.status} />
      </div>

      <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
        {t(
          'pollCard.questionsAndResponses',
          { questions: poll.question_count, responses: poll.response_count.toLocaleString() },
          { defaultValue: '{{questions}} questions · {{responses}} responses' },
        )}
      </p>

      {typeof poll.quorum_pct === 'number' ? (
        <div className={cm.cn(cm.sp('mt', 1), cm.flex({ direction: 'col', gap: 'sm' }))}>
          <div className={cm.flex({ align: 'center', justify: 'between' })}>
            <span
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('pollCard.quorum', {}, { defaultValue: 'Quorum' })}
            </span>
            <span
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.tabularNumbers,
                cm.textColor('on-surface'),
              )}
            >
              {poll.quorum_pct}%
            </span>
          </div>
          <div
            className={cm.cn(
              cm.h(1.5),
              cm.overflow('hidden'),
              cm.cornerRadius('full'),
              cm.bgColor('surface-container'),
            )}
          >
            <div
              className={cm.cn(
                cm.h('full'),
                cm.cornerRadius('full'),
                cm.transition('all'),
                cm.duration(500),
              )}
              style={{
                width: `${Math.min(poll.quorum_pct, 100)}%`,
                background:
                  poll.quorum_pct >= 100
                    ? 'var(--mol-color-success)'
                    : poll.quorum_pct >= 50
                      ? 'var(--mol-color-info)'
                      : 'var(--mol-color-warning)',
              }}
            />
          </div>
        </div>
      ) : null}

      <footer
        className={cm.cn(
          cm.sp('pt', 3),
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 20),
          cm.textSize('xs'),
          cm.textColor('on-surface-variant'),
        )}
      >
        <span
          className={cm.cn(
            cm.display('grid'),
            cm.h(7),
            cm.w(7),
            cm.placeItems('center'),
            cm.cornerRadius('full'),
            cm.bgColor('primary', 10),
            cm.textColor('primary'),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
          )}
        >
          {poll.creator_initial}
        </span>
        <span
          className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'), cm.textTruncate)}
        >
          {poll.creator_name}
        </span>
        <span aria-hidden="true" className={cm.opacity(50)}>
          ·
        </span>
        <span className={cm.tabularNumbers}>{fmtRelative(poll.timestamp)}</span>
        {poll.caption ? (
          <>
            <span aria-hidden="true" className={cm.opacity(50)}>
              ·
            </span>
            <span className={cm.cn(cm.fontWeight('semibold'), cm.letterSpacing('tight'))}>
              {poll.caption}
            </span>
          </>
        ) : null}
      </footer>
    </Link>
  )
}
