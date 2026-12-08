/** Loaded form fields use the bonded form controller: edit setters mark dirty; fill setters preserve edits. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { error as logError } from '@molecule/app-logger'
import { useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

import { readDefaultExportFormat } from '../lib/export-format.js'
import { readDailyGoal } from '../lib/goal.js'
import type { DocumentRow } from '../lib/types.js'

const AUTOSAVE_DEBOUNCE_MS = 800

type SaveState = 'idle' | 'saving' | 'saved' | 'error'

/**
 * Editor — the writing surface.
 *
 * Loads the document by id, lets the writer edit title + body, and
 * autosaves on debounce (PATCH /documents/:id). Toolbar wraps selected
 * text with markdown markers. Sidebar exposes pin / publish / snapshot /
 * trash, all of which mutate live API state — there is no client-only
 * "fake save" anywhere in this file.
 */
export function Editor() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const docId = id ?? ''

  const [doc, setDoc] = useState<DocumentRow | null>(null)
  const [title, setTitle, fillTitle] = useForm({
    defaultValues: { title: '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify([id]),
  }).asState('title')
  const [body, setBody, fillBody] = useForm({
    defaultValues: { body: '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify([id]),
  }).asState('body')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [actionMsg, setActionMsg] = useState<string | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)

  useEffect(() => {
    if (!docId) {
      setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    http
      .get<DocumentRow>(`/documents/${docId}`)
      .then((res) => {
        if (cancelled) return
        const row = res.data
        if (!row) {
          setError(t('editor.notFound', {}, { defaultValue: 'Document not found.' }))
        } else {
          setDoc(row)
          fillTitle(row.title ?? '')
          fillBody(row.body_md ?? '')
          setError(null)
        }
      })
      .catch(() => {
        if (cancelled) return
        setError(t('editor.loadError', {}, { defaultValue: 'Could not load document.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [docId, http, t, fillTitle, fillBody])

  const persist = useCallback(
    async (patch: Partial<Pick<DocumentRow, 'title' | 'body_md' | 'status' | 'pinned'>>) => {
      if (!doc) return
      setSaveState('saving')
      try {
        const res = await http.patch<DocumentRow>(`/documents/${doc.id}`, patch)
        if (res.data) setDoc(res.data)
        setSaveState('saved')
      } catch (error) {
        logError('editor.persist', error)
        setSaveState('error')
      }
    },
    [doc, http],
  )

  // Debounced autosave for body + title edits.
  useEffect(() => {
    if (!doc) return
    if (body === doc.body_md && title === doc.title) return
    const handle = window.setTimeout(() => {
      const patch: Partial<Pick<DocumentRow, 'title' | 'body_md'>> = {}
      if (title !== doc.title) patch.title = title
      if (body !== doc.body_md) patch.body_md = body
      void persist(patch)
    }, AUTOSAVE_DEBOUNCE_MS)
    return () => window.clearTimeout(handle)
  }, [body, title, doc, persist])

  const wordCount = useMemo(() => body.trim().split(/\s+/).filter(Boolean).length, [body])
  const charCount = body.length
  const readingMinutes = Math.max(1, Math.ceil(wordCount / 200))

  const wrapSelection = useCallback(
    (wrap: (s: string) => string) => {
      const el = textareaRef.current
      if (!el) {
        setBody((prev) => prev + wrap(''))
        return
      }
      const start = el.selectionStart ?? 0
      const end = el.selectionEnd ?? 0
      const before = body.slice(0, start)
      const selected = body.slice(start, end)
      const after = body.slice(end)
      const inserted = wrap(selected)
      const next = before + inserted + after
      setBody(next)
      requestAnimationFrame(() => {
        const pos = before.length + inserted.length
        el.focus()
        el.setSelectionRange(pos, pos)
      })
    },
    [body, setBody],
  )

  const handlePin = useCallback(async () => {
    if (!doc) return
    await persist({ pinned: !doc.pinned })
    void track({ name: 'doc.pin_toggled', properties: { doc_id: doc.id, pinned: !doc.pinned } })
    setActionMsg(
      !doc.pinned
        ? t('editor.pinned', {}, { defaultValue: 'Pinned' })
        : t('editor.unpinned', {}, { defaultValue: 'Unpinned' }),
    )
  }, [doc, persist, t])

  const handlePublish = useCallback(async () => {
    if (!doc) return
    const next = doc.status === 'published' ? 'draft' : 'published'
    await persist({ status: next })
    void track({
      name: next === 'published' ? 'doc.published' : 'doc.unpublished',
      properties: { doc_id: doc.id, status: next },
    })
    setActionMsg(
      next === 'published'
        ? t('status.published', {}, { defaultValue: 'Published' })
        : t('editor.unpublished', {}, { defaultValue: 'Reverted to draft' }),
    )
  }, [doc, persist, t])

  const handleSnapshot = useCallback(async () => {
    if (!doc) return
    setSaveState('saving')
    try {
      await http.post(`/documents/${doc.id}/versions/snapshot`, { body_md: body })
      setSaveState('saved')
      void track({ name: 'doc.snapshot_created', properties: { doc_id: doc.id } })
      setActionMsg(t('editor.snapshotSaved', {}, { defaultValue: 'Version snapshot saved' }))
    } catch (error) {
      logError('editor.handleSnapshot', error)
      setSaveState('error')
      setActionMsg(t('editor.snapshotFailed', {}, { defaultValue: 'Snapshot failed' }))
    }
  }, [doc, http, body, t])

  // ConfirmButton owns the arm/confirm step — this callback is only the
  // commit path. Errors are swallowed into actionMsg here because
  // ConfirmButton hands error reporting to the caller.
  const commitTrash = useCallback(async () => {
    if (!doc) return
    try {
      await http.post(`/documents/${doc.id}/trash`, {})
      void track({ name: 'doc.trashed', properties: { doc_id: doc.id } })
      navigate('/library')
    } catch (error) {
      logError('editor.handleTrash', error)
      setActionMsg(t('editor.trashFailed', {}, { defaultValue: 'Could not trash document.' }))
    }
  }, [doc, http, navigate, t])

  const handleExport = useCallback(async () => {
    if (!doc) return
    try {
      const res = await http.post<{
        id: string
        format: string
        content?: string
        contentType?: string
        filename?: string
      }>('/exports', { document_id: doc.id, format: readDefaultExportFormat() })
      const payload = res.data
      if (payload?.id && typeof payload.content === 'string') {
        // Deliver the rendered artifact via a real <a download> click so
        // the user actually receives the file. The export row records
        // the audit trail; this Blob is the artifact promised by the
        // Export label.
        const blob = new Blob([payload.content], {
          type: payload.contentType ?? 'text/markdown;charset=utf-8',
        })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = payload.filename ?? `${doc.title || 'untitled'}.md`
        a.rel = 'noopener'
        document.body.appendChild(a)
        a.click()
        a.remove()
        // Revoke after a tick so the browser has a chance to start the download.
        setTimeout(() => URL.revokeObjectURL(url), 1_500)
        void track({
          name: 'export.completed',
          properties: { doc_id: doc.id, export_id: payload.id, format: payload.format },
        })
        setActionMsg(
          t(
            'editor.exportDelivered',
            { format: (payload.format || 'md').toUpperCase() },
            { defaultValue: 'Export delivered ({{format}}).' },
          ),
        )
      } else {
        setActionMsg(t('editor.exportFailed', {}, { defaultValue: 'Could not start export.' }))
      }
    } catch (error) {
      logError('editor.handleExport', error)
      setActionMsg(t('editor.exportFailed', {}, { defaultValue: 'Could not start export.' }))
    }
  }, [doc, http, t])

  if (loading) {
    return (
      <div
        className={cm.cn(
          cm.sp('p', 12),
          cm.textAlign('center'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {t('editor.loading', {}, { defaultValue: 'Loading document…' })}
      </div>
    )
  }

  if (error || !doc) {
    return (
      <div className={cm.cn(cm.sp('p', 12), cm.textAlign('center'))}>
        <p className={cm.cn(cm.textColor('on-surface'), cm.sp('mb', 4))}>{error}</p>
        <Link to="/library" className={cm.cn(cm.textColor('primary'), cm.fontWeight('bold'))}>
          {t('editor.backToLibrary', {}, { defaultValue: 'Back to library' })}
        </Link>
      </div>
    )
  }

  const dailyGoal = readDailyGoal()
  const dailyWords = wordCount
  const progress = Math.min(100, Math.round((dailyWords / dailyGoal) * 100))

  const toolbar: ReadonlyArray<{ icon: string; label: string; wrap: (s: string) => string }> = [
    { icon: 'format_bold', label: 'Bold', wrap: (s) => `**${s || 'bold text'}**` },
    { icon: 'format_italic', label: 'Italic', wrap: (s) => `*${s || 'italic text'}*` },
    { icon: 'title', label: 'Heading', wrap: (s) => `\n## ${s || 'Heading'}\n` },
    { icon: 'format_quote', label: 'Quote', wrap: (s) => `\n> ${s || 'Quoted text'}\n` },
    {
      icon: 'format_list_bulleted',
      label: 'Bullet list',
      wrap: (s) => `\n- ${s || 'Item'}\n`,
    },
    {
      icon: 'link',
      label: 'Link',
      wrap: (s) => `[${s || 'link text'}](https://example.com)`,
    },
    { icon: 'code', label: 'Code', wrap: (s) => '`' + (s || 'code') + '`' },
  ]

  return (
    <div
      className={cm.cn(cm.flex({ direction: 'row' }), cm.minH('full'), cm.bgColor('background'))}
    >
      <aside
        className={cm.cn(
          cm.w({ px: 280 }),
          cm.flexShrink(0),
          cm.display('hidden'),
          cm.when({ from: 'lg' }).display('block'),
          cm.borderWidth(undefined, 'right'),
          cm.borderColor('outline-variant', undefined, 40),
          cm.bgColor('surface-container-low', 40),
        )}
      >
        <div
          className={cm.cn(
            cm.sp('p', 5),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.h('full'),
          )}
        >
          <Link
            to="/library"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.textSize({ px: 11 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.32 }),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
              cm.sp('mb', 6),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
              arrow_back
            </span>
            {t('nav.library', {}, { defaultValue: 'Library' })}
          </Link>

          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.32 }),
              cm.textColor('on-surface-variant', 70),
              cm.sp('mb', 2),
            )}
          >
            {doc.status === 'published'
              ? t('status.published', {}, { defaultValue: 'Published' })
              : t('editor.draftLabel', {}, { defaultValue: 'Draft' })}
          </p>
          <h2
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
              cm.sp('mb', 6),
              cm.lineHeight('snug'),
            )}
            style={{
              fontFamily:
                'Charter, Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
            }}
          >
            {title || t('status.untitled', {}, { defaultValue: 'Untitled' })}
          </h2>

          <div
            className={cm.cn(
              cm.sp('p', 4),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
              cm.sp('mb', 4),
            )}
          >
            <div
              className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 2))}
            >
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing({ em: 0.32 }),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('status.today', {}, { defaultValue: 'Today' })}
              </p>
              <span
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('bold'),
                  cm.tabularNumbers,
                  cm.textColor('on-surface-variant'),
                )}
              >
                {progress}%
              </span>
            </div>
            <p
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('extrabold'),
                cm.tabularNumbers,
                cm.textColor('on-surface'),
              )}
              style={{
                fontFamily:
                  'Charter, Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
              }}
            >
              {dailyWords.toLocaleString()}
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {' '}
                / {dailyGoal.toLocaleString()}
              </span>
            </p>
            <div
              className={cm.cn(
                cm.sp('mt', 3),
                cm.h(1.5),
                cm.cornerRadius('full'),
                cm.bgColor('surface-container'),
                cm.overflow('hidden'),
              )}
            >
              <div
                className={cm.cn(
                  cm.h('full'),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary'),
                  cm.transition('width'),
                  cm.duration(500),
                )}
                style={{ width: `${progress}%` }}
                aria-hidden="true"
              />
            </div>
          </div>

          <div
            className={cm.cn(
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.gap(2),
              cm.sp('mb', 4),
            )}
          >
            <button
              type="button"
              onClick={handlePublish}
              data-testid="editor-publish"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2.5),
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.cornerRadius('xl'),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textColor('white'),
                cm.shadow('md'),
                doc.status === 'published'
                  ? cm.cn(
                      cm.bgColor('emerald-600'),
                      cm.when({ on: 'hover' }).bgColor('emerald-700'),
                    )
                  : cm.cn(
                      cm.gradientDirection('br'),
                      cm.gradientFrom('primary'),
                      cm.gradientTo('primary-container'),
                      cm.when({ on: 'hover' }).opacity(95),
                      cm.transition('opacity'),
                    ),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
                {doc.status === 'published' ? 'check_circle' : 'publish'}
              </span>
              {doc.status === 'published'
                ? t('editor.unpublishCta', {}, { defaultValue: 'Move to draft' })
                : t('common.publish', {}, { defaultValue: 'Publish' })}
            </button>
            <button
              type="button"
              onClick={handlePin}
              data-testid="editor-pin"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2.5),
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.cornerRadius('xl'),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.transition('colors'),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                style={{ fontVariationSettings: doc.pinned ? "'FILL' 1" : undefined }}
                aria-hidden="true"
              >
                push_pin
              </span>
              {doc.pinned
                ? t('editor.unpinCta', {}, { defaultValue: 'Unpin' })
                : t('editor.pinCta', {}, { defaultValue: 'Pin' })}
            </button>
            <button
              type="button"
              onClick={handleSnapshot}
              data-testid="editor-snapshot"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2.5),
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.cornerRadius('xl'),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.transition('colors'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
                save
              </span>
              {t('editor.snapshotCta', {}, { defaultValue: 'Save snapshot' })}
            </button>
            <Link
              to={`/editor/${doc.id}/focus`}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2.5),
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.cornerRadius('xl'),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.transition('colors'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
                center_focus_strong
              </span>
              {t('editor.focusCta', {}, { defaultValue: 'Enter focus mode' })}
            </Link>
            <Link
              to={`/editor/${doc.id}/history`}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2.5),
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.cornerRadius('xl'),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.transition('colors'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
                history
              </span>
              {t('editor.historyCta', {}, { defaultValue: 'Version history' })}
            </Link>
            <ConfirmButton
              label={t('editor.trashCta', {}, { defaultValue: 'Move to trash' })}
              confirmLabel={t(
                'editor.confirmTrash',
                {},
                { defaultValue: 'Move this document to trash?' },
              )}
              onConfirm={commitTrash}
              disarmSeconds={6}
              color="error"
              variant="outline"
              className={cm.sp('mt', 2)}
              data-testid="editor-trash"
            />
          </div>
        </div>
      </aside>

      <div className={cm.cn(cm.flex1, cm.minW(0), cm.display('flex'), cm.flexDirection('col'))}>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.sp('px', 3),
            cm.when({ from: 'sm' }).sp('px', 6),
            cm.sp('py', 2),
            cm.when({ from: 'sm' }).sp('py', 3),
            cm.rowGap(2),
            cm.flexWrap('wrap'),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('outline-variant', undefined, 30),
            cm.bgColor('surface-container-low', 20),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.minW(0))}>
            <Link
              to="/library"
              aria-label={t('nav.library', {}, { defaultValue: 'Library' })}
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.w(8),
                cm.h(8),
                cm.cornerRadius('md'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.transition('colors'),
                cm.hiddenFrom('lg'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))} aria-hidden="true">
                arrow_back
              </span>
            </Link>
            {toolbar.map((btn) => (
              <button
                key={btn.icon}
                type="button"
                onClick={() => wrapSelection(btn.wrap)}
                aria-label={btn.label}
                className={cm.cn(
                  cm.w(8),
                  cm.h(8),
                  cm.cornerRadius('md'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).bgColor('surface-container'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                  cm.transition('colors'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                  aria-hidden="true"
                >
                  {btn.icon}
                </span>
              </button>
            ))}
          </div>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.minW(0))}>
            <span
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('bold'),
                cm.tabularNumbers,
                cm.textColor('on-surface-variant'),
              )}
              data-testid="editor-word-count"
            >
              {t('common.countWords', { count: wordCount }, { defaultValue: '{{count}} words' })}
            </span>
            <span
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.textColor('on-surface-variant'),
                cm.display('hidden'),
                cm.when({ from: 'sm' }).display('inline'),
              )}
            >
              ·
            </span>
            <span
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.tabularNumbers,
                cm.textColor('on-surface-variant'),
                cm.display('hidden'),
                cm.when({ from: 'sm' }).display('inline'),
              )}
              aria-label={t(
                'editor.charCount',
                { count: charCount },
                { defaultValue: '{{count}} characters' },
              )}
            >
              {charCount.toLocaleString()} ch
            </span>
            <span
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.textColor('on-surface-variant'),
                cm.display('hidden'),
                cm.when({ from: 'sm' }).display('inline'),
              )}
            >
              ·
            </span>
            <span
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.tabularNumbers,
                cm.textColor('on-surface-variant'),
                cm.display('hidden'),
                cm.when({ from: 'sm' }).display('inline'),
              )}
            >
              {readingMinutes} min
            </span>
            <span
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.textColor('on-surface-variant'),
                cm.display('hidden'),
                cm.when({ from: 'sm' }).display('inline'),
              )}
            >
              ·
            </span>
            <span
              data-testid="editor-save-state"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.textSize({ px: 11 }),
                cm.fontWeight('bold'),
                saveState === 'error'
                  ? cm.textColor('error')
                  : saveState === 'saving'
                    ? cm.textColor('on-surface-variant')
                    : saveState === 'saved'
                      ? cm.textColor('success')
                      : cm.textColor('on-surface-variant', 70),
              )}
            >
              <span
                className={cm.cn(
                  cm.w(1.5),
                  cm.h(1.5),
                  cm.cornerRadius('full'),
                  saveState === 'error'
                    ? cm.bgColor('error')
                    : saveState === 'saving'
                      ? cm.cn(cm.bgColor('on-surface-variant', 40), cm.animation('pulse'))
                      : saveState === 'saved'
                        ? cm.bgColor('emerald-500')
                        : cm.bgColor('on-surface-variant', 40),
                )}
                aria-hidden="true"
              />
              {saveState === 'saving'
                ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                : saveState === 'error'
                  ? t('editor.saveError', {}, { defaultValue: 'Save failed' })
                  : saveState === 'saved'
                    ? t('common.saved', {}, { defaultValue: 'Saved' })
                    : t('editor.autosaveOn', {}, { defaultValue: 'Autosave on' })}
            </span>
            <button
              type="button"
              onClick={handleExport}
              data-testid="editor-export"
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.cornerRadius('md'),
                cm.textSize({ px: 12 }),
                cm.fontWeight('bold'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.transition('colors'),
              )}
            >
              {t('common.export', {}, { defaultValue: 'Export' })}
            </button>
          </div>
        </div>

        {/* Document actions on phone/tablet (< lg) — the action sidebar is
            hidden below lg, so publish/pin/snapshot/focus/history/trash
            would be unreachable. Horizontally scrollable chip row; testids
            carry a `-m` suffix so desktop specs never hit strict-mode
            collisions with these CSS-hidden twins. */}
        <div
          data-testid="editor-mobile-actions"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.hiddenFrom('lg'),
            cm.overflow('auto', 'x'),
            cm.sp('px', 3),
            cm.sp('py', 2),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('outline-variant', undefined, 20),
            cm.bgColor('surface-container-low', 10),
          )}
        >
          {(
            [
              {
                icon: doc.status === 'published' ? 'check_circle' : 'publish',
                label:
                  doc.status === 'published'
                    ? t('editor.unpublishCta', {}, { defaultValue: 'Move to draft' })
                    : t('common.publish', {}, { defaultValue: 'Publish' }),
                testid: 'editor-m-publish',
                onClick: handlePublish,
              },
              {
                icon: 'push_pin',
                label: doc.pinned
                  ? t('editor.unpinCta', {}, { defaultValue: 'Unpin' })
                  : t('editor.pinCta', {}, { defaultValue: 'Pin' }),
                testid: 'editor-m-pin',
                onClick: handlePin,
              },
              {
                icon: 'save',
                label: t('editor.snapshotCta', {}, { defaultValue: 'Snapshot' }),
                testid: 'editor-m-snapshot',
                onClick: handleSnapshot,
              },
              {
                icon: 'center_focus_strong',
                label: t('editor.focusCta', {}, { defaultValue: 'Focus' }),
                testid: 'editor-m-focus',
                href: `/editor/${doc.id}/focus`,
              },
              {
                icon: 'history',
                label: t('editor.historyCta', {}, { defaultValue: 'History' }),
                testid: 'editor-m-history',
                href: `/editor/${doc.id}/history`,
              },
            ] as ReadonlyArray<{
              icon: string
              label: string
              testid: string
              onClick?: () => void
              href?: string
            }>
          ).map((a) =>
            a.href ? (
              <Link
                key={a.testid}
                to={a.href}
                data-testid={a.testid}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.flexShrink(0),
                  cm.sp('px', 3),
                  cm.h(9),
                  cm.cornerRadius('full'),
                  cm.textSize({ px: 12 }),
                  cm.fontWeight('semibold'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                  cm.whiteSpace('nowrap'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                  aria-hidden="true"
                >
                  {a.icon}
                </span>
                {a.label}
              </Link>
            ) : (
              <button
                key={a.testid}
                type="button"
                onClick={a.onClick}
                data-testid={a.testid}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.flexShrink(0),
                  cm.sp('px', 3),
                  cm.h(9),
                  cm.cornerRadius('full'),
                  cm.textSize({ px: 12 }),
                  cm.fontWeight('semibold'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                  cm.whiteSpace('nowrap'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                  aria-hidden="true"
                >
                  {a.icon}
                </span>
                {a.label}
              </button>
            ),
          )}
          <ConfirmButton
            label={t('editor.trashCta', {}, { defaultValue: 'Trash' })}
            confirmLabel={t(
              'editor.confirmTrash',
              {},
              { defaultValue: 'Move this document to trash?' },
            )}
            onConfirm={commitTrash}
            disarmSeconds={6}
            color="error"
            variant="outline"
            size="sm"
            className={cm.cn(cm.flexShrink(0), cm.whiteSpace('nowrap'))}
            data-testid="editor-m-trash"
          />
        </div>

        {actionMsg ? (
          <div
            role="status"
            className={cm.cn(
              cm.sp('mx', 6),
              cm.sp('mt', 3),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('primary', undefined, 30),
              cm.bgColor('primary', 5),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize({ px: 12 }),
              cm.fontWeight('semibold'),
              cm.textColor('primary'),
            )}
          >
            {actionMsg}
          </div>
        ) : null}

        <div className={cm.cn(cm.flex1, cm.overflow('auto', 'y'))}>
          <div
            className={cm.cn(
              cm.sp('px', 4),
              cm.when({ from: 'sm' }).sp('px', 8),
              cm.sp('py', 8),
              cm.when({ from: 'sm' }).sp('py', 12),
              cm.sp('mx', 'auto'),
              cm.w('full'),
              cm.maxW({ px: 760 }),
            )}
          >
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('form.title', {}, { defaultValue: 'Title' })}
              data-testid="editor-title"
              className={cm.cn(
                cm.w('full'),
                cm.bgColor('transparent'),
                cm.textColor('on-surface'),
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 1.1 }),
                cm.sp('mb', 6),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 40),
              )}
              style={{
                fontFamily:
                  'Charter, Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
              }}
            />
            <textarea
              ref={textareaRef}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={t(
                'editor.bodyPlaceholder',
                {},
                { defaultValue: 'Begin writing — saving happens automatically.' },
              )}
              data-testid="editor-body"
              className={cm.cn(
                cm.w('full'),
                cm.minH({ vh: 60 }),
                cm.bgColor('transparent'),
                cm.textColor('on-surface'),
                cm.textSize({ px: 18 }),
                cm.when({ on: 'focus' }).outline('none'),
                cm.resize('none'),
                cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 40),
              )}
              style={{
                fontFamily:
                  'Charter, Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
                lineHeight: 1.8,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

export default Editor
