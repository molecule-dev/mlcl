import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { SecretsManagerLayout } from '../components/SecretsManagerLayout.js'
import { SecretStatusPill, type SecretStatusTone } from '../components/SecretStatusPill.js'

interface RotationApi {
  id: string
  secret_id: string
  scheduled_at: string
  completed_at?: string | null
  status: 'pending' | 'in_progress' | 'completed' | 'failed'
  mode?: 'manual' | 'cron'
  by_actor?: string | null
}

const STATUS_TONE: Record<RotationApi['status'], SecretStatusTone> = {
  pending: 'pending',
  in_progress: 'expiring',
  completed: 'active',
  failed: 'revoked',
}

export function Rotations() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [rotations, setRotations] = useState<RotationApi[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<'all' | RotationApi['status']>('all')

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const res = await http.get<RotationApi[]>('/api/rotations')
        if (!cancelled) setRotations(Array.isArray(res.data) ? (res.data as RotationApi[]) : [])
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'load failed')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [http])

  const visible = useMemo(() => {
    if (statusFilter === 'all') return rotations
    return rotations.filter((r) => r.status === statusFilter)
  }, [rotations, statusFilter])

  const counts = useMemo(
    () => ({
      all: rotations.length,
      pending: rotations.filter((r) => r.status === 'pending').length,
      in_progress: rotations.filter((r) => r.status === 'in_progress').length,
      completed: rotations.filter((r) => r.status === 'completed').length,
      failed: rotations.filter((r) => r.status === 'failed').length,
    }),
    [rotations],
  )

  return (
    <SecretsManagerLayout>
      <div
        className={cm.cn(
          cm.display('flex'),
          cm.flexDirection('col'),
          cm.gap(5),
          cm.sp('p', 6),
          cm.sp('pb', 12),
          cm.when({ from: 'md' }).sp('p', 8),
        )}
      >
        <header className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(2))}>
          <span
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize({ px: 11 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              'text-muted',
            )}
          >
            {t(
              'rotations.kicker',
              { count: rotations.length },
              { defaultValue: `${rotations.length} rotations` },
            )}
          </span>
          <h1
            className={cm.cn(
              cm.fontFamily('headline'),
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              'text-text',
            )}
          >
            {t('rotations.heading', {}, { defaultValue: 'Rotations' })}
          </h1>
          <p className={cm.cn(cm.fontFamily('body'), cm.textSize('sm'), 'text-muted')}>
            {t(
              'rotations.subheading',
              {},
              {
                defaultValue:
                  'Track scheduled, in-flight, and completed secret rotations across every vault.',
              },
            )}
          </p>
        </header>

        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gap(3),
            cm.when({ from: 'sm' }).gridColumns(2),
            cm.when({ from: 'md' }).gridColumns(4),
          )}
        >
          {[
            {
              kicker: t('status.pending', {}, { defaultValue: 'Pending' }),
              value: counts.pending,
              tone: 'var(--color-secret-masked)',
              icon: 'pending',
            },
            {
              kicker: t('status.inProgress', {}, { defaultValue: 'In progress' }),
              value: counts.in_progress,
              tone: 'var(--color-secret-expiring)',
              icon: 'progress_activity',
            },
            {
              kicker: t('common.completed', {}, { defaultValue: 'Completed' }),
              value: counts.completed,
              tone: 'var(--color-secret-active)',
              icon: 'verified',
            },
            {
              kicker: t('status.failed', {}, { defaultValue: 'Failed' }),
              value: counts.failed,
              tone: 'var(--color-secret-revoked)',
              icon: 'error',
            },
          ].map((kpi) => (
            <article
              key={kpi.kicker}
              className={cm.cn(
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.gap(1),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('border'),
                cm.bgColor('surface'),
                cm.sp('p', 4),
                cm.accentCard({ tone: 'custom' }),
              )}
              style={{ ['--mol-accent' as string]: kpi.tone }}
            >
              <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
                <span
                  className={cm.cn(cm.accentCardLabel({ tone: 'custom' }), cm.fontFamily('mono'))}
                >
                  {kpi.kicker}
                </span>
                <span
                  aria-hidden="true"
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.h(7),
                    cm.w(7),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.cornerRadius('md'),
                  )}
                  style={{ backgroundColor: `${kpi.tone}1f`, color: kpi.tone }}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>
                    {kpi.icon}
                  </span>
                </span>
              </div>
              <span
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize('3xl'),
                  cm.fontWeight('extrabold'),
                  cm.tabularNumbers,
                  'text-text',
                )}
              >
                {kpi.value}
              </span>
            </article>
          ))}
        </div>

        <div
          className={cm.cn(
            cm.display('flex'),
            cm.flexWrap('wrap'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.fontFamily('mono'),
            cm.textSize('xs'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
          )}
        >
          {(['all', 'pending', 'in_progress', 'completed', 'failed'] as const).map((key) => (
            <button
              type="button"
              key={key}
              onClick={() => setStatusFilter(key)}
              data-mol-id={`rotations-filter-${key}`}
              aria-pressed={statusFilter === key}
              className={cm.cn(
                cm.cornerRadius('default'),
                cm.borderWidth(),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.transition('colors'),
                statusFilter === key
                  ? cm.cn(
                      cm.borderColor('primary', undefined, 30),
                      cm.bgColor('primary', 10),
                      cm.textColor('primary'),
                    )
                  : cm.cn(
                      cm.borderColor('border'),
                      'text-muted',
                      cm.when({ on: 'hover' }).borderColor('primary', undefined, 30),
                      'hover:text-text',
                    ),
              )}
            >
              {key === 'all' ? t('status.all', {}, { defaultValue: 'All' }) : key.replace('_', ' ')}
            </button>
          ))}
        </div>

        {loading ? (
          <div
            data-mol-id="rotations-loading"
            className={cm.cn(
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('border'),
              cm.bgColor('surface'),
              cm.sp('p', 6),
              cm.textAlign('center'),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              'text-muted',
            )}
          >
            {t('rotations.loading', {}, { defaultValue: 'Loading rotations…' })}
          </div>
        ) : error ? (
          <div
            data-mol-id="rotations-error"
            className={cm.cn(
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('error', undefined, 40),
              cm.bgColor('error', 10),
              cm.sp('p', 4),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.textColor('error'),
            )}
          >
            {error}
          </div>
        ) : visible.length === 0 ? (
          <div
            data-mol-id="rotations-empty"
            className={cm.cn(
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderStyle('dashed'),
              cm.borderColor('border'),
              cm.bgColor('surface'),
              cm.sp('p', 10),
              cm.textAlign('center'),
            )}
          >
            <span
              aria-hidden="true"
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 28 }), 'text-muted')}
            >
              autorenew
            </span>
            <p className={cm.cn(cm.fontFamily('body'), cm.textSize('sm'), 'text-muted')}>
              {t(
                'rotations.empty',
                {},
                {
                  defaultValue:
                    'No rotations recorded yet — rotate a secret to populate this view.',
                },
              )}
            </p>
            <Link
              to="/vaults"
              className={cm.cn(
                cm.fontFamily('headline'),
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('rotations.gotoVaults', {}, { defaultValue: 'Open vaults' })}
            </Link>
          </div>
        ) : (
          <section
            className={cm.cn(
              cm.overflow('hidden'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('border'),
              cm.bgColor('surface'),
            )}
          >
            <header
              className={cm.cn(
                cm.display('flex'),
                cm.h(9),
                cm.alignItems('center'),
                cm.gap(3),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor('border'),
                cm.bgColor('surface-secondary'),
                cm.sp('px', 4),
                cm.fontFamily('mono'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                'text-muted',
              )}
            >
              <span className={cm.cn(cm.w(24))}>
                {t('nav.status', {}, { defaultValue: 'Status' })}
              </span>
              <span className={cm.cn(cm.flexFactor(1))}>
                {t('rotations.col.secret', {}, { defaultValue: 'Secret' })}
              </span>
              <span
                className={cm.cn(
                  cm.display('hidden'),
                  cm.w(24),
                  cm.when({ from: 'md' }).display('inline'),
                )}
              >
                {t('rotations.col.mode', {}, { defaultValue: 'Mode' })}
              </span>
              <span className={cm.cn(cm.w(44), cm.textAlign('right'))}>
                {t('rotations.col.scheduled', {}, { defaultValue: 'Scheduled' })}
              </span>
              <span
                className={cm.cn(
                  cm.display('hidden'),
                  cm.w(44),
                  cm.textAlign('right'),
                  cm.when({ from: 'md' }).display('inline'),
                )}
              >
                {t('common.completed', {}, { defaultValue: 'Completed' })}
              </span>
            </header>
            <ol data-mol-id="rotations-list">
              {visible.map((r) => (
                <li
                  key={r.id}
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(3),
                    cm.borderWidth(undefined, 'bottom'),
                    cm.borderColor('border', undefined, 60),
                    cm.sp('px', 4),
                    cm.sp('py', 2.5),
                    cm.when({ last: true }).borderWidth(0, 'bottom'),
                  )}
                >
                  <span className={cm.cn(cm.w(24))}>
                    <SecretStatusPill tone={STATUS_TONE[r.status]} label={r.status} compact />
                  </span>
                  <span
                    className={cm.cn(
                      cm.flexFactor(1),
                      cm.textTruncate,
                      cm.fontFamily('mono'),
                      cm.textSize('xs'),
                      'text-text',
                    )}
                  >
                    <Link
                      to={`/secrets/${r.secret_id}`}
                      className={cm.cn(cm.when({ on: 'hover' }).textColor('primary'))}
                    >
                      {r.secret_id}
                    </Link>
                  </span>
                  <span
                    className={cm.cn(
                      cm.display('hidden'),
                      cm.w(24),
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 11 }),
                      'text-muted',
                      cm.when({ from: 'md' }).display('inline'),
                    )}
                  >
                    {r.mode ?? '—'}
                  </span>
                  <span
                    className={cm.cn(
                      cm.w(44),
                      cm.textAlign('right'),
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 11 }),
                      'text-muted',
                    )}
                  >
                    {new Date(r.scheduled_at).toLocaleString()}
                  </span>
                  <span
                    className={cm.cn(
                      cm.display('hidden'),
                      cm.w(44),
                      cm.textAlign('right'),
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 11 }),
                      'text-muted',
                      cm.when({ from: 'md' }).display('inline'),
                    )}
                  >
                    {r.completed_at ? new Date(r.completed_at).toLocaleString() : '—'}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
    </SecretsManagerLayout>
  )
}

export default Rotations
