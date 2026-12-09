import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { copyTextWithFallback } from '@molecule/app-clipboard'
import { t } from '@molecule/app-i18n'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton, LoadErrorBanner } from '@molecule/app-ui-react'

import { CategoryPill, type ClipCategory } from '../components/CategoryPill.js'
import { KbdBadge } from '../components/KbdBadge.js'
import { type SnippetItem, SnippetRow } from '../components/SnippetRow.js'
import { useFetchList } from '../lib/use-fetch.js'
import { useIsMobile, useMediaQuery } from '../lib/use-is-mobile.js'

interface ApiClipRow {
  id: string
  title: string
  content: string | null
  preview?: string | null
  type: 'text' | 'code' | 'link' | 'image' | string
  source_app: string | null
  category_id: string | null
  is_pinned: boolean
  is_favorite: boolean
  is_sensitive: boolean
  created_at: string
  updated_at: string
}

interface ApiCategoryRow {
  id: string
  name: string
  icon: string | null
  color: string | null
  position: number
}

interface ClipDetail {
  id: string
  title: string
  category: ClipCategory
  source: { icon: string; label: string }
  body: string
  characters: number
  createdAt: string
  isPinned: boolean
  isFavorite: boolean
  isSensitive: boolean
  categoryId: string | null
}

function uiCategoryFor(row: ApiClipRow): ClipCategory {
  if (row.is_sensitive) return 'credential'
  if (row.type === 'link') return 'url'
  if (row.type === 'image') return 'image'
  if (row.type === 'code') return 'code'
  return 'text'
}

function relativeTimestamp(iso: string): string {
  const d = new Date(iso).getTime()
  if (Number.isNaN(d)) return ''
  const diff = Math.max(0, Date.now() - d)
  const sec = Math.round(diff / 1000)
  if (sec < 60) return t('time.justNow', {}, { defaultValue: 'Just now' })
  const min = Math.round(sec / 60)
  if (min < 60) return t('time.minutesAgoShort', { count: min }, { defaultValue: '{{count}}m ago' })
  const hr = Math.round(min / 60)
  if (hr < 24) return t('time.hoursAgoShort', { count: hr }, { defaultValue: '{{count}}h ago' })
  const day = Math.round(hr / 24)
  if (day < 7) return t('time.daysAgoShort', { count: day }, { defaultValue: '{{count}}d ago' })
  return new Date(iso).toLocaleDateString()
}

function adaptToSnippet(row: ApiClipRow): SnippetItem & { detail: ClipDetail } {
  const previewSrc = row.preview ?? row.content ?? ''
  const category = uiCategoryFor(row)
  const sourceLabel = row.source_app ?? null
  const sourceIcon =
    category === 'code'
      ? 'terminal'
      : category === 'url'
        ? 'link'
        : category === 'image'
          ? 'image'
          : 'description'
  return {
    id: row.id,
    preview: previewSrc.slice(0, 200) || row.title,
    category,
    sourceIcon,
    sourceLabel: sourceLabel ?? undefined,
    timestamp: relativeTimestamp(row.created_at),
    pinned: row.is_pinned,
    encrypted: row.is_sensitive,
    detail: {
      id: row.id,
      title: row.title,
      category,
      source: { icon: sourceIcon, label: sourceLabel ?? '—' },
      body: row.is_sensitive ? '••••••••••••••••••••' : (row.content ?? ''),
      characters: (row.content ?? '').length || 0,
      createdAt: new Date(row.created_at).toLocaleString(),
      isPinned: row.is_pinned,
      isFavorite: row.is_favorite,
      isSensitive: row.is_sensitive,
      categoryId: row.category_id,
    },
  }
}

export function Clips() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const isMobile = useIsMobile()
  // Below lg (1024px) the shared sidebar + fixed 420px detail pane cannot
  // both fit — use the phone-style pane swap there too (768-1023 keeps the
  // desktop sidebar but swaps list/detail like a phone).
  const isNarrow = useMediaQuery('(max-width: 1023.98px)')
  const [activeId, setActiveId] = useState<string>('')
  const [filter, setFilter] = useState('')
  const [adding, setAdding] = useState(false)
  const [draftContent, setDraftContent] = useState('')
  const [draftSensitive, setDraftSensitive] = useState(false)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (copyTimer.current) clearTimeout(copyTimer.current)
    }
  }, [])

  const adapt = useCallback(adaptToSnippet, [])
  const clipsState = useFetchList<ApiClipRow, SnippetItem & { detail: ClipDetail }>(
    '/api/clips',
    adapt,
  )

  const visible = useMemo(() => {
    const q = filter.trim().toLowerCase()
    if (!q) return clipsState.data
    return clipsState.data.filter(
      (c) => c.preview.toLowerCase().includes(q) || c.detail.title.toLowerCase().includes(q),
    )
  }, [clipsState.data, filter])

  const pinned = visible.filter((c) => c.pinned)
  const others = visible.filter((c) => !c.pinned)
  // Only an explicitly selected clip opens the detail pane (the old
  // `?? visible[0]` fallback showed content no row highlighted, and on a
  // phone it would yank the user off the list for no reason).
  const active = activeId ? (clipsState.data.find((c) => c.id === activeId)?.detail ?? null) : null

  const selectClip = useCallback((id: string) => {
    setActiveId(id)
  }, [])

  const handleAdd = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      const content = draftContent.trim()
      if (!content || busy) return
      setBusy(true)
      try {
        await http.post<ApiClipRow>('/api/clips', {
          content,
          is_sensitive: draftSensitive,
        })
        setDraftContent('')
        setDraftSensitive(false)
        setAdding(false)
        void track({ name: 'clip.created', properties: { sensitive: draftSensitive } })
        await clipsState.refetch()
      } catch (_error) {
        /* surfaced via fetch state */
      } finally {
        setBusy(false)
      }
    },
    [draftContent, draftSensitive, busy, http, clipsState],
  )

  const handleCopy = useCallback(async () => {
    if (!active) return
    try {
      // Sensitive clips are masked in the list payload — fetch the decrypted
      // content on demand so the copy button works for credentials too.
      let text = active.body
      if (active.isSensitive) {
        const res = await http.get<ApiClipRow>(`/api/clips/${active.id}`)
        if (typeof res.data?.content !== 'string') return
        text = res.data.content
      }
      const copied = await copyTextWithFallback(text)
      if (!copied) return
      setCopied(true)
      void track({
        name: 'clip.copied',
        properties: { clip_id: active.id, category: active.category },
      })
      if (copyTimer.current) clearTimeout(copyTimer.current)
      copyTimer.current = setTimeout(() => setCopied(false), 2000)
    } catch (_error) {
      /* the on-demand fetch of decrypted content may fail */
    }
  }, [active, http])

  const handleTogglePin = useCallback(async () => {
    if (!active || busy) return
    setBusy(true)
    try {
      await http.post(`/api/clips/${active.id}/pin`, {})
      void track({
        name: active.isPinned ? 'clip.unpinned' : 'clip.pinned',
        properties: { clip_id: active.id },
      })
      await clipsState.refetch()
    } finally {
      setBusy(false)
    }
  }, [active, busy, http, clipsState])

  const handleToggleFavorite = useCallback(async () => {
    if (!active || busy) return
    setBusy(true)
    try {
      await http.post(`/api/clips/${active.id}/favorite`, {})
      void track({
        name: 'clip.favorite_toggled',
        properties: { clip_id: active.id, favorite: !active.isFavorite },
      })
      await clipsState.refetch()
    } finally {
      setBusy(false)
    }
  }, [active, busy, http, clipsState])

  const handleToggleEncrypt = useCallback(async () => {
    if (!active || busy) return
    setBusy(true)
    try {
      const next = !active.isSensitive
      // The list payload masks sensitive content, so `active.body` is the
      // bullet mask for encrypted clips. Fetch the decrypted content first —
      // otherwise un-encrypting would overwrite the clip with the mask.
      let content = active.body
      if (active.isSensitive) {
        const res = await http.get<ApiClipRow>(`/api/clips/${active.id}`)
        if (typeof res.data?.content !== 'string') return
        content = res.data.content
      }
      await http.patch(`/api/clips/${active.id}`, {
        content,
        is_sensitive: next,
      })
      void track({
        name: 'clip.encryption_toggled',
        properties: { clip_id: active.id, sensitive: next },
      })
      await clipsState.refetch()
    } catch (_error) {
      /* surfaced via fetch state on the next refetch */
    } finally {
      setBusy(false)
    }
  }, [active, busy, http, clipsState])

  const handleDelete = useCallback(async () => {
    if (!active || busy) return
    // Confirmation is owned by the shared ConfirmButton (arm → confirm,
    // 4s auto-disarm, Escape, aria-live); this handler only commits.
    setBusy(true)
    try {
      await http.delete(`/api/clips/${active.id}`)
      void track({
        name: 'clip.deleted',
        properties: { clip_id: active.id, category: active.category },
      })
      setActiveId('')
      await clipsState.refetch()
    } finally {
      setBusy(false)
    }
  }, [active, busy, http, clipsState])

  const iconBtn = [
    cm.w(10),
    cm.h(10),
    cm.when({ from: 'md' }).w(8),
    cm.when({ from: 'md' }).h(8),
    cm.cornerRadius('md'),
    cm.when({ on: 'hover' }).bgColor('surface-container'),
    cm.display('flex'),
    cm.alignItems('center'),
    cm.justifyContent('center'),
    cm.textColor('on-surface-variant'),
    cm.when({ on: 'hover' }).textColor('on-surface'),
    cm.transition('colors'),
    cm.when({ on: 'focus-visible' }).outline(),
    cm.when({ on: 'focus-visible' }).outline(2),
    cm.when({ on: 'focus-visible' }).outlineOffset(2),
    cm.when({ on: 'focus-visible' }).outlineColor('primary'),
  ].join(' ')

  const renderRows = (rows: Array<SnippetItem & { detail: ClipDetail }>) => (
    <div
      className={cm.cn(
        cm.display('grid'),
        cm.gridColumns(1),
        cm.gap(2),
        cm.when({ from: 'md' }).display('flex'),
        cm.when({ from: 'md' }).flexDirection('col'),
        cm.when({ from: 'md' }).gap(1),
      )}
    >
      {rows.map((s) => (
        <SnippetRow key={s.id} snippet={s} active={s.id === activeId} onSelect={selectClip} />
      ))}
    </div>
  )

  const listBody = (
    <>
      {clipsState.loading && clipsState.data.length === 0 && (
        <div className={cm.cn(cm.sp('py', 4), cm.stack(2))} aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className={cm.cn(
                cm.h(12),
                cm.w('full'),
                cm.animation('pulse'),
                cm.cornerRadius('md'),
                cm.bgColor('surface-container'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 20),
              )}
            />
          ))}
          <span className={cm.srOnly}>
            {t('clips.loading', {}, { defaultValue: 'Loading clips…' })}
          </span>
        </div>
      )}

      {clipsState.error && clipsState.data.length === 0 && (
        <LoadErrorBanner
          message={t('clips.loadError', {}, { defaultValue: 'Clips could not be loaded.' })}
          detail={clipsState.error}
          onRetry={clipsState.refetch}
          retryLabel={t('common.retry', {}, { defaultValue: 'Retry' })}
          retryMolId="clips-retry"
        />
      )}

      {pinned.length > 0 && (
        <>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('px', 2),
              cm.sp('mb', 2),
            )}
          >
            <span
              aria-hidden="true"
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }), cm.textColor('warning'))}
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              push_pin
            </span>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('clips.pinnedHeading', {}, { defaultValue: 'Pinned' })}
            </span>
          </div>
          <div className={cm.cn(cm.sp('mb', 4))}>{renderRows(pinned)}</div>
        </>
      )}

      {others.length > 0 && (
        <>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('px', 2),
              cm.sp('mb', 2),
            )}
          >
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('status.recent', {}, { defaultValue: 'Recent' })}
            </span>
          </div>
          {renderRows(others)}
        </>
      )}

      {!clipsState.loading && visible.length === 0 && !clipsState.error && (
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', gap: 'sm' }),
            cm.sp('py', 12),
          )}
        >
          <span
            aria-hidden="true"
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize('4xl'),
              cm.textColor('on-surface-variant', 40),
            )}
          >
            {filter.trim() ? 'search_off' : 'content_paste_off'}
          </span>
          <p
            className={cm.cn(
              cm.textCenter,
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.maxW({ px: 260 }),
            )}
          >
            {filter.trim()
              ? t('clips.empty', {}, { defaultValue: 'No clips match that filter.' })
              : t(
                  'clips.emptyAll',
                  {},
                  {
                    defaultValue: 'Nothing yanked yet. Hit "New clip" or copy something.',
                  },
                )}
          </p>
          {!filter.trim() && (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className={cm.cn(
                cm.sp('px', 4),
                cm.minH({ px: 40 }),
                cm.sp('mt', 2),
                cm.cornerRadius('md'),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('white'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
                cm.when({ on: 'focus-visible' }).outline(),
                cm.when({ on: 'focus-visible' }).outline(2),
                cm.when({ on: 'focus-visible' }).outlineOffset(2),
                cm.when({ on: 'focus-visible' }).outlineColor('primary'),
              )}
              style={{ background: 'var(--color-primary)' }}
            >
              {t('clips.newClip', {}, { defaultValue: 'New clip' })}
            </button>
          )}
        </div>
      )}
    </>
  )

  return (
    <div className={cm.cn(cm.flex(), cm.h('screen'), cm.overflow('hidden'))}>
      {/* Pane 1 — list (full width on mobile; the detail pane swaps in
          when a clip is selected). */}
      <section
        className={cm.cn(
          cm.flex({ direction: 'col' }),
          cm.flexFactor(1),
          cm.minW(0),
          cm.when({ from: 'lg' }).maxW({ px: 640 }),
          cm.when({ from: 'lg' }).minW({ px: 400 }),
          cm.borderColor('outline-variant', undefined, 40),
          cm.when({ from: 'lg' }).borderWidth(undefined, 'right'),
          cm.bgColor('surface-container-low'),
          isNarrow && active ? cm.display('hidden') : cm.display('flex'),
        )}
      >
        <header
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
            cm.sp('px', 3),
            cm.sp('py', 3),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('outline-variant', undefined, 40),
            cm.bgColor('surface-container-low', 95),
            cm.backdropBlur('sm'),
            cm.position('sticky'),
            cm.offset('top', 0),
            cm.zIndex(10),
          )}
        >
          <div
            className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexFactor(1), cm.minW(0))}
          >
            <span
              aria-hidden="true"
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize({ px: 18 }),
                cm.textColor('on-surface-variant'),
              )}
            >
              filter_list
            </span>
            <input
              type="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              aria-label={t('clips.filterPlaceholder', {}, { defaultValue: 'Filter snippets…' })}
              placeholder={t('clips.filterPlaceholder', {}, { defaultValue: 'Filter snippets…' })}
              className={cm.cn(
                cm.w('full'),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.bgColor('transparent'),
                cm.borderStyle('none'),
                cm.outline('none'),
                cm.when({ on: 'focus' }).ring(0),
                cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
                cm.minW(0),
                cm.minH({ px: 36 }),
              )}
            />
          </div>
          <button
            type="button"
            onClick={() => setAdding((v) => !v)}
            aria-label={t('clips.newClip', {}, { defaultValue: 'New clip' })}
            aria-expanded={adding}
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 3),
              cm.minH({ px: 36 }),
              cm.flexShrink(0),
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.cornerRadius('md'),
              cm.textColor('white'),
              cm.when({ on: 'hover' }).opacity(90),
              cm.transition('opacity'),
              cm.when({ on: 'focus-visible' }).outline(),
              cm.when({ on: 'focus-visible' }).outline(2),
              cm.when({ on: 'focus-visible' }).outlineOffset(2),
              cm.when({ on: 'focus-visible' }).outlineColor('primary'),
            )}
            style={{ background: 'var(--color-primary)' }}
          >
            <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>
              add
            </span>
            <span
              className={cm.cn(cm.display('hidden'), cm.when({ from: 'sm' }).display('inline'))}
            >
              {t('clips.newClip', {}, { defaultValue: 'New clip' })}
            </span>
            <span className={cm.cn(cm.hiddenFrom('sm'), cm.srOnly)}>
              {t('clips.newClip', {}, { defaultValue: 'New clip' })}
            </span>
          </button>
          <KbdBadge
            className={cm.cn(cm.display('hidden'), cm.when({ from: 'md' }).display('inline-flex'))}
          >
            ⌘K
          </KbdBadge>
        </header>

        {adding && (
          <form
            onSubmit={handleAdd}
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'sm' }),
              cm.sp('p', 3),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant', undefined, 40),
              cm.bgColor('surface-container-lowest'),
            )}
          >
            <textarea
              data-mol-id="clip-new-content"
              value={draftContent}
              onChange={(e) => setDraftContent(e.target.value)}
              placeholder={t(
                'clips.contentPlaceholder',
                {},
                { defaultValue: 'Paste or type a snippet…' },
              )}
              rows={3}
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.cornerRadius('md'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.bgColor('surface-container-lowest'),
                cm.fontFamily('mono'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 20),
                cm.when({ on: 'focus' }).borderColor('primary'),
              )}
            />
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                cm.flexWrap('wrap'),
              )}
            >
              <label
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                  cm.minH({ px: 36 }),
                )}
              >
                <input
                  type="checkbox"
                  checked={draftSensitive}
                  onChange={(e) => setDraftSensitive(e.target.checked)}
                />
                <span>
                  {t('clips.markSensitive', {}, { defaultValue: 'Encrypt as credential' })}
                </span>
              </label>
              <button
                type="submit"
                disabled={busy || !draftContent.trim()}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.minH({ px: 36 }),
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('md'),
                  cm.textColor('white'),
                  cm.when({ on: 'disabled' }).opacity(50),
                  cm.when({ on: 'focus-visible' }).outline(),
                  cm.when({ on: 'focus-visible' }).outline(2),
                  cm.when({ on: 'focus-visible' }).outlineOffset(2),
                  cm.when({ on: 'focus-visible' }).outlineColor('primary'),
                )}
                style={{ background: 'var(--color-primary)' }}
              >
                {busy
                  ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                  : t('clips.save', {}, { defaultValue: 'Save clip' })}
              </button>
            </div>
          </form>
        )}

        <div className={cm.cn(cm.flexFactor(1), cm.overflow('auto', 'y'), cm.sp('p', 3))}>
          {listBody}
        </div>
      </section>

      {/* Pane 2 — detail (full-screen view on mobile once a clip is
          selected, side pane on md+). */}
      <aside
        className={cm.cn(
          cm.flex({ direction: 'col' }),
          cm.w('full'),
          cm.when({ from: 'lg' }).w({ px: 420 }),
          cm.flexShrink(0),
          cm.bgColor('surface'),
          isNarrow && !active
            ? cm.display('hidden')
            : cm.cn(
                cm.display('flex'),
                cm.flexFactor(1),
                cm.when({ from: 'lg' }).flexFactor('none'),
              ),
        )}
        data-mol-id="clip-detail-pane"
      >
        {active ? (
          <>
            <header
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between', gap: 'xs' }),
                cm.sp('px', 3),
                cm.sp('py', 3),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor('outline-variant', undefined, 40),
              )}
            >
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.minW(0),
                  cm.flexFactor(1),
                )}
              >
                {isMobile && (
                  <button
                    type="button"
                    onClick={() => selectClip('')}
                    aria-label={t('common.back', {}, { defaultValue: 'Back to list' })}
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.roundedFull,
                      cm.h(10),
                      cm.w(10),
                      cm.sp('ml', -2),
                      cm.flexShrink(0),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container'),
                      cm.when({ on: 'focus-visible' }).outline(),
                      cm.when({ on: 'focus-visible' }).outline(2),
                      cm.when({ on: 'focus-visible' }).outlineOffset(2),
                      cm.when({ on: 'focus-visible' }).outlineColor('primary'),
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
                    >
                      arrow_back
                    </span>
                  </button>
                )}
                <div className={cm.minW(0)}>
                  <CategoryPill category={active.category} />
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.textSize('xs'),
                      cm.sp('mt', 1),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                      aria-hidden="true"
                    >
                      {active.source.icon}
                    </span>
                    <span className={cm.textTruncate}>{active.source.label}</span>
                  </span>
                </div>
              </div>
              <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.flexShrink(0))}>
                <button
                  onClick={() => void handleCopy()}
                  type="button"
                  aria-label={
                    copied
                      ? t('clips.copiedFeedback', {}, { defaultValue: 'Copied to clipboard' })
                      : t('clips.copyAction', {}, { defaultValue: 'Copy clip' })
                  }
                  data-mol-id="clip-copy"
                  className={cm.cn(
                    iconBtn,
                    copied && cm.cn(cm.textColor('primary'), cm.bgColor('primary-container', 40)),
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                  >
                    {copied ? 'check' : 'content_copy'}
                  </span>
                </button>
                <button
                  disabled={busy}
                  onClick={handleTogglePin}
                  type="button"
                  aria-pressed={active.isPinned}
                  aria-label={t('clips.pinAction', {}, { defaultValue: 'Pin clip' })}
                  className={cm.cn(
                    iconBtn,
                    active.isPinned ? cm.textColor('on-surface') : undefined,
                  )}
                  style={active.isPinned ? { color: 'var(--color-icon-pin)' } : undefined}
                >
                  <span
                    aria-hidden="true"
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                    style={active.isPinned ? { fontVariationSettings: "'FILL' 1" } : undefined}
                  >
                    push_pin
                  </span>
                </button>
                <button
                  disabled={busy}
                  onClick={handleToggleFavorite}
                  type="button"
                  aria-pressed={active.isFavorite}
                  aria-label={t('clips.favoriteAction', {}, { defaultValue: 'Favorite clip' })}
                  data-mol-id="clip-favorite"
                  className={cm.cn(
                    iconBtn,
                    active.isFavorite ? cm.textColor('on-surface') : undefined,
                  )}
                  style={active.isFavorite ? { color: 'var(--color-icon-pin)' } : undefined}
                >
                  <span
                    aria-hidden="true"
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                    style={active.isFavorite ? { fontVariationSettings: "'FILL' 1" } : undefined}
                  >
                    star
                  </span>
                </button>
                <button
                  disabled={busy}
                  onClick={handleToggleEncrypt}
                  type="button"
                  aria-pressed={active.isSensitive}
                  aria-label={t('clips.encryptAction', {}, { defaultValue: 'Encrypt clip' })}
                  className={cm.cn(
                    iconBtn,
                    active.isSensitive ? cm.textColor('on-surface') : undefined,
                  )}
                  style={active.isSensitive ? { color: 'var(--color-icon-lock)' } : undefined}
                >
                  <span
                    aria-hidden="true"
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                  >
                    lock
                  </span>
                </button>
                <ConfirmButton
                  label={
                    <span
                      aria-hidden="true"
                      className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                    >
                      delete
                    </span>
                  }
                  confirmLabel={t(
                    'clips.deleteConfirmAction',
                    {},
                    { defaultValue: 'Confirm delete' },
                  )}
                  aria-label={t('clips.deleteAction', {}, { defaultValue: 'Delete clip' })}
                  onConfirm={() => void handleDelete()}
                  data-mol-id="clip-delete"
                  disabled={busy}
                  size="sm"
                  color="error"
                  variant="ghost"
                  className={cm.touchTargetCompact}
                />
              </div>
            </header>

            <div
              className={cm.cn(
                cm.sp('p', 4),
                cm.flexFactor(1),
                cm.overflow('auto', 'y'),
                cm.when({ from: 'lg' }).sp('p', 5),
              )}
            >
              <div
                className={cm.cn(
                  cm.sp('p', 4),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  'group',
                  cm.position('relative'),
                )}
              >
                <pre
                  data-mol-id="clip-body"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontFamily('mono'),
                    cm.lineHeight('relaxed'),
                    cm.textColor('on-surface'),
                    cm.whiteSpace('pre-wrap'),
                    cm.wordBreak('words'),
                  )}
                >
                  {active.body}
                </pre>
                <button
                  onClick={() => void handleCopy()}
                  type="button"
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'sm' }),
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.position('absolute'),
                    cm.offset('top', 3),
                    cm.offset('right', 3),
                    cm.cornerRadius('md'),
                    cm.textColor('white'),
                    cm.transition('opacity'),
                    cm.display('hidden'),
                    cm.when({ from: 'lg', group: 'hover' }).opacity(100),
                    cm.when({ from: 'lg' }).opacity(0),
                    cm.when({ from: 'lg' }).display('flex'),
                  )}
                  style={{ background: 'var(--color-primary)' }}
                >
                  <span
                    aria-hidden="true"
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                  >
                    content_copy
                  </span>
                  <span>{t('common.copy', {}, { defaultValue: 'Copy' })}</span>
                </button>
                <span role="status" className={cm.srOnly}>
                  {copied
                    ? t('clips.copiedFeedback', {}, { defaultValue: 'Copied to clipboard' })
                    : ''}
                </span>
              </div>

              <div className={cm.cn(cm.grid({ gap: 'md' }), cm.gridColumns(2), cm.sp('mt', 5))}>
                <div>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.sp('mb', 1),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant', 70),
                      cm.fontFamily('mono'),
                      cm.display('block'),
                    )}
                  >
                    {t('clips.metaCreated', {}, { defaultValue: 'Created' })}
                  </span>
                  <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface'))}>
                    {active.createdAt}
                  </span>
                </div>
                <div>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.sp('mb', 1),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant', 70),
                      cm.fontFamily('mono'),
                      cm.display('block'),
                    )}
                  >
                    {t('clips.metaCharacters', {}, { defaultValue: 'Characters' })}
                  </span>
                  <span
                    data-mol-id="clip-char-count"
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface'),
                      cm.fontFamily('mono'),
                    )}
                  >
                    {active.characters}
                  </span>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', justify: 'center', gap: 'md' }),
              cm.flex1,
              cm.textCenter,
              cm.sp('p', 8),
            )}
          >
            <span
              aria-hidden="true"
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize('5xl'),
                cm.textColor('on-surface-variant', 40),
              )}
            >
              inbox
            </span>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t(
                'clips.detailEmpty',
                {},
                { defaultValue: 'Pick a clip on the left to see it here.' },
              )}
            </p>
          </div>
        )}
      </aside>
    </div>
  )
}

// Touch the categories endpoint type so future enhancements can reference it.
export type { ApiCategoryRow }

export default Clips
export { Clips as ClipsPage }
