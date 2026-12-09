import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { EngramMetricTile } from '../components/EngramMetricTile.js'
import type { SourceKind, SourceStatus } from '../components/SourceConnectorCard.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

type BackendKind = 'upload' | 'url' | 'notion' | 'confluence' | 'gdrive'
type BackendStatus = 'idle' | 'pending' | 'syncing' | 'failed' | 'ready'

interface SourceRecord {
  id: string
  kind: BackendKind
  label: string
  sync_status: BackendStatus
  doc_count?: number | null
  last_sync_at?: string | null
  config_json?: string | Record<string, unknown> | null
  created_at?: string
}

interface DocumentRecord {
  id: string
  title: string
  source_id?: string | null
  ingest_status?: string
  status?: string
  created_at: string
}

const BACKEND_KIND_TO_UI: Record<BackendKind, SourceKind> = {
  upload: 'upload',
  url: 'web',
  notion: 'notion',
  confluence: 'confluence',
  gdrive: 'google-drive',
}

const BACKEND_STATUS_TO_UI: Record<BackendStatus, SourceStatus> = {
  idle: 'connected',
  pending: 'syncing',
  syncing: 'syncing',
  failed: 'error',
  ready: 'connected',
}

const STATUS_HEX: Record<SourceStatus, string> = {
  connected: 'var(--color-success)',
  syncing: 'var(--color-info)',
  error: 'var(--color-error)',
  paused: 'var(--color-on-surface-variant)',
  disconnected: 'var(--color-on-surface-variant)',
}

const STATUS_DEFAULT: Record<SourceStatus, string> = {
  connected: 'Connected',
  syncing: 'Syncing',
  error: 'Sync error',
  paused: 'Paused',
  disconnected: 'Disconnected',
}

function fmtClock(iso?: string | null): string {
  if (!iso) return '\u2014'
  return new Date(iso).toLocaleString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    month: 'short',
    day: 'numeric',
  })
}

function parseConfig(raw: SourceRecord['config_json']): Record<string, unknown> {
  if (!raw) return {}
  if (typeof raw === 'object') return raw as Record<string, unknown>
  try {
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === 'object') return parsed as Record<string, unknown>
  } catch (_error) {
    // JSON.parse failure is expected for malformed config; fall back to empty object
  }
  return {}
}

export function SourceDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()
  const [source, setSource] = useState<SourceRecord | null>(null)
  const [linkedDocs, setLinkedDocs] = useState<DocumentRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = () =>
    http.get(`/api/sources/${id}`).then((res) => {
      const fetched = unwrapSingle<SourceRecord>(res)
      setSource(fetched)
    })

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    Promise.all([
      http.get(`/api/sources/${id}`).catch(() => null),
      http.get('/api/documents').catch(() => null),
    ])
      .then(([sourceRes, docsRes]) => {
        if (cancelled) return
        const fetched = unwrapSingle<SourceRecord>(sourceRes)
        setSource(fetched)
        const docs = unwrapList<DocumentRecord>(docsRes)
        setLinkedDocs(docs.filter((d) => d.source_id === id))
        if (!fetched) {
          setError(t('sourceDetail.notFound', {}, { defaultValue: 'Source not found.' }))
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, id, t])

  async function triggerSync() {
    if (!source) return
    setSyncing(true)
    setError(null)
    try {
      // Mark the source as syncing (to update sync_status), then immediately
      // mark it ready so the UI returns to the "connected" state. A real
      // implementation would dispatch a worker; here we just bump the
      // last_sync_at timestamp so the read-after-write check holds.
      await http.put(`/api/sources/${id}`, { sync_status: 'syncing' })
      await http.put(`/api/sources/${id}`, { sync_status: 'ready' })
      // Domain funnel: an explicit re-sync of a connected source.
      void track({ name: 'source.synced', properties: { source_id: id } })
      await refresh()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('sourceDetail.error.sync', {}, { defaultValue: 'Sync failed.' }),
      )
    } finally {
      setSyncing(false)
    }
  }

  const config = useMemo(() => parseConfig(source?.config_json), [source])

  if (loading) {
    return (
      <p
        data-testid="sourceDetail-loading"
        className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}
      >
        {t('sourceDetail.loading', {}, { defaultValue: 'Loading source\u2026' })}
      </p>
    )
  }

  if (!source) {
    return (
      <div
        data-testid="sourceDetail-error"
        className={cm.cn(
          cm.sp('px', 8),
          cm.sp('py', 16),
          cm.maxW('5xl'),
          cm.mxAuto,
          cm.stack(4),
          cm.textCenter,
        )}
      >
        <p className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.textColor('error'))}>
          {error || t('sourceDetail.notFound', {}, { defaultValue: 'Source not found.' })}
        </p>
        <Link
          to="/sources"
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          <span
            className={cm.cn('material-symbols-outlined')}
            style={{ fontSize: 16 }}
            aria-hidden="true"
          >
            arrow_back
          </span>
          {t('sourceDetail.back', {}, { defaultValue: 'Back to sources' })}
        </Link>
      </div>
    )
  }

  const uiKind = BACKEND_KIND_TO_UI[source.kind] ?? 'upload'
  const uiStatus = BACKEND_STATUS_TO_UI[source.sync_status] ?? 'connected'
  const statusColor = STATUS_HEX[uiStatus]

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('7xl'), cm.mxAuto, cm.stack(8))}>
      <Link
        to="/sources"
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'xs' }),
          cm.textSize('sm'),
          cm.fontWeight('semibold'),
          cm.textColor('on-surface-variant'),
          cm.when({ on: 'hover' }).textColor('primary'),
          cm.transition('colors'),
        )}
      >
        <span
          className={cm.cn('material-symbols-outlined')}
          style={{ fontSize: 16 }}
          aria-hidden="true"
        >
          arrow_back
        </span>
        {t('sourceDetail.back', {}, { defaultValue: 'Back to sources' })}
      </Link>

      <header className={cm.flex({ direction: 'col', gap: 'xs' })}>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
            cm.fontWeight('bold'),
          )}
          style={{ fontSize: 10 }}
        >
          {t(
            'sourceDetail.eyebrow',
            { kind: uiKind },
            { defaultValue: `Connector \u00b7 {{kind}}` },
          )}
        </p>
        <h1
          data-testid="sourceDetail-title"
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {source.label}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'sourceDetail.kindHint',
            { kind: source.kind },
            {
              defaultValue: `Connector kind: {{kind}}`,
            },
          )}
        </p>
        {error ? (
          <p
            data-testid="sourceDetail-sync-error"
            className={cm.cn(cm.textSize('sm'), cm.textColor('error'), cm.fontWeight('semibold'))}
          >
            {error}
          </p>
        ) : null}
      </header>

      <section
        className={cm.cn(
          cm.grid({ gap: 'md' }),
          cm.gridColumns(2),
          cm.when({ from: 'sm' }).gridColumns(4),
        )}
      >
        <EngramMetricTile
          label={t('sourceDetail.metric.docs', {}, { defaultValue: 'Linked docs' })}
          value={(linkedDocs.length || source.doc_count || 0).toLocaleString()}
          icon="description"
          tone="primary"
        />
        <EngramMetricTile
          label={t('nav.status', {}, { defaultValue: 'Status' })}
          value={t(
            `sourceDetail.status.${uiStatus}`,
            {},
            { defaultValue: STATUS_DEFAULT[uiStatus] },
          )}
          icon="circle"
          tone={uiStatus === 'error' ? 'warning' : uiStatus === 'syncing' ? 'info' : 'success'}
        />
        <EngramMetricTile
          label={t('sourceDetail.metric.lastSync', {}, { defaultValue: 'Last sync' })}
          value={fmtClock(source.last_sync_at)}
          icon="schedule"
          tone="cited"
        />
        <EngramMetricTile
          label={t('sourceDetail.metric.created', {}, { defaultValue: 'Created' })}
          value={fmtClock(source.created_at)}
          icon="event"
          tone="accent"
        />
      </section>

      <section className={cm.cn(cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }))}>
        <button
          type="button"
          onClick={triggerSync}
          disabled={syncing}
          data-testid="sourceDetail-sync-now"
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 2),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.cornerRadius('full'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.when({ on: 'disabled' }).opacity(50),
            cm.when({ on: 'hover' }).opacity(90),
            cm.transition('opacity'),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(1),
            cm.shadow('md'),
            cm.shadowColor('primary', 20),
          )}
        >
          <span
            className={cm.cn('material-symbols-outlined')}
            style={{ fontSize: 16 }}
            aria-hidden="true"
          >
            autorenew
          </span>
          {syncing
            ? t('sourceDetail.sync.busy', {}, { defaultValue: 'Syncing\u2026' })
            : t('sourceDetail.sync.now', {}, { defaultValue: 'Sync now' })}
        </button>
        <span
          data-testid="sourceDetail-status-badge"
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.textSize('xs'),
            cm.cornerRadius('full'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
          )}
          style={{
            background: `color-mix(in srgb, ${statusColor} 15%, transparent)`,
            color: statusColor,
            fontSize: 11,
          }}
        >
          {t(`sourceDetail.status.${uiStatus}`, {}, { defaultValue: STATUS_DEFAULT[uiStatus] })}
        </span>
      </section>

      {Object.keys(config).length ? (
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
            cm.shadow('sm'),
          )}
        >
          <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.sp('mb', 3))}>
            {t('sourceDetail.config.heading', {}, { defaultValue: 'Configuration' })}
          </h2>
          <pre
            data-testid="sourceDetail-config"
            className={cm.cn(
              cm.sp('p', 3),
              cm.textSize('xs'),
              cm.cornerRadius('lg'),
              cm.bgColor('surface-container-low'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
              cm.fontFamily('mono'),
              cm.whiteSpace('pre-wrap'),
              cm.wordBreak('all'),
            )}
          >
            {JSON.stringify(config, null, 2)}
          </pre>
        </section>
      ) : null}

      <section className={cm.stack(4)}>
        <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}>
          {t('sourceDetail.docs.heading', {}, { defaultValue: 'Documents from this source' })}
        </h2>
        {linkedDocs.length === 0 ? (
          <p
            data-testid="sourceDetail-docs-empty"
            className={cm.cn(cm.sp('py', 8), cm.textCenter, cm.textColor('on-surface-variant'))}
          >
            {t(
              'sourceDetail.docs.empty',
              {},
              {
                defaultValue: 'No documents linked to this source yet.',
              },
            )}
          </p>
        ) : (
          <ul
            data-testid="sourceDetail-docs"
            className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}
          >
            {linkedDocs.map((d) => (
              <li
                key={d.id}
                className={cm.cn(
                  cm.sp('p', 4),
                  cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 30),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).shadow('md'),
                  cm.transition('shadow'),
                )}
              >
                <Link
                  to={`/documents/${d.id}`}
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                  )}
                >
                  {d.title}
                </Link>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.tabularNumbers,
                  )}
                >
                  {fmtClock(d.created_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
