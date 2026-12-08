import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import type { UserProfile } from '@molecule/app-auth'
import { error as logError } from '@molecule/app-logger'
import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { VersalDocumentCard } from '../components/VersalDocumentCard.js'
import { VersalManuscriptHero } from '../components/VersalManuscriptHero.js'
import { readDailyGoal } from '../lib/goal.js'
import {
  type DocumentRow,
  type FolderRow,
  makeExcerpt,
  relativeLabel,
  tagsOf,
} from '../lib/types.js'

type Filter = 'all' | 'pinned' | 'draft' | 'published'

/**
 * Library — primary authenticated landing.
 *
 * Loads folder tree + documents from the live API, lets the writer pin /
 * filter / open existing manuscripts, and creates a fresh draft document
 * server-side before navigating into the editor (the only way to satisfy
 * the dispatch's "every action mutates real backend state" rule).
 */
export function Library() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { user } = useAuth<UserProfile>()
  const greetingName =
    user?.name?.split(' ')[0] ??
    user?.email?.split('@')[0] ??
    t('library.guest', {}, { defaultValue: 'writer' })

  const [folders, setFolders] = useState<FolderRow[]>([])
  const [docs, setDocs] = useState<DocumentRow[]>([])
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [newFolderOpen, setNewFolderOpen] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')

  const loadAll = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [foldersRes, docsRes] = await Promise.all([
        http.get<FolderRow[]>('/folders'),
        http.get<DocumentRow[]>('/documents'),
      ])
      setFolders(Array.isArray(foldersRes.data) ? foldersRes.data : [])
      setDocs(Array.isArray(docsRes.data) ? docsRes.data : [])
    } catch (error) {
      logError('library.loadAll', error)
      setError(t('library.loadFailed', {}, { defaultValue: 'Could not load your library.' }))
    } finally {
      setLoading(false)
    }
  }, [http, t])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  const visibleDocs = useMemo(() => {
    let list = docs
    if (activeFolderId === null) {
      // "All documents" view shows every doc regardless of folder.
    } else {
      list = list.filter((d) => d.folder_id === activeFolderId)
    }
    if (filter === 'pinned') list = list.filter((d) => d.pinned)
    if (filter === 'draft') list = list.filter((d) => d.status === 'draft')
    if (filter === 'published') list = list.filter((d) => d.status === 'published')
    return list
  }, [docs, activeFolderId, filter])

  const folderCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const d of docs) {
      const key = d.folder_id ?? '__unfiled__'
      counts[key] = (counts[key] ?? 0) + 1
    }
    return counts
  }, [docs])

  const totalCount = docs.length
  const featuredDoc = useMemo(() => {
    const pinned = docs.find((d) => d.pinned)
    return pinned ?? docs[0] ?? null
  }, [docs])

  // Continue Writing — the manuscript touched most recently, resumed in one
  // click (the design's "Resume: Chapter 3 — …" banner, fed by live data).
  const continueDoc = useMemo(
    () =>
      docs
        .slice()
        .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())[0] ??
      null,
    [docs],
  )

  const handleNewDoc = useCallback(async () => {
    if (creating) return
    setCreating(true)
    try {
      const res = await http.post<DocumentRow>('/documents', {
        title: t('library.untitledDraft', {}, { defaultValue: 'Untitled draft' }),
        body_md: '',
        status: 'draft',
        folder_id: activeFolderId,
      })
      const created = res.data
      if (created?.id) {
        void track({
          name: 'doc.created',
          properties: { doc_id: created.id, folder_id: activeFolderId ?? undefined },
        })
        navigate(`/editor/${created.id}`)
      } else {
        setError(
          t('library.createFailed', {}, { defaultValue: 'Could not create a new document.' }),
        )
      }
    } catch (error) {
      logError('library.handleNewDoc', error)
      setError(t('library.createFailed', {}, { defaultValue: 'Could not create a new document.' }))
    } finally {
      setCreating(false)
    }
  }, [creating, http, navigate, activeFolderId, t])

  const handleNewFolder = useCallback(async () => {
    const name = newFolderName.trim()
    if (!name) return
    try {
      const res = await http.post<FolderRow>('/folders', { name })
      if (res.data) {
        void track({ name: 'folder.created', properties: { folder_id: res.data.id } })
        setFolders((prev) => [...prev, res.data as FolderRow])
        setActiveFolderId(res.data.id)
      }
      setNewFolderName('')
      setNewFolderOpen(false)
    } catch (error) {
      logError('library.handleNewFolder', error)
      setError(t('library.folderFailed', {}, { defaultValue: 'Could not create folder.' }))
    }
  }, [http, newFolderName, t])

  const activeFolder = useMemo(
    () => folders.find((f) => f.id === activeFolderId) ?? null,
    [folders, activeFolderId],
  )

  const wordsToday = useMemo(() => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    return docs
      .filter((d) => new Date(d.updated_at) >= today)
      .reduce((sum, d) => sum + (d.word_count ?? 0), 0)
  }, [docs])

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
            {t('library.collectionsHeading', {}, { defaultValue: 'Collections' })}
          </h2>
          <button
            type="button"
            onClick={() => setNewFolderOpen((v) => !v)}
            aria-label={t('library.newCollection', {}, { defaultValue: 'New collection' })}
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize({ px: 18 }),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            add
          </button>
        </div>
        {newFolderOpen ? (
          <div className={cm.cn(cm.sp('mb', 4), cm.spaceBetween(2, 'vertical'))}>
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleNewFolder()
                if (e.key === 'Escape') {
                  setNewFolderOpen(false)
                  setNewFolderName('')
                }
              }}
              placeholder={t(
                'library.newCollectionPlaceholder',
                {},
                { defaultValue: 'Collection name' },
              )}
              className={cm.cn(
                cm.w('full'),
                cm.cornerRadius('md'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.bgColor('surface-container'),
                cm.sp('px', 2),
                cm.sp('py', 1.5),
                cm.textSize('sm'),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 70),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 40),
              )}
            />
            <div className={cm.cn(cm.flex({ gap: 'sm' }))}>
              <button
                type="button"
                onClick={() => void handleNewFolder()}
                disabled={!newFolderName.trim()}
                className={cm.cn(
                  cm.cornerRadius('md'),
                  cm.bgColor('primary'),
                  cm.sp('px', 2.5),
                  cm.sp('py', 1),
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('bold'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
              >
                {t('common.create', {}, { defaultValue: 'Create' })}
              </button>
              <button
                type="button"
                onClick={() => {
                  setNewFolderOpen(false)
                  setNewFolderName('')
                }}
                className={cm.cn(
                  cm.cornerRadius('md'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.sp('px', 2.5),
                  cm.sp('py', 1),
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('common.cancel', {}, { defaultValue: 'Cancel' })}
              </button>
            </div>
          </div>
        ) : null}
        <ul className={cm.cn(cm.spaceBetween(1, 'vertical'))}>
          <li>
            <button
              type="button"
              onClick={() => setActiveFolderId(null)}
              className={cm.cn(
                cm.sp('px', 2.5),
                cm.sp('py', 2),
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.w('full'),
                cm.cornerRadius('lg'),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.transition('colors'),
                activeFolderId === null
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
                inbox
              </span>
              <span className={cm.cn(cm.flexFactor(1), cm.textAlign('left'), cm.textTruncate)}>
                {t('library.allDocs', {}, { defaultValue: 'All documents' })}
              </span>
              <span
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.textColor('on-surface-variant'),
                  cm.tabularNumbers,
                )}
              >
                {totalCount}
              </span>
            </button>
          </li>
          {folders.map((folder) => (
            <li key={folder.id}>
              <button
                type="button"
                onClick={() => setActiveFolderId(folder.id)}
                className={cm.cn(
                  cm.sp('px', 2.5),
                  cm.sp('py', 2),
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.w('full'),
                  cm.cornerRadius('lg'),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.transition('colors'),
                  activeFolderId === folder.id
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
                  folder
                </span>
                <span className={cm.cn(cm.flexFactor(1), cm.textAlign('left'), cm.textTruncate)}>
                  {folder.name}
                </span>
                <span
                  className={cm.cn(
                    cm.textSize({ px: 11 }),
                    cm.textColor('on-surface-variant'),
                    cm.tabularNumbers,
                  )}
                >
                  {folderCounts[folder.id] ?? 0}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <div
        className={cm.cn(
          cm.flex1,
          cm.minW(0),
          cm.sp('px', 6),
          cm.sp('py', 10),
          cm.when({ from: 'lg' }).sp('px', 10),
          cm.when({ from: 'lg' }).sp('py', 14),
        )}
      >
        <div
          className={cm.cn(
            cm.sp('mx', 'auto'),
            cm.w('full'),
            cm.maxW({ px: 1080 }),
            cm.spaceBetween(10, 'vertical'),
          )}
        >
          <header>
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
              {t(
                'library.eyebrow',
                { appName: APP_NAME },
                { defaultValue: '{{appName}} · Library' },
              )}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
              style={{
                fontFamily:
                  'Charter, Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
              }}
            >
              {t(
                'library.greeting',
                { name: greetingName },
                { defaultValue: 'Welcome back, {{name}}.' },
              )}
            </h1>
            <p
              className={cm.cn(
                cm.sp('mt', 2),
                cm.textSize('base'),
                cm.textColor('on-surface-variant'),
                cm.maxW('xl'),
              )}
            >
              {t(
                'library.subtitle',
                {},
                {
                  defaultValue:
                    "Your manuscripts, essays, and field notes — all under one quiet roof. Pick up the chapter that's waiting.",
                },
              )}
            </p>
          </header>

          {featuredDoc ? (
            <VersalManuscriptHero
              dateLabel={new Date().toLocaleDateString(undefined, {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              })}
              manuscriptTitle={featuredDoc.title}
              manuscriptExcerpt={featuredDoc.excerpt ?? makeExcerpt(featuredDoc.body_md)}
              wordsToday={wordsToday}
              dailyGoal={readDailyGoal()}
              streakDays={Math.min(99, Math.max(1, docs.length))}
              tags={tagsOf(featuredDoc)}
              ctaHref={`/editor/${featuredDoc.id}`}
            />
          ) : null}

          {continueDoc ? (
            <aside
              data-testid="continue-writing"
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
                cm.sp('p', 4),
                cm.cornerRadius('xl'),
                cm.bgColor('primary', 5),
                cm.borderWidth(),
                cm.borderColor('primary', undefined, 10),
                cm.shadow('sm'),
              )}
            >
              <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.minW(0))}>
                <span
                  aria-hidden="true"
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(10),
                    cm.h(10),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface'),
                    cm.textColor('primary'),
                    cm.borderWidth(),
                    cm.borderColor('primary', undefined, 10),
                    cm.flexShrink(0),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    bookmark
                  </span>
                </span>
                <div className={cm.cn(cm.minW(0))}>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.textColor('primary'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wider'),
                      cm.sp('mb', 0.5),
                    )}
                  >
                    {t('library.continueWriting', {}, { defaultValue: 'Continue Writing' })}
                  </p>
                  <h3
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface'),
                      cm.textTruncate,
                    )}
                  >
                    {t(
                      'library.resume',
                      { title: continueDoc.title },
                      { defaultValue: 'Resume: {{title}}' },
                    )}
                  </h3>
                </div>
              </div>
              <Link
                to={`/editor/${continueDoc.id}`}
                data-mol-id="continue-writing-open"
                data-testid="continue-writing-open"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).bgColor('primary', 10),
                  cm.cornerRadius('lg'),
                  cm.transition('colors'),
                  cm.flexShrink(0),
                )}
              >
                {t('library.open', {}, { defaultValue: 'Open' })}
              </Link>
            </aside>
          ) : null}

          <section>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between', wrap: 'wrap' }),
                cm.gap(3),
                cm.sp('mb', 6),
              )}
            >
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
                    aria-hidden="true"
                  >
                    {activeFolder ? 'folder' : 'inbox'}
                  </span>
                </span>
                <div>
                  <p
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing({ em: 0.32 }),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('library.activeLabel', {}, { defaultValue: 'Collection' })}
                  </p>
                  <h2
                    className={cm.cn(
                      cm.textSize('2xl'),
                      cm.when({ from: 'md' }).textSize('3xl'),
                      cm.fontWeight('bold'),
                      cm.letterSpacing('tight'),
                      cm.textColor('on-surface'),
                    )}
                    style={{
                      fontFamily:
                        'Charter, Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
                    }}
                  >
                    {activeFolder?.name ??
                      t('library.allDocs', {}, { defaultValue: 'All documents' })}
                  </h2>
                </div>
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
                >
                  {visibleDocs.length}
                </span>
              </div>
              <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                <Link
                  to="/stats"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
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
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                    aria-hidden="true"
                  >
                    show_chart
                  </span>
                  <span>{t('library.statsCta', {}, { defaultValue: 'Stats' })}</span>
                </Link>
                <button
                  type="button"
                  onClick={handleNewDoc}
                  disabled={creating}
                  data-testid="library-new-doc"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2.5),
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.cornerRadius('xl'),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textColor('white'),
                    cm.shadow('md'),
                    cm.when({ on: 'disabled' }).opacity(60),
                    cm.gradientDirection('br'),
                    cm.gradientFrom('primary'),
                    cm.gradientTo('primary-container'),
                    cm.when({ on: 'hover' }).opacity(95),
                    cm.transition('opacity'),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                    aria-hidden="true"
                  >
                    edit_note
                  </span>
                  <span>
                    {creating
                      ? t('common.creatingEllipsis', {}, { defaultValue: 'Creating…' })
                      : t('library.newDocCta', {}, { defaultValue: 'New manuscript' })}
                  </span>
                </button>
              </div>
            </div>

            {/* Collections on phones (< md) — the folder rail is hidden below
                md, so folder filtering would be unreachable. Horizontally
                scrollable chips mirror the rail's selection state. */}
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.hiddenFrom('md'),
                cm.overflow('auto', 'x'),
                cm.sp('mx', -1),
                cm.sp('px', 1),
                cm.sp('pb', 1),
                cm.sp('mb', 4),
              )}
              data-testid="library-mobile-collections"
            >
              <button
                type="button"
                onClick={() => setActiveFolderId(null)}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.flexShrink(0),
                  cm.sp('px', 3),
                  cm.h(9),
                  cm.cornerRadius('full'),
                  cm.textSize({ px: 12 }),
                  cm.fontWeight('bold'),
                  cm.borderWidth(),
                  cm.transition('colors'),
                  cm.whiteSpace('nowrap'),
                  activeFolderId === null
                    ? cm.cn(
                        cm.bgColor('primary', 10),
                        cm.borderColor('primary', undefined, 30),
                        cm.textColor('primary'),
                      )
                    : cm.cn(
                        cm.borderColor('outline-variant'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('surface-container'),
                      ),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                  aria-hidden="true"
                >
                  inbox
                </span>
                {t('library.allDocs', {}, { defaultValue: 'All documents' })}
              </button>
              {folders.map((folder) => (
                <button
                  key={folder.id}
                  type="button"
                  onClick={() => setActiveFolderId(folder.id)}
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.flexShrink(0),
                    cm.sp('px', 3),
                    cm.h(9),
                    cm.cornerRadius('full'),
                    cm.textSize({ px: 12 }),
                    cm.fontWeight('bold'),
                    cm.borderWidth(),
                    cm.transition('colors'),
                    cm.whiteSpace('nowrap'),
                    activeFolderId === folder.id
                      ? cm.cn(
                          cm.bgColor('primary', 10),
                          cm.borderColor('primary', undefined, 30),
                          cm.textColor('primary'),
                        )
                      : cm.cn(
                          cm.borderColor('outline-variant'),
                          cm.textColor('on-surface-variant'),
                          cm.when({ on: 'hover' }).bgColor('surface-container'),
                        ),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                    aria-hidden="true"
                  >
                    folder
                  </span>
                  {folder.name}
                </button>
              ))}
            </div>

            <div
              className={cm.cn(
                cm.flex({ align: 'center', wrap: 'wrap' }),
                cm.gap(2),
                cm.sp('mb', 6),
              )}
            >
              {(['all', 'pinned', 'draft', 'published'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setFilter(opt)}
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 1.5),
                    cm.cornerRadius('full'),
                    cm.textSize({ px: 12 }),
                    cm.fontWeight('bold'),
                    cm.transition('colors'),
                    filter === opt
                      ? cm.cn(cm.bgColor('primary', 10), cm.textColor('primary'))
                      : cm.cn(
                          cm.textColor('on-surface-variant'),
                          cm.when({ on: 'hover' }).bgColor('surface-container'),
                        ),
                  )}
                >
                  {t(
                    `library.filter.${opt}`,
                    {},
                    {
                      defaultValue:
                        opt === 'all'
                          ? 'All'
                          : opt === 'pinned'
                            ? 'Pinned'
                            : opt === 'draft'
                              ? 'Drafts'
                              : 'Published',
                    },
                  )}
                </button>
              ))}
            </div>

            {error ? (
              <div
                role="alert"
                className={cm.cn(
                  cm.sp('mb', 4),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('error', undefined, 40),
                  cm.bgColor('error', 5),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.textColor('error'),
                )}
              >
                {error}
              </div>
            ) : null}

            <div className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
              {loading ? (
                <div
                  className={cm.cn(
                    cm.sp('p', 8),
                    cm.textAlign('center'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('library.loading', {}, { defaultValue: 'Loading your library…' })}
                </div>
              ) : visibleDocs.length === 0 ? (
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
                      'library.empty',
                      {},
                      { defaultValue: 'No documents here yet — start one to fill the collection.' },
                    )}
                  </p>
                </div>
              ) : (
                visibleDocs.map((d) => (
                  <VersalDocumentCard
                    key={d.id}
                    doc={{
                      id: d.id,
                      title: d.title || 'Untitled',
                      excerpt: d.excerpt ?? makeExcerpt(d.body_md),
                      updatedAtLabel: relativeLabel(d.updated_at),
                      collection: folders.find((f) => f.id === d.folder_id)?.name ?? undefined,
                      tags: tagsOf(d),
                      wordCount: d.word_count,
                      readingMinutes: d.reading_time,
                      status: d.status,
                      pinned: d.pinned,
                    }}
                  />
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

export default Library
