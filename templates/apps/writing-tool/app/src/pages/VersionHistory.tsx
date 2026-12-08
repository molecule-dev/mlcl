import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

import { type DocumentRow, type DocumentVersionRow, relativeLabel } from '../lib/types.js'

/**
 * Version history — show every snapshot for a document, allow restore.
 *
 * Each row in `document_versions` is rendered with its body excerpt; the
 * "Restore" button POSTs to /documents/:id/versions/:versionId/restore
 * which overwrites the current document body and returns the user to the
 * editor with that body in place.
 */
export function VersionHistory() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const docId = id ?? ''

  const [doc, setDoc] = useState<DocumentRow | null>(null)
  const [versions, setVersions] = useState<DocumentVersionRow[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionMsg, setActionMsg] = useState<string | null>(null)

  const reload = useCallback(async () => {
    if (!docId) return
    setLoading(true)
    setError(null)
    try {
      const [docRes, vRes] = await Promise.all([
        http.get<DocumentRow>(`/documents/${docId}`),
        http.get<DocumentVersionRow[]>(`/documents/${docId}/versions`),
      ])
      setDoc(docRes.data ?? null)
      const list = Array.isArray(vRes.data) ? vRes.data : []
      setVersions(list)
      setActiveId(list[0]?.id ?? null)
    } catch (error) {
      logError('versionHistory.reload', error)
      setError(
        t('versionHistory.loadFailed', {}, { defaultValue: 'Could not load version history.' }),
      )
    } finally {
      setLoading(false)
    }
  }, [docId, http, t])

  useEffect(() => {
    void reload()
  }, [reload])

  const active = useMemo(
    () => versions.find((v) => v.id === activeId) ?? versions[0] ?? null,
    [versions, activeId],
  )

  const wordsIn = useCallback((text: string) => text.trim().split(/\s+/).filter(Boolean).length, [])

  const previousVersion = useMemo(() => {
    if (!active) return null
    const idx = versions.findIndex((v) => v.id === active.id)
    return idx >= 0 && idx + 1 < versions.length ? (versions[idx + 1] ?? null) : null
  }, [versions, active])

  const handleSnapshot = useCallback(async () => {
    if (!doc) return
    try {
      await http.post(`/documents/${doc.id}/versions/snapshot`, {})
      void track({
        name: 'doc.snapshot_created',
        properties: { doc_id: doc.id, source: 'version-history' },
      })
      setActionMsg(t('versionHistory.snapshotSaved', {}, { defaultValue: 'Snapshot saved' }))
      await reload()
    } catch (error) {
      logError('versionHistory.handleSnapshot', error)
      setActionMsg(t('versionHistory.snapshotFailed', {}, { defaultValue: 'Snapshot failed' }))
    }
  }, [doc, http, reload, t])

  // ConfirmButton owns the arm/confirm step — this callback is only the
  // commit path. Errors are swallowed into actionMsg here because
  // ConfirmButton hands error reporting to the caller.
  const commitRestore = useCallback(async () => {
    if (!doc || !active) return
    try {
      await http.post(`/documents/${doc.id}/versions/${active.id}/restore`, {})
      void track({
        name: 'version.restored',
        properties: { doc_id: doc.id, version_id: active.id },
      })
      navigate(`/editor/${doc.id}`)
    } catch (error) {
      logError('versionHistory.handleRestore', error)
      setActionMsg(
        t('versionHistory.restoreFailed', {}, { defaultValue: 'Could not restore version.' }),
      )
    }
  }, [doc, active, http, navigate, t])

  if (loading) {
    return (
      <div
        className={cm.cn(
          cm.sp('p', 12),
          cm.textAlign('center'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {t('versionHistory.loading', {}, { defaultValue: 'Loading versions…' })}
      </div>
    )
  }

  if (error || !doc) {
    return (
      <div className={cm.cn(cm.sp('p', 12), cm.textAlign('center'))}>
        <p className={cm.cn(cm.textColor('on-surface'), cm.sp('mb', 4))}>{error}</p>
        <Link to="/library" className={cm.cn(cm.textColor('primary'), cm.fontWeight('bold'))}>
          {t('versionHistory.backToLibrary', {}, { defaultValue: 'Back to library' })}
        </Link>
      </div>
    )
  }

  const sampleAdded = active?.body_md ? active.body_md.slice(0, 800) : ''
  const sampleRemoved = previousVersion?.body_md ? previousVersion.body_md.slice(0, 800) : null

  return (
    <div className={cm.cn(cm.flex({ direction: 'row' }), cm.minH('full'))}>
      <aside
        className={cm.cn(
          cm.w({ px: 320 }),
          cm.flexShrink(0),
          cm.display('hidden'),
          cm.when({ from: 'lg' }).display('block'),
          cm.borderWidth(undefined, 'right'),
          cm.borderColor('outline-variant', undefined, 40),
          cm.bgColor('surface-container-low', 40),
        )}
      >
        <div className={cm.cn(cm.sp('p', 5))}>
          <Link
            to={`/editor/${doc.id}`}
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.textSize({ px: 11 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.32 }),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
              cm.sp('mb', 6),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
              arrow_back
            </span>
            {t('versionHistory.backToEditor', {}, { defaultValue: 'Back to editor' })}
          </Link>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.32 }),
              cm.textColor('on-surface-variant', 70),
              cm.sp('mb', 1),
            )}
          >
            {t('versionHistory.eyebrow', {}, { defaultValue: 'Manuscript timeline' })}
          </p>
          <h2
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
              cm.sp('mb', 2),
              cm.lineHeight('snug'),
            )}
            style={{
              fontFamily:
                'Charter, Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
            }}
          >
            {doc.title || t('status.untitled', {}, { defaultValue: 'Untitled' })}
          </h2>
          <button
            type="button"
            onClick={handleSnapshot}
            data-testid="versions-snapshot"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.sp('mb', 4),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.textSize({ px: 12 }),
              cm.fontWeight('bold'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden="true">
              save
            </span>
            {t('versionHistory.snapshotCta', {}, { defaultValue: 'Save snapshot now' })}
          </button>
          {versions.length === 0 ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t(
                'versionHistory.empty',
                {},
                { defaultValue: 'No snapshots yet. Save one to start the timeline.' },
              )}
            </p>
          ) : (
            <ol
              className={cm.cn(
                cm.position('relative'),
                cm.spaceBetween(1, 'vertical'),
                cm.sp('ml', 2),
                cm.borderWidth(undefined, 'left'),
                cm.borderColor('outline-variant', undefined, 40),
                cm.sp('pl', 5),
              )}
            >
              {versions.map((rev, idx) => {
                const prev = versions[idx + 1]
                const wc = wordsIn(rev.body_md)
                const delta = prev ? wc - wordsIn(prev.body_md) : wc
                const isActive = rev.id === activeId
                return (
                  <li key={rev.id} className={cm.cn(cm.position('relative'), cm.sp('pb', 3))}>
                    <span
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.offset('left', { px: -26 }),
                        cm.offset('top', 2),
                        cm.w(3),
                        cm.h(3),
                        cm.cornerRadius('full'),
                        cm.borderWidth(2),
                        cm.borderColor('background'),
                        isActive
                          ? cm.cn(cm.bgColor('primary'), cm.ring(2), cm.ringColor('primary', 30))
                          : cm.bgColor('on-surface-variant', 50),
                      )}
                      aria-hidden="true"
                    />
                    <button
                      type="button"
                      onClick={() => setActiveId(rev.id)}
                      data-testid={`version-row-${rev.version_number}`}
                      className={cm.cn(
                        cm.sp('p', 3),
                        cm.w('full'),
                        cm.textAlign('left'),
                        cm.cornerRadius('xl'),
                        cm.transition('colors'),
                        isActive
                          ? cm.cn(cm.bgColor('primary', 10), cm.textColor('on-surface'))
                          : cm.cn(
                              cm.textColor('on-surface-variant'),
                              cm.when({ on: 'hover' }).bgColor('surface-container'),
                              cm.when({ on: 'hover' }).textColor('on-surface'),
                            ),
                      )}
                    >
                      <div
                        className={cm.cn(
                          cm.flex({ align: 'center', justify: 'between' }),
                          cm.sp('mb', 1),
                        )}
                      >
                        <span
                          className={cm.cn(
                            cm.textSize({ px: 11 }),
                            cm.fontWeight('black'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                          )}
                        >
                          v{rev.version_number}
                        </span>
                        {idx === 0 ? (
                          <span
                            className={cm.cn(
                              cm.textSize({ px: 9 }),
                              cm.fontWeight('black'),
                              cm.textTransform('uppercase'),
                              cm.letterSpacing('widest'),
                              cm.sp('px', 2),
                              cm.sp('py', 0.5),
                              cm.cornerRadius('full'),
                              cm.bgColor('primary'),
                              cm.textColor('on-primary'),
                            )}
                          >
                            {t('versionHistory.latestTag', {}, { defaultValue: 'Latest' })}
                          </span>
                        ) : null}
                      </div>
                      <p
                        className={cm.cn(
                          cm.textSize({ px: 13 }),
                          cm.fontWeight('medium'),
                          cm.lineHeight('snug'),
                        )}
                      >
                        {relativeLabel(rev.created_at)}
                      </p>
                      <div
                        className={cm.cn(
                          cm.sp('mt', 2),
                          cm.display('flex'),
                          cm.alignItems('center'),
                          cm.gap(2),
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('bold'),
                          cm.tabularNumbers,
                        )}
                      >
                        <span>{wc.toLocaleString()} words</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={cm.cn(
                            delta >= 0 ? cm.textColor('success') : cm.textColor('error'),
                          )}
                        >
                          {delta > 0 ? '+' : ''}
                          {delta}
                        </span>
                      </div>
                    </button>
                  </li>
                )
              })}
            </ol>
          )}
        </div>
      </aside>

      <div
        className={cm.cn(
          cm.flex1,
          cm.minW(0),
          cm.sp('px', 6),
          cm.sp('py', 10),
          cm.when({ from: 'lg' }).sp('px', 12),
          cm.when({ from: 'lg' }).sp('py', 14),
        )}
      >
        <div className={cm.cn(cm.sp('mx', 'auto'), cm.w('full'), cm.maxW({ px: 820 }))}>
          {actionMsg ? (
            <div
              role="status"
              className={cm.cn(
                cm.sp('mb', 6),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('primary', undefined, 30),
                cm.bgColor('primary', 5),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize({ px: 12 }),
                cm.fontWeight('semibold'),
                cm.textColor('primary'),
              )}
            >
              {actionMsg}
            </div>
          ) : null}
          {!active ? (
            <div
              className={cm.cn(
                cm.textAlign('center'),
                cm.textColor('on-surface-variant'),
                cm.sp('py', 12),
              )}
            >
              {t(
                'versionHistory.selectPrompt',
                {},
                { defaultValue: 'Take a snapshot to start the version timeline.' },
              )}
            </div>
          ) : (
            <>
              <header className={cm.cn(cm.sp('mb', 8))}>
                <p
                  className={cm.cn(
                    cm.textSize({ px: 11 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing({ em: 0.32 }),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mb', 2),
                  )}
                >
                  {t(
                    'versionHistory.diffEyebrow',
                    { label: relativeLabel(active.created_at) },
                    { defaultValue: 'Snapshot · {{label}}' },
                  )}
                </p>
                <h1
                  className={cm.cn(
                    cm.textSize('3xl'),
                    cm.when({ from: 'md' }).textSize('4xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.textColor('on-surface'),
                  )}
                  style={{
                    fontFamily:
                      'Charter, Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
                  }}
                >
                  v{active.version_number}
                </h1>
                <div
                  className={cm.cn(
                    cm.sp('mt', 4),
                    cm.display('flex'),
                    cm.flexWrap('wrap'),
                    cm.alignItems('center'),
                    cm.gap(3),
                    cm.textSize({ px: 12 }),
                    cm.fontWeight('bold'),
                    cm.tabularNumbers,
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <span
                    className={cm.cn(cm.display('inline-flex'), cm.alignItems('center'), cm.gap(1))}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                      aria-hidden="true"
                    >
                      edit_note
                    </span>
                    {wordsIn(active.body_md).toLocaleString()} words
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{active.snapshot_size} chars</span>
                </div>
              </header>

              <div className={cm.cn(cm.spaceBetween(4, 'vertical'))}>
                {sampleRemoved ? (
                  <div
                    className={cm.cn(
                      cm.sp('p', 5),
                      cm.cornerRadius('2xl'),
                      cm.borderWidth(),
                      cm.borderColor('error', undefined, 30),
                      cm.bgColor('error-light', 60),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.gap(2),
                        cm.sp('mb', 2),
                        cm.textSize({ px: 11 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('error'),
                      )}
                    >
                      <span aria-hidden="true">−</span>
                      {t('versionHistory.previous', {}, { defaultValue: 'Previous version' })}
                    </div>
                    <pre
                      className={cm.cn(
                        cm.textSize({ px: 15 }),
                        cm.lineHeight({ ratio: 1.7 }),
                        cm.textColor('error'),
                        cm.whiteSpace('pre-wrap'),
                        cm.fontFamily('sans'),
                      )}
                      style={{
                        fontFamily:
                          'Charter, Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
                      }}
                    >
                      {sampleRemoved}
                    </pre>
                  </div>
                ) : null}

                <div
                  className={cm.cn(
                    cm.sp('p', 5),
                    cm.cornerRadius('2xl'),
                    cm.borderWidth(),
                    cm.borderColor('success', undefined, 30),
                    cm.bgColor('success-light', 60),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                      cm.sp('mb', 2),
                      cm.textSize({ px: 11 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('success'),
                    )}
                  >
                    <span aria-hidden="true">+</span>
                    {t('versionHistory.thisSnapshot', {}, { defaultValue: 'This snapshot' })}
                  </div>
                  <pre
                    className={cm.cn(
                      cm.textSize({ px: 15 }),
                      cm.lineHeight({ ratio: 1.7 }),
                      cm.textColor('success'),
                      cm.whiteSpace('pre-wrap'),
                      cm.fontFamily('sans'),
                    )}
                    style={{
                      fontFamily:
                        'Charter, Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
                    }}
                  >
                    {sampleAdded || t('versionHistory.empty', {}, { defaultValue: '(empty)' })}
                  </pre>
                </div>
              </div>

              <div
                className={cm.cn(
                  cm.sp('mt', 8),
                  cm.display('flex'),
                  cm.flexWrap('wrap'),
                  cm.alignItems('center'),
                  cm.gap(3),
                )}
              >
                <ConfirmButton
                  label={t(
                    'versionHistory.restoreCta',
                    {},
                    { defaultValue: 'Restore this snapshot' },
                  )}
                  confirmLabel={t(
                    'versionHistory.confirmRestore',
                    {},
                    { defaultValue: 'Replace the current document body with this version?' },
                  )}
                  onConfirm={commitRestore}
                  disarmSeconds={6}
                  data-testid="versions-restore"
                />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export default VersionHistory
