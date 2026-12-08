import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { WhiteboardLayout } from '../components/WhiteboardLayout.js'

interface VersionRow {
  id: string
  board_id: string
  user_id?: string
  created_by?: string
  change_summary?: string
  snapshot?: unknown
  created_at?: string
}

interface BoardRow {
  id: string
  title?: string
}

const ACCENTS = ['#5b5bf7', '#00c4a8', '#a855f7', '#f97316', '#ec4899', '#84cc16', '#06b6d4']
function accentForId(id: string): string {
  let h = 0
  for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return ACCENTS[h % ACCENTS.length]!
}

function elementCount(snapshot: unknown): number {
  if (!snapshot) return 0
  const parsed =
    typeof snapshot === 'string' ? safeParse(snapshot) : (snapshot as { elements?: unknown[] })
  return Array.isArray(parsed?.elements) ? parsed.elements.length : 0
}

function safeParse(s: string): { elements?: unknown[] } | null {
  try {
    return JSON.parse(s) as { elements?: unknown[] }
  } catch (_error) {
    // invalid snapshot JSON; caller treats null as an empty element list
    return null
  }
}

function formatTime(value?: string): string {
  if (!value) return '—'
  const d = new Date(value)
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function VersionHistory() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id = '' } = useParams<{ id: string }>()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [board, setBoard] = useState<BoardRow | null>(null)
  const [versions, setVersions] = useState<VersionRow[]>([])
  const [activeId, setActiveId] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [restoring, setRestoring] = useState(false)
  const [restoreStatus, setRestoreStatus] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!id) return
    setLoading(true)
    try {
      const [b, v] = await Promise.all([
        http.get<BoardRow>(`/api/boards/${id}`),
        http.get<VersionRow[]>(`/api/versions/${id}`),
      ])
      setBoard(b.data ?? null)
      const list = Array.isArray(v.data) ? v.data : []
      setVersions(list)
      setActiveId(list[0]?.id ?? '')
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setLoading(false)
    }
  }, [http, id])

  useEffect(() => {
    refresh()
  }, [refresh])

  const active = useMemo(
    () => versions.find((v) => v.id === activeId) ?? versions[0] ?? null,
    [activeId, versions],
  )

  const handleRestore = useCallback(async () => {
    if (!active || !id) return
    setRestoring(true)
    setRestoreStatus(null)
    try {
      await http.post(`/api/versions/${id}/${active.id}/restore`, {})
      setRestoreStatus(t('versionHistory.restored', {}, { defaultValue: 'Snapshot restored.' })!)
      setTimeout(() => navigate(`/board/${id}`), 600)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setRestoring(false)
    }
  }, [active, http, id, navigate, t])

  return (
    <WhiteboardLayout
      eyebrow={
        board?.title
          ? t(
              'versionHistory.eyebrow',
              { title: board.title },
              { defaultValue: '{{title}} · history' },
            )
          : t('versionHistory.eyebrowFallback', {}, { defaultValue: 'Board history' })
      }
      title={t('versionHistory.title', {}, { defaultValue: 'Version history' })}
      actions={
        <>
          <Link
            to={`/board/${id}`}
            data-mol-id="version-back"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.bgColor('surface-container'),
              cm.textColor('on-surface'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.when({ on: 'hover' }).bgColor('surface-container-high'),
              cm.transition('colors'),
            )}
          >
            {t('versionHistory.backToBoard', {}, { defaultValue: 'Back to canvas' })}
          </Link>
          <button
            type="button"
            data-mol-id="version-restore"
            onClick={handleRestore}
            disabled={!active || restoring || !id}
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 2),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-hover'),
              cm.textColor('white'),
              cm.cornerRadius('xl'),
              cm.shadow('md'),
              cm.shadowColor('primary', 30),
              cm.when({ on: 'disabled' }).opacity(50),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>restart_alt</span>
            {restoring
              ? t('versionHistory.restoring', {}, { defaultValue: 'Restoring…' })
              : t('versionHistory.restore', {}, { defaultValue: 'Restore this version' })}
          </button>
        </>
      }
    >
      <div className={cm.stack(4)}>
        {error && (
          <div
            role="alert"
            data-mol-id="version-error"
            className={cm.cn(
              cm.sp('p', 3),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.bgColor('error-container', 40),
              cm.textColor('on-error-container'),
            )}
          >
            {error}
          </div>
        )}
        {restoreStatus && (
          <div
            role="status"
            data-mol-id="version-status"
            className={cm.cn(
              cm.sp('p', 3),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.bgColor('secondary-container', 40),
              cm.textColor('on-secondary-container'),
            )}
          >
            {restoreStatus}
          </div>
        )}

        {!loading && versions.length === 0 ? (
          <div
            data-mol-id="version-empty"
            className={cm.cn(
              cm.sp('p', 12),
              cm.textCenter,
              cm.stack(3),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.borderWidth(),
              cm.borderStyle('dashed'),
              cm.borderColor('outline-variant', undefined, 40),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 40 }), cm.textColor('primary'))}
            >
              history
            </span>
            <p className={cm.cn(cm.fontWeight('semibold'))}>
              {t('versionHistory.empty.title', {}, { defaultValue: 'No snapshots yet' })}
            </p>
            <p className={cm.cn(cm.textSize('sm'))}>
              {t(
                'versionHistory.empty.body',
                {},
                {
                  defaultValue:
                    'Snapshots are created from the board canvas with "Save snapshot" — they appear here so you can restore any past state.',
                },
              )}
            </p>
            <Link
              to={`/board/${id}`}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('bold'),
                cm.alignSelf('center'),
                cm.bgColor('primary'),
                cm.textColor('white'),
                cm.cornerRadius('xl'),
                cm.textSize('sm'),
              )}
            >
              {t('versionHistory.empty.cta', {}, { defaultValue: 'Open canvas to take one' })}
            </Link>
          </div>
        ) : (
          <div className={cm.cn(cm.grid({ cols: 12, gap: 'lg' }))}>
            <aside
              data-mol-id="version-timeline"
              className={cm.cn(
                cm.columnSpan(4),
                cm.alignSelf('start'),
                cm.position('sticky'),
                cm.offset('top', 24),
                cm.sp('p', 5),
                cm.stack(2),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 30),
                cm.shadow('sm'),
              )}
            >
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('versionHistory.timelineEyebrow', {}, { defaultValue: 'Timeline' })}
              </span>
              <ul className={cm.cn(cm.stack(2), cm.position('relative'))}>
                {versions.map((snap, idx) => {
                  const accent = accentForId(snap.created_by ?? snap.user_id ?? snap.id)
                  return (
                    <li key={snap.id}>
                      <button
                        type="button"
                        data-mol-id={`version-item-${snap.id}`}
                        onClick={() => setActiveId(snap.id)}
                        className={cm.cn(
                          cm.flex({ gap: 'sm' }),
                          cm.sp('p', 3),
                          cm.w('full'),
                          cm.cornerRadius('xl'),
                          cm.textAlign('left'),
                          cm.transition('colors'),
                          activeId === snap.id
                            ? cm.cn(
                                cm.bgColor('primary-fixed', 40),
                                cm.borderWidth(4, 'left'),
                                cm.borderColor('primary'),
                              )
                            : cm.cn(
                                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                                cm.borderWidth(4, 'left'),
                                cm.borderColor('transparent'),
                              ),
                        )}
                      >
                        <span
                          className={cm.cn(
                            cm.flex({ align: 'center', justify: 'center' }),
                            cm.w(8),
                            cm.h(8),
                            cm.roundedFull,
                            cm.fontWeight('bold'),
                            cm.flexShrink(0),
                            cm.textColor('white'),
                            cm.textSize('xs'),
                          )}
                          style={{ backgroundColor: accent }}
                        >
                          {(snap.created_by ?? snap.user_id ?? '?').slice(0, 1).toUpperCase()}
                        </span>
                        <div className={cm.cn(cm.flex1, cm.stack(0), cm.minW(0))}>
                          <span
                            className={cm.cn(
                              cm.textSize('xs'),
                              cm.fontWeight('bold'),
                              cm.textColor('on-surface'),
                            )}
                          >
                            {formatTime(snap.created_at)}
                          </span>
                          <span
                            className={cm.cn(
                              cm.textSize('xs'),
                              cm.textColor('on-surface-variant'),
                              cm.textTruncate,
                              cm.display('block'),
                            )}
                          >
                            {snap.change_summary || `Snapshot #${versions.length - idx}`}
                          </span>
                        </div>
                        {idx === 0 && (
                          <span
                            className={cm.cn(
                              cm.sp('px', 2),
                              cm.fontWeight('bold'),
                              cm.textSize({ px: 10 }),
                              cm.textTransform('uppercase'),
                              cm.letterSpacing('widest'),
                              cm.cornerRadius('full'),
                              cm.bgColor('success-light'),
                              cm.textColor('success'),
                              cm.alignSelf('start'),
                            )}
                          >
                            {t('versionHistory.latest', {}, { defaultValue: 'Latest' })}
                          </span>
                        )}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </aside>

            {active && (
              <section className={cm.cn(cm.columnSpan(8), cm.stack(5))}>
                <div
                  data-mol-id="version-detail"
                  className={cm.cn(
                    cm.sp('p', 8),
                    cm.cornerRadius({ rem: 2 }),
                    cm.gradientDirection('br'),
                    cm.gradientFrom('primary'),
                    cm.gradientTo('primary-hover'),
                    cm.textColor('white'),
                    cm.position('relative'),
                    cm.overflow('hidden'),
                  )}
                >
                  <div className={cm.stack(3)}>
                    <span
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('white', 70),
                      )}
                    >
                      {formatTime(active.created_at)}
                    </span>
                    <h2
                      className={cm.cn(
                        cm.textSize('3xl'),
                        cm.when({ from: 'md' }).textSize('4xl'),
                        cm.fontWeight('extrabold'),
                        cm.letterSpacing('tight'),
                      )}
                    >
                      {active.change_summary ||
                        t(
                          'versionHistory.untitledSnapshot',
                          {},
                          { defaultValue: 'Untitled snapshot' },
                        )}
                    </h2>
                    <div
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'sm' }),
                        cm.flexWrap('wrap'),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.flex({ align: 'center', gap: 'xs' }),
                          cm.sp('px', 3),
                          cm.sp('py', 1),
                          cm.roundedFull,
                          cm.fontWeight('bold'),
                          cm.bgColor('surface', 20),
                          cm.backdropBlur('md'),
                          cm.textSize('xs'),
                        )}
                      >
                        <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>
                          dataset
                        </span>
                        {t(
                          'versionHistory.elementsTotal',
                          { count: elementCount(active.snapshot) },
                          { defaultValue: '{{count}} captured elements' },
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </WhiteboardLayout>
  )
}

export default VersionHistory
