import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { StatusPill } from '../components/StatusPill.js'
import { unwrapList } from '../lib/unwrap.js'

interface MaintenanceWindow {
  id: string
  title: string
  message?: string
  status: 'scheduled' | 'in_progress' | 'verifying' | 'completed'
  scheduled_for: string
  scheduled_until: string
  affected_components: string[]
  scheduled_by: string
  duration_minutes: number
}

const STATUS_LABEL: Record<MaintenanceWindow['status'], string> = {
  scheduled: 'Scheduled',
  in_progress: 'In progress',
  verifying: 'Verifying',
  completed: 'Completed',
}

const STATUS_COLOR: Record<MaintenanceWindow['status'], string> = {
  scheduled: '#6366f1',
  in_progress: '#f59e0b',
  verifying: '#a78bfa',
  completed: '#10b981',
}

function fmtTimestamp(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return `${d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })} ${d.getUTCDate()} · ${d.getUTCHours().toString().padStart(2, '0')}:${d.getUTCMinutes().toString().padStart(2, '0')} UTC`
}

export function MaintenanceDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()

  const [item, setItem] = useState<MaintenanceWindow | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    http
      .get('/api/maintenance')
      .then((res) => {
        if (cancelled) return
        const list = unwrapList<MaintenanceWindow>(res)
        setItem(list.find((w) => w.id === id) ?? list[0] ?? null)
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, id])

  if (loading) {
    return (
      <div
        className={cm.cn(
          cm.sp('px', 8),
          cm.sp('py', 16),
          cm.textCenter,
          cm.textColor('on-surface-variant'),
        )}
      >
        {t('maintenanceDetail.loading', {}, { defaultValue: 'Loading window…' })}
      </div>
    )
  }
  if (!item) {
    return (
      <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>
        {t('maintenanceDetail.notFound', {}, { defaultValue: 'Maintenance window not found.' })}
      </div>
    )
  }

  const accent = STATUS_COLOR[item.status]
  const statusLabel = STATUS_LABEL[item.status]

  const timelineSteps: {
    status: MaintenanceWindow['status']
    label: string
    ts: string
    message: string
  }[] = [
    {
      status: 'scheduled',
      label: STATUS_LABEL.scheduled,
      ts: item.scheduled_for,
      message: `Window scheduled by ${item.scheduled_by}.`,
    },
    {
      status: 'in_progress',
      label: STATUS_LABEL.in_progress,
      ts: item.scheduled_for,
      message: 'Maintenance has begun. Affected components may show degraded behaviour.',
    },
    {
      status: 'verifying',
      label: STATUS_LABEL.verifying,
      ts: item.scheduled_until,
      message: 'Maintenance work complete. Smoke tests in progress.',
    },
    {
      status: 'completed',
      label: STATUS_LABEL.completed,
      ts: item.scheduled_until,
      message: 'Maintenance window closed. All affected components verified healthy.',
    },
  ]
  const reachedIdx = ['scheduled', 'in_progress', 'verifying', 'completed'].indexOf(item.status)

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8))} data-mol-id="page-maintenance-detail">
      <nav className={cm.cn(cm.sp('mb', 6))}>
        <Link
          to="/maintenance"
          className={cm.cn(
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(1.5),
            cm.fontFamily('mono'),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('primary'),
            cm.transition('colors'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            arrow_back
          </span>
          {t('maintenanceDetail.back', {}, { defaultValue: 'All maintenance' })}
        </Link>
      </nav>

      <header
        className={cm.cn(
          cm.cornerRadius('2xl'),
          cm.sp('p', 8),
          cm.sp('mb', 8),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.accentCard({ tone: 'custom' }),
        )}
        style={{
          backgroundColor: 'rgba(30, 41, 59, 0.7)',
          border: '1px solid var(--color-border-card)',
          ['--mol-accent' as string]: accent,
        }}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -24),
            cm.offset('bottom', -24),
            cm.h(72),
            cm.w(72),
            cm.cornerRadius('full'),
            cm.blur('3xl'),
            cm.pointerEvents('none'),
          )}
          style={{ backgroundColor: `${accent}33` }}
          aria-hidden="true"
        />
        <div className={cm.cn(cm.position('relative'))}>
          <div className={cm.flex({ align: 'center', gap: 'sm' })}>
            <span
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('maintenanceDetail.id', { id: item.id }, { defaultValue: 'MN-{{id}}' })}
            </span>
            <StatusPill status="under_maintenance" emphasis label={statusLabel} />
          </div>
          <h1
            className={cm.cn(
              cm.sp('mt', 2),
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {item.title}
          </h1>
          <p className={cm.cn(cm.sp('mt', 3), cm.maxW('2xl'), cm.textColor('on-surface-variant'))}>
            {item.message}
          </p>

          <dl
            className={cm.cn(
              cm.sp('mt', 6),
              cm.display('grid'),
              cm.gridColumns(2),
              cm.when({ from: 'md' }).gridColumns(4),
              cm.columnGap(6),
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
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('maintenanceDetail.window', {}, { defaultValue: 'Window' })}
              </dt>
              <dd
                className={cm.cn(
                  cm.sp('mt', 1),
                  cm.fontFamily('mono'),
                  cm.textSize('sm'),
                  cm.fontWeight('extrabold'),
                )}
              >
                {fmtTimestamp(item.scheduled_for)} → {fmtTimestamp(item.scheduled_until)}
              </dd>
            </div>
            <div>
              <dt
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('form.duration', {}, { defaultValue: 'Duration' })}
              </dt>
              <dd
                className={cm.cn(
                  cm.sp('mt', 1),
                  cm.fontFamily('mono'),
                  cm.textSize('sm'),
                  cm.fontWeight('extrabold'),
                )}
              >
                {item.duration_minutes} min
              </dd>
            </div>
            <div>
              <dt
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('maintenanceDetail.scheduledBy', {}, { defaultValue: 'Scheduled by' })}
              </dt>
              <dd
                className={cm.cn(
                  cm.sp('mt', 1),
                  cm.fontFamily('mono'),
                  cm.textSize('sm'),
                  cm.fontWeight('extrabold'),
                )}
              >
                {item.scheduled_by}
              </dd>
            </div>
            <div>
              <dt
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('form.type', {}, { defaultValue: 'Type' })}
              </dt>
              <dd
                className={cm.cn(
                  cm.sp('mt', 1),
                  cm.fontFamily('mono'),
                  cm.textSize('sm'),
                  cm.fontWeight('extrabold'),
                )}
              >
                Planned maintenance
              </dd>
            </div>
          </dl>

          <div className={cm.cn(cm.sp('mt', 5))}>
            <p
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 2),
              )}
            >
              {t('maintenanceDetail.affected', {}, { defaultValue: 'Affected components' })}
            </p>
            <div className={cm.cn(cm.display('flex'), cm.flexWrap('wrap'), cm.gap(2))}>
              {item.affected_components.map((c) => (
                <span
                  key={c}
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(1),
                    cm.cornerRadius('md'),
                    cm.sp('px', 2.5),
                    cm.sp('py', 1),
                    cm.fontFamily('mono'),
                    cm.textSize('xs'),
                  )}
                  style={{
                    backgroundColor: 'var(--color-border-card)',
                    color: 'var(--color-on-surface-high)',
                  }}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))}
                    aria-hidden="true"
                  >
                    lan
                  </span>
                  {c}
                </span>
              ))}
            </div>
          </div>
        </div>
      </header>

      <section>
        <h2
          className={cm.cn(
            cm.textSize('xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.sp('mb', 4),
          )}
        >
          {t('maintenanceDetail.timelineHeading', {}, { defaultValue: 'Timeline' })}
        </h2>
        <ol
          className={cm.cn(cm.position('relative'), cm.sp('pl', 6))}
          style={{ borderLeft: '2px dotted var(--color-border-card)', marginLeft: 6 }}
        >
          {timelineSteps.map((step, idx) => {
            const reached = idx <= reachedIdx
            const active = idx === reachedIdx
            return (
              <li
                key={step.status}
                className={cm.cn(
                  cm.position('relative'),
                  cm.sp('mb', 7),
                  cm.when({ last: true }).sp('mb', 0),
                )}
              >
                <span
                  className={[
                    cm.position('absolute'),
                    cm.offset('left', { px: -31 }),
                    cm.offset('top', 1.5),
                    cm.h(3.5),
                    cm.w(3.5),
                    cm.cornerRadius('full'),
                    active ? cm.animation('pulse') : '',
                  ].join(' ')}
                  style={{
                    backgroundColor: reached
                      ? STATUS_COLOR[step.status]
                      : 'var(--mol-color-border-secondary)',
                    boxShadow: reached ? `0 0 0 4px ${STATUS_COLOR[step.status]}33` : undefined,
                  }}
                  aria-hidden="true"
                />
                <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                  <span
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('extrabold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                    style={{
                      color: reached ? STATUS_COLOR[step.status] : 'var(--color-text-disabled)',
                    }}
                  >
                    {step.label}
                  </span>
                  <span
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 11 }),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {fmtTimestamp(step.ts)}
                  </span>
                </div>
                <p
                  className={cm.cn(cm.sp('mt', 1.5), cm.textSize('sm'), cm.lineHeight('relaxed'))}
                  style={{
                    color: reached ? 'var(--color-on-surface-high)' : 'var(--color-text-disabled)',
                  }}
                >
                  {step.message}
                </p>
              </li>
            )
          })}
        </ol>
      </section>
    </div>
  )
}
