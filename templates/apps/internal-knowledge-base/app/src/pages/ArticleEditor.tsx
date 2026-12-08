import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { CairnArticleStatusPill } from '../components/CairnArticleStatusPill.js'
import { renderMarkdown } from '../lib/markdown.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface SpaceSummary {
  id: string
  key: string
  name: string
}

interface ArticleResponse {
  id: string
  space_id: string
  title: string
  body_md: string
  body_html: string
  status: 'draft' | 'published'
  last_edited_at: string | null
  updated_at: string | null
}

const TOOLBAR_GROUPS: {
  key: string
  items: { key: string; label: string; icon: string; insert?: string }[]
}[] = [
  {
    key: 'block',
    items: [
      { key: 'heading', label: 'Heading', icon: 'title', insert: '\n## Heading\n' },
      { key: 'paragraph', label: 'Paragraph', icon: 'subject', insert: '\n\n' },
      { key: 'quote', label: 'Quote', icon: 'format_quote', insert: '\n> Quoted text\n' },
    ],
  },
  {
    key: 'inline',
    items: [
      { key: 'bold', label: 'Bold', icon: 'format_bold', insert: '**bold**' },
      { key: 'italic', label: 'Italic', icon: 'format_italic', insert: '*italic*' },
      {
        key: 'underline',
        label: 'Underline',
        icon: 'format_underlined',
        insert: '<u>underline</u>',
      },
      { key: 'code', label: 'Inline code', icon: 'code', insert: '`code`' },
    ],
  },
  {
    key: 'lists',
    items: [
      { key: 'bullet', label: 'Bullets', icon: 'format_list_bulleted', insert: '\n- Item\n' },
      { key: 'number', label: 'Numbered', icon: 'format_list_numbered', insert: '\n1. Item\n' },
      { key: 'check', label: 'Checklist', icon: 'check_box', insert: '\n- [ ] Item\n' },
    ],
  },
  {
    key: 'embed',
    items: [
      { key: 'image', label: 'Image', icon: 'image', insert: '\n![alt](url)\n' },
      { key: 'embed', label: 'Embed', icon: 'attach_file', insert: '\n[Embed](url)\n' },
      { key: 'link', label: 'Link', icon: 'link', insert: '[text](url)' },
    ],
  },
]

const SLASH_COMMANDS = [
  {
    key: 'callout',
    label: 'Callout',
    icon: 'campaign',
    description: 'A bordered note for a key warning or tip.',
    insert: '\n> [!NOTE]\n> Callout body.\n',
  },
  {
    key: 'codeblock',
    label: 'Code block',
    icon: 'code_blocks',
    description: 'A monospace block with syntax highlighting.',
    insert: '\n```\ncode\n```\n',
  },
  {
    key: 'table',
    label: 'Table',
    icon: 'table_chart',
    description: 'Insert a table with headers.',
    insert: '\n| H1 | H2 |\n| --- | --- |\n| a | b |\n',
  },
  {
    key: 'divider',
    label: 'Divider',
    icon: 'horizontal_rule',
    description: 'A thin horizontal rule between sections.',
    insert: '\n---\n',
  },
  {
    key: 'toggle',
    label: 'Toggle',
    icon: 'toggle_off',
    description: 'Collapsible block for optional reading.',
    insert: '\n<details><summary>Toggle</summary>\n\nBody.\n\n</details>\n',
  },
  {
    key: 'embed',
    label: 'Embed',
    icon: 'open_in_new',
    description: 'Paste any URL — we figure out the embed.',
    insert: '\n[Embed](https://)\n',
  },
]

const NEW_ARTICLE_BODY =
  '# New article\n\nStart writing here. Slash menus and the toolbar above insert blocks.\n'

export function ArticleEditor() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { id: routeId } = useParams<{ id: string }>()
  const [searchParams] = useSearchParams()
  const querySpace = searchParams.get('space') ?? ''

  const isNew = !routeId || routeId === 'new'

  const [articleId, setArticleId] = useState<string | null>(isNew ? null : (routeId ?? null))
  const [spaces, setSpaces] = useState<SpaceSummary[]>([])
  const [spaceId, setSpaceId, fillSpaceId] = useForm<{ value: string }>({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([routeId, searchParams.toString()]),
  }).asState('value')
  const [title, setTitle, fillTitle] = useForm({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([routeId, searchParams.toString()]),
  }).asState('value')
  const [body, setBody, fillBody] = useForm({
    defaultValues: { value: NEW_ARTICLE_BODY },
    resetKey: JSON.stringify([routeId, searchParams.toString()]),
  }).asState('value')
  const [status, setStatus] = useState<'draft' | 'published'>('draft')
  const [showSlashMenu, setShowSlashMenu] = useState(false)
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    http
      .get('/spaces')
      .then((res) => {
        if (cancelled) return
        const list = unwrapList<SpaceSummary>(res)
        setSpaces(list)
        if (isNew && !spaceId) {
          // Prefer ?space=key, otherwise the first available space
          const match = list.find((s) => s.key === querySpace || s.id === querySpace)
          fillSpaceId(match?.id ?? list[0]?.id ?? '')
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [fillSpaceId, http, isNew, querySpace, spaceId])

  useEffect(() => {
    let cancelled = false
    if (isNew || !routeId) return
    http
      .get(`/articles/${routeId}`)
      .then((res) => {
        if (cancelled) return
        const a = unwrapSingle<ArticleResponse>(res)
        if (!a) return
        setArticleId(a.id)
        fillSpaceId(a.space_id)
        fillTitle(a.title)
        fillBody(a.body_md ?? '')
        setStatus(a.status)
        setSavedAt(a.last_edited_at ?? a.updated_at)
      })
      .catch((err) => {
        if (cancelled) return
        setError(
          err instanceof Error
            ? err.message
            : t('articleEditor.loadFailed', {}, { defaultValue: 'Could not load article' }),
        )
      })
    return () => {
      cancelled = true
    }
  }, [fillBody, fillSpaceId, fillTitle, http, isNew, routeId, t])

  function insertAtCursor(snippet: string) {
    const ta = document.querySelector<HTMLTextAreaElement>('[data-editor-body]')
    if (!ta) {
      setBody((b) => b + snippet)
      return
    }
    const start = ta.selectionStart ?? body.length
    const end = ta.selectionEnd ?? body.length
    const next = body.slice(0, start) + snippet + body.slice(end)
    setBody(next)
    requestAnimationFrame(() => {
      ta.focus()
      const cursor = start + snippet.length
      ta.setSelectionRange(cursor, cursor)
    })
  }

  async function handleSave(nextStatus?: 'draft' | 'published') {
    if (!title.trim()) {
      setError(t('articleEditor.titleRequired', {}, { defaultValue: 'Add a title before saving.' }))
      return
    }
    if (!spaceId) {
      setError(
        t('articleEditor.spaceRequired', {}, { defaultValue: 'Pick a space for this article.' }),
      )
      return
    }
    setError(null)
    const isPublish = nextStatus === 'published'
    if (isPublish) setPublishing(true)
    else setSaving(true)
    try {
      const targetStatus = nextStatus ?? status
      const body_html = renderMarkdown(body)
      if (articleId) {
        const res = await http.patch<ArticleResponse>(`/articles/${articleId}`, {
          title,
          body_md: body,
          body_html,
          status: targetStatus,
        })
        const a = (res as { data?: ArticleResponse }).data ?? (res as unknown as ArticleResponse)
        setStatus(a?.status ?? targetStatus)
        setSavedAt(a?.last_edited_at ?? new Date().toISOString())
        void track({
          name: 'article.updated',
          properties: { article_id: articleId, status: a?.status ?? targetStatus },
        })
        if (isPublish && targetStatus === 'published') {
          void track({
            name: 'article.published',
            properties: { article_id: articleId, space_id: spaceId },
          })
        }
      } else {
        const res = await http.post<ArticleResponse>('/articles', {
          space_id: spaceId,
          title,
          body_md: body,
          body_html,
          status: targetStatus,
        })
        const a = (res as { data?: ArticleResponse }).data ?? (res as unknown as ArticleResponse)
        if (a?.id) {
          setArticleId(a.id)
          setStatus(a.status)
          setSavedAt(a.last_edited_at ?? new Date().toISOString())
          void track({
            name: 'article.created',
            properties: { article_id: a.id, space_id: spaceId, status: a.status },
          })
          if (a.status === 'published') {
            void track({
              name: 'article.published',
              properties: { article_id: a.id, space_id: spaceId },
            })
          }
          // Replace history so we move from /article/new/edit to /article/:id/edit
          navigate(`/article/${a.id}/edit`, { replace: true })
        }
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('articleEditor.saveFailed', {}, { defaultValue: 'Save failed' }),
      )
    } finally {
      setSaving(false)
      setPublishing(false)
    }
  }

  return (
    <div className={cm.cn(cm.minH('screen'), cm.bgColor('surface-container-low'))}>
      <header
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(30),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant'),
          cm.bgColor('surface', 95),
          cm.backdropBlur(),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('5xl'),
            cm.sp('px', 6),
            cm.sp('py', 3),
            cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
            cm.sp('mx', 'auto'),
          )}
        >
          <Link
            to={articleId ? `/article/${articleId}` : '/home'}
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
            )}
          >
            <span
              className={cm.cn('material-symbols-outlined')}
              aria-hidden="true"
              style={{ fontSize: '1rem' }}
            >
              arrow_back
            </span>
            {t('common.back', {}, { defaultValue: 'Back' })}
          </Link>
          <div className={cm.flex({ align: 'center', gap: 'sm' })}>
            <CairnArticleStatusPill status={status} />
            <span
              aria-live="polite"
              className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
            >
              {saving
                ? t('articleEditor.saving', {}, { defaultValue: 'Saving\u2026' })
                : savedAt
                  ? t(
                      'common.savedAt',
                      { time: new Date(savedAt).toLocaleTimeString() },
                      { defaultValue: 'Saved at {{time}}' },
                    )
                  : t('articleEditor.unsaved', {}, { defaultValue: 'Unsaved changes' })}
            </span>
            <button
              type="button"
              onClick={() => handleSave()}
              disabled={saving || publishing}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.cornerRadius('full'),
                cm.borderWidth(),
                cm.borderColor('outline'),
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
            >
              {t('common.saveDraft', {}, { defaultValue: 'Save draft' })}
            </button>
            <button
              type="button"
              onClick={() => handleSave('published')}
              disabled={saving || publishing}
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('extrabold'),
                cm.cornerRadius('full'),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('secondary'),
                cm.textColor('white'),
                cm.shadow('md'),
                cm.transition('transform'),
                cm.when({ on: 'hover' }).translateY(-0.5),
                cm.when({ on: 'disabled' }).opacity(60),
                cm.when({ on: ['disabled', 'hover'] }).translateY(0),
              )}
            >
              {publishing
                ? t('articleEditor.publishing', {}, { defaultValue: 'Publishing\u2026' })
                : status === 'published'
                  ? t('pwa.update', {}, { defaultValue: 'Update' })
                  : t('common.publish', {}, { defaultValue: 'Publish' })}
            </button>
          </div>
        </div>
        <div
          className={cm.cn(
            cm.maxW('5xl'),
            cm.sp('px', 6),
            cm.sp('py', 2),
            cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }),
            cm.sp('mx', 'auto'),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant'),
          )}
        >
          {TOOLBAR_GROUPS.map((group, i) => (
            <div key={group.key} className={cm.flex({ align: 'center', gap: 'xs' })}>
              {group.items.map((item) => {
                const itemLabel = t(
                  `articleEditor.toolbar.${item.key}`,
                  {},
                  { defaultValue: item.label },
                )
                return (
                  <button
                    disabled={!item.insert}
                    key={item.key}
                    type="button"
                    onClick={() => item.insert && insertAtCursor(item.insert)}
                    title={itemLabel}
                    aria-label={itemLabel}
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.h(9),
                      cm.w(9),
                      cm.cornerRadius('md'),
                      cm.textColor('on-surface-variant'),
                      cm.transition('colors'),
                      cm.when({ on: 'hover' }).bgColor('surface-container'),
                      cm.when({ on: 'hover' }).textColor('on-surface'),
                    )}
                  >
                    <span
                      className={cm.cn('material-symbols-outlined')}
                      aria-hidden="true"
                      style={{ fontSize: '1.125rem' }}
                    >
                      {item.icon}
                    </span>
                  </button>
                )
              })}
              {i < TOOLBAR_GROUPS.length - 1 ? (
                <span
                  aria-hidden="true"
                  className={cm.cn(
                    cm.sp('mx', 2),
                    cm.h(6),
                    cm.w('px'),
                    cm.bgColor('outline-variant'),
                  )}
                />
              ) : null}
            </div>
          ))}
          <button
            type="button"
            onClick={() => setShowSlashMenu((s) => !s)}
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.textSize('xs'),
              cm.fontWeight('extrabold'),
              cm.sp('ml', 'auto'),
              cm.cornerRadius('full'),
              cm.bgColor('secondary', 15),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('secondary'),
              cm.when({ on: 'hover' }).bgColor('secondary', 25),
            )}
          >
            {t('articleEditor.slash', {}, { defaultValue: 'Slash menu (/)' })}
          </button>
        </div>
      </header>

      <main
        className={cm.cn(
          cm.maxW('5xl'),
          cm.sp('px', 6),
          cm.sp('py', 12),
          cm.position('relative'),
          cm.sp('mx', 'auto'),
        )}
      >
        {error ? (
          <p
            role="alert"
            className={cm.cn(
              cm.sp('mb', 4),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.cornerRadius('lg'),
              cm.bgColor('error', 10),
              cm.textColor('error'),
            )}
          >
            {error}
          </p>
        ) : null}

        {spaces.length > 0 ? (
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mb', 4))}>
            <label
              htmlFor="article-space"
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('extrabold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('articleEditor.spaceLabel', {}, { defaultValue: 'Space' })}
            </label>
            <select
              id="article-space"
              value={spaceId}
              onChange={(e) => setSpaceId(e.target.value)}
              disabled={!isNew}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline'),
                cm.bgColor('surface-container-lowest'),
                cm.textColor('on-surface'),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
            >
              {spaces.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <input
          aria-label={t('articleEditor.titleAria', {}, { defaultValue: 'Article title' })}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t(
            'articleEditor.titlePlaceholder',
            {},
            { defaultValue: 'Untitled article' },
          )}
          className={cm.cn(
            cm.w('full'),
            cm.fontWeight('extrabold'),
            cm.borderWidth(0),
            cm.bgColor('transparent'),
            cm.textSize('4xl'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
            cm.when({ on: 'focus' }).outline('none'),
            cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 40),
          )}
        />

        <div
          className={cm.cn(
            cm.sp('mt', 8),
            cm.sp('p', 8),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.ring(1),
            cm.ringColor('outline-variant'),
            cm.shadow('sm'),
          )}
        >
          <textarea
            data-editor-body
            aria-label={t('articleEditor.bodyAria', {}, { defaultValue: 'Article body' })}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            spellCheck
            placeholder={t(
              'articleEditor.bodyPlaceholder',
              {},
              { defaultValue: 'Type / for blocks, or just start writing.' },
            )}
            className={cm.cn(
              cm.w('full'),
              cm.minH({ px: 420 }),
              cm.resize('none'),
              cm.borderWidth(0),
              cm.bgColor('transparent'),
              cm.lineHeight({ ratio: 1.75 }),
              cm.textColor('on-surface'),
              cm.when({ on: 'focus' }).outline('none'),
            )}
            style={{ fontFamily: 'Georgia, "Iowan Old Style", serif', fontSize: '1.0625rem' }}
          />
        </div>

        {showSlashMenu ? (
          <div
            className={cm.cn(
              cm.sp('p', 3),
              cm.sp('mt', 6),
              cm.maxW('md'),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-lowest'),
              cm.ring(1),
              cm.ringColor('outline-variant'),
              cm.shadow('lg'),
            )}
            role="menu"
          >
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('extrabold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('articleEditor.slashHeading', {}, { defaultValue: 'Insert block' })}
            </p>
            <ul className={cm.cn(cm.sp('mt', 2), cm.spaceBetween(1, 'vertical'))}>
              {SLASH_COMMANDS.map((c) => (
                <li key={c.key}>
                  <button
                    type="button"
                    onClick={() => {
                      insertAtCursor(c.insert)
                      setShowSlashMenu(false)
                    }}
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'sm' }),
                      cm.sp('p', 2),
                      cm.w('full'),
                      cm.cornerRadius('lg'),
                      cm.textAlign('left'),
                      cm.transition('colors'),
                      cm.when({ on: 'hover' }).bgColor('surface-container'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.h(8),
                        cm.w(8),
                        cm.cornerRadius('lg'),
                        cm.bgColor('primary', 15),
                        cm.textColor('primary'),
                      )}
                      aria-hidden="true"
                    >
                      <span
                        className={cm.cn('material-symbols-outlined')}
                        style={{ fontSize: '1rem' }}
                      >
                        {c.icon}
                      </span>
                    </span>
                    <span className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
                      <span
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('extrabold'),
                          cm.display('block'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {t(`articleEditor.slashCmd.${c.key}.label`, {}, { defaultValue: c.label })}
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.display('block'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {t(
                          `articleEditor.slashCmd.${c.key}.description`,
                          {},
                          { defaultValue: c.description },
                        )}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </main>
    </div>
  )
}

export default ArticleEditor
