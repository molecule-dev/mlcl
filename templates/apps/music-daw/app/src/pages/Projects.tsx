import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { unwrapList, unwrapSingle } from '@molecule/app-http'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { ProjectGrid } from '../components/ProjectTile.js'

interface Project {
  id: string
  name: string
  bpm: number
  time_signature: string
  cover_index?: number
  duration_seconds?: number
  duration?: number | string
  track_count?: number
  last_edited?: string
  is_pinned?: boolean
  created_at?: string
}

const FILTERS = [
  { key: 'all', defaultLabel: 'All' },
  { key: 'pinned', defaultLabel: 'Pinned' },
  { key: 'recent', defaultLabel: 'Recent' },
] as const

type FilterKey = (typeof FILTERS)[number]['key']

function decorate(p: Project, i: number): Project {
  const dur = typeof p.duration === 'string' ? parseFloat(p.duration) : p.duration
  return {
    ...p,
    cover_index: p.cover_index ?? i % 8,
    duration_seconds: p.duration_seconds ?? Number(dur ?? 0),
    track_count: p.track_count ?? 0,
    last_edited:
      p.last_edited ?? (p.created_at ? new Date(p.created_at).toLocaleDateString() : '—'),
  }
}

export function Projects() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [projects, setProjects] = useState<Project[]>([])
  const [filter, setFilter] = useState<FilterKey>('all')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [showNewModal, setShowNewModal] = useState(false)
  const [newName, setNewName] = useState('')
  const newNameRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoadError(null)
    http
      .get<unknown>('/api/projects')
      .then((res) => {
        if (cancelled) return
        setProjects(unwrapList<Project>(res.data).map(decorate))
        setLoading(false)
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError(
            t('projects.loadFailed', {}, { defaultValue: 'Failed to load your projects.' }),
          )
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  useEffect(() => {
    if (!showNewModal) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowNewModal(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [showNewModal])

  // Move focus INTO the dialog when it opens. The modal already handled the
  // Escape half of the WAI-ARIA dialog pattern but never the focus half, so
  // opening it left focus on the "New project" trigger sitting behind the
  // aria-modal overlay — keyboard and screen-reader users landed outside the
  // dialog they had just opened and had to tab in blind.
  useEffect(() => {
    if (showNewModal) newNameRef.current?.focus()
  }, [showNewModal])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    const name = newName.trim()
    if (!name) return
    setCreating(true)
    setCreateError(null)
    try {
      const res = await http.post<unknown>('/api/projects', { name, bpm: 120 })
      const created = unwrapSingle<Project>(res.data)
      if (created && created.id) {
        track({ name: 'project.created', properties: { project_id: created.id, name } })
        setShowNewModal(false)
        setNewName('')
        navigate(`/projects/${created.id}`)
      } else {
        setCreateError(
          t('projects.createFailed', {}, { defaultValue: 'Failed to create project.' }),
        )
      }
    } catch (err) {
      setCreateError(
        err instanceof Error
          ? err.message
          : t('projects.createFailed', {}, { defaultValue: 'Failed to create project.' }),
      )
    } finally {
      setCreating(false)
    }
  }

  // 'recent' shows the newest few (the list arrives sorted newest-first);
  // previously the chip was a no-op identical to 'all'.
  const RECENT_LIMIT = 8
  const filtered = projects.filter((p) => {
    if (filter === 'pinned') return p.is_pinned
    return true
  })
  const visible = filter === 'recent' ? filtered.slice(0, RECENT_LIMIT) : filtered

  return (
    <div
      className={cm.cn(
        cm.maxW('7xl'),
        cm.mxAuto,
        cm.sp('px', 6),
        cm.sp('py', 8),
        cm.spaceBetween(8, 'vertical'),
      )}
    >
      <header
        className={cm.cn(
          cm.display('flex'),
          cm.alignItems('end'),
          cm.justifyContent('between'),
          cm.gap(4),
          cm.flexWrap('wrap'),
        )}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('nav.yourLibrary', {}, { defaultValue: 'Your library' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.sp('mt', 1),
            )}
          >
            {t('nav.projects', {}, { defaultValue: 'Projects' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mt', 2))}
          >
            {t(
              'projects.subtitle',
              { count: projects.length },
              { defaultValue: '{{count}} arrangements · sorted by last edited' },
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setNewName('')
            setCreateError(null)
            setShowNewModal(true)
          }}
          className={cm.cn(
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.sp('px', 5),
            cm.sp('py', 2.5),
            cm.fontWeight('semibold'),
            cm.textSize('sm'),
            cm.textColor('white'),
            cm.cornerRadius('full'),
          )}
          style={{
            background: 'linear-gradient(135deg, var(--daw-primary), var(--daw-secondary))',
          }}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            add
          </span>
          {t('nav.newProject', {}, { defaultValue: 'New project' })}
        </button>
      </header>

      <div
        className={cm.cn(
          cm.display('flex'),
          cm.alignItems('center'),
          cm.gap(2),
          cm.flexWrap('wrap'),
        )}
      >
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('full'),
              cm.textSize({ px: 11 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.transition('colors'),
              filter === f.key
                ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                : cm.cn(
                    cm.bgColor('surface-container-lowest'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                  ),
            )}
          >
            {t(`projects.filter.${f.key}`, {}, { defaultValue: f.defaultLabel })}
          </button>
        ))}
      </div>

      {loadError && !loading && (
        <div
          role="alert"
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('between'),
            cm.gap(3),
            cm.flexWrap('wrap'),
            cm.textSize('sm'),
            cm.textColor('on-error-container'),
            cm.bgColor('error-container'),
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.cornerRadius('xl'),
          )}
        >
          <span>{loadError}</span>
          <button
            type="button"
            data-mol-id="projects-retry"
            onClick={() => {
              setLoading(true)
              setLoadError(null)
              http
                .get<unknown>('/api/projects')
                .then((res) => {
                  setProjects(unwrapList<Project>(res.data).map(decorate))
                })
                .catch(() => {
                  setLoadError(
                    t('projects.loadFailed', {}, { defaultValue: 'Failed to load your projects.' }),
                  )
                })
                .finally(() => {
                  setLoading(false)
                })
            }}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('full'),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              cm.transition('colors'),
            )}
          >
            {t('common.retry', {}, { defaultValue: 'Retry' })}
          </button>
        </div>
      )}

      {loading ? (
        <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
          {t('projects.loading', {}, { defaultValue: 'Loading your projects…' })}
        </p>
      ) : visible.length === 0 ? (
        <div
          className={cm.cn(
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderStyle('dashed'),
            cm.borderColor('outline-variant'),
            cm.sp('px', 6),
            cm.sp('py', 12),
            cm.textAlign('center'),
          )}
        >
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'projects.empty',
              {},
              { defaultValue: 'No projects yet — create your first arrangement.' },
            )}
          </p>
        </div>
      ) : (
        <ProjectGrid projects={visible as never} />
      )}

      {showNewModal && (
        <div
          role="presentation"
          className={cm.cn(
            cm.position('fixed'),
            cm.inset(0),
            cm.zIndex(50),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.sp('p', 4),
          )}
          style={{ background: 'rgba(0,0,0,0.6)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowNewModal(false)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('nav.newProject', {}, { defaultValue: 'New project' })}
            className={cm.cn(cm.w('full'), cm.maxW('md'))}
          >
            <form
              onSubmit={handleCreate}
              className={cm.cn(
                cm.w('full'),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface'),
                cm.sp('p', 6),
                cm.shadow('2xl'),
                cm.spaceBetween(5, 'vertical'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
              )}
            >
              <div>
                <h2
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {t('nav.newProject', {}, { defaultValue: 'New project' })}
                </h2>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mt', 1),
                  )}
                >
                  {t(
                    'projects.newProjectBody',
                    {},
                    { defaultValue: 'Give it a working title — you can rename later.' },
                  )}
                </p>
              </div>
              <label className={cm.cn(cm.display('block'))}>
                <span
                  className={cm.cn(
                    cm.textSize({ px: 11 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('projects.newProjectName', {}, { defaultValue: 'Project name' })}
                </span>
                <input
                  ref={newNameRef}
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className={cm.cn(
                    cm.sp('mt', 2),
                    cm.w('full'),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface-container-lowest'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'focus' }).borderColor('primary'),
                    cm.when({ on: 'focus' }).outline('none'),
                  )}
                  placeholder={t(
                    'projects.newProjectPlaceholder',
                    {},
                    { defaultValue: 'Midnight Bass — Take 2' },
                  )}
                />
              </label>
              {createError && (
                <p
                  role="alert"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-error-container'),
                    cm.bgColor('error-container'),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.cornerRadius('lg'),
                  )}
                >
                  {createError}
                </p>
              )}
              <div className={cm.cn(cm.display('flex'), cm.justifyContent('end'), cm.gap(2))}>
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.cornerRadius('full'),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.bgColor('surface-container-lowest'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                    cm.transition('colors'),
                  )}
                >
                  {t('common.cancel', {}, { defaultValue: 'Cancel' })}
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2),
                    cm.cornerRadius('full'),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.textColor('white'),
                    cm.when({ on: 'disabled' }).opacity(60),
                  )}
                  style={{
                    background: 'linear-gradient(135deg, var(--daw-primary), var(--daw-secondary))',
                  }}
                >
                  {creating
                    ? t('common.creatingEllipsis', {}, { defaultValue: 'Creating…' })
                    : t('projects.create', {}, { defaultValue: 'Create project' })}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
