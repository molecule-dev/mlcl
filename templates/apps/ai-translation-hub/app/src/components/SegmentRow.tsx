import { useEffect, useRef } from 'react'

import { useForm, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type SegmentStatus =
  | 'untranslated'
  | 'draft'
  | 'machine'
  | 'in_review'
  | 'needs_review'
  | 'needs_revision'
  | 'approved'

export interface Segment {
  id: string
  number: number
  source: string
  target: string
  status: SegmentStatus
  /** AI confidence (0-100). */
  confidence: number
  /** Optional translation memory match percentage. */
  tm_match?: number
}

interface SegmentRowProps {
  segment: Segment
  active?: boolean
  onSelect?: (id: string) => void
  /** Edit / persist a new target_text value. Async; called on blur if dirty. */
  onCommit?: (id: string, target: string) => Promise<void> | void
}

/** The status color the target pane's accent bar takes (`--mol-accent`). */
const STATUS_ACCENT: Record<SegmentStatus, string> = {
  untranslated: 'var(--color-outline)',
  draft: 'var(--color-tertiary)',
  machine: 'var(--color-secondary)',
  in_review: 'var(--color-warning)',
  needs_review: 'var(--color-warning)',
  needs_revision: 'var(--color-tertiary)',
  approved: 'var(--color-success)',
}

const STATUS_LABEL: Record<SegmentStatus, string> = {
  untranslated: 'Untranslated',
  draft: 'Draft',
  machine: 'Machine',
  in_review: 'In review',
  needs_review: 'Needs review',
  needs_revision: 'Needs revision',
  approved: 'Approved',
}

const CONFIDENCE_TONE = (c: number): string => {
  const cm = getClassMap()
  if (c >= 90) return cm.textColor('success')
  if (c >= 75) return cm.textColor('warning')
  return cm.textColor('tertiary')
}

/**
 * Side-by-side translation editor row — gutter (segment number),
 * source pane (slate), target pane (indigo tint), status meta. The
 * target pane is an editable textarea so a user can actually type a
 * translation. Edits are debounced/committed on blur via `onCommit`.
 */
export function SegmentRow({ segment, active = false, onSelect, onCommit }: SegmentRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [draft, setDraft, fillDraft] = useForm<{ value: string }>({
    defaultValues: { value: segment.target },
    resetKey: JSON.stringify([segment.id]),
  }).asState('value')
  const dirtyRef = useRef(false)

  useEffect(() => {
    fillDraft(segment.target)
    dirtyRef.current = false
  }, [fillDraft, segment.id, segment.target])

  const handleBlur = async () => {
    if (!onCommit) return
    if (!dirtyRef.current) return
    if (draft === segment.target) return
    dirtyRef.current = false
    try {
      await onCommit(segment.id, draft)
    } catch (_error) {
      // Commit failed — revert the optimistic local draft to the last persisted value.
      setDraft(segment.target)
    }
  }

  return (
    <div
      role={onSelect ? 'button' : undefined}
      tabIndex={onSelect ? 0 : undefined}
      onClick={onSelect ? () => onSelect(segment.id) : undefined}
      onKeyDown={
        onSelect
          ? (e) => {
              if (
                (e.key === 'Enter' || e.key === ' ') &&
                (e.target as HTMLElement).tagName !== 'TEXTAREA'
              ) {
                onSelect(segment.id)
              }
            }
          : undefined
      }
      className={cm.cn(
        cm.flex({ align: 'stretch' }),
        cm.w('full'),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('surface-container'),
        cm.transition('colors'),
        active
          ? cm.cn(
              cm.bgColor('surface-container-highest'),
              cm.borderWidth(2, 'left'),
              cm.borderColor('primary', 'left'),
            )
          : cm.cn(
              cm.borderWidth(2, 'left'),
              cm.borderColor('transparent', 'left'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
            ),
        onSelect ? cm.cursor('pointer') : '',
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'start', justify: 'center' }),
          cm.sp('pt', 4),
          cm.w(10),
          cm.textColor('outline'),
          cm.fontFamily('mono'),
          cm.textSize('xs'),
          cm.userSelect('none'),
        )}
      >
        {segment.number}
      </div>
      <div
        className={cm.cn(
          cm.flex1,
          cm.sp('p', 4),
          'bg-source-pane font-serif-content',
          cm.textColor('on-surface'),
          cm.minW(0),
        )}
      >
        {segment.source}
      </div>
      <div
        className={cm.cn(
          cm.flex1,
          cm.sp('p', 4),
          cm.accentCard({ tone: 'custom' }),
          'bg-target-pane font-serif-content',
          cm.textColor('on-surface'),
          cm.minW(0),
        )}
        style={{ ['--mol-accent' as string]: STATUS_ACCENT[segment.status] }}
      >
        {onCommit ? (
          <textarea
            data-mol-id={`segment-target-${segment.id}`}
            aria-label={t(
              'segmentRow.targetAria',
              { number: segment.number },
              { defaultValue: 'Target translation for segment {{number}}' },
            )}
            value={draft}
            onChange={(e) => {
              dirtyRef.current = true
              setDraft(e.target.value)
            }}
            onClick={(e) => e.stopPropagation()}
            onBlur={() => {
              void handleBlur()
            }}
            placeholder={t('segmentRow.placeholder', {}, { defaultValue: 'Type the translation…' })}
            className={cm.cn(
              cm.w('full'),
              cm.fontWeight('medium'),
              cm.minH({ px: 44 }),
              cm.bgColor('transparent'),
              cm.borderWidth(0),
              cm.when({ on: 'focus' }).ring(0),
              cm.when({ on: 'focus' }).outline('none'),
              cm.resize('none'),
              'font-serif-content',
              cm.textSize('base'),
              cm.when({ part: 'placeholder' }).textColor('outline-variant'),
            )}
            rows={Math.max(1, draft.split('\n').length)}
          />
        ) : (
          <p>{segment.target}</p>
        )}
        <div
          className={cm.cn(cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }), cm.sp('mt', 2))}
        >
          <span
            data-mol-id={`segment-status-${segment.id}`}
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.sp('px', 2),
              cm.sp('py', 0.5),
              cm.cornerRadius('default'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.bgColor('surface-container-low'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              `segmentRow.status.${segment.status}`,
              {},
              { defaultValue: STATUS_LABEL[segment.status] },
            )}
          </span>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontFamily('mono'),
              CONFIDENCE_TONE(segment.confidence),
            )}
          >
            {t(
              'segmentRow.confidence',
              { value: segment.confidence },
              { defaultValue: '{{value}}% confidence' },
            )}
          </span>
          {segment.tm_match !== undefined && (
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontFamily('mono'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'segmentRow.tmMatch',
                { value: segment.tm_match },
                { defaultValue: 'TM {{value}}%' },
              )}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
