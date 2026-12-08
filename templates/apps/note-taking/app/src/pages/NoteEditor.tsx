import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

interface BlockRow {
  id: string
  page_id: string
  type: string
  content: Record<string, unknown> & { text?: string }
  properties: Record<string, unknown>
  position: number
  updated_at: string
}

interface PageRow {
  id: string
  workspace_id: string
  title: string
  icon: string | null
  is_favorited: boolean
  trashed_at: string | null
  updated_at: string
  blocks: BlockRow[]
}

interface Workspace {
  id: string
  name: string
  icon: string | null
}

const TITLE_FONT = 'Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif'

export function NoteEditor() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()

  const [page, setPage] = useState<PageRow | null>(null)
  const [workspace, setWorkspace] = useState<Workspace | null>(null)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [bodyBlockId, setBodyBlockId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [savedAt, setSavedAt] = useState<Date | null>(null)
  const titleTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const bodyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isDirtyRef = useRef(false)

  const reload = useCallback(async () => {
    if (!id) return
    setLoading(true)
    setError(null)
    try {
      const res = await http.get<PageRow>(`/pages/${id}`)
      const p = res.data
      setPage(p)
      setTitle(p.title)
      const bodyBlock = p.blocks.find((b) => b.type === 'paragraph' || b.type === 'text')
      setBodyBlockId(bodyBlock?.id ?? null)
      setBody(
        typeof bodyBlock?.content?.text === 'string' ? (bodyBlock.content.text as string) : '',
      )
      const ws = (await http.get<Workspace>(`/workspaces/${p.workspace_id}`)).data
      setWorkspace(ws)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load note')
    } finally {
      setLoading(false)
    }
  }, [http, id])

  useEffect(() => {
    reload()
  }, [reload])

  const flushTitle = useCallback(
    async (next: string) => {
      if (!page) return
      if (next === page.title) return
      setSaving(true)
      try {
        await http.patch<PageRow>(`/pages/${page.id}`, { title: next })
        setSavedAt(new Date())
        isDirtyRef.current = false
        void track({ name: 'note.updated', properties: { id: page.id, field: 'title' } })
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to save title')
      } finally {
        setSaving(false)
      }
    },
    [http, page],
  )

  const flushBody = useCallback(
    async (next: string) => {
      if (!page) return
      setSaving(true)
      try {
        if (bodyBlockId) {
          await http.patch<BlockRow>(`/blocks/${bodyBlockId}`, {
            content: { text: next },
          })
        } else {
          const created = (
            await http.post<BlockRow>('/blocks', {
              page_id: page.id,
              type: 'paragraph',
              content: { text: next },
            })
          ).data
          setBodyBlockId(created.id)
        }
        setSavedAt(new Date())
        isDirtyRef.current = false
        void track({ name: 'note.updated', properties: { id: page.id, field: 'body' } })
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to save body')
      } finally {
        setSaving(false)
      }
    },
    [http, page, bodyBlockId],
  )

  const handleTitleChange = (next: string) => {
    setTitle(next)
    isDirtyRef.current = true
    if (titleTimer.current) clearTimeout(titleTimer.current)
    titleTimer.current = setTimeout(() => flushTitle(next), 600)
  }

  const handleBodyChange = (next: string) => {
    setBody(next)
    isDirtyRef.current = true
    if (bodyTimer.current) clearTimeout(bodyTimer.current)
    bodyTimer.current = setTimeout(() => flushBody(next), 600)
  }

  const togglePin = async () => {
    if (!page) return
    try {
      const next = !page.is_favorited
      await http.patch<PageRow>(`/pages/${page.id}`, { is_favorited: next })
      setPage({ ...page, is_favorited: next })
      void track({ name: 'note.pinned', properties: { id: page.id, pinned: next } })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update pin')
    }
  }

  const trashPage = async () => {
    if (!page) return
    try {
      await http.post(`/pages/${page.id}/trash`)
      void track({ name: 'note.deleted', properties: { id: page.id, trashed: true } })
      navigate('/notes')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to trash note')
    }
  }

  const wordCount = useMemo(() => {
    const trimmed = body.trim()
    if (!trimmed) return 0
    return trimmed.split(/\s+/).length
  }, [body])

  const updatedLabel = useMemo(() => {
    if (savedAt) {
      return savedAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    }
    if (!page) return ''
    return new Date(page.updated_at).toLocaleString([], { hour: 'numeric', minute: '2-digit' })
  }, [savedAt, page])

  if (loading) {
    return (
      <div className={cm.cn(cm.sp('p', 10), cm.textColor('on-surface-variant'))}>
        {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
      </div>
    )
  }

  if (error && !page) {
    return (
      <div className={cm.cn(cm.sp('p', 10))}>
        <p className={cm.cn(cm.textColor('on-surface'), cm.sp('mb', 3))}>{error}</p>
        <Link
          to="/notes"
          className={cm.cn(cm.textColor('primary'), cm.fontWeight('semibold'))}
          onClick={(e) => {
            e.preventDefault()
            navigate('/notes')
          }}
        >
          {t('noteEditor.backToNotes', {}, { defaultValue: 'Back to notes' })}
        </Link>
      </div>
    )
  }

  if (!page) return null

  return (
    <div className={cm.cn(cm.flex({ direction: 'row' }), cm.minH('full'))}>
      <div
        className={cm.cn(
          cm.flex1,
          cm.minW(0),
          cm.sp('px', 6),
          cm.sp('py', 10),
          cm.when({ from: 'lg' }).sp('px', 12),
          cm.when({ from: 'lg' }).sp('py', 14),
          cm.bgColor('background'),
        )}
      >
        <article className={cm.cn(cm.sp('mx', 'auto'), cm.w('full'), cm.maxW({ px: 720 }))}>
          {workspace ? (
            <nav
              className={cm.cn(
                cm.flex({ align: 'center', wrap: 'wrap' }),
                cm.gap(1),
                cm.textSize({ px: 12 }),
                cm.textColor('on-surface-variant'),
                cm.fontWeight('medium'),
                cm.sp('mb', 6),
              )}
            >
              <Link
                to="/notes"
                className={cm.cn(
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                  cm.transition('colors'),
                )}
              >
                {workspace.name}
              </Link>
              <span aria-hidden="true">/</span>
              <span className={cm.cn(cm.textColor('on-surface'), cm.fontWeight('semibold'))}>
                {title || t('status.untitled', {}, { defaultValue: 'Untitled' })}
              </span>
            </nav>
          ) : null}

          <div className={cm.flex({ align: 'center', justify: 'between' })}>
            <div className={cm.flex({ align: 'center', gap: 'sm' })}>
              <span
                className={cm.cn(
                  cm.w(12),
                  cm.h(12),
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.cornerRadius('xl'),
                  cm.bgColor('primary', 10),
                  cm.textColor('primary'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 28 }))}
                  style={{ fontVariationSettings: "'FILL' 1" }}
                  aria-hidden="true"
                >
                  description
                </span>
              </span>
              <span
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing({ em: 0.32 }),
                  cm.textColor('on-surface-variant'),
                )}
                data-testid="updated-label"
              >
                {saving
                  ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                  : `${t('noteEditor.updated', {}, { defaultValue: 'Updated' })} · ${updatedLabel}`}
              </span>
            </div>
            <div className={cm.flex({ align: 'center', gap: 'sm' })}>
              <button
                type="button"
                onClick={togglePin}
                aria-pressed={page.is_favorited}
                aria-label={t('noteEditor.pinToggle', {}, { defaultValue: 'Toggle favorite' })}
                data-testid="pin-toggle"
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.h(11),
                  cm.w(11),
                  cm.cornerRadius('full'),
                  cm.transition('colors'),
                  page.is_favorited
                    ? cm.cn(
                        cm.textColor('warning'),
                        cm.when({ on: 'hover' }).bgColor('warning', 10),
                      )
                    : cm.cn(
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).textColor('warning'),
                        cm.when({ on: 'hover' }).bgColor('surface-container'),
                      ),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 22 }))}
                  style={{ fontVariationSettings: page.is_favorited ? "'FILL' 1" : "'FILL' 0" }}
                  aria-hidden="true"
                >
                  star
                </span>
              </button>
              {/* Two-click confirm (shared ConfirmButton) replaces the former
                  window.confirm: first click arms, second commits. */}
              <ConfirmButton
                label={t('noteEditor.trash', {}, { defaultValue: 'Move to trash' })}
                confirmLabel={t(
                  'noteEditor.confirmTrash',
                  {},
                  { defaultValue: 'Move this note to trash?' },
                )}
                onConfirm={trashPage}
                disarmSeconds={6}
                aria-label={t('noteEditor.trash', {}, { defaultValue: 'Move to trash' })}
                data-testid="trash-page"
              />
            </div>
          </div>

          <input
            type="text"
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            placeholder={t('form.title', {}, { defaultValue: 'Title' })}
            aria-label={t('noteEditor.titleLabel', {}, { defaultValue: 'Note title' })}
            data-testid="note-title"
            className={cm.cn(
              cm.sp('mt', 4),
              cm.w('full'),
              cm.bgColor('transparent'),
              cm.borderWidth(0),
              cm.cornerRadius('default'),
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.lineHeight({ ratio: 1.1 }),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 40),
              cm.when({ on: 'focus-visible' }).outline(),
              cm.when({ on: 'focus-visible' }).outline(2),
              cm.when({ on: 'focus-visible' }).outlineOffset(2),
              cm.when({ on: 'focus-visible' }).outlineColor('primary'),
            )}
            style={{ fontFamily: TITLE_FONT }}
          />

          <div
            className={cm.cn(
              cm.flex({ align: 'center', wrap: 'wrap' }),
              cm.gap(2),
              cm.sp('mt', 4),
              cm.textSize({ px: 12 }),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.fontWeight('semibold'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
                edit_note
              </span>
              <span data-testid="word-count">
                {t('common.countWords', { count: wordCount }, { defaultValue: '{{count}} words' })}
              </span>
            </span>
          </div>

          <textarea
            value={body}
            onChange={(e) => handleBodyChange(e.target.value)}
            placeholder={t(
              'noteEditor.bodyPlaceholder',
              {},
              { defaultValue: 'Start writing — your note autosaves as you type.' },
            )}
            aria-label={t('noteEditor.bodyLabel', {}, { defaultValue: 'Note body' })}
            data-testid="note-body"
            rows={18}
            className={cm.cn(
              cm.sp('mt', 10),
              cm.w('full'),
              cm.bgColor('transparent'),
              cm.borderWidth(0),
              cm.cornerRadius('default'),
              cm.resize('y'),
              cm.textSize({ px: 17 }),
              cm.lineHeight({ ratio: 1.7 }),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 50),
              cm.when({ on: 'focus-visible' }).outline(),
              cm.when({ on: 'focus-visible' }).outline(2),
              cm.when({ on: 'focus-visible' }).outlineOffset(2),
              cm.when({ on: 'focus-visible' }).outlineColor('primary'),
            )}
            style={{ fontFamily: TITLE_FONT }}
          />

          {error ? (
            <div
              role="alert"
              className={cm.cn(
                cm.sp('p', 3),
                cm.sp('mt', 4),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('error', undefined, 40),
                cm.bgColor('error', 5),
                cm.textColor('on-surface'),
              )}
            >
              {error}
            </div>
          ) : null}
        </article>
      </div>
    </div>
  )
}

export default NoteEditor
