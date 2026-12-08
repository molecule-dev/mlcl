import { useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { SURFACE_PANEL } from '../branding.js'
import { type HttpMethod, MethodBadge } from '../components/MethodBadge.js'
import { MetricStatCard } from '../components/MetricStatCard.js'
import { StatusPill } from '../components/StatusPill.js'

const PANEL_BORDER = 'var(--color-border)'

interface MockRow {
  id: string
  name?: string
  path_pattern?: string
  method?: string
  response_status?: number
  response_headers?: string
  response_body?: string
  is_public?: boolean
  public_token?: string | null
  latency_ms?: number
  created_at?: string
}

interface EditDraft {
  name: string
  path_pattern: string
  method: string
  response_status: number
  response_body: string
  latency_ms: number
}

const DEFAULT_RESPONSE_BODY = JSON.stringify({ ok: true }, null, 2)

const HTTP_METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']

export function Mocks() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [mocks, setMocks] = useState<MockRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<EditDraft | null>(null)

  const load = async () => {
    try {
      const res = await http.get<MockRow[]>('/api/mocks')
      setMocks(Array.isArray(res.data) ? res.data : [])
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('mocks.fetchError', {}, { defaultValue: 'Could not load mock servers.' }),
      )
      setMocks([])
    }
  }

  useEffect(() => {
    let cancelled = false
    load().then(() => {
      if (cancelled) return
    })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleNew = async () => {
    if (creating) return
    setCreating(true)
    try {
      const defaultName = t(
        'mocks.defaultName',
        { n: (mocks?.length ?? 0) + 1 },
        { defaultValue: 'Untitled mock {{n}}' },
      )
      const created = await http.post<{ id?: string }>('/api/mocks', {
        name: defaultName,
        path_pattern: '/v1/example',
        method: 'GET',
        response_status: 200,
        response_body: DEFAULT_RESPONSE_BODY,
        latency_ms: 0,
      })
      void track({ name: 'mock.created', properties: { mock_id: created.data?.id } })
      await load()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('mocks.createError', {}, { defaultValue: 'Could not create mock.' }),
      )
    } finally {
      setCreating(false)
    }
  }

  const togglePublic = async (mock: MockRow) => {
    if (busyId) return
    setBusyId(mock.id)
    try {
      await http.put(`/api/mocks/${mock.id}`, { is_public: !mock.is_public })
      void track({
        name: 'mock.visibility_toggled',
        properties: { mock_id: mock.id, is_public: !mock.is_public },
      })
      await load()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('mocks.updateError', {}, { defaultValue: 'Could not update mock.' }),
      )
    } finally {
      setBusyId(null)
    }
  }

  const remove = async (mock: MockRow) => {
    if (busyId) return
    setBusyId(mock.id)
    try {
      await http.delete(`/api/mocks/${mock.id}`)
      void track({ name: 'mock.deleted', properties: { mock_id: mock.id } })
      await load()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('mocks.deleteError', {}, { defaultValue: 'Could not delete mock.' }),
      )
    } finally {
      setBusyId(null)
    }
  }

  const startEdit = (mock: MockRow) => {
    setEditingId(mock.id)
    setDraft({
      name: mock.name ?? '',
      path_pattern: mock.path_pattern ?? '/',
      method: (mock.method ?? 'GET').toUpperCase(),
      response_status: mock.response_status ?? 200,
      response_body: mock.response_body ?? DEFAULT_RESPONSE_BODY,
      latency_ms: mock.latency_ms ?? 0,
    })
  }

  const cancelEdit = () => {
    setEditingId(null)
    setDraft(null)
  }

  const saveEdit = async () => {
    if (!editingId || !draft) return
    setBusyId(editingId)
    try {
      await http.put(`/api/mocks/${editingId}`, {
        name: draft.name,
        path_pattern: draft.path_pattern,
        method: draft.method,
        response_status: draft.response_status,
        response_body: draft.response_body,
        latency_ms: draft.latency_ms,
      })
      cancelEdit()
      await load()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('mocks.updateError', {}, { defaultValue: 'Could not update mock.' }),
      )
    } finally {
      setBusyId(null)
    }
  }

  const live = (mocks ?? []).filter((m) => m.is_public).length
  const totalEndpoints = mocks?.length ?? 0

  return (
    <div className={cm.cn(cm.sp('p', 6))}>
      <header
        className={cm.cn(
          cm.display('flex'),
          cm.alignItems('start'),
          cm.justifyContent('between'),
          cm.gap(6),
          cm.flexWrap('wrap'),
          cm.sp('mb', 6),
        )}
      >
        <div>
          <p
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.sp('mb', 2),
            )}
            style={{ color: 'var(--color-primary)' }}
          >
            {t('mocks.eyebrow', {}, { defaultValue: '$ pylon mock --serve' })}
          </p>
          <h1
            className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
          >
            {t('mocks.heading', {}, { defaultValue: 'Mock servers' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {t(
              'mocks.subheading',
              {},
              {
                defaultValue:
                  'Spin up deterministic stand-ins for upstreams. Toggle them on to unblock front-end work in seconds.',
              },
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={handleNew}
          disabled={creating}
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.cornerRadius('md'),
            cm.fontFamily('mono'),
            cm.textSize('xs'),
            cm.fontWeight('extrabold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.transition('all'),
            cm.when({ on: 'hover' }).opacity(90),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.when({ on: 'disabled' }).opacity(60),
          )}
          style={{
            backgroundColor: 'var(--color-primary)',
            color: 'var(--color-on-primary)',
            boxShadow: '0 8px 22px -10px color-mix(in srgb, var(--color-primary) 60%, transparent)',
          }}
          data-mol-id="mocks-new"
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            add
          </span>
          {creating
            ? t('common.creatingEllipsis', {}, { defaultValue: 'Creating…' })
            : t('mocks.newMock', {}, { defaultValue: 'New mock' })}
        </button>
      </header>

      <section
        className={cm.cn(
          cm.display('grid'),
          cm.gap(4),
          cm.gridColumns(2),
          cm.when({ from: 'md' }).gridColumns(4),
          cm.sp('mb', 8),
        )}
      >
        <MetricStatCard
          eyebrow={t('mocks.metric.servers', {}, { defaultValue: 'Mocks' })}
          value={String(mocks?.length ?? 0)}
          icon="dns"
          tone="primary"
        />
        <MetricStatCard
          eyebrow={t('mocks.metric.live', {}, { defaultValue: 'Public' })}
          value={String(live)}
          icon="rocket_launch"
          tone={live > 0 ? 'success' : 'neutral'}
        />
        <MetricStatCard
          eyebrow={t('mocks.metric.endpoints', {}, { defaultValue: 'Endpoints' })}
          value={String(totalEndpoints)}
          icon="route"
          tone="info"
        />
        <MetricStatCard
          eyebrow={t('mocks.metric.latency', {}, { defaultValue: 'Avg latency' })}
          value={String(
            mocks && mocks.length
              ? Math.round(mocks.reduce((acc, m) => acc + (m.latency_ms ?? 0), 0) / mocks.length)
              : 0,
          )}
          unit="ms"
          icon="bolt"
          tone="accent"
        />
      </section>

      {mocks === null ? (
        <p
          className={cm.cn(cm.textSize('sm'), cm.sp('py', 8), cm.textAlign('center'))}
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {t('mocks.loading', {}, { defaultValue: 'Loading mocks…' })}
        </p>
      ) : error ? (
        <p
          className={cm.cn(cm.textSize('sm'), cm.sp('py', 8), cm.textAlign('center'))}
          style={{ color: 'var(--color-error)' }}
        >
          {error}
        </p>
      ) : mocks.length === 0 ? (
        <div
          className={cm.cn(cm.sp('py', 16), cm.textAlign('center'))}
          style={{ color: 'var(--color-text-secondary)' }}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize('5xl'),
              cm.opacity(40),
              cm.sp('mb', 3),
              cm.display('inline-block'),
            )}
            aria-hidden="true"
          >
            cloud_off
          </span>
          <p className={cm.cn(cm.textSize('sm'))}>
            {t(
              'mocks.empty',
              {},
              { defaultValue: 'No mocks yet — click “New mock” to spin one up.' },
            )}
          </p>
        </div>
      ) : (
        <div className={cm.cn(cm.display('grid'), cm.gap(5), cm.gridColumns(1))}>
          {mocks.map((mock) => {
            const editing = editingId === mock.id
            const publicUrl =
              mock.is_public && mock.public_token
                ? `${typeof window !== 'undefined' ? window.location.origin : ''}/api/mock-server/${mock.public_token}`
                : null
            return (
              <article
                key={mock.id}
                className={cm.cn(cm.cornerRadius('2xl'), cm.overflow('hidden'))}
                style={{
                  backgroundColor: SURFACE_PANEL,
                  border: `1px solid ${PANEL_BORDER}`,
                }}
                data-mol-id={`mock-card-${mock.id}`}
              >
                <header
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('between'),
                    cm.sp('px', 6),
                    cm.sp('py', 4),
                    cm.borderWidth(undefined, 'bottom'),
                    cm.gap(3),
                    cm.flexWrap('wrap'),
                  )}
                  style={{ borderColor: PANEL_BORDER }}
                >
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(3),
                      cm.minW(0),
                      cm.flexFactor(1),
                    )}
                  >
                    <div className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.minW(0))}>
                      <h3
                        className={cm.cn(
                          cm.textSize('lg'),
                          cm.fontWeight('extrabold'),
                          cm.letterSpacing('tight'),
                          cm.textTruncate,
                        )}
                        style={{ color: 'var(--color-text)' }}
                      >
                        {mock.name ?? ''}
                      </h3>
                      <p
                        className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'), cm.textTruncate)}
                        style={{ color: 'var(--color-text-secondary)' }}
                      >
                        {mock.path_pattern ?? ''}
                      </p>
                    </div>
                  </div>
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(3),
                      cm.flexWrap('wrap'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 11 }),
                        cm.fontWeight('extrabold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                      )}
                      style={{ color: 'var(--color-text-secondary)' }}
                    >
                      {mock.latency_ms ?? 0} {t('mocks.ms', {}, { defaultValue: 'ms' })}
                    </span>
                    <StatusPill
                      status={mock.is_public ? 'healthy' : 'cancelled'}
                      pulse={mock.is_public}
                      label={
                        mock.is_public
                          ? t('mocks.online', {}, { defaultValue: 'Public' })
                          : t('mocks.paused', {}, { defaultValue: 'Private' })
                      }
                    />
                    <button
                      type="button"
                      onClick={() => togglePublic(mock)}
                      disabled={busyId === mock.id || !!busyId}
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 1.5),
                        cm.cornerRadius('md'),
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 11 }),
                        cm.fontWeight('bold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.borderWidth(),
                        cm.transition('colors'),
                        cm.when({ on: 'hover' }).opacity(80),
                        cm.when({ on: 'disabled' }).opacity(50),
                      )}
                      style={{
                        borderColor: 'color-mix(in srgb, var(--color-text) 18%, transparent)',
                        color: 'var(--color-text-primary)',
                        backgroundColor:
                          'color-mix(in srgb, var(--color-surface-elevated) 60%, transparent)',
                      }}
                      data-mol-id={`mock-toggle-${mock.id}`}
                    >
                      {mock.is_public
                        ? t('mocks.makePrivate', {}, { defaultValue: 'Make private' })
                        : t('mocks.makePublic', {}, { defaultValue: 'Make public' })}
                    </button>
                    <button
                      type="button"
                      onClick={() => (editing ? cancelEdit() : startEdit(mock))}
                      disabled={busyId === mock.id}
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 1.5),
                        cm.cornerRadius('md'),
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 11 }),
                        cm.fontWeight('bold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.borderWidth(),
                        cm.transition('colors'),
                        cm.when({ on: 'hover' }).opacity(80),
                        cm.when({ on: 'disabled' }).opacity(50),
                      )}
                      style={{
                        borderColor: 'color-mix(in srgb, var(--color-text) 18%, transparent)',
                        color: 'var(--color-text-primary)',
                        backgroundColor:
                          'color-mix(in srgb, var(--color-surface-elevated) 60%, transparent)',
                      }}
                      data-mol-id={`mock-edit-${mock.id}`}
                    >
                      {editing
                        ? t('common.cancel', {}, { defaultValue: 'Cancel' })
                        : t('common.edit', {}, { defaultValue: 'Edit' })}
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(mock)}
                      disabled={busyId === mock.id || !!busyId}
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 1.5),
                        cm.cornerRadius('md'),
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 11 }),
                        cm.fontWeight('bold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.borderWidth(),
                        cm.transition('colors'),
                        cm.when({ on: 'hover' }).opacity(80),
                        cm.when({ on: 'disabled' }).opacity(50),
                      )}
                      style={{
                        borderColor: 'color-mix(in srgb, var(--color-error) 35%, transparent)',
                        color: 'var(--color-error)',
                        backgroundColor: 'color-mix(in srgb, var(--color-error) 18%, transparent)',
                      }}
                      data-mol-id={`mock-delete-${mock.id}`}
                    >
                      {t('common.delete', {}, { defaultValue: 'Delete' })}
                    </button>
                  </div>
                </header>
                <ul className={cm.cn(cm.divider('y'))} style={{ borderColor: PANEL_BORDER }}>
                  <li
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(4),
                      cm.sp('px', 6),
                      cm.sp('py', 3),
                    )}
                    style={{ borderBottom: `1px solid ${PANEL_BORDER}` }}
                  >
                    <MethodBadge method={(mock.method as HttpMethod) ?? 'GET'} />
                    <span
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.textSize('sm'),
                        cm.flexFactor(1),
                        cm.textTruncate,
                      )}
                      style={{ color: 'var(--color-text-primary)' }}
                    >
                      {mock.path_pattern ?? ''}
                    </span>
                    <StatusPill
                      status={
                        (mock.response_status ?? 200) >= 500
                          ? 'serverError'
                          : (mock.response_status ?? 200) >= 400
                            ? 'clientError'
                            : (mock.response_status ?? 200) >= 300
                              ? 'redirect'
                              : 'success'
                      }
                      label={String(mock.response_status ?? 200)}
                    />
                  </li>
                  {publicUrl ? (
                    <li
                      className={cm.cn(
                        cm.sp('px', 6),
                        cm.sp('py', 3),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.gap(3),
                        cm.flexWrap('wrap'),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.fontFamily('mono'),
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('black'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                        )}
                        style={{ color: 'var(--color-text-secondary)' }}
                      >
                        {t('mocks.publicUrl', {}, { defaultValue: 'Public URL' })}
                      </span>
                      <code
                        className={cm.cn(
                          cm.fontFamily('mono'),
                          cm.textSize('xs'),
                          cm.sp('px', 2),
                          cm.sp('py', 1),
                          cm.cornerRadius('default'),
                          cm.flexFactor(1),
                          cm.minW(0),
                          cm.textTruncate,
                        )}
                        style={{
                          color: 'var(--color-success)',
                          backgroundColor:
                            'color-mix(in srgb, var(--color-success) 8%, transparent)',
                        }}
                        data-mol-id={`mock-public-url-${mock.id}`}
                      >
                        {publicUrl}
                      </code>
                    </li>
                  ) : null}
                </ul>
                {editing && draft ? (
                  <div
                    className={cm.cn(
                      cm.sp('px', 6),
                      cm.sp('py', 5),
                      cm.borderWidth(undefined, 'top'),
                      cm.display('flex'),
                      cm.flexDirection('col'),
                      cm.gap(3),
                    )}
                    style={{ borderColor: PANEL_BORDER }}
                  >
                    <label
                      className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(1))}
                    >
                      <span
                        className={cm.cn(
                          cm.fontFamily('mono'),
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('black'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                        )}
                        style={{ color: 'var(--color-text-secondary)' }}
                      >
                        {t('form.name', {}, { defaultValue: 'Name' })}
                      </span>
                      <input
                        type="text"
                        value={draft.name}
                        onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                        className={cm.cn(
                          cm.fontFamily('mono'),
                          cm.textSize('sm'),
                          cm.cornerRadius('default'),
                          cm.sp('px', 3),
                          cm.sp('py', 2),
                        )}
                        style={{
                          backgroundColor:
                            'color-mix(in srgb, var(--color-background) 60%, transparent)',
                          color: 'var(--color-text-primary)',
                          border:
                            '1px solid color-mix(in srgb, var(--color-text) 12%, transparent)',
                        }}
                        data-mol-id={`mock-edit-name-${mock.id}`}
                      />
                    </label>
                    <div
                      className={cm.cn(
                        cm.display('grid'),
                        cm.gridColumns(1),
                        cm.when({ from: 'md' }).gridColumns(3),
                        cm.gap(3),
                      )}
                    >
                      <label
                        className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(1))}
                      >
                        <span
                          className={cm.cn(
                            cm.fontFamily('mono'),
                            cm.textSize({ px: 10 }),
                            cm.fontWeight('black'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                          )}
                          style={{ color: 'var(--color-text-secondary)' }}
                        >
                          {t('mocks.field.method', {}, { defaultValue: 'Method' })}
                        </span>
                        <select
                          value={draft.method}
                          onChange={(e) => setDraft({ ...draft, method: e.target.value })}
                          className={cm.cn(
                            cm.fontFamily('mono'),
                            cm.textSize('sm'),
                            cm.cornerRadius('default'),
                            cm.sp('px', 3),
                            cm.sp('py', 2),
                          )}
                          style={{
                            backgroundColor:
                              'color-mix(in srgb, var(--color-background) 60%, transparent)',
                            color: 'var(--color-text-primary)',
                            border:
                              '1px solid color-mix(in srgb, var(--color-text) 12%, transparent)',
                          }}
                          data-mol-id={`mock-edit-method-${mock.id}`}
                        >
                          {HTTP_METHODS.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label
                        className={cm.cn(
                          cm.display('flex'),
                          cm.flexDirection('col'),
                          cm.gap(1),
                          cm.when({ from: 'md' }).columnSpan(2),
                        )}
                      >
                        <span
                          className={cm.cn(
                            cm.fontFamily('mono'),
                            cm.textSize({ px: 10 }),
                            cm.fontWeight('black'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                          )}
                          style={{ color: 'var(--color-text-secondary)' }}
                        >
                          {t('mocks.field.path', {}, { defaultValue: 'Path pattern' })}
                        </span>
                        <input
                          type="text"
                          value={draft.path_pattern}
                          onChange={(e) => setDraft({ ...draft, path_pattern: e.target.value })}
                          className={cm.cn(
                            cm.fontFamily('mono'),
                            cm.textSize('sm'),
                            cm.cornerRadius('default'),
                            cm.sp('px', 3),
                            cm.sp('py', 2),
                          )}
                          style={{
                            backgroundColor:
                              'color-mix(in srgb, var(--color-background) 60%, transparent)',
                            color: 'var(--color-text-primary)',
                            border:
                              '1px solid color-mix(in srgb, var(--color-text) 12%, transparent)',
                          }}
                          data-mol-id={`mock-edit-path-${mock.id}`}
                        />
                      </label>
                    </div>
                    <div className={cm.cn(cm.display('grid'), cm.gridColumns(2), cm.gap(3))}>
                      <label
                        className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(1))}
                      >
                        <span
                          className={cm.cn(
                            cm.fontFamily('mono'),
                            cm.textSize({ px: 10 }),
                            cm.fontWeight('black'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                          )}
                          style={{ color: 'var(--color-text-secondary)' }}
                        >
                          {t('mocks.field.status', {}, { defaultValue: 'Status code' })}
                        </span>
                        <input
                          type="number"
                          min={100}
                          max={599}
                          value={draft.response_status}
                          onChange={(e) =>
                            setDraft({ ...draft, response_status: Number(e.target.value) })
                          }
                          className={cm.cn(
                            cm.fontFamily('mono'),
                            cm.textSize('sm'),
                            cm.cornerRadius('default'),
                            cm.sp('px', 3),
                            cm.sp('py', 2),
                          )}
                          style={{
                            backgroundColor:
                              'color-mix(in srgb, var(--color-background) 60%, transparent)',
                            color: 'var(--color-text-primary)',
                            border:
                              '1px solid color-mix(in srgb, var(--color-text) 12%, transparent)',
                          }}
                          data-mol-id={`mock-edit-status-${mock.id}`}
                        />
                      </label>
                      <label
                        className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(1))}
                      >
                        <span
                          className={cm.cn(
                            cm.fontFamily('mono'),
                            cm.textSize({ px: 10 }),
                            cm.fontWeight('black'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                          )}
                          style={{ color: 'var(--color-text-secondary)' }}
                        >
                          {t('mocks.field.latency', {}, { defaultValue: 'Latency (ms)' })}
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={30_000}
                          value={draft.latency_ms}
                          onChange={(e) =>
                            setDraft({ ...draft, latency_ms: Number(e.target.value) })
                          }
                          className={cm.cn(
                            cm.fontFamily('mono'),
                            cm.textSize('sm'),
                            cm.cornerRadius('default'),
                            cm.sp('px', 3),
                            cm.sp('py', 2),
                          )}
                          style={{
                            backgroundColor:
                              'color-mix(in srgb, var(--color-background) 60%, transparent)',
                            color: 'var(--color-text-primary)',
                            border:
                              '1px solid color-mix(in srgb, var(--color-text) 12%, transparent)',
                          }}
                          data-mol-id={`mock-edit-latency-${mock.id}`}
                        />
                      </label>
                    </div>
                    <label
                      className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(1))}
                    >
                      <span
                        className={cm.cn(
                          cm.fontFamily('mono'),
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('black'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                        )}
                        style={{ color: 'var(--color-text-secondary)' }}
                      >
                        {t('mocks.field.body', {}, { defaultValue: 'Response body' })}
                      </span>
                      <textarea
                        value={draft.response_body}
                        onChange={(e) => setDraft({ ...draft, response_body: e.target.value })}
                        rows={6}
                        className={cm.cn(
                          cm.fontFamily('mono'),
                          cm.textSize('xs'),
                          cm.cornerRadius('default'),
                          cm.sp('px', 3),
                          cm.sp('py', 2),
                        )}
                        style={{
                          backgroundColor:
                            'color-mix(in srgb, var(--color-background) 60%, transparent)',
                          color: 'var(--color-text-primary)',
                          border:
                            '1px solid color-mix(in srgb, var(--color-text) 12%, transparent)',
                        }}
                        data-mol-id={`mock-edit-body-${mock.id}`}
                      />
                    </label>
                    <div className={cm.cn(cm.display('flex'), cm.justifyContent('end'), cm.gap(2))}>
                      <button
                        type="button"
                        onClick={cancelEdit}
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.sp('py', 1.5),
                          cm.cornerRadius('md'),
                          cm.fontFamily('mono'),
                          cm.textSize({ px: 11 }),
                          cm.fontWeight('bold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.borderWidth(),
                        )}
                        style={{
                          borderColor: 'color-mix(in srgb, var(--color-text) 18%, transparent)',
                          color: 'var(--color-text-primary)',
                          backgroundColor:
                            'color-mix(in srgb, var(--color-surface-elevated) 60%, transparent)',
                        }}
                      >
                        {t('common.cancel', {}, { defaultValue: 'Cancel' })}
                      </button>
                      <button
                        type="button"
                        onClick={saveEdit}
                        disabled={busyId === mock.id || !editingId}
                        className={cm.cn(
                          cm.sp('px', 4),
                          cm.sp('py', 1.5),
                          cm.cornerRadius('md'),
                          cm.fontFamily('mono'),
                          cm.textSize({ px: 11 }),
                          cm.fontWeight('extrabold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.when({ on: 'disabled' }).opacity(60),
                        )}
                        style={{
                          backgroundColor: 'var(--color-primary)',
                          color: 'var(--color-on-primary)',
                        }}
                        data-mol-id={`mock-save-${mock.id}`}
                      >
                        {t('common.save', {}, { defaultValue: 'Save' })}
                      </button>
                    </div>
                  </div>
                ) : null}
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
