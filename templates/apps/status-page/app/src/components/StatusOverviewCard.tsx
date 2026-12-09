import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import type { ComponentStatus } from './StatusPill.js'

/**
 * Overall status hero card — gradient background keyed to the worst
 * current status, decorative blurred orb, large extrabold headline,
 * mono component-count + last-updated metadata, frosted-glass uptime
 * pill on the right.
 *
 * Translated from personal-finance's NetWorthCard (gradient bg + orbs
 * + frosted-glass change pill + huge mono number) and recoloured to
 * Vigil's emerald/indigo palette via DESIGN.md.
 */

type AggregateStatus = 'all_operational' | ComponentStatus

const TONE: Record<
  AggregateStatus,
  { gradFrom: string; gradTo: string; orb: string; pill: string }
> = {
  all_operational: {
    gradFrom: 'rgba(16, 185, 129, 0.45)',
    gradTo: 'rgba(99, 102, 241, 0.20)',
    orb: 'rgba(16, 185, 129, 0.40)',
    pill: '#6ee7b7',
  },
  operational: {
    gradFrom: 'rgba(16, 185, 129, 0.45)',
    gradTo: 'rgba(99, 102, 241, 0.20)',
    orb: 'rgba(16, 185, 129, 0.40)',
    pill: '#6ee7b7',
  },
  degraded_performance: {
    gradFrom: 'rgba(245, 158, 11, 0.40)',
    gradTo: 'rgba(99, 102, 241, 0.20)',
    orb: 'rgba(245, 158, 11, 0.45)',
    pill: '#fcd34d',
  },
  partial_outage: {
    gradFrom: 'rgba(249, 115, 22, 0.45)',
    gradTo: 'rgba(99, 102, 241, 0.18)',
    orb: 'rgba(249, 115, 22, 0.45)',
    pill: '#fdba74',
  },
  major_outage: {
    gradFrom: 'rgba(239, 68, 68, 0.45)',
    gradTo: 'rgba(99, 102, 241, 0.18)',
    orb: 'rgba(239, 68, 68, 0.45)',
    pill: '#fca5a5',
  },
  under_maintenance: {
    gradFrom: 'rgba(99, 102, 241, 0.45)',
    gradTo: 'rgba(16, 185, 129, 0.20)',
    orb: 'rgba(99, 102, 241, 0.45)',
    pill: '#a5b4fc',
  },
  unknown: {
    gradFrom: 'rgba(71, 85, 105, 0.45)',
    gradTo: 'rgba(15, 23, 42, 0.30)',
    orb: 'rgba(148, 163, 184, 0.30)',
    pill: '#cbd5e1',
  },
}

interface StatusOverviewCardProps {
  status: AggregateStatus
  totalServices: number
  operationalServices: number
  uptimePct90?: number | null
  lastUpdatedAt?: string | null
  headline?: string
  subhead?: string
}

function fmtRelative(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime()
  const minutes = Math.max(0, Math.floor(ms / 60_000))
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

export function StatusOverviewCard({
  status,
  totalServices,
  operationalServices,
  uptimePct90,
  lastUpdatedAt,
  headline,
  subhead,
}: StatusOverviewCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const tone = TONE[status]

  const defaultHeadline =
    status === 'all_operational' || status === 'operational'
      ? t('statusOverviewCard.allOperational', {}, { defaultValue: 'All systems operational' })
      : status === 'under_maintenance'
        ? t(
            'statusOverviewCard.maintenance',
            {},
            { defaultValue: 'Scheduled maintenance in progress' },
          )
        : t(
            'statusOverviewCard.issuesDetected',
            {},
            { defaultValue: 'Some systems are experiencing issues' },
          )

  const defaultSubhead = t(
    'statusOverviewCard.lastUpdated',
    { when: lastUpdatedAt ? fmtRelative(lastUpdatedAt) : 'just now' },
    { defaultValue: 'Live state — updated {{when}}' },
  )

  return (
    <article
      className={cm.cn(cm.position('relative'), cm.overflow('hidden'), cm.cornerRadius({ rem: 2 }))}
      style={{
        backgroundImage: `linear-gradient(135deg, ${tone.gradFrom}, ${tone.gradTo})`,
        backgroundColor: 'var(--mol-color-text-inverse)',
        border: '1px solid var(--color-border-card)',
      }}
      data-mol-id="status-overview-card"
    >
      {/* Decorative blurred orbs */}
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -20),
          cm.offset('bottom', -24),
          cm.h(72),
          cm.w(72),
          cm.cornerRadius('full'),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
        style={{ backgroundColor: tone.orb }}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('left', -20),
          cm.offset('top', -24),
          cm.h(56),
          cm.w(56),
          cm.cornerRadius('full'),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
        style={{ backgroundColor: 'rgba(99, 102, 241, 0.20)' }}
        aria-hidden="true"
      />

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.sp('p', 8),
          cm.when({ from: 'md' }).sp('p', 10),
        )}
      >
        <p
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize({ px: 11 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('white', 70),
          )}
        >
          <span
            className={cm.cn(
              cm.display('inline-block'),
              cm.h(2),
              cm.w(2),
              cm.cornerRadius('full'),
              cm.sp('mr', 2),
              cm.verticalAlign('middle'),
              cm.animation('pulse'),
            )}
            style={{ backgroundColor: tone.pill, boxShadow: `0 0 0 3px ${tone.gradFrom}` }}
            aria-hidden="true"
          />
          {t('statusOverviewCard.eyebrow', {}, { defaultValue: 'service health · live' })}
        </p>

        <div
          className={cm.cn(
            cm.sp('mt', 3),
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'lg' }).gridTemplate([
              { min: 0, max: { fr: 1 } },
              { min: 0, max: 'auto' },
            ]),
            cm.gap(8),
            cm.alignItems('start'),
          )}
        >
          <div>
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.when({ from: 'lg' }).textSize('6xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 0.98 }),
                cm.textColor('white'),
              )}
            >
              {headline ?? defaultHeadline}
            </h2>
            <p
              className={cm.cn(
                cm.sp('mt', 3),
                cm.textSize('base'),
                cm.textColor('white', 75),
                cm.maxW('2xl'),
              )}
            >
              {subhead ?? defaultSubhead}
            </p>

            <dl
              className={cm.cn(
                cm.sp('mt', 6),
                cm.display('flex'),
                cm.flexWrap('wrap'),
                cm.alignItems('end'),
                cm.columnGap(8),
                cm.rowGap(3),
              )}
            >
              <div>
                <dt
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('white', 55),
                  )}
                >
                  {t('statusOverviewCard.servicesUp', {}, { defaultValue: 'Services up' })}
                </dt>
                <dd
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textSize('3xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tighter'),
                    cm.textColor('white'),
                  )}
                >
                  {operationalServices}
                  <span className={cm.cn(cm.opacity(50))}>/{totalServices}</span>
                </dd>
              </div>
              {uptimePct90 != null ? (
                <div>
                  <dt
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('white', 55),
                    )}
                  >
                    {t('statusOverviewCard.uptime90', {}, { defaultValue: '90-day uptime' })}
                  </dt>
                  <dd
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize('3xl'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tighter'),
                      cm.textColor('white'),
                    )}
                  >
                    {uptimePct90.toFixed(2)}
                    <span
                      className={cm.cn(
                        cm.sp('ml', 0.5),
                        cm.textSize('base'),
                        cm.fontWeight('bold'),
                        cm.opacity(70),
                      )}
                    >
                      %
                    </span>
                  </dd>
                </div>
              ) : null}
            </dl>
          </div>

          <div className={cm.cn(cm.display('hidden'), cm.when({ from: 'lg' }).display('block'))}>
            <div
              className={cm.cn(
                cm.cornerRadius('2xl'),
                cm.sp('px', 5),
                cm.sp('py', 4),
                cm.backdropBlur('md'),
              )}
              style={{
                backgroundColor: 'rgba(255,255,255,0.10)',
                border: '1px solid rgba(255,255,255,0.16)',
              }}
            >
              <p
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('white', 65),
                )}
              >
                {t('statusOverviewCard.lastIncident', {}, { defaultValue: 'Last update' })}
              </p>
              <p
                className={cm.cn(
                  cm.sp('mt', 1),
                  cm.fontFamily('mono'),
                  cm.textSize('base'),
                  cm.fontWeight('extrabold'),
                  cm.textColor('white'),
                )}
              >
                {lastUpdatedAt ? fmtRelative(lastUpdatedAt) : '—'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </article>
  )
}
