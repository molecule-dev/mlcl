import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { type PipelineStatus, StatusPill } from './StatusPill.js'

/**
 * Environment card — large gradient-tinted header with environment name,
 * health pill, traffic %, current deploy mono-SHA + branch + author + age,
 * decorative blurred orb, and a vertical timeline of recent deploys.
 *
 * Translated from personal-finance's NetWorthCard hero (gradient bg,
 * decorative orbs, frosted-glass pill, mono numbers) + crm's
 * RecentActivities timeline shape for the deploys list.
 */

type EnvHealth = 'healthy' | 'degraded' | 'down'

interface EnvironmentDeploy {
  sha: string
  status: 'success' | 'failed' | 'rolled_back' | 'queued' | 'running' | 'cancelled'
  deployed_at: string
  /** Required only on the current_deploy. */
  branch?: string
  deployed_by?: string
}

export interface EnvironmentData {
  id: string
  name: string
  url: string
  status: EnvHealth
  traffic_pct: number
  current_deploy: EnvironmentDeploy & { branch: string; deployed_by: string }
  recent_deploys: EnvironmentDeploy[]
}

const TONE: Record<EnvHealth, { gradFrom: string; gradTo: string; accent: string; orb: string }> = {
  healthy: {
    gradFrom: 'var(--color-pill-success-ring)',
    gradTo: 'var(--color-pill-queued-bg)',
    accent: 'var(--color-pill-success-dot)',
    orb: 'var(--color-pill-success-ring)',
  },
  degraded: {
    gradFrom: 'var(--color-pill-degraded-ring)',
    gradTo: 'var(--color-pill-queued-bg)',
    accent: 'var(--color-pill-degraded-dot)',
    orb: 'var(--color-pill-degraded-ring)',
  },
  down: {
    gradFrom: 'var(--color-pill-failed-ring)',
    gradTo: 'var(--color-pill-queued-bg)',
    accent: 'var(--color-pill-failed-dot)',
    orb: 'var(--color-pill-failed-ring)',
  },
}

const DEPLOY_STATUS_TO_PIPELINE: Record<EnvironmentDeploy['status'], PipelineStatus> = {
  success: 'success',
  failed: 'failed',
  rolled_back: 'failed',
  queued: 'queued',
  running: 'running',
  cancelled: 'cancelled',
}

function fmtRelative(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime()
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

interface EnvironmentCardProps {
  environment: EnvironmentData
}

export function EnvironmentCard({ environment }: EnvironmentCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const tone = TONE[environment.status]
  const sha = environment.current_deploy.sha.slice(0, 7)

  return (
    <article
      className={cm.cn(
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius({ rem: 1.5 }),
      )}
      style={{
        backgroundImage: `linear-gradient(135deg, ${tone.gradFrom}, ${tone.gradTo})`,
        backgroundColor: 'var(--color-surface)',
        border: '1px solid rgba(30, 41, 59, 0.8)',
      }}
      data-mol-id={`environment-card-${environment.id}`}
    >
      {/* Decorative blurred orb */}
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -16),
          cm.offset('bottom', -20),
          cm.h(56),
          cm.w(56),
          cm.cornerRadius('full'),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
        style={{ backgroundColor: tone.orb }}
        aria-hidden="true"
      />

      <header className={cm.cn(cm.position('relative'), cm.sp('p', 6), cm.sp('pb', 5))}>
        {/* Wrap allows the traffic pill to drop under the name row on phone
            widths instead of overflowing the card edge. */}
        <div
          className={cm.flex({ align: 'center', justify: 'between', gap: 'sm' })}
          style={{ flexWrap: 'wrap', rowGap: '0.5rem' }}
        >
          <div
            className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(3), cm.minW(0))}
          >
            <h3
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
                cm.textTruncate,
              )}
            >
              {environment.name}
            </h3>
            <StatusPill status={environment.status === 'down' ? 'failed' : environment.status} />
          </div>
          <span
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(1.5),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.cornerRadius('full'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.backdropBlur('md'),
            )}
            style={{ backgroundColor: 'rgba(255,255,255,0.10)', color: 'var(--color-on-surface)' }}
          >
            <span className={cm.fontFamily('mono')}>{environment.traffic_pct}%</span>
            <span className={cm.opacity(70)}>
              {t('environmentCard.traffic', {}, { defaultValue: 'traffic' })}
            </span>
          </span>
        </div>
        <a
          href={environment.url}
          target="_blank"
          rel="noreferrer"
          className={cm.cn(
            cm.sp('mt', 1),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(1),
            cm.sp('py', 1.5),
            cm.fontFamily('mono'),
            cm.textSize('xs'),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('primary'),
            cm.transition('colors'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))} aria-hidden="true">
            link
          </span>
          {environment.url.replace(/^https?:\/\//, '')}
        </a>
      </header>

      <section className={cm.cn(cm.position('relative'), cm.sp('px', 6), cm.sp('pb', 5))}>
        <p
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('environmentCard.currentDeploy', {}, { defaultValue: 'Current deploy' })}
        </p>
        <p
          className={cm.cn(
            cm.sp('mt', 1.5),
            cm.fontFamily('mono'),
            cm.textSize('2xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tighter'),
            cm.textColor('on-surface'),
          )}
        >
          {sha}
        </p>
        <p
          className={cm.cn(
            cm.sp('mt', 1),
            cm.fontFamily('mono'),
            cm.textSize('xs'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span style={{ color: tone.accent }} className={cm.fontWeight('semibold')}>
            {environment.current_deploy.branch}
          </span>
          <span className={cm.cn(cm.sp('mx', 1.5), cm.opacity(50))}>·</span>
          <span>{environment.current_deploy.deployed_by}</span>
          <span className={cm.cn(cm.sp('mx', 1.5), cm.opacity(50))}>·</span>
          <span className={cm.whiteSpace('nowrap')}>
            {fmtRelative(environment.current_deploy.deployed_at)}
          </span>
        </p>
      </section>

      <section
        className={cm.cn(
          cm.position('relative'),
          cm.borderWidth(undefined, 'top'),
          cm.sp('px', 6),
          cm.sp('py', 5),
        )}
        style={{ borderColor: 'rgba(30, 41, 59, 0.8)', backgroundColor: 'rgba(12, 14, 20, 0.35)' }}
      >
        <p
          className={cm.cn(
            cm.sp('mb', 3),
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('environmentCard.recentDeploys', {}, { defaultValue: 'Recent deploys' })}
        </p>
        <ul className={cm.spaceBetween(2.5, 'vertical')}>
          {environment.recent_deploys.slice(0, 3).map((d, idx) => (
            <li
              key={`${d.sha}-${idx}`}
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(3),
                cm.textSize('xs'),
              )}
            >
              <StatusPill status={DEPLOY_STATUS_TO_PIPELINE[d.status]} />
              <span
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface'),
                  cm.flexFactor(1),
                  cm.textTruncate,
                )}
              >
                {d.sha.slice(0, 7)}
              </span>
              <span
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textColor('on-surface-variant'),
                  cm.whiteSpace('nowrap'),
                )}
              >
                {fmtRelative(d.deployed_at)}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </article>
  )
}
