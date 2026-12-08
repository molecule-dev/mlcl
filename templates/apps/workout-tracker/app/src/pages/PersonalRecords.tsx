import { useEffect, useMemo, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { ForjaTopBar } from '../components/ForjaTopBar.js'
import { type MuscleGroup, MuscleGroupBadge } from '../components/MuscleGroupBadge.js'
import { getWeightUnit, toDisplayWeight } from '../lib/weight.js'

interface ApiPersonalRecord {
  id: string
  exercise_id: string
  workout_id?: string | null
  kind: '1rm_estimated' | '1rm' | '3rm' | '5rm' | 'max_volume' | 'max_reps'
  value: number | string
  achieved_at: string
}

interface ApiExercise {
  id: string
  name: string
  muscle_group?: string | null
}

const MUSCLE_GROUPS: ReadonlyArray<MuscleGroup> = [
  'chest',
  'back',
  'legs',
  'shoulders',
  'arms',
  'core',
  'cardio',
]

const KIND_FILTERS: Array<{ key: '' | ApiPersonalRecord['kind']; label: string }> = [
  { key: '', label: 'All' },
  { key: '1rm_estimated', label: 'Est. 1RM' },
  { key: '1rm', label: '1RM' },
  { key: '3rm', label: '3RM' },
  { key: '5rm', label: '5RM' },
  { key: 'max_volume', label: 'Max volume' },
  { key: 'max_reps', label: 'Max reps' },
]

function normalizeMuscleGroup(value: unknown): MuscleGroup {
  if (typeof value !== 'string') return 'core'
  const lower = value.toLowerCase()
  for (const g of MUSCLE_GROUPS) if (lower === g) return g
  if (/(quad|ham|glute|calf|leg)/.test(lower)) return 'legs'
  if (/(chest|pec)/.test(lower)) return 'chest'
  if (/(back|lat|trap)/.test(lower)) return 'back'
  if (/(shoulder|delt)/.test(lower)) return 'shoulders'
  if (/(bicep|tricep|arm|forearm)/.test(lower)) return 'arms'
  if (/(core|abs|abdom)/.test(lower)) return 'core'
  if (/(cardio|conditioning|run|row|bike)/.test(lower)) return 'cardio'
  return 'core'
}

function fmtDate(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function PersonalRecords() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [records, setRecords] = useState<ApiPersonalRecord[]>([])
  const [exercises, setExercises] = useState<Map<string, ApiExercise>>(new Map())
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [filterOpen, setFilterOpen] = useState(false)
  const [kind, setKind] = useState<'' | ApiPersonalRecord['kind']>('')

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      try {
        const list = (await http.get<ApiPersonalRecord[]>('/records')).data ?? []
        const exList = (await http.get<ApiExercise[]>('/exercises')).data ?? []
        if (cancelled) return
        setRecords(list)
        setExercises(new Map(exList.map((e) => [e.id, e])))
      } catch (_error) {
        // Fetch failed — surface an inline error instead of a silent blank.
        if (!cancelled) setLoadError(true)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [http])

  const filtered = useMemo(() => {
    return records.filter((r) => (kind ? r.kind === kind : true))
  }, [records, kind])

  const top = useMemo(
    () =>
      [...filtered]
        .sort((a, b) => Number(b.value) - Number(a.value))
        .slice(0, 3)
        .map((r, i) => ({ ...r, rank: i + 1 })),
    [filtered],
  )

  return (
    <>
      <ForjaTopBar
        title={t('forja.records.title', {}, { defaultValue: 'Personal records' })}
        eyebrow={
          <>
            <span
              aria-hidden="true"
              className={cm.cn(cm.iconGlyphFont, cm.textSize('base'), cm.textColor('pr'))}
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              local_fire_department
            </span>
            <span>
              {t(
                'forja.records.eyebrow',
                { count: filtered.length },
                { defaultValue: '{{count}} all-time PRs across every tracked lift' },
              )}
            </span>
          </>
        }
        actions={
          <button
            type="button"
            onClick={() => setFilterOpen((v) => !v)}
            aria-pressed={filterOpen}
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.cornerRadius('full'),
              cm.bgColor('surface'),
              cm.textColor('on-surface'),
              cm.borderWidth(),
              cm.borderColor('outline'),
              cm.when({ on: 'hover' }).bgColor('surface-variant'),
              cm.transition('colors'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wide'),
            )}
          >
            <span aria-hidden="true" className={cm.cn('material-symbols-outlined')}>
              filter_list
            </span>
            {t('forja.records.filter', {}, { defaultValue: 'Filter' })}
          </button>
        }
      />

      {filterOpen ? (
        <div
          aria-label={t('forja.records.filterLabel', {}, { defaultValue: 'PR filter' })}
          className={cm.cn(
            cm.flex({ gap: 'xs' }),
            cm.sp('p', 4),
            cm.cornerRadius('xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline', undefined, 40),
            cm.flexWrap('wrap'),
          )}
        >
          {KIND_FILTERS.map((f) => (
            <button
              key={f.key || 'all'}
              type="button"
              onClick={() => setKind(f.key)}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.cornerRadius('full'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.transition('colors'),
                kind === f.key
                  ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                  : cm.cn(
                      cm.bgColor('surface'),
                      cm.textColor('on-surface'),
                      cm.borderWidth(),
                      cm.borderColor('outline'),
                      cm.when({ on: 'hover' }).bgColor('surface-variant'),
                    ),
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      ) : null}

      {loadError ? (
        <p
          role="alert"
          data-mol-id="load-error"
          className={cm.cn(
            cm.textSize('sm'),
            cm.sp('p', 4),
            cm.cornerRadius('xl'),
            cm.bgColor('error-container'),
            cm.textColor('on-error-container'),
          )}
        >
          {t(
            'common.loadFailed',
            {},
            {
              defaultValue: 'Could not load your data — check your connection and try again.',
            },
          )}
        </p>
      ) : null}

      {loading ? (
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.sp('p', 5),
            cm.cornerRadius('xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline', undefined, 40),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('forja.records.loading', {}, { defaultValue: 'Loading personal records…' })}
        </p>
      ) : filtered.length === 0 ? (
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', gap: 'sm' }),
            cm.sp('p', 8),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderStyle('dashed'),
            cm.borderColor('outline'),
            cm.textAlign('center'),
          )}
        >
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.fontWeight('bold'),
            )}
          >
            {t('forja.records.empty.title', {}, { defaultValue: 'No PRs yet' })}
          </span>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'forja.records.empty.body',
              {},
              {
                defaultValue:
                  'Complete a workout — your best estimated 1RM per exercise is recorded here automatically.',
              },
            )}
          </p>
        </div>
      ) : (
        <>
          <section
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'lg' }).gridColumns(3),
              cm.gap(4),
            )}
          >
            {top.map((pr) => {
              const ex = exercises.get(pr.exercise_id)
              return (
                <article
                  key={pr.id}
                  className={cm.cn(
                    cm.flex({ direction: 'col', gap: 'sm' }),
                    cm.sp('p', 6),
                    cm.cornerRadius('2xl'),
                    cm.textColor('white'),
                    cm.shadow('lg'),
                    cm.position('relative'),
                    cm.overflow('hidden'),
                  )}
                  style={{
                    background:
                      pr.rank === 1
                        ? 'linear-gradient(135deg, #92600a 0%, #78350f 100%)'
                        : pr.rank === 2
                          ? 'linear-gradient(135deg, var(--color-streak-inactive) 0%, var(--mol-color-text-secondary) 100%)'
                          : 'linear-gradient(135deg, #b45309 0%, #78350f 100%)',
                  }}
                >
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('right', -12),
                      cm.offset('top', -12),
                      cm.w(40),
                      cm.h(40),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface', 15),
                      cm.blur('2xl'),
                      cm.pointerEvents('none'),
                    )}
                  />
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing({ em: 0.32 }),
                      cm.textColor('white', 80),
                    )}
                  >
                    #{pr.rank} · {pr.kind.replace('_', ' ').toUpperCase()}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('2xl'),
                      cm.fontWeight('bold'),
                      cm.lineHeight('tight'),
                      cm.letterSpacing('tight'),
                    )}
                  >
                    {ex?.name ??
                      t('forja.records.unknownExercise', {}, { defaultValue: 'Unknown exercise' })}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('5xl'),
                      cm.fontWeight('extrabold'),
                      cm.tabularNumbers,
                      cm.lineHeight('none'),
                      cm.sp('mt', 2),
                    )}
                  >
                    {toDisplayWeight(Number(pr.value))}{' '}
                    <span
                      className={cm.cn(
                        cm.textSize('lg'),
                        cm.textColor('white', 80),
                        cm.fontWeight('semibold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                      )}
                    >
                      {getWeightUnit()}
                    </span>
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('white', 80),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.fontWeight('bold'),
                    )}
                  >
                    {fmtDate(pr.achieved_at)}
                  </span>
                </article>
              )
            })}
          </section>

          <section className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
            <h2
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('forja.records.list.title', {}, { defaultValue: 'All-time leaderboard' })}
            </h2>
            <div
              className={cm.cn(
                cm.overflow('hidden'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface'),
                cm.borderWidth(),
                cm.borderColor('outline', undefined, 40),
              )}
            >
              <table className={cm.cn(cm.w('full'), cm.textSize('sm'))}>
                <thead>
                  <tr className={cm.cn(cm.textColor('on-surface-variant'), cm.textAlign('left'))}>
                    <th
                      className={cm.cn(
                        cm.sp('px', 5),
                        cm.sp('py', 3),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                      )}
                    >
                      Exercise
                    </th>
                    <th
                      className={cm.cn(
                        cm.sp('px', 5),
                        cm.sp('py', 3),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                      )}
                    >
                      Kind
                    </th>
                    <th
                      className={cm.cn(
                        cm.sp('px', 5),
                        cm.sp('py', 3),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                      )}
                    >
                      Date
                    </th>
                    <th
                      className={cm.cn(
                        cm.sp('px', 5),
                        cm.sp('py', 3),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textAlign('right'),
                      )}
                    >
                      Value
                    </th>
                  </tr>
                </thead>
                <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('outline', 40))}>
                  {filtered.map((row) => {
                    const ex = exercises.get(row.exercise_id)
                    return (
                      <tr
                        key={row.id}
                        className={cm.cn(
                          cm.when({ on: 'hover' }).bgColor('surface-variant', 40),
                          cm.transition('colors'),
                        )}
                      >
                        <td className={cm.cn(cm.sp('px', 5), cm.sp('py', 3))}>
                          <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                            <span
                              className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}
                            >
                              {ex?.name ?? '—'}
                            </span>
                            {ex?.muscle_group ? (
                              <MuscleGroupBadge
                                group={normalizeMuscleGroup(ex.muscle_group)}
                                compact
                              />
                            ) : null}
                          </div>
                        </td>
                        <td
                          className={cm.cn(
                            cm.sp('px', 5),
                            cm.sp('py', 3),
                            cm.textColor('on-surface'),
                            cm.textTransform('uppercase'),
                            cm.fontWeight('bold'),
                            cm.letterSpacing('widest'),
                            cm.textSize('xs'),
                          )}
                        >
                          {row.kind.replace('_', ' ')}
                        </td>
                        <td
                          className={cm.cn(
                            cm.sp('px', 5),
                            cm.sp('py', 3),
                            cm.textColor('on-surface-variant'),
                            cm.tabularNumbers,
                          )}
                        >
                          {fmtDate(row.achieved_at)}
                        </td>
                        <td
                          className={cm.cn(
                            cm.sp('px', 5),
                            cm.sp('py', 3),
                            cm.textAlign('right'),
                            cm.textColor('pr-text'),
                            cm.fontWeight('extrabold'),
                            cm.tabularNumbers,
                          )}
                        >
                          {toDisplayWeight(Number(row.value))} {getWeightUnit()}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </>
  )
}
