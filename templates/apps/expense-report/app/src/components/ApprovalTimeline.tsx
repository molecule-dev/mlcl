import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Vertical approval-flow timeline — connected nodes with state-colored
 * fills and trailing labels/timestamps. DESIGN.md mandates this be a
 * dedicated component (never collapsed into prose) so it gets first-class
 * treatment here.
 *
 * Translated from the editorial-list pattern in personal-finance and the
 * status-node anatomy from helpdesk-ticketing's TicketDetail timeline.
 */
export type StepState = 'completed' | 'active' | 'pending' | 'rejected'

export interface ApprovalStep {
  id: string
  label: string
  actor?: string
  timestamp?: string
  state: StepState
  note?: string
}

interface ApprovalTimelineProps {
  steps: ApprovalStep[]
}

const STATE_NODE: Record<StepState, string> = {
  get completed() {
    return getClassMap().cn(
      getClassMap().bgColor({ var: '--color-status-approved' }),
      getClassMap().textColor('white'),
    )
  },
  get active() {
    return getClassMap().cn(
      getClassMap().bgColor('primary'),
      getClassMap().textColor('white'),
      getClassMap().ring(4),
      getClassMap().ringColor('primary', 20),
    )
  },
  get pending() {
    return getClassMap().cn(
      getClassMap().bgColor('surface'),
      getClassMap().textColor('on-surface-variant'),
      getClassMap().borderWidth(),
      getClassMap().borderColor('outline-variant'),
    )
  },
  get rejected() {
    return getClassMap().cn(
      getClassMap().bgColor({ var: '--color-status-rejected' }),
      getClassMap().textColor('white'),
    )
  },
}

const STATE_ICON: Record<StepState, string> = {
  completed: 'check',
  active: 'hourglass_top',
  pending: 'circle',
  rejected: 'close',
}

/**
 * The live API sends ISO-8601 timestamps while display-only states arrive
 * as short strings ("In progress", "Pending"). Render ISO values as a
 * compact date and pass anything else through untouched.
 */
const formatTimestamp = (timestamp: string): string => {
  if (!/^\d{4}-\d{2}-\d{2}T/.test(timestamp)) return timestamp
  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return timestamp
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function ApprovalTimeline({ steps }: ApprovalTimelineProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <ol
      data-mol-id="approval-timeline"
      className={cm.cn(cm.flex({ direction: 'col' }), cm.position('relative'))}
    >
      {steps.map((step, index) => {
        const isLast = index === steps.length - 1
        return (
          <li
            key={step.id}
            className={cm.cn(
              cm.flex({ gap: 'md' }),
              cm.sp('pb', isLast ? 0 : 6),
              cm.position('relative'),
            )}
          >
            {!isLast ? (
              <span
                aria-hidden="true"
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('left', 4),
                  cm.offset('top', 9),
                  cm.offset('bottom', 0),
                  cm.w('px'),
                  cm.bgColor('outline-variant', 60),
                )}
              />
            ) : null}
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.position('relative'),
                cm.h(8),
                cm.w(8),
                cm.flexShrink(0),
                cm.cornerRadius('full'),
                STATE_NODE[step.state],
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                {STATE_ICON[step.state]}
              </span>
            </div>
            <div className={cm.cn(cm.flex({ direction: 'col' }), cm.flex1, cm.sp('pt', 1))}>
              <div className={cm.flex({ align: 'baseline', justify: 'between', gap: 'sm' })}>
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {step.label}
                </span>
                {step.timestamp ? (
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.tabularNumbers,
                    )}
                  >
                    {formatTimestamp(step.timestamp)}
                  </span>
                ) : null}
              </div>
              {step.actor ? (
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    'approvalTimeline.actor',
                    { actor: step.actor },
                    { defaultValue: 'by {{actor}}' },
                  )}
                </span>
              ) : null}
              {step.note ? (
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.sp('mt', 2),
                    cm.sp('p', 3),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface-container'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {step.note}
                </p>
              ) : null}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

export default ApprovalTimeline
