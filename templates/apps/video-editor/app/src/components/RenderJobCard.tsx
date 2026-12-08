/**
 * Render queue card — list of currently-rendering exports with mono
 * timecode + violet→pink gradient progress bar.
 *
 * Pattern source: animation-tool/RenderQueueCard.tsx; structurally identical
 * but tuned to Rushes' palette and "render daemon" voice.
 */
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface RenderJob {
  id: string
  filename: string
  /** 0–100 inclusive; null/undefined → queued. */
  progress: number | null
  /** Estimated remaining time. */
  eta?: string
  /** Optional preset label ("4K · H.264", "1080p · ProRes"). */
  preset?: string
}

interface RenderJobCardProps {
  jobs: RenderJob[]
  loading?: boolean
  error?: string | null
  /** Hide the trailing "View all" link (used inside the export queue page). */
  hideViewAll?: boolean
}

export function RenderJobCard({ jobs, loading, error, hideViewAll = false }: RenderJobCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <section
      className={cm.cn(
        cm.sp('p', 5),
        cm.stack(4),
        cm.cornerRadius('xl'),
        cm.bgColor({ var: '--video-panel-bg' }),
        cm.borderWidth(),
        cm.borderColor({ var: '--video-border-subtle' }),
      )}
    >
      <header className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
        <h3
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.textColor({ var: '--video-text-primary' }),
          )}
        >
          {t('renderJobCard.title', {}, { defaultValue: 'Render queue' })}
        </h3>
        <span
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor({ var: '--video-link-hover' }),
          )}
        >
          {t(
            'renderJobCard.jobCount',
            { count: jobs.length },
            { defaultValue: '{{count}} active' },
          )}
        </span>
      </header>

      {loading && (
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.textMuted,
            cm.fontFamily('mono'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
          )}
        >
          {t('renderJobCard.loading', {}, { defaultValue: 'Polling render daemon…' })}
        </p>
      )}

      {error && (
        <p
          role="alert"
          className={cm.cn(
            cm.textSize('xs'),
            cm.textColor({ var: '--video-error-text' }),
            cm.fontFamily('mono'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
          )}
        >
          {error}
        </p>
      )}

      {!loading && !error && jobs.length === 0 && (
        <p className={cm.cn(cm.textSize('xs'), cm.textMuted)}>
          {t(
            'renderJobCard.empty',
            {},
            { defaultValue: 'Queue is clear. Export a project to start a new render.' },
          )}
        </p>
      )}

      <ul className={cm.stack(4)}>
        {jobs.map((job) => {
          const queued = job.progress == null
          const pct = queued ? 0 : Math.max(0, Math.min(100, job.progress!))
          return (
            <li key={job.id} className={cm.stack(1)}>
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between' }),
                  cm.textSize('xs'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.textColor({ var: '--video-text-primary' }),
                    cm.textTruncate,
                    cm.sp('pr', 2),
                    cm.fontFamily('mono'),
                  )}
                >
                  {job.filename}
                </span>
                <span
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textColor({ var: '--video-text-muted-alt' }),
                  )}
                >
                  {queued ? t('status.queued', {}, { defaultValue: 'Queued' }) : `${pct}%`}
                </span>
              </div>
              <div
                className={cm.cn(
                  cm.h(1.5),
                  cm.w('full'),
                  cm.bgColor({ var: '--video-input-bg' }),
                  cm.cornerRadius('full'),
                  cm.overflow('hidden'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.h('full'),
                    cm.cornerRadius('full'),
                    cm.gradientDirection('r'),
                    cm.gradientFrom({ var: '--video-cta-from' }),
                    cm.gradientTo({ var: '--video-cta-to' }),
                    cm.transition('width'),
                    cm.duration(500),
                  )}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
                {job.preset && (
                  <span
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 10 }),
                      cm.textColor({ var: '--video-text-dim' }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                  >
                    {job.preset}
                  </span>
                )}
                {job.eta && (
                  <span
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 10 }),
                      cm.textColor({ var: '--video-text-dim' }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.sp('ml', 'auto'),
                    )}
                  >
                    {t('renderJobCard.eta', { eta: job.eta }, { defaultValue: 'Est. {{eta}}' })}
                  </span>
                )}
              </div>
            </li>
          )
        })}
      </ul>

      {!hideViewAll && jobs.length > 0 && (
        <Link
          to="/export"
          className={cm.cn(
            cm.display('inline-block'),
            cm.sp('py', 2),
            cm.fontFamily('mono'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor({ var: '--video-link' }),
            cm.when({ on: 'hover' }).textColor({ var: '--video-link-hover' }),
            cm.transition('colors'),
            cm.textAlign('center'),
          )}
        >
          {t('renderJobCard.viewAll', {}, { defaultValue: 'Open export queue →' })}
        </Link>
      )}
    </section>
  )
}

export default RenderJobCard
