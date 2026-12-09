import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

import { DatabaseAdminLayout } from '../components/DatabaseAdminLayout.js'
import { apiDelete, apiGet, apiPost } from '../lib/api.js'

interface Connection {
  id: string
  name: string
  host: string
  port: number
  database_name: string
  username: string
  ssl: boolean
  color: string
  driver: string
}

export function Connections() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const http = useHttpClient()
  const [items, setItems] = useState<Connection[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [probeStatus, setProbeStatus] = useState<Record<string, 'ok' | 'fail' | 'pending'>>({})

  const refetch = useCallback(async () => {
    try {
      const res = await apiGet<Connection[]>(http, '/api/connections')
      setItems(Array.isArray(res) ? res : [])
      setError(null)
    } catch (e) {
      setError((e as Error).message ?? 'load failed')
      setItems([])
    }
  }, [http])

  useEffect(() => {
    void refetch()
  }, [refetch])

  const onTest = useCallback(
    async (id: string) => {
      setProbeStatus((s) => ({ ...s, [id]: 'pending' }))
      try {
        const res = await apiPost<{ success: boolean }>(http, `/api/connections/${id}/test`, {})
        const ok = res?.success ?? false
        setProbeStatus((s) => ({ ...s, [id]: ok ? 'ok' : 'fail' }))
        track({
          name: 'connection.tested',
          properties: { connection_id: id, status: ok ? 'ok' : 'fail' },
        })
      } catch (_error) {
        // probe failure is already reflected via setProbeStatus('fail') above
        setProbeStatus((s) => ({ ...s, [id]: 'fail' }))
        track({ name: 'connection.tested', properties: { connection_id: id, status: 'fail' } })
      }
    },
    [http],
  )

  const onDelete = useCallback(
    async (id: string) => {
      try {
        await apiDelete(http, `/api/connections/${id}`)
        track({ name: 'connection.deleted', properties: { connection_id: id } })
      } catch (_error) {
        /* ignore — refetch will reflect actual state */
      }
      await refetch()
    },
    [http, refetch],
  )

  return (
    <DatabaseAdminLayout
      topAction={
        <button
          type="button"
          onClick={() => navigate('/connections/new')}
          data-mol-id="connections-new"
          className={cm.cn(
            cm.display('inline-flex'),
            cm.h(7),
            cm.alignItems('center'),
            cm.gap(1),
            cm.cornerRadius('default'),
            cm.bgColor('primary'),
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.fontFamily('headline'),
            cm.fontWeight('bold'),
            cm.textColor('on-primary'),
            cm.transition('colors'),
            cm.when({ on: 'hover' }).bgColor('primary', 90),
          )}
        >
          <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>
            add
          </span>
          {t('connections.new', {}, { defaultValue: 'New connection' })}
        </button>
      }
    >
      <div
        data-mol-id="connections-page"
        className={cm.cn(
          cm.flexFactor(1),
          cm.overflow('auto', 'y'),
          cm.sp('p', 6),
          cm.spaceBetween(6, 'vertical'),
        )}
        aria-label={t('nav.connections', {}, { defaultValue: 'Connections' })}
      >
        <header
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('between'),
          )}
        >
          <div>
            <h1 className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'))}>
              {t('nav.connections', {}, { defaultValue: 'Connections' })}
            </h1>
            <p className={cm.cn(cm.textSize('sm'), 'text-muted')}>
              {t('connections.subtitle', {}, { defaultValue: 'Manage your database connections.' })}
            </p>
          </div>
        </header>

        {items === null ? (
          <div className={cm.cn(cm.textSize('sm'), 'text-muted')}>
            {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
          </div>
        ) : items.length === 0 ? (
          <div
            data-mol-id="connections-empty"
            className={cm.cn(
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.borderColor('border'),
              cm.bgColor('surface'),
              cm.sp('p', 6),
              cm.textAlign('center'),
              cm.textSize('sm'),
              'text-muted',
            )}
          >
            {error ??
              t(
                'connections.empty',
                {},
                {
                  defaultValue: 'No connections yet. Create one to get started.',
                },
              )}
          </div>
        ) : (
          <ul
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(3),
              cm.gap(4),
            )}
          >
            {items.map((c) => (
              <li
                key={c.id}
                data-mol-id={`connection-card-${c.id}`}
                data-conn-name={c.name}
                className={cm.cn(
                  cm.cornerRadius('default'),
                  cm.borderWidth(),
                  cm.borderColor('border'),
                  cm.bgColor('surface'),
                  cm.sp('p', 4),
                  cm.spaceBetween(2, 'vertical'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('between'),
                  )}
                >
                  <h3 className={cm.cn(cm.textSize('base'), cm.fontWeight('semibold'))}>
                    {c.name}
                  </h3>
                  <span className={cm.cn(cm.textSize('xs'), 'text-muted')}>{c.driver}</span>
                </div>
                <div className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'), 'text-muted')}>
                  {c.host}:{c.port}/{c.database_name}
                </div>
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.flexWrap('wrap'),
                    cm.gap(2),
                    cm.sp('pt', 2),
                  )}
                >
                  <button
                    type="button"
                    data-mol-id={`connection-test-${c.id}`}
                    onClick={() => onTest(c.id)}
                    className={cm.cn(
                      cm.cornerRadius('default'),
                      cm.borderWidth(),
                      cm.borderColor('border'),
                      cm.sp('px', 3),
                      cm.sp('py', 1.5),
                      cm.textSize('xs'),
                    )}
                  >
                    {t('connections.test', {}, { defaultValue: 'Test' })}
                  </button>
                  <Link
                    to={`/query/${c.id}`}
                    data-mol-id={`connection-open-${c.id}`}
                    className={cm.cn(
                      cm.cornerRadius('default'),
                      cm.borderWidth(),
                      cm.borderColor('border'),
                      cm.sp('px', 3),
                      cm.sp('py', 1.5),
                      cm.textSize('xs'),
                    )}
                  >
                    {t('common.open', {}, { defaultValue: 'Open' })}
                  </Link>
                  <Link
                    to={`/schema/${c.id}`}
                    data-mol-id={`connection-schema-${c.id}`}
                    className={cm.cn(
                      cm.cornerRadius('default'),
                      cm.borderWidth(),
                      cm.borderColor('border'),
                      cm.sp('px', 3),
                      cm.sp('py', 1.5),
                      cm.textSize('xs'),
                    )}
                  >
                    {t('connections.schema', {}, { defaultValue: 'Schema' })}
                  </Link>
                  <Link
                    to={`/connections/${c.id}/edit`}
                    data-mol-id={`connection-edit-${c.id}`}
                    className={cm.cn(
                      cm.cornerRadius('default'),
                      cm.borderWidth(),
                      cm.borderColor('border'),
                      cm.sp('px', 3),
                      cm.sp('py', 1.5),
                      cm.textSize('xs'),
                    )}
                  >
                    {t('common.edit', {}, { defaultValue: 'Edit' })}
                  </Link>
                  <ConfirmButton
                    data-mol-id={`connection-delete-${c.id}`}
                    label={t('common.delete', {}, { defaultValue: 'Delete' })}
                    confirmLabel={t(
                      'connections.confirmDelete',
                      {},
                      { defaultValue: 'Delete this connection?' },
                    )}
                    onConfirm={() => onDelete(c.id)}
                    disarmSeconds={4}
                    color="error"
                    variant="outline"
                  />
                </div>
                {probeStatus[c.id] === 'ok' && (
                  <div
                    data-mol-id="probe-ok"
                    className={cm.cn(cm.textSize('xs'), cm.textColor('primary'))}
                  >
                    {t('connections.probeOk', {}, { defaultValue: 'Connected.' })}
                  </div>
                )}
                {probeStatus[c.id] === 'fail' && (
                  <div
                    data-mol-id="probe-fail"
                    className={cm.cn(cm.textSize('xs'), cm.textColor('error'))}
                  >
                    {t('connections.probeFail', {}, { defaultValue: 'Connection failed.' })}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </DatabaseAdminLayout>
  )
}

export default Connections
