import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Alert, PromptDialog } from '@molecule/app-ui-react'

import type { VersoNote } from '../components/VersoNoteCard.js'
import { VersoNoteCard } from '../components/VersoNoteCard.js'

interface Workspace {
  id: string
  name: string
  icon: string | null
  updated_at: string
}

interface Page {
  id: string
  workspace_id: string
  title: string
  icon: string | null
  is_favorited: boolean
  trashed_at: string | null
  updated_at: string
  created_at: string
}

const formatRelative = (iso: string): string => {
  const then = new Date(iso).getTime()
  const now = Date.now()
  const diffMs = Math.max(0, now - then)
  const day = 24 * 60 * 60 * 1000
  if (diffMs < day)
    return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  if (diffMs < 2 * day) return 'Yesterday'
  const days = Math.floor(diffMs / day)
  if (days < 7) return `${days} days ago`
  return new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric' })
}

const pageToNote = (page: Page, workspaceName: string, untitledLabel: string): VersoNote => ({
  id: page.id,
  title: page.title || untitledLabel,
  excerpt: '',
  updatedAtLabel: formatRelative(page.updated_at),
  notebook: workspaceName,
  tags: [],
  backlinkCount: 0,
  wordCount: 0,
  pinned: page.is_favorited,
})

export function Notes() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const http = useHttpClient()

  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null)
  const [pages, setPages] = useState<Page[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<'all' | 'pinned'>('all')
  const [newNotebookOpen, setNewNotebookOpen] = useState(false)
  const [notebookError, setNotebookError] = useState<string | null>(null)

  const ensureWorkspaces = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const list = (await http.get<Workspace[]>('/workspaces')).data
      let next = list
      if (next.length === 0) {
        const created = (
          await http.post<Workspace>('/workspaces', {
            name: t('notes.defaultWorkspaceName', {}, { defaultValue: 'My notebook' }),
            icon: 'auto_stories',
          })
        ).data
        next = [created]
      }
      setWorkspaces(next)
      setActiveWorkspaceId(next[0]?.id ?? null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load notebooks')
      setLoading(false)
    }
  }, [http, t])

  useEffect(() => {
    ensureWorkspaces()
  }, [ensureWorkspaces])

  useEffect(() => {
    if (!activeWorkspaceId) return
    let cancelled = false
    setLoading(true)
    setError(null)
    http
      .get<Page[]>(`/pages?workspace_id=${activeWorkspaceId}`)
      .then((res) => {
        if (cancelled) return
        setPages(res.data)
        setLoading(false)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Failed to load notes')
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, activeWorkspaceId])

  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === activeWorkspaceId) ?? null,
    [workspaces, activeWorkspaceId],
  )

  const visibleNotes = useMemo<ReadonlyArray<VersoNote>>(() => {
    const filtered = filter === 'pinned' ? pages.filter((p) => p.is_favorited) : pages
    const untitledLabel = t('status.untitled', {}, { defaultValue: 'Untitled' })
    return filtered.map((p) => pageToNote(p, activeWorkspace?.name ?? '', untitledLabel))
  }, [pages, filter, activeWorkspace, t])

  const closeNewNotebook = () => {
    setNewNotebookOpen(false)
    setNotebookError(null)
  }

  // Shared PromptDialog replaces the former window.prompt. A fulfilled submit
  // resolves → the dialog auto-closes (onClose fires); a rejection keeps it
  // open so the error Alert in `children` stays visible.
  const handleCreateWorkspace = async (rawName: string) => {
    const name = rawName.trim()
    if (!name) {
      const msg = t('notes.newNotebookRequired', {}, { defaultValue: 'Enter a notebook name.' })
      setNotebookError(msg)
      throw new Error(msg)
    }
    try {
      const created = (await http.post<Workspace>('/workspaces', { name, icon: 'auto_stories' }))
        .data
      setWorkspaces((prev) => [created, ...prev])
      setActiveWorkspaceId(created.id)
      void track({ name: 'notebook.created', properties: { id: created.id } })
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to create notebook'
      setNotebookError(msg)
      throw err instanceof Error ? err : new Error(msg)
    }
  }

  const handleCreateNote = async () => {
    if (!activeWorkspaceId) return
    try {
      const created = (
        await http.post<Page>('/pages', {
          workspace_id: activeWorkspaceId,
          title: t('status.untitled', {}, { defaultValue: 'Untitled' }),
        })
      ).data
      void track({ name: 'note.created', properties: { id: created.id } })
      navigate(`/notes/${created.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create note')
    }
  }

  return (
    <div className={cm.cn(cm.flex({ direction: 'row' }), cm.minH('full'))}>
      <aside
        className={cm.cn(
          cm.w({ px: 260 }),
          cm.flexShrink(0),
          cm.display('hidden'),
          cm.when({ from: 'md' }).display('block'),
          cm.borderWidth(undefined, 'right'),
          cm.borderColor('outline-variant', undefined, 40),
          cm.bgColor('surface-container-low', 40),
          cm.sp('p', 5),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 5))}>
          <h2
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.32 }),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('notes.notebooksHeading', {}, { defaultValue: 'Notebooks' })}
          </h2>
          <button
            type="button"
            data-testid="new-notebook"
            aria-label={t('notes.newNotebook', {}, { defaultValue: 'New notebook' })}
            onClick={() => setNewNotebookOpen(true)}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.h(9),
              cm.w(9),
              cm.flexShrink(0),
              cm.cornerRadius('full'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))} aria-hidden="true">
              add
            </span>
          </button>
        </div>

        <ul className={cm.cn(cm.spaceBetween(1, 'vertical'))}>
          {workspaces.map((ws) => (
            <li key={ws.id}>
              <button
                type="button"
                onClick={() => setActiveWorkspaceId(ws.id)}
                className={cm.cn(
                  cm.sp('px', 2.5),
                  cm.sp('py', 2),
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.w('full'),
                  cm.cornerRadius('lg'),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.transition('colors'),
                  activeWorkspaceId === ws.id
                    ? cm.cn(cm.bgColor('primary', 10), cm.textColor('primary'))
                    : cm.cn(
                        cm.textColor('on-surface'),
                        cm.when({ on: 'hover' }).bgColor('surface-container'),
                      ),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                  style={{ fontVariationSettings: "'FILL' 1" }}
                  aria-hidden="true"
                >
                  {ws.icon ?? 'auto_stories'}
                </span>
                <span className={cm.cn(cm.flexFactor(1), cm.textAlign('left'), cm.textTruncate)}>
                  {ws.name}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <div
        className={cm.cn(
          cm.flexFactor(1),
          cm.minW(0),
          cm.sp('px', 6),
          cm.sp('py', 10),
          cm.when({ from: 'lg' }).sp('px', 10),
        )}
      >
        <header className={cm.cn(cm.sp('mb', 6), cm.maxW({ px: 820 }))}>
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
            {t('notes.eyebrow', {}, { defaultValue: 'Notebook' })}
          </p>
          <div className={cm.flex({ align: 'center', gap: 'sm' })}>
            <span
              className={cm.cn(
                cm.w(11),
                cm.h(11),
                cm.flex({ align: 'center', justify: 'center' }),
                cm.cornerRadius('xl'),
                cm.bgColor('primary', 10),
                cm.textColor('primary'),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 24 }))}
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                {activeWorkspace?.icon ?? 'folder'}
              </span>
            </span>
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
                  'Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
              }}
            >
              {activeWorkspace?.name ?? t('form.notes', {}, { defaultValue: 'Notes' })}
            </h1>
            <span
              className={cm.cn(
                cm.sp('ml', 2),
                cm.sp('px', 2),
                cm.sp('py', 0.5),
                cm.cornerRadius('full'),
                cm.textSize({ px: 11 }),
                cm.fontWeight('black'),
                cm.tabularNumbers,
                cm.bgColor('surface-container'),
                cm.textColor('on-surface-variant'),
              )}
              data-testid="notes-count"
            >
              {visibleNotes.length}
            </span>
          </div>
          <p
            className={cm.cn(
              cm.sp('mt', 3),
              cm.textColor('on-surface-variant'),
              cm.textSize('base'),
              cm.maxW('xl'),
            )}
          >
            {t(
              'notes.subtitle',
              {},
              {
                defaultValue:
                  'Pick a notebook on the left, then press the New note button to start a fresh entry.',
              },
            )}
          </p>
        </header>

        {/* Mobile notebook picker — the sidebar aside is desktop-only, so
            below md the notebooks render as a horizontal chip scroller. */}
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('mb', 4),
            cm.maxW({ px: 820 }),
            cm.sp('mx', -1),
            cm.sp('px', 1),
            cm.overflow('auto', 'x'),
            cm.sp('pb', 1),
            cm.hiddenFrom('md'),
          )}
          data-testid="mobile-notebooks"
        >
          {workspaces.map((ws) => (
            <button
              key={ws.id}
              type="button"
              onClick={() => setActiveWorkspaceId(ws.id)}
              aria-pressed={activeWorkspaceId === ws.id}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.flexShrink(0),
                cm.minH({ px: 36 }),
                cm.sp('px', 3),
                cm.sp('py', 1.5),
                cm.cornerRadius('full'),
                cm.borderWidth(),
                cm.textSize({ px: 13 }),
                cm.fontWeight('semibold'),
                cm.transition('colors'),
                activeWorkspaceId === ws.id
                  ? cm.cn(
                      cm.borderColor('primary', undefined, 40),
                      cm.bgColor('primary', 10),
                      cm.textColor('primary'),
                    )
                  : cm.cn(
                      cm.borderColor('outline-variant', undefined, 50),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container'),
                    ),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 15 }))} aria-hidden="true">
                {ws.icon ?? 'auto_stories'}
              </span>
              <span className={cm.cn(cm.maxW({ px: 160 }), cm.textTruncate)}>{ws.name}</span>
            </button>
          ))}
          <button
            type="button"
            data-testid="new-notebook-mobile"
            aria-label={t('notes.newNotebook', {}, { defaultValue: 'New notebook' })}
            onClick={() => setNewNotebookOpen(true)}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.flexShrink(0),
              cm.minH({ px: 36 }),
              cm.w(9),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderStyle('dashed'),
              cm.borderColor('outline-variant', undefined, 60),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              cm.transition('colors'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
              add
            </span>
          </button>
        </div>

        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', wrap: 'wrap' }),
            cm.gap(3),
            cm.sp('mb', 6),
            cm.maxW({ px: 820 }),
          )}
        >
          <div className={cm.flex({ align: 'center', gap: 'sm' })}>
            <button
              type="button"
              onClick={() => setFilter('all')}
              aria-pressed={filter === 'all'}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.minH({ px: 36 }),
                cm.sp('px', 3.5),
                cm.cornerRadius('full'),
                cm.textSize({ px: 12 }),
                cm.fontWeight('bold'),
                cm.transition('colors'),
                filter === 'all'
                  ? cm.cn(cm.bgColor('primary', 10), cm.textColor('primary'))
                  : cm.cn(
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container'),
                    ),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>filter_list</span>
              {t('notes.filterAll', {}, { defaultValue: 'All notes' })}
            </button>
            <button
              type="button"
              onClick={() => setFilter('pinned')}
              aria-pressed={filter === 'pinned'}
              className={cm.cn(
                cm.minH({ px: 36 }),
                cm.sp('px', 3.5),
                cm.cornerRadius('full'),
                cm.textSize({ px: 12 }),
                cm.fontWeight('semibold'),
                cm.transition('colors'),
                filter === 'pinned'
                  ? cm.cn(cm.bgColor('primary', 10), cm.textColor('primary'))
                  : cm.cn(
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container'),
                    ),
              )}
            >
              {t('notes.filterPinned', {}, { defaultValue: 'Pinned' })}
            </button>
          </div>
          <button
            type="button"
            data-testid="new-note"
            onClick={handleCreateNote}
            disabled={!activeWorkspaceId}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.cornerRadius('xl'),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.textColor('white'),
              cm.shadow('md'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-container'),
              cm.when({ on: 'hover' }).opacity(95),
              cm.transition('opacity'),
              cm.when({ on: 'disabled' }).opacity(50),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden="true">
              add
            </span>
            <span>{t('notes.newCta', {}, { defaultValue: 'New note' })}</span>
          </button>
        </div>

        {error ? (
          <div
            role="alert"
            className={cm.cn(
              cm.sp('p', 4),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('error', undefined, 40),
              cm.bgColor('error', 5),
              cm.textColor('on-surface'),
              cm.sp('mb', 4),
              cm.maxW({ px: 820 }),
            )}
          >
            {error}
          </div>
        ) : null}

        <div className={cm.cn(cm.spaceBetween(3, 'vertical'), cm.maxW({ px: 820 }))}>
          {loading ? (
            <p className={cm.cn(cm.textColor('on-surface-variant'))}>
              {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
            </p>
          ) : visibleNotes.length === 0 ? (
            <div
              className={cm.cn(
                cm.sp('p', 8),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderStyle('dashed'),
                cm.borderColor('outline-variant'),
                cm.textAlign('center'),
              )}
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize({ px: 36 }),
                  cm.textColor('on-surface-variant'),
                )}
                aria-hidden="true"
              >
                draw
              </span>
              <p className={cm.cn(cm.sp('mt', 2), cm.textColor('on-surface-variant'))}>
                {t(
                  'notes.empty',
                  {},
                  { defaultValue: 'No notes here yet — start one to fill the notebook.' },
                )}
              </p>
            </div>
          ) : (
            visibleNotes.map((note) => <VersoNoteCard key={note.id} note={note} />)
          )}
        </div>
      </div>

      <PromptDialog
        open={newNotebookOpen}
        onClose={closeNewNotebook}
        title={t('notes.newNotebook', {}, { defaultValue: 'New notebook' })}
        description={t('notes.newNotebookPrompt', {}, { defaultValue: 'New notebook name' })}
        placeholder={t('notes.newNotebookPrompt', {}, { defaultValue: 'New notebook name' })}
        confirmLabel={t('common.create', {}, { defaultValue: 'Create' })}
        cancelLabel={t('common.cancel', {}, { defaultValue: 'Cancel' })}
        inputMolId="new-notebook-name"
        confirmMolId="new-notebook-confirm"
        cancelMolId="new-notebook-cancel"
        onSubmit={handleCreateWorkspace}
      >
        {notebookError ? <Alert status="error">{notebookError}</Alert> : null}
      </PromptDialog>
    </div>
  )
}

export default Notes
