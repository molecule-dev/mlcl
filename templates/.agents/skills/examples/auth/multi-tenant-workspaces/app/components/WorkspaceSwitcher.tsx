import { type FormEvent, useCallback, useEffect, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

const cm = getClassMap()

/** One row of `GET /api/workspaces` (api/handlers/workspaces.ts). */
export type Workspace = { id: string; name: string; role: 'owner' | 'member' }

const isWorkspace = (value: unknown): value is Workspace =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as Workspace).id === 'string' &&
  typeof (value as Workspace).name === 'string' &&
  ((value as Workspace).role === 'owner' || (value as Workspace).role === 'member')

export type WorkspaceSwitcherProps = {
  /** The selected workspace id, or null before one is chosen. */
  value: string | null
  /** Called with the workspace the user picks (or just created). */
  onChange: (workspace: Workspace) => void
}

/**
 * Lists the workspaces the signed-in user belongs to and creates new ones.
 *
 * Keep the selected id in the parent's state and pass it to tenant-scoped components
 * (`<ProjectList workspaceId={...} />`). The server checks membership on every request,
 * so this list is a convenience, not the security boundary.
 */
export function WorkspaceSwitcher({ value, onChange }: WorkspaceSwitcherProps) {
  const { t } = useTranslation()
  const http = useHttpClient()
  const [workspaces, setWorkspaces] = useState<Workspace[] | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [name, setName] = useState('')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  const load = useCallback(async (): Promise<void> => {
    setLoadFailed(false)
    try {
      const res = await http.get('/api/workspaces')
      if (Array.isArray(res.data) && res.data.every(isWorkspace)) {
        setWorkspaces(res.data)
      } else {
        setLoadFailed(true)
      }
    } catch (_error) {
      setLoadFailed(true)
    }
  }, [http])

  useEffect(() => {
    void load()
  }, [load])

  async function createWorkspace(e: FormEvent): Promise<void> {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return
    setCreating(true)
    setCreateError(null)
    try {
      const res = await http.post('/api/workspaces', { name: trimmed })
      if (!isWorkspace(res.data)) {
        setCreateError(
          t('workspaces.createFailed', undefined, { defaultValue: 'Could not create it.' }),
        )
        return
      }
      setName('')
      const created = res.data
      setWorkspaces((prev) => [...(prev ?? []), created])
      onChange(created)
    } catch (_error) {
      setCreateError(
        t('workspaces.createFailed', undefined, { defaultValue: 'Could not create it.' }),
      )
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className={cm.stack(3)} data-mol-id="workspace-switcher">
      <h3 className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'))}>
        {t('workspaces.title', undefined, { defaultValue: 'Workspaces' })}
      </h3>

      {loadFailed ? (
        <p className={cm.textError}>
          {t('workspaces.loadFailed', undefined, {
            defaultValue: 'Could not load your workspaces.',
          })}
        </p>
      ) : null}

      {workspaces === null && !loadFailed ? (
        <p className={cm.textMuted}>
          {t('workspaces.loading', undefined, { defaultValue: 'Loading…' })}
        </p>
      ) : null}

      {workspaces !== null && workspaces.length === 0 ? (
        <p className={cm.textMuted}>
          {t('workspaces.empty', undefined, {
            defaultValue: 'You are not in any workspace yet. Create one below.',
          })}
        </p>
      ) : null}

      {workspaces && workspaces.length > 0 ? (
        <div className={cm.flex({ direction: 'row', wrap: 'wrap', gap: 'sm' })}>
          {workspaces.map((workspace) => (
            <button
              key={workspace.id}
              type="button"
              onClick={() => onChange(workspace)}
              aria-pressed={workspace.id === value}
              className={cm.button({
                variant: workspace.id === value ? 'solid' : 'outline',
                size: 'sm',
              })}
              data-mol-id="workspace-option"
            >
              {workspace.name}
            </button>
          ))}
        </div>
      ) : null}

      <form
        onSubmit={createWorkspace}
        className={cm.flex({ direction: 'row', align: 'end', gap: 'sm' })}
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={100}
          placeholder={t('workspaces.namePlaceholder', undefined, {
            defaultValue: 'New workspace name',
          })}
          aria-label={t('workspaces.nameLabel', undefined, { defaultValue: 'Workspace name' })}
          className={cm.input({})}
          data-mol-id="workspace-name"
        />
        <button
          type="submit"
          disabled={creating || !name.trim()}
          className={cm.button({ variant: 'solid', size: 'sm' })}
          data-mol-id="workspace-create"
        >
          {creating
            ? t('workspaces.creating', undefined, { defaultValue: 'Creating…' })
            : t('workspaces.create', undefined, { defaultValue: 'Create' })}
        </button>
      </form>
      {createError ? <p className={cm.textError}>{createError}</p> : null}
    </div>
  )
}
