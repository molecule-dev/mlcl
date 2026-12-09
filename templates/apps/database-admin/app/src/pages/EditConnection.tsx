import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

import { DatabaseAdminLayout } from '../components/DatabaseAdminLayout.js'
import { apiDelete, apiGet, apiPut } from '../lib/api.js'

interface ConnectionRow {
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

export function EditConnection() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const http = useHttpClient()
  const { connectionId } = useParams<{ connectionId: string }>()
  const [form, setForm] = useState<ConnectionRow | null>(null)
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (!connectionId) return
    void apiGet<ConnectionRow>(http, `/api/connections/${connectionId}`)
      .then((row) => setForm(row))
      .catch((e: Error) => setError(e.message ?? 'load failed'))
  }, [connectionId, http])

  const onChange = useCallback(<K extends keyof ConnectionRow>(key: K, value: ConnectionRow[K]) => {
    setForm((f) => (f ? { ...f, [key]: value } : f))
  }, [])

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!form || !connectionId) return
    setSaving(true)
    setError(null)
    try {
      const payload: Partial<ConnectionRow> & { password?: string } = {
        name: form.name,
        host: form.host,
        port: form.port,
        database_name: form.database_name,
        username: form.username,
        ssl: form.ssl,
        color: form.color,
        driver: form.driver,
      }
      if (password) payload.password = password
      await apiPut(http, `/api/connections/${connectionId}`, payload)
      setSaving(false)
      setSaved(true)
      track({ name: 'connection.updated', properties: { connection_id: connectionId } })
      // Re-fetch so the panel reflects what's actually stored.
      try {
        const fresh = await apiGet<ConnectionRow>(http, `/api/connections/${connectionId}`)
        setForm(fresh)
      } catch (_error) {
        /* leave form in last-known state */
      }
    } catch (e) {
      setError((e as Error).message ?? 'save failed')
      setSaving(false)
    }
  }

  async function onDelete() {
    if (!connectionId) return
    try {
      await apiDelete(http, `/api/connections/${connectionId}`)
      track({ name: 'connection.deleted', properties: { connection_id: connectionId } })
      navigate('/connections')
    } catch (e) {
      setError((e as Error).message ?? 'delete failed')
    }
  }

  if (!form) {
    return (
      <DatabaseAdminLayout>
        <div
          data-mol-id="ec-page"
          className={cm.cn(cm.flexFactor(1), cm.overflow('auto', 'y'), cm.sp('p', 6))}
        >
          {error ?? t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </div>
      </DatabaseAdminLayout>
    )
  }

  return (
    <DatabaseAdminLayout>
      <div
        data-mol-id="ec-page"
        className={cm.cn(
          cm.flexFactor(1),
          cm.overflow('auto', 'y'),
          cm.sp('p', 6),
          cm.spaceBetween(6, 'vertical'),
        )}
        aria-label={t('editConnection.title', {}, { defaultValue: 'Edit connection' })}
      >
        <header
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('between'),
          )}
        >
          <h1 className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'))}>
            {t('editConnection.title', {}, { defaultValue: 'Edit connection' })}
          </h1>
          <button
            type="button"
            onClick={() => navigate('/connections')}
            className={cm.cn(
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.borderColor('border'),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.textSize('xs'),
            )}
          >
            {t('common.back', {}, { defaultValue: 'Back' })}
          </button>
        </header>

        <form
          onSubmit={onSubmit}
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.gap(4),
          )}
        >
          <Field
            id="conn-name"
            label={t('form.name', {}, { defaultValue: 'Name' })}
            value={form.name}
            onChange={(v) => onChange('name', v)}
            required
          />
          <Field
            id="conn-host"
            label={t('newConnection.host', {}, { defaultValue: 'Host' })}
            value={form.host}
            onChange={(v) => onChange('host', v)}
            required
          />
          <Field
            id="conn-port"
            label={t('newConnection.port', {}, { defaultValue: 'Port' })}
            type="number"
            value={String(form.port)}
            onChange={(v) => onChange('port', Number(v) || 5432)}
            required
          />
          <Field
            id="conn-database"
            label={t('newConnection.database', {}, { defaultValue: 'Database' })}
            value={form.database_name}
            onChange={(v) => onChange('database_name', v)}
            required
          />
          <Field
            id="conn-username"
            label={t('auth.username', {}, { defaultValue: 'Username' })}
            value={form.username}
            onChange={(v) => onChange('username', v)}
            required
          />
          <Field
            id="conn-password"
            label={t(
              'editConnection.newPassword',
              {},
              { defaultValue: 'New password (leave blank to keep)' },
            )}
            type="password"
            value={password}
            onChange={setPassword}
          />

          <div
            className={cm.cn(
              cm.when({ from: 'md' }).columnSpan(2),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(3),
              cm.sp('pt', 2),
            )}
          >
            <button
              type="submit"
              data-mol-id="ec-save"
              disabled={saving || !connectionId}
              className={cm.cn(
                cm.cornerRadius('default'),
                cm.bgColor('primary'),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textColor('on-primary'),
              )}
            >
              {saving
                ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                : t('common.saveChanges', {}, { defaultValue: 'Save changes' })}
            </button>
            <ConfirmButton
              data-mol-id="edit-conn-delete"
              label={t('editConnection.deleteButton', {}, { defaultValue: 'Delete connection' })}
              confirmLabel={t(
                'editConnection.confirmDelete',
                {},
                { defaultValue: 'Delete this connection?' },
              )}
              pendingLabel={t('common.deletingEllipsis', {}, { defaultValue: 'Deleting…' })}
              onConfirm={onDelete}
              disarmSeconds={4}
              color="error"
              variant="outline"
            />
          </div>

          {saved && !error && (
            <div
              data-mol-id="ec-saved"
              className={cm.cn(
                cm.when({ from: 'md' }).columnSpan(2),
                cm.cornerRadius('default'),
                cm.borderWidth(),
                cm.borderColor('primary', undefined, 30),
                cm.bgColor('primary', 10),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.textSize('xs'),
                cm.textColor('primary'),
              )}
            >
              {t('editConnection.saved', {}, { defaultValue: 'Connection saved.' })}
            </div>
          )}
          {error && (
            <div
              role="alert"
              data-mol-id="ec-error"
              className={cm.cn(
                cm.when({ from: 'md' }).columnSpan(2),
                cm.cornerRadius('default'),
                cm.borderWidth(),
                cm.borderColor('error', undefined, 30),
                cm.bgColor('error', 10),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.textSize('xs'),
                cm.textColor('error'),
              )}
            >
              {error}
            </div>
          )}
        </form>
      </div>
    </DatabaseAdminLayout>
  )
}

function Field({
  id,
  label,
  value,
  onChange,
  required,
  type = 'text',
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  required?: boolean
  type?: string
}) {
  const cm = getClassMap()
  return (
    <div className={cm.cn(cm.spaceBetween(1, 'vertical'))}>
      <label
        htmlFor={id}
        className={cm.cn(
          cm.display('block'),
          cm.textSize('xs'),
          cm.textTransform('uppercase'),
          'text-muted',
        )}
      >
        {label}
      </label>
      <input
        id={id}
        data-mol-id={id}
        type={type}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cm.cn(
          cm.h(10),
          cm.w('full'),
          cm.cornerRadius('default'),
          cm.borderWidth(),
          cm.borderColor('border'),
          'bg-bg',
          cm.sp('px', 3),
          cm.fontFamily('mono'),
          cm.textSize('sm'),
          'text-text',
          cm.when({ on: 'focus' }).borderColor('primary'),
          cm.when({ on: 'focus' }).outline('none'),
        )}
      />
    </div>
  )
}

export default EditConnection
