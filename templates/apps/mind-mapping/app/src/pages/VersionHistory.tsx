import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface MapVersion {
  id: string
  map_id: string
  snapshot: { nodes?: unknown[]; connections?: unknown[] } | string
  created_by: string | null
  change_summary: string
  created_at: string
}

interface MapDetail {
  id: string
  title: string
}

const formatDate = (iso: string): string => {
  const d = new Date(iso)
  if (isNaN(d.getTime())) return iso
  return d.toLocaleString()
}

const parseSnapshot = (
  snap: MapVersion['snapshot'],
): { nodes: unknown[]; connections: unknown[] } => {
  const obj = typeof snap === 'string' ? JSON.parse(snap) : snap
  return {
    nodes: Array.isArray(obj?.nodes) ? obj.nodes : [],
    connections: Array.isArray(obj?.connections) ? obj.connections : [],
  }
}

export function VersionHistory() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()
  const [map, setMap] = useState<MapDetail | null>(null)
  const [versions, setVersions] = useState<MapVersion[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!id) return
    setLoading(true)
    try {
      const [mapRes, versionsRes] = await Promise.all([
        http.get<MapDetail>(`/maps/${id}`),
        http.get<MapVersion[]>(`/versions?map_id=${id}`),
      ])
      setMap(mapRes?.data ?? null)
      const list = versionsRes?.data ?? []
      setVersions(list)
      setSelectedId(list[0]?.id ?? null)
      setError(null)
    } catch (error) {
      logError('versionHistory.load', error)
      setError(
        t('versionHistory.loadError', {}, { defaultValue: 'Could not load version history.' }),
      )
    } finally {
      setLoading(false)
    }
  }, [http, id, t])

  useEffect(() => {
    void load()
  }, [load])

  const handleSnapshot = async () => {
    if (!id) return
    setBusy(true)
    setInfo(null)
    try {
      await http.post('/versions', {
        map_id: id,
        change_summary: t(
          'versionHistory.snapshotDefault',
          {},
          { defaultValue: 'Manual snapshot' },
        ),
      })
      await load()
      setInfo(t('versionHistory.snapshotSuccess', {}, { defaultValue: 'Snapshot saved.' }))
    } catch (error) {
      logError('versionHistory.snapshot', error)
      setError(t('versionHistory.snapshotError', {}, { defaultValue: 'Could not save snapshot.' }))
    } finally {
      setBusy(false)
    }
  }

  const handleRestore = async (versionId: string) => {
    if (!id) return
    setBusy(true)
    setInfo(null)
    try {
      await http.post(`/versions/${versionId}/restore`, {})
      setInfo(t('versionHistory.restoreSuccess', {}, { defaultValue: 'Snapshot restored.' }))
      await load()
    } catch (error) {
      logError('versionHistory.restore', error)
      setError(
        t('versionHistory.restoreError', {}, { defaultValue: 'Could not restore snapshot.' }),
      )
    } finally {
      setBusy(false)
    }
  }

  const selected = versions.find((v) => v.id === selectedId) || null
  const selectedSummary = selected ? parseSnapshot(selected.snapshot) : null

  return (
    <div className={cm.stack(8)}>
      <header
        className={cm.cn(
          cm.flex({ justify: 'between', align: 'end', gap: 'md' }),
          cm.flexWrap('wrap'),
        )}
      >
        <div className={cm.stack(2)}>
          <Link
            to={id ? `/maps/${id}` : '/maps'}
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textColor('primary'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>
              arrow_back
            </span>
            {t('versionHistory.backToMap', {}, { defaultValue: 'Back to map' })}
          </Link>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('versionHistory.title', {}, { defaultValue: 'Version history' })}
          </h1>
          {map?.title && (
            <p className={cm.cn(cm.textSize('lg'), cm.textColor('on-surface-variant'))}>
              {map.title}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={handleSnapshot}
          disabled={busy || !id}
          data-mol-id="version-history-snapshot"
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.cornerRadius('xl'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-container'),
            cm.textColor('on-primary'),
            cm.shadow('md'),
            cm.when({ on: 'disabled' }).opacity(60),
          )}
        >
          <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>save</span>
          {t('versionHistory.takeSnapshot', {}, { defaultValue: 'Save snapshot' })}
        </button>
      </header>

      {error && (
        <div
          role="alert"
          className={cm.cn(
            cm.sp('p', 4),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.bgColor('error-container', 30),
            cm.textColor('on-error-container'),
            cm.borderWidth(),
            cm.borderColor('error', undefined, 30),
          )}
        >
          {error}
        </div>
      )}
      {info && (
        <div
          role="status"
          className={cm.cn(
            cm.sp('p', 4),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.bgColor('tertiary-container', 30),
            cm.textColor('on-tertiary-container'),
            cm.borderWidth(),
            cm.borderColor('tertiary', undefined, 30),
          )}
        >
          {info}
        </div>
      )}

      <div
        className={cm.cn(
          cm.grid({ cols: 1, gap: 'xl' }),
          cm.when({ from: 'lg' }).gridTemplate([{ px: 320 }, { fr: 1 }]),
          cm.alignItems('start'),
        )}
      >
        <ol
          className={cm.cn(
            cm.stack(2),
            cm.sp('p', 4),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
            cm.shadow('sm'),
          )}
          data-mol-id="version-history-list"
        >
          {loading ? (
            <li className={cm.cn(cm.textSize('sm'), cm.textMuted, cm.sp('py', 4), cm.textCenter)}>
              {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
            </li>
          ) : versions.length === 0 ? (
            <li className={cm.cn(cm.textSize('sm'), cm.textMuted, cm.sp('py', 4), cm.textCenter)}>
              {t(
                'versionHistory.empty',
                {},
                { defaultValue: 'No snapshots yet. Save your first one to keep a checkpoint.' },
              )}
            </li>
          ) : (
            versions.map((snap) => {
              const isActive = snap.id === selectedId
              return (
                <li key={snap.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(snap.id)}
                    data-mol-id="version-history-item"
                    data-version-id={snap.id}
                    className={cm.cn(
                      cm.flex({ align: 'start', gap: 'sm' }),
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.w('full'),
                      cm.textAlign('left'),
                      cm.cornerRadius('xl'),
                      cm.transition('colors'),
                      isActive
                        ? cm.cn(
                            cm.bgColor('primary-container', 40),
                            cm.textColor('on-primary-container'),
                          )
                        : cm.cn(
                            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                            cm.textColor('on-surface'),
                          ),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.w(9),
                        cm.h(9),
                        cm.cornerRadius('full'),
                        cm.bgColor('primary'),
                        cm.textColor('on-primary'),
                        cm.flexShrink(0),
                      )}
                    >
                      <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>
                        history
                      </span>
                    </span>
                    <div className={cm.cn(cm.spaceBetween(1, 'vertical'), cm.minW(0))}>
                      <span
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('bold'),
                          cm.textTruncate,
                          cm.display('block'),
                        )}
                      >
                        {snap.change_summary ||
                          t('versionHistory.unnamed', {}, { defaultValue: 'Snapshot' })}
                      </span>
                      <span
                        className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                      >
                        {formatDate(snap.created_at)}
                      </span>
                    </div>
                  </button>
                </li>
              )
            })
          )}
        </ol>

        <section
          className={cm.cn(
            cm.sp('p', 8),
            cm.stack(6),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
            cm.shadow('sm'),
          )}
        >
          {selected && selectedSummary ? (
            <>
              <div
                className={cm.cn(
                  cm.flex({ justify: 'between', align: 'start', gap: 'md' }),
                  cm.flexWrap('wrap'),
                )}
              >
                <div className={cm.stack(1)}>
                  <span
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.fontWeight('bold'),
                      cm.textColor('primary'),
                    )}
                  >
                    {t('versionHistory.snapshotEyebrow', {}, { defaultValue: 'Snapshot' })}
                  </span>
                  <h2
                    className={cm.cn(
                      cm.textSize('2xl'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tight'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {selected.change_summary ||
                      t('versionHistory.unnamed', {}, { defaultValue: 'Snapshot' })}
                  </h2>
                  <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {formatDate(selected.created_at)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRestore(selected.id)}
                  disabled={busy || !id}
                  data-mol-id="version-history-restore"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 3),
                    cm.fontWeight('bold'),
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.cornerRadius('xl'),
                    cm.gradientDirection('br'),
                    cm.gradientFrom('primary'),
                    cm.gradientTo('primary-container'),
                    cm.textColor('on-primary'),
                    cm.shadow('md'),
                    cm.when({ on: 'disabled' }).opacity(60),
                  )}
                >
                  <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>
                    restore
                  </span>
                  {t('versionHistory.restoreButton', {}, { defaultValue: 'Restore this version' })}
                </button>
              </div>

              <div
                className={cm.cn(
                  cm.grid({ cols: 1, gap: 'md' }),
                  cm.when({ from: 'sm' }).gridColumns(2),
                )}
              >
                <div
                  className={cm.cn(
                    cm.sp('p', 4),
                    cm.cornerRadius('2xl'),
                    cm.bgColor('surface-container-low'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                  )}
                >
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface-variant'),
                      cm.sp('mb', 2),
                    )}
                  >
                    {t('versionHistory.nodeCount', {}, { defaultValue: 'Nodes' })}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('3xl'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                      cm.tabularNumbers,
                    )}
                  >
                    {selectedSummary.nodes.length}
                  </p>
                </div>
                <div
                  className={cm.cn(
                    cm.sp('p', 4),
                    cm.cornerRadius('2xl'),
                    cm.bgColor('surface-container-low'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                  )}
                >
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface-variant'),
                      cm.sp('mb', 2),
                    )}
                  >
                    {t('nav.connections', {}, { defaultValue: 'Connections' })}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('3xl'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                      cm.tabularNumbers,
                    )}
                  >
                    {selectedSummary.connections.length}
                  </p>
                </div>
              </div>
            </>
          ) : (
            <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
              {versions.length === 0
                ? t(
                    'versionHistory.emptyDetail',
                    {},
                    { defaultValue: 'Save a snapshot to start your timeline.' },
                  )
                : t(
                    'versionHistory.selectHint',
                    {},
                    { defaultValue: 'Select a snapshot to view it.' },
                  )}
            </p>
          )}
        </section>
      </div>
    </div>
  )
}

export default VersionHistory
