/**
 * Live results gradient hero — cyan→primary-container gradient card showing
 * a poll's title, live participant count (frosted-glass pill with pulsing
 * dot), and a vertical stack of results bars. Each bar is 40px tall with an
 * 8px radius, label + tabular-nums vote count + percentage, and a leading
 * option highlight.
 *
 * Translated from applicant-tracking's PipelineFunnelHero (gradient hero
 * with frosted total pill, decorative orbs, bar list) — recoloured to the
 * cyan civic palette and tuned for poll results semantics from DESIGN.md
 * "Results Bar" + "Participant Counter".
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface LiveResultsOption {
  id: string
  label: string
  votes: number
  /** Override bar fill color for ranked / categorical contrast. */
  color?: string
}

interface LiveResultsHeroProps {
  title: string
  eyebrow: string
  /** Total ballots cast — drives the "live" pill on the right. */
  totalVotes: number
  /** "Live" / "Closed" / "Scheduled" — single-word state for the pill. */
  state?: 'live' | 'closed' | 'scheduled'
  options: LiveResultsOption[]
  /** Optional caption under the bars (e.g. "Quorum 64% met · closes in 2h"). */
  caption?: string
}

export function LiveResultsHero({
  title,
  eyebrow,
  totalVotes,
  state = 'live',
  options,
  caption,
}: LiveResultsHeroProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const max = Math.max(...options.map((o) => o.votes), 1)
  const total = Math.max(
    options.reduce((acc, o) => acc + o.votes, 0),
    1,
  )
  const leadingId = options.reduce<string | null>(
    (best, o) =>
      best === null || o.votes > (options.find((x) => x.id === best)?.votes ?? 0) ? o.id : best,
    null,
  )

  return (
    <section
      className={cm.cn(
        cm.sp('p', 8),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius({ rem: 2 }),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientTo('primary-container'),
        cm.shadow('md'),
        cm.shadowColor('primary', 20),
      )}
      data-mol-id="live-results-hero"
    >
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -20),
          cm.offset('bottom', -20),
          cm.h(80),
          cm.w(80),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 10),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
      />
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('left', -16),
          cm.offset('top', -20),
          cm.h(64),
          cm.w(64),
          cm.cornerRadius('full'),
          cm.bgColor('secondary-fixed', 20),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
      />
      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.flex({ align: 'start', justify: 'between', wrap: 'wrap', gap: 'md' }),
        )}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-primary', 70),
            )}
          >
            {eyebrow}
          </p>
          <h2
            className={cm.cn(
              cm.sp('mt', 1),
              cm.textSize('2xl'),
              cm.when({ from: 'md' }).textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-primary'),
            )}
          >
            {title}
          </h2>
        </div>
        <div
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 15),
            cm.backdropBlur('md'),
            cm.borderWidth(),
            cm.borderColor('surface', undefined, 10),
          )}
        >
          <span
            className={cm.cn(
              cm.display('inline-block'),
              cm.h(2),
              cm.w(2),
              cm.cornerRadius('full'),
              state === 'live' && cm.animation('pulse'),
            )}
            style={{
              backgroundColor:
                state === 'live'
                  ? 'var(--mol-color-success)'
                  : state === 'scheduled'
                    ? 'var(--mol-color-warning)'
                    : 'var(--color-outline)',
              boxShadow:
                state === 'live'
                  ? '0 0 0 3px color-mix(in srgb, var(--mol-color-success) 30%, transparent)'
                  : undefined,
            }}
            aria-hidden="true"
          />
          <span
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-primary', 70),
            )}
          >
            {state === 'live'
              ? t('liveResultsHero.live', {}, { defaultValue: 'Live · ballots cast' })
              : state === 'closed'
                ? t('liveResultsHero.closed', {}, { defaultValue: 'Closed · final tally' })
                : t('liveResultsHero.scheduled', {}, { defaultValue: 'Scheduled · opens soon' })}
          </span>
          <span
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('extrabold'),
              cm.tabularNumbers,
              cm.letterSpacing('tight'),
              cm.textColor('on-primary'),
            )}
          >
            {totalVotes.toLocaleString()}
          </span>
        </div>
      </div>

      <ul
        className={cm.cn(
          cm.sp('mt', 6),
          cm.position('relative'),
          cm.zIndex(10),
          cm.spaceBetween(3, 'vertical'),
        )}
      >
        {options.map((o) => {
          const pct = Math.round((o.votes / total) * 100)
          const widthPct = Math.max((o.votes / max) * 100, 2)
          const isLeading = o.id === leadingId
          return (
            <li key={o.id}>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between' }),
                  cm.textSize('sm'),
                  cm.sp('mb', 1),
                )}
              >
                <span
                  className={cm.cn(
                    cm.fontWeight('semibold'),
                    cm.textColor('on-primary'),
                    cm.textTruncate,
                  )}
                >
                  {o.label}
                </span>
                <span
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.fontWeight('bold'),
                    cm.tabularNumbers,
                    cm.textColor('on-primary'),
                  )}
                >
                  {o.votes.toLocaleString()}
                  <span className={cm.cn(cm.sp('ml', 2), cm.opacity(70))}>{pct}%</span>
                </span>
              </div>
              <div
                className={cm.cn(
                  cm.h(10),
                  cm.overflow('hidden'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('surface', 15),
                )}
                role="progressbar"
                aria-label={t(
                  'liveResultsHero.optionShare',
                  { option: o.label },
                  { defaultValue: '{{option}} vote share' },
                )}
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className={cm.cn(
                    cm.h('full'),
                    cm.cornerRadius('lg'),
                    cm.transition('all'),
                    cm.duration(500),
                    cm.ease('out'),
                  )}
                  style={{
                    width: `${widthPct}%`,
                    background: o.color
                      ? o.color
                      : isLeading
                        ? 'linear-gradient(90deg, var(--mol-color-success) 0%, color-mix(in srgb, var(--mol-color-success) 70%, white) 100%)'
                        : 'linear-gradient(90deg, var(--color-surface-container-highest) 0%, color-mix(in srgb, var(--color-surface-container-highest) 70%, transparent) 100%)',
                    boxShadow: isLeading
                      ? `0 0 16px color-mix(in srgb, var(--mol-color-success) 45%, transparent)`
                      : undefined,
                  }}
                />
              </div>
            </li>
          )
        })}
      </ul>

      {caption ? (
        <p
          className={cm.cn(
            cm.sp('mt', 6),
            cm.position('relative'),
            cm.zIndex(10),
            cm.textSize({ px: 11 }),
            cm.fontWeight('semibold'),
            cm.letterSpacing('wide'),
            cm.textColor('on-primary', 80),
          )}
        >
          {caption}
        </p>
      ) : null}
    </section>
  )
}
