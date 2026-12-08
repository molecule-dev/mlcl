import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import type { TranslateFunction } from '@molecule/app-i18n'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface VersionRow {
  id: string
  document_id: string
  author_id: string
  version: number
  change_summary: string | null
  content: { blocks?: Array<{ type: string; text?: string }> } | null
  created_at: string
}

interface DocRow {
  id: string
  title: string
  version: number
  content: { blocks?: Array<{ type: string; text?: string }> } | null
  share_role?: string
  owner_id: string
}

const CURSOR_PALETTE = ['#4f46e5', '#e11d48', '#16a34a', '#d97706', '#7c3aed'] as const
function colorFor(id: string): string {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return CURSOR_PALETTE[h % CURSOR_PALETTE.length]!
}

function initialsFor(id: string): string {
  const cleaned = id.replace(/[^A-Za-z0-9]/g, '')
  return (cleaned.slice(0, 2) || 'UU').toUpperCase()
}

function fmtRelative(iso: string, t: TranslateFunction): string {
  const diffH = Math.floor((Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60))
  if (diffH < 1) return t('time.justNow', {}, { defaultValue: 'just now' })
  if (diffH < 24) return t('time.hoursAgo', { hours: diffH }, { defaultValue: '{{hours}}h ago' })
  return t('time.daysAgo', { days: Math.floor(diffH / 24) }, { defaultValue: '{{days}}d ago' })
}

function previewText(content: VersionRow['content']): string {
  const blocks = content?.blocks ?? []
  return blocks
    .filter((b) => b.type === 'paragraph' && b.text)
    .map((b) => b.text)
    .join('\n\n')
    .slice(0, 1500)
}

export function VersionHistory() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const params = useParams<{ id: string }>()
  const docId = params.id ?? ''

  const [versions, setVersions] = useState<VersionRow[]>([])
  const [doc, setDoc] = useState<DocRow | null>(null)
  const [activeId, setActiveId] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!docId) return
    let cancelled = false
    setLoading(true)
    Promise.all([http.get(`/api/documents/${docId}`), http.get(`/api/versions/${docId}`)])
      .then(([docRes, versRes]) => {
        if (cancelled) return
        const d = unwrapSingle<DocRow>(docRes)
        const list = unwrapList<VersionRow>(versRes)
        setDoc(d)
        setVersions(list)
        if (list.length > 0) setActiveId(list[0]!.id)
      })
      .catch(() => {
        if (!cancelled)
          setError(t('versionHistory.loadFailed', {}, { defaultValue: 'Could not load history.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [docId, http, t])

  const active = useMemo(
    () => versions.find((v) => v.id === activeId) ?? versions[0] ?? null,
    [versions, activeId],
  )

  const restore = async (): Promise<void> => {
    if (!active || !doc) return
    setBusy(true)
    setError(null)
    try {
      await http.post(`/api/versions/${docId}/restore/${active.id}`, {})
      void track({
        name: 'version.restored',
        properties: { document_id: docId, version_id: active.id, version: active.version },
      })
      const refreshed = await http.get(`/api/versions/${docId}`)
      setVersions(unwrapList<VersionRow>(refreshed))
    } catch (error) {
      logError('versionHistory.restore', error)
      setError(t('versionHistory.restoreFailed', {}, { defaultValue: 'Restore failed.' }))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.spaceBetween(6, 'vertical'))}
      data-testid="version-history-root"
    >
      <header className={cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'md' })}>
        <div>
          <Link
            to={`/doc/${docId}`}
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            ← {t('versionHistory.backToDoc', {}, { defaultValue: 'Back to manuscript' })}
          </Link>
          <h1
            className={cm.cn(
              cm.sp('mt', 2),
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {doc?.title ?? t('versionHistory.heading', {}, { defaultValue: 'Version history' })}
          </h1>
          <p
            className={cm.cn(cm.sp('mt', 1), cm.textSize('sm'), cm.textColor('on-surface-variant'))}
          >
            {t(
              'versionHistory.subtitle',
              { count: versions.length },
              { defaultValue: '{{count}} revisions saved · nothing is lost.' },
            )}
          </p>
        </div>
      </header>

      {error ? (
        <div
          className={cm.cn(
            cm.sp('p', 4),
            cm.accentCard({ tone: 'error' }),
            cm.cornerRadius('xl'),
            cm.bgColor('error', 5),
            cm.textSize('sm'),
            cm.textColor('error'),
          )}
        >
          {error}
        </div>
      ) : null}

      {loading ? (
        <p
          className={cm.cn(
            cm.sp('py', 16),
            cm.textAlign('center'),
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : versions.length === 0 ? (
        <p
          className={cm.cn(
            cm.sp('py', 16),
            cm.textAlign('center'),
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
          )}
          data-testid="version-history-empty"
        >
          {t(
            'versionHistory.empty',
            {},
            { defaultValue: 'No revisions yet — save the document to start its history.' },
          )}
        </p>
      ) : (
        <div className={cm.grid({ cols: 12, gap: 'md' })} data-testid="version-history-grid">
          <ol
            className={cm.cn(
              cm.columnSpan(12),
              cm.when({ from: 'lg' }).columnSpan(5),
              cm.position('relative'),
              cm.spaceBetween(2, 'vertical'),
              cm.sp('pl', 6),
            )}
          >
            <span
              aria-hidden="true"
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('left', 3),
                cm.offset('top', 2),
                cm.offset('bottom', 2),
                cm.w('px'),
                cm.bgColor('outline-variant'),
              )}
            />
            {versions.map((v, idx) => {
              const isActive = (active?.id ?? '') === v.id
              const isLatest = idx === 0
              const dotColor = isLatest ? cm.bgColor('primary') : cm.bgColor('outline')
              return (
                <li key={v.id}>
                  <button
                    type="button"
                    onClick={() => setActiveId(v.id)}
                    className={cm.cn(
                      cm.flex({ align: 'start', gap: 'sm' }),
                      cm.sp('p', 4),
                      cm.w('full'),
                      'group',
                      cm.position('relative'),
                      cm.cornerRadius('2xl'),
                      cm.textAlign('left'),
                      cm.transition('colors'),
                      isActive
                        ? cm.cn(cm.bgColor('primary', 5), cm.ring(1), cm.ringColor('primary', 30))
                        : cm.when({ on: 'hover' }).bgColor('surface-container'),
                    )}
                    data-testid={`version-item-${v.id}`}
                  >
                    <span
                      aria-hidden="true"
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.offset('left', -3),
                        cm.offset('top', 6),
                        cm.display('inline-flex'),
                        cm.h(3),
                        cm.w(3),
                        cm.cornerRadius('full'),
                        cm.ring(4),
                        cm.ringColor('surface-container-low'),
                        dotColor,
                      )}
                    />
                    <span
                      className={cm.cn(
                        cm.position('relative'),
                        cm.display('inline-flex'),
                        cm.h(9),
                        cm.w(9),
                        cm.flexShrink(0),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                        cm.cornerRadius('full'),
                        cm.textSize({ px: 11 }),
                        cm.fontWeight('extrabold'),
                        cm.textColor('white'),
                        cm.shadow('sm'),
                      )}
                      style={{ backgroundColor: colorFor(v.author_id) }}
                      aria-hidden="true"
                    >
                      {initialsFor(v.author_id)}
                    </span>
                    <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
                      <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                        <p
                          className={cm.cn(
                            cm.fontWeight('extrabold'),
                            cm.textSize('sm'),
                            cm.textColor('on-surface'),
                          )}
                        >
                          {t(
                            'versionHistory.versionLabel',
                            { n: v.version },
                            { defaultValue: 'Version {{n}}' },
                          )}
                        </p>
                        {isLatest ? (
                          <span
                            className={cm.cn(
                              cm.cornerRadius('full'),
                              cm.bgColor('primary', 15),
                              cm.sp('px', 2),
                              cm.sp('py', 0.5),
                              cm.textSize({ px: 10 }),
                              cm.fontWeight('extrabold'),
                              cm.textTransform('uppercase'),
                              cm.letterSpacing('widest'),
                              cm.textColor('primary'),
                            )}
                          >
                            {t('versionHistory.latest', {}, { defaultValue: 'Latest' })}
                          </span>
                        ) : null}
                      </div>
                      <p
                        className={cm.cn(
                          cm.sp('mt', 1),
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {fmtRelative(v.created_at, t)}
                      </p>
                      {v.change_summary ? (
                        <p
                          className={cm.cn(
                            cm.sp('mt', 2),
                            cm.textSize('xs'),
                            cm.textColor('on-surface-variant'),
                            cm.italic,
                          )}
                        >
                          {v.change_summary}
                        </p>
                      ) : null}
                    </div>
                  </button>
                </li>
              )
            })}
          </ol>

          <aside
            className={cm.cn(
              cm.columnSpan(12),
              cm.when({ from: 'lg' }).columnSpan(7),
              cm.sp('p', 6),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.ring(1),
              cm.ringColor('outline-variant'),
            )}
            data-testid="version-preview"
          >
            <div
              className={cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'sm' })}
            >
              <div>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('extrabold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('versionHistory.previewing', {}, { defaultValue: 'Previewing' })}
                </p>
                <h2
                  className={cm.cn(cm.sp('mt', 1), cm.textSize('xl'), cm.fontWeight('extrabold'))}
                >
                  {active
                    ? t(
                        'versionHistory.versionLabel',
                        { n: active.version },
                        { defaultValue: 'Version {{n}}' },
                      )
                    : '—'}
                </h2>
              </div>
              <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                <button
                  type="button"
                  onClick={restore}
                  disabled={busy || !active || !doc || doc.version === active.version}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('extrabold'),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary'),
                    cm.textColor('white'),
                    cm.shadow('sm'),
                    cm.transition('transform'),
                    cm.when({ on: 'hover' }).translateY(-0.5),
                    cm.when({ on: 'disabled' }).opacity(40),
                    cm.when({ on: ['disabled', 'hover'] }).translateY(0),
                  )}
                  data-testid="version-restore"
                >
                  {t('versionHistory.restore', {}, { defaultValue: 'Restore this version' })}
                </button>
              </div>
            </div>

            <pre
              className={cm.cn(
                cm.sp('mt', 6),
                cm.whiteSpace('pre-wrap'),
                cm.textSize({ px: 15 }),
                cm.lineHeight({ ratio: 1.7 }),
                cm.textColor('on-surface'),
              )}
              style={{ fontFamily: 'Charter, Georgia, serif' }}
              data-testid="version-preview-body"
            >
              {previewText(active?.content ?? null) ||
                t(
                  'versionHistory.noContent',
                  {},
                  { defaultValue: 'No content captured for this revision.' },
                )}
            </pre>
          </aside>
        </div>
      )}
    </div>
  )
}

export default VersionHistory
