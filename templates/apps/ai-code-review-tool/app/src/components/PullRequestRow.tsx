import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type PRStatus = 'open' | 'merged' | 'closed' | 'draft'

export interface PullRequest {
  id: string
  title: string
  repo: string
  branch?: string
  status: PRStatus
  /** AI quality score, 0-10. */
  score: number | null
  additions: number
  deletions: number
  files: number
  /** ISO timestamp. */
  createdAt: string
  authorAvatar?: string | null
  authorName?: string
}

interface PullRequestRowProps {
  pr: PullRequest
  /** Render in dense mode (table-like). */
  dense?: boolean
}

const STATUS_TINT: Record<PRStatus, { bg: string; text: string; label: string }> = {
  open: {
    get bg() {
      return getClassMap().bgColor('emerald-500', 15)
    },
    get text() {
      return getClassMap().textColor('success')
    },
    label: 'Open',
  },
  merged: {
    get bg() {
      return getClassMap().bgColor('violet-500', 15)
    },
    get text() {
      return getClassMap().textColor('violet-600')
    },
    label: 'Merged',
  },
  closed: {
    get bg() {
      return getClassMap().bgColor('red-500', 15)
    },
    get text() {
      return getClassMap().textColor('error')
    },
    label: 'Closed',
  },
  draft: {
    get bg() {
      return getClassMap().bgColor('slate-400', 15)
    },
    get text() {
      return getClassMap().textColor('on-surface-variant')
    },
    label: 'Draft',
  },
}

/**
 * Editorial PR list-item — title + repo + status pill + +/- stats +
 * AI score chip + relative timestamp. Tap-to-detail.
 *
 * Translated from api-documentation's EndpointsList row anatomy
 * (method-tinted left badge + monospace path + truncated summary +
 * meta on the right + arrow_forward affordance), recoloured with PR
 * semantic states and Refract violet accents.
 */
export function PullRequestRow({ pr, dense = false }: PullRequestRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const tint = STATUS_TINT[pr.status]
  const date = new Date(pr.createdAt)

  return (
    <Link
      to={`/prs/${pr.id}`}
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'md' }),
        cm.sp('px', 5),
        cm.sp('py', dense ? 3 : 4),
        'group',
        cm.when({ on: 'hover' }).bgColor('surface-container-low'),
        cm.transition('colors'),
      )}
      data-mol-id={`pr-row-${pr.id}`}
    >
      <span
        className={cm.cn(
          cm.sp('px', 2.5),
          cm.sp('py', 1),
          cm.cornerRadius('md'),
          cm.textSize({ px: 10 }),
          cm.fontWeight('extrabold'),
          cm.letterSpacing('widest'),
          cm.fontFamily('mono'),
          cm.flexShrink(0),
          cm.w({ px: 68 }),
          cm.textAlign('center'),
          cm.textTransform('uppercase'),
          tint.bg,
          tint.text,
        )}
      >
        {t(`pullRequestRow.status.${pr.status}`, {}, { defaultValue: tint.label })}
      </span>

      <span className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
        <span className={cm.flex({ align: 'baseline', gap: 'sm', wrap: 'wrap' })}>
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.textColor('on-surface'),
              cm.when({ group: 'hover' }).textColor('primary'),
              cm.transition('colors'),
              cm.textTruncate,
            )}
          >
            {pr.title}
          </span>
        </span>
        <span
          className={cm.cn(
            cm.flex({ align: 'baseline', gap: 'sm' }),
            cm.sp('mt', 1),
            cm.textSize('xs'),
            cm.textColor('on-surface-variant'),
            cm.fontFamily('mono'),
          )}
        >
          <span>{pr.repo}</span>
          {pr.branch ? <span className={cm.opacity(60)}>· {pr.branch}</span> : null}
          {pr.authorName ? <span className={cm.opacity(60)}>· {pr.authorName}</span> : null}
        </span>
      </span>

      <span
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'md' }),
          cm.flexShrink(0),
          cm.fontFamily('mono'),
          cm.tabularNumbers,
          cm.textSize('xs'),
        )}
      >
        <span className={cm.cn(cm.textColor('success'), cm.fontWeight('bold'))}>
          +{pr.additions}
        </span>
        <span className={cm.cn(cm.textColor('error'), cm.fontWeight('bold'))}>-{pr.deletions}</span>
        <span className={cm.textColor('on-surface-variant')}>
          {t('pullRequestRow.files', { count: pr.files }, { defaultValue: '{{count}} f' })}
        </span>
      </span>

      {pr.score !== null ? (
        <span
          className={cm.cn(
            cm.flexShrink(0),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.w(10),
            cm.h(10),
            cm.cornerRadius('full'),
            cm.textSize('xs'),
            cm.fontWeight('extrabold'),
            cm.tabularNumbers,
            cm.borderWidth(2),
          )}
          style={{
            borderColor:
              pr.score >= 8
                ? 'var(--color-score-high)'
                : pr.score >= 5
                  ? 'var(--color-score-mid)'
                  : 'var(--color-score-low)',
            color:
              pr.score >= 8
                ? 'var(--color-score-high)'
                : pr.score >= 5
                  ? 'var(--color-score-mid)'
                  : 'var(--color-score-low)',
          }}
          aria-label={t(
            'pullRequestRow.scoreAria',
            { score: pr.score },
            { defaultValue: 'AI quality score {{score}} / 10' },
          )}
        >
          {pr.score.toFixed(1)}
        </span>
      ) : (
        <span
          className={cm.cn(
            cm.flexShrink(0),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.fontFamily('mono'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('pullRequestRow.scorePending', {}, { defaultValue: '· · ·' })}
        </span>
      )}

      <span
        className={cm.cn(
          cm.flexShrink(0),
          cm.textSize({ px: 10 }),
          cm.tabularNumbers,
          cm.fontFamily('mono'),
          cm.textColor('on-surface-variant'),
          cm.w(20),
          cm.textAlign('right'),
        )}
      >
        {date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
      </span>

      <span
        className={cm.cn(
          cm.iconGlyphFont,
          cm.textColor('on-surface-variant'),
          cm.when({ group: 'hover' }).textColor('primary'),
          cm.when({ group: 'hover' }).translateX(0.5),
          cm.transition('all'),
          cm.textSize('base'),
          cm.flexShrink(0),
        )}
        aria-hidden="true"
      >
        arrow_forward
      </span>
    </Link>
  )
}
