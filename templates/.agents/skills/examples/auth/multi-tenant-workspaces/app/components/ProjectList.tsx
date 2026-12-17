import { type FormEvent, useEffect, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

const cm = getClassMap()

/** Must match WORKSPACE_HEADER in api/lib/tenant-scope.ts. */
const WORKSPACE_HEADER = 'x-workspace-id'

/** One row of `GET /api/projects` (api/handlers/projects.ts). */
type Project = { id: string; name: string; createdAt: string }

const isProject = (value: unknown): value is Project =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as Project).id === 'string' &&
  typeof (value as Project).name === 'string' &&
  typeof (value as Project).createdAt === 'string'

export type ProjectListProps = {
  /** The workspace to show, from `<WorkspaceSwitcher>`. */
  workspaceId: string
  /** The caller's role there. Only owners see the delete button (the server enforces it too). */
  role: 'owner' | 'member'
}

/**
 * The projects of ONE workspace. Every call sends the workspace in the `x-workspace-id`
 * header; the server checks membership and scopes the query. Render it with
 * `key={workspaceId}` so switching workspaces mounts a fresh list: an add or delete still
 * in flight for the old workspace can then never touch the new one's rows.
 */
export function ProjectList({ workspaceId, role }: ProjectListProps) {
  const { t } = useTranslation()
  const http = useHttpClient()
  const [projects, setProjects] = useState<Project[] | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const headers = { [WORKSPACE_HEADER]: workspaceId }

  useEffect(() => {
    // A slow answer for the PREVIOUS workspace must not land after a switch and show its
    // rows under the new workspace's name.
    let cancelled = false
    setProjects(null)
    setLoadFailed(false)
    const request = http.get('/api/projects', { headers: { [WORKSPACE_HEADER]: workspaceId } })
    request
      .then((res) => {
        if (cancelled) return
        if (Array.isArray(res.data) && res.data.every(isProject)) {
          setProjects(res.data)
        } else {
          setLoadFailed(true)
        }
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [http, workspaceId])

  async function addProject(e: FormEvent): Promise<void> {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return
    setSaving(true)
    setActionError(null)
    try {
      const res = await http.post('/api/projects', { name: trimmed }, { headers })
      if (!isProject(res.data)) {
        setActionError(
          t('projects.saveFailed', undefined, { defaultValue: 'Could not save the project.' }),
        )
        return
      }
      const created = res.data
      setName('')
      setProjects((prev) => [created, ...(prev ?? [])])
    } catch (_error) {
      setActionError(
        t('projects.saveFailed', undefined, { defaultValue: 'Could not save the project.' }),
      )
    } finally {
      setSaving(false)
    }
  }

  async function removeProject(id: string): Promise<void> {
    setActionError(null)
    try {
      await http.delete(`/api/projects/${encodeURIComponent(id)}`, { headers })
      setProjects((prev) => (prev ?? []).filter((p) => p.id !== id))
    } catch (_error) {
      setActionError(
        t('projects.deleteFailed', undefined, { defaultValue: 'Could not delete the project.' }),
      )
    }
  }

  return (
    <div className={cm.stack(3)} data-mol-id="project-list">
      <h3 className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'))}>
        {t('projects.title', undefined, { defaultValue: 'Projects' })}
      </h3>

      {loadFailed ? (
        <p className={cm.textError}>
          {t('projects.loadFailed', undefined, { defaultValue: 'Could not load projects.' })}
        </p>
      ) : null}

      {projects === null && !loadFailed ? (
        <p className={cm.textMuted}>
          {t('projects.loading', undefined, { defaultValue: 'Loading…' })}
        </p>
      ) : null}

      {projects !== null && projects.length === 0 ? (
        <p className={cm.textMuted}>
          {t('projects.empty', undefined, { defaultValue: 'No projects in this workspace yet.' })}
        </p>
      ) : null}

      {projects && projects.length > 0 ? (
        <ul className={cm.stack(2)}>
          {projects.map((project) => (
            <li
              key={project.id}
              className={cm.flex({
                direction: 'row',
                align: 'center',
                justify: 'between',
                gap: 'sm',
              })}
              data-mol-id="project-row"
            >
              <span>{project.name}</span>
              {role === 'owner' ? (
                <button
                  type="button"
                  onClick={() => void removeProject(project.id)}
                  className={cm.button({ variant: 'ghost', size: 'sm' })}
                  data-mol-id="project-delete"
                >
                  {t('projects.delete', undefined, { defaultValue: 'Delete' })}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      <form
        onSubmit={addProject}
        className={cm.flex({ direction: 'row', align: 'end', gap: 'sm' })}
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={200}
          placeholder={t('projects.namePlaceholder', undefined, {
            defaultValue: 'New project name',
          })}
          aria-label={t('projects.nameLabel', undefined, { defaultValue: 'Project name' })}
          className={cm.input({})}
          data-mol-id="project-name"
        />
        <button
          type="submit"
          disabled={saving || !name.trim()}
          className={cm.button({ variant: 'solid', size: 'sm' })}
          data-mol-id="project-create"
        >
          {saving
            ? t('projects.saving', undefined, { defaultValue: 'Saving…' })
            : t('projects.add', undefined, { defaultValue: 'Add project' })}
        </button>
      </form>
      {actionError ? <p className={cm.textError}>{actionError}</p> : null}
    </div>
  )
}
