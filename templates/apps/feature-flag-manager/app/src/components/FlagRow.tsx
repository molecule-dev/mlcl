import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { EnvironmentBadge, type EnvTone } from './EnvironmentBadge.js'
import { FlagToggle, type FlagToggleState } from './FlagToggle.js'
import { RolloutBar } from './RolloutBar.js'

/**
 * Editorial flag row — terminal-aesthetic dark surface with a status
 * `border-l-4` accent, mono flag key, name, env badges, rollout bar,
 * and stale-flag indicator dot. The whole row links to `/flags/:key`.
 *
 * Translated from ci-cd-dashboard's PipelineRow editorial-row treatment
 * (border-l-4 + dark surface + mono columns + hover translate-y) and
 * personal-finance's AccountRecentTransactions row hover lift.
 */

export interface FlagRowData {
  /** Database UUID. Optional for fixture rows used in non-interactive contexts (Landing). */
  id?: string
  /** Routing slug — `/flags/:key`. */
  key: string
  name: string
  description?: string
  flag_type: 'boolean' | 'multivariate' | 'string' | 'number'
  state: FlagToggleState
  rollout_percentage: number
  environments: EnvTone[]
  /** Days since last evaluation — >= 30 surfaces a stale dot. */
  stale_days?: number
  updated_at?: string
  updated_by?: string
}

interface FlagRowProps {
  flag: FlagRowData
  /** When false, renders a non-interactive demo row (used on Landing). */
  linked?: boolean
  /**
   * Narrow-surface layout (Landing hero mockup): always stacked. The desktop
   * row needs ~470px of fixed-width columns (env badges + rollout + updated +
   * toggle); Tailwind breakpoints are viewport-based, not container-based, so
   * inside a ~460px hero card those columns stomp the identity text.
   */
  compact?: boolean
  onToggle?: (flag: FlagRowData) => void
}

const ACCENT: Record<FlagToggleState, string> = {
  on: 'var(--color-flag-on)',
  off: 'var(--color-flag-off)',
  killed: 'var(--color-flag-killed)',
  scheduled: 'var(--color-targeting-active)',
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
  return `${days}d ago`
}

export function FlagRow({ flag, linked = true, compact = false, onToggle }: FlagRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const accent = ACCENT[flag.state]
  const isStale = (flag.stale_days ?? 0) >= 30

  if (compact) {
    const compactBody = (
      <div
        className={cm.cn(
          'group',
          cm.display('flex'),
          cm.flexDirection('col'),
          cm.gap(2.5),
          cm.cornerRadius('xl'),
          cm.sp('px', 4),
          cm.sp('py', 3.5),
          cm.accentCard({ tone: 'custom' }),
        )}
        style={{
          backgroundColor: 'rgba(30, 34, 53, 0.6)',
          border: '1px solid rgba(30, 41, 59, 0.8)',
          ['--mol-accent' as string]: accent,
        }}
        data-mol-id={`flag-row-${flag.key}`}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
          {isStale ? (
            <span
              className={cm.cn(cm.h(2), cm.w(2), cm.cornerRadius('full'), cm.flexShrink(0))}
              style={{
                backgroundColor: 'var(--color-stale-flag)',
                boxShadow: '0 0 8px rgba(249, 115, 22, 0.6)',
              }}
              aria-label={t('flagRow.staleAria', {}, { defaultValue: 'Stale flag' })}
            />
          ) : null}
          <p
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize({ px: 13 }),
              cm.fontWeight('bold'),
              cm.textColor('on-surface'),
              cm.textTruncate,
              cm.flexFactor(1),
              cm.minW(0),
            )}
          >
            {flag.key}
          </p>
          <span
            className={cm.cn(
              cm.accentCardLabel({ tone: 'custom' }),
              cm.fontFamily('mono'),
              cm.flexShrink(0),
            )}
          >
            {flag.flag_type}
          </span>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.flexShrink(0))}>
            {flag.environments.map((env) => (
              <EnvironmentBadge key={env} tone={env} compact />
            ))}
          </div>
          <div data-flag-toggle className={cm.cn(cm.flexShrink(0))}>
            <FlagToggle
              state={flag.state}
              onClick={onToggle ? () => onToggle(flag) : undefined}
              hideLabel
              ariaLabel={t(
                'flagRow.toggleAria',
                { key: flag.key },
                { defaultValue: 'Toggle {{key}}' },
              )}
            />
          </div>
        </div>
        <div>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface'),
              cm.textTruncate,
            )}
          >
            {flag.name}
          </p>
          {flag.description ? (
            <p
              className={cm.cn(
                cm.sp('mt', 0.5),
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
                cm.textTruncate,
              )}
            >
              {flag.description}
            </p>
          ) : null}
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
          <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
            <RolloutBar percent={flag.rollout_percentage} showLabel={false} />
          </div>
          <p
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textColor('on-surface'),
              cm.flexShrink(0),
            )}
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {flag.rollout_percentage}%
          </p>
          <span
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize({ px: 11 }),
              cm.textColor('on-surface-variant'),
              cm.flexShrink(0),
            )}
          >
            {flag.updated_at ? fmtRelative(flag.updated_at) : '—'}
          </span>
        </div>
      </div>
    )
    if (!linked) return compactBody
    return (
      <Link
        to={`/flags/${flag.key}`}
        onClick={(e) => {
          if (e.target instanceof Element && e.target.closest('[data-flag-toggle]')) {
            e.preventDefault()
          }
        }}
      >
        {compactBody}
      </Link>
    )
  }

  const body = (
    <div
      className={cm.cn(
        'group',
        cm.display('flex'),
        cm.flexDirection('col'),
        cm.gap(3),
        cm.cornerRadius('xl'),
        cm.sp('px', 5),
        cm.sp('py', 4),
        cm.transition('all'),
        cm.when({ from: 'md' }).flexDirection('row'),
        cm.when({ from: 'md' }).alignItems('center'),
        cm.when({ from: 'md' }).gap(4),
        cm.accentCard({ tone: 'custom' }),
        linked &&
          cm.cn(
            cm.when({ on: 'hover' }).translateY(-0.5),
            cm.when({ on: 'hover' }).shadow('lg'),
            cm.cursor('pointer'),
          ),
      )}
      style={{
        backgroundColor: 'rgba(30, 34, 53, 0.6)',
        border: '1px solid rgba(30, 41, 59, 0.8)',
        ['--mol-accent' as string]: accent,
      }}
      data-mol-id={`flag-row-${flag.key}`}
    >
      {/* Identity */}
      <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
        <div className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
          {isStale ? (
            <span
              className={cm.cn(cm.h(2), cm.w(2), cm.cornerRadius('full'), cm.flexShrink(0))}
              style={{
                backgroundColor: 'var(--color-stale-flag)',
                boxShadow: '0 0 8px rgba(249, 115, 22, 0.6)',
              }}
              aria-label={t('flagRow.staleAria', {}, { defaultValue: 'Stale flag' })}
            />
          ) : null}
          <p
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize({ px: 14 }),
              cm.fontWeight('bold'),
              cm.textColor('on-surface'),
              cm.textTruncate,
            )}
          >
            {flag.key}
          </p>
          <span className={cm.cn(cm.accentCardLabel({ tone: 'custom' }), cm.fontFamily('mono'))}>
            {flag.flag_type}
          </span>
        </div>
        <p
          className={cm.cn(
            cm.sp('mt', 1),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.textColor('on-surface'),
            cm.textTruncate,
          )}
        >
          {flag.name}
        </p>
        {flag.description ? (
          <p
            className={cm.cn(
              cm.sp('mt', 0.5),
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.textTruncate,
            )}
          >
            {flag.description}
          </p>
        ) : null}
      </div>

      {/* Environment badges */}
      <div
        className={cm.cn(cm.flex({ align: 'center', gap: 'xs', wrap: 'wrap' }), cm.flexShrink(0))}
      >
        {flag.environments.map((env) => (
          <EnvironmentBadge key={env} tone={env} compact />
        ))}
      </div>

      {/* Rollout */}
      <div
        className={cm.cn(
          cm.display('hidden'),
          cm.when({ from: 'md' }).display('block'),
          cm.w(32),
          cm.flexShrink(0),
        )}
      >
        <RolloutBar percent={flag.rollout_percentage} showLabel={false} />
        <p
          className={cm.cn(
            cm.sp('mt', 1.5),
            cm.textAlign('right'),
            cm.fontFamily('mono'),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textColor('on-surface'),
          )}
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {flag.rollout_percentage}%
        </p>
      </div>

      {/* Updated */}
      <div
        className={cm.cn(
          cm.display('hidden'),
          cm.when({ from: 'xl' }).display('flex'),
          cm.flexShrink(0),
          cm.flexDirection('col'),
          cm.alignItems('end'),
          cm.w(28),
        )}
      >
        <span
          className={cm.cn(
            cm.textSize({ px: 9 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('flagRow.updated', {}, { defaultValue: 'Updated' })}
        </span>
        <span
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize('xs'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {flag.updated_at ? fmtRelative(flag.updated_at) : '—'}
        </span>
      </div>

      {/* Toggle — single handler on FlagToggle's <button>. Clicks inside
          this cluster must not navigate the parent <Link>; the Link's own
          onClick guard (below) checks for [data-flag-toggle] ancestry and
          calls preventDefault, so onToggle fires exactly once and the row
          does not navigate. */}
      <div data-flag-toggle className={cm.cn(cm.flexShrink(0))}>
        <FlagToggle
          state={flag.state}
          onClick={onToggle ? () => onToggle(flag) : undefined}
          hideLabel
          ariaLabel={t('flagRow.toggleAria', { key: flag.key }, { defaultValue: 'Toggle {{key}}' })}
        />
      </div>

      {linked ? (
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
      ) : null}
    </div>
  )

  if (!linked) return body
  return (
    <Link
      to={`/flags/${flag.key}`}
      onClick={(e) => {
        // Clicks originating in the toggle cluster flip the flag; they must
        // not also navigate the row.
        if (e.target instanceof Element && e.target.closest('[data-flag-toggle]')) {
          e.preventDefault()
        }
      }}
    >
      {body}
    </Link>
  )
}
