import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { get, post } from '@molecule/app-http'
import { useTranslation } from '@molecule/app-react'
import { useListRoute } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { ConfidenceMeter } from '../components/ConfidenceMeter.js'
import { RapportLayout } from '../components/RapportLayout.js'

interface ArticleRow {
  id: string
  title: string
  content: string
  body_md: string
  category: string
  tags_json: string[] | null
  status: 'draft' | 'published' | 'archived'
  embedding_status: string
  version: number
  created_at: string
  updated_at: string | null
}

const CATEGORIES = [
  'All',
  'Billing',
  'Auth',
  'API',
  'Onboarding',
  'Integrations',
  'general',
] as const

// Starter templates offered in the empty state. One click creates the real
// article via POST /api/knowledge, so a new workspace's knowledge base starts
// from proven support content instead of a blank page.
const STARTERS = [
  {
    key: 'payments',
    titleDefault: 'How to update payment method for enterprise accounts',
    bodyDefault:
      'Enterprise workspaces can change the payment method on file from Settings > Billing. An owner or billing manager must approve the change before the next invoice cycle.',
    category: 'Billing',
  },
  {
    key: 'sso',
    titleDefault: 'Troubleshooting SSO Login Failures (SAML 2.0)',
    bodyDefault:
      'If single sign-on fails, confirm the IdP clock skew is under 60 seconds, the ACS URL matches the workspace domain, and the NameID format is emailAddress.',
    category: 'Auth',
  },
  {
    key: 'teamRoles',
    titleDefault: 'Inviting Team Members and Setting Roles',
    bodyDefault:
      'Owners can invite teammates from Settings > Account. Assign the Agent role for inbox access, or Admin to manage knowledge and integrations.',
    category: 'Onboarding',
  },
  {
    key: 'salesforce',
    titleDefault: 'Connecting Salesforce CRM (v2 API)',
    bodyDefault:
      'Connect Salesforce through Settings > Integrations using the v2 API. You will need a connected app with api scope and the workspace domain allowlisted.',
    category: 'Integrations',
  },
] as const

function snippetOf(article: ArticleRow): string {
  const text = (article.content || article.body_md || '').replace(/\s+/g, ' ').trim()
  if (!text) return ''
  return text.length > 160 ? `${text.slice(0, 157)}…` : text
}

function relativeTime(iso: string | null): string {
  if (!iso) return ''
  const diff = Date.now() - new Date(iso).getTime()
  const min = Math.floor(diff / 60_000)
  if (min < 1) return 'just now'
  if (min < 60) return `${min} min ago`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr} hr ago`
  const day = Math.floor(hr / 24)
  return `${day} day${day === 1 ? '' : 's'} ago`
}

function KnowledgeBase() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()

  const listRoute = useListRoute({ filters: { q: {} } })
  const [articles, setArticles] = useState<ArticleRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [category, setCategory] = useState<string>('All')
  const [search, setSearch] = useState(listRoute.filters.q ?? '')
  const [showNew, setShowNew] = useState(false)
  const [creating, setCreating] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newContent, setNewContent] = useState('')
  const [newCategory, setNewCategory] = useState('general')
  const [creatingStarter, setCreatingStarter] = useState<string | null>(null)

  async function createStarter(starter: (typeof STARTERS)[number]) {
    setCreatingStarter(starter.key)
    setError(null)
    try {
      const title = t(
        `knowledgeBase.starter.${starter.key}.title`,
        {},
        { defaultValue: starter.titleDefault },
      )
      const content = t(
        `knowledgeBase.starter.${starter.key}.body`,
        {},
        { defaultValue: starter.bodyDefault },
      )
      await post<{ id?: string }>('/api/knowledge', {
        title,
        content,
        body_md: content,
        category: starter.category,
        tags: [],
        status: 'published',
      })
      track({
        name: 'knowledge.article_created',
        properties: { category: starter.category, starter: starter.key },
      })
      await loadArticles()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('knowledgeBase.createError', {}, { defaultValue: 'Failed to create article' }),
      )
    } finally {
      setCreatingStarter(null)
    }
  }

  async function loadArticles() {
    setLoading(true)
    setError(null)
    try {
      const response = await get<ArticleRow[]>('/api/knowledge')
      const rows = Array.isArray(response.data) ? response.data : []
      setArticles(rows)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('knowledgeBase.loadError', {}, { defaultValue: 'Failed to load articles' }),
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadArticles()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Sync search query to URL
  useEffect(() => {
    const params = new URLSearchParams(searchParams)
    if (search) params.set('q', search)
    else params.delete('q')
    setSearchParams(params, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  const filtered = useMemo(() => {
    return articles.filter((a) => {
      if (category !== 'All' && a.category !== category) return false
      if (
        search &&
        !`${a.title} ${a.content} ${a.body_md}`.toLowerCase().includes(search.toLowerCase())
      )
        return false
      return true
    })
  }, [articles, category, search])

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    setCreating(true)
    try {
      const response = await post<{ id?: string }>('/api/knowledge', {
        title: newTitle,
        content: newContent,
        body_md: newContent,
        category: newCategory,
        tags: [],
        status: 'published',
      })
      track({
        name: 'knowledge.article_created',
        properties: { article_id: response.data?.id, category: newCategory },
      })
      setShowNew(false)
      setNewTitle('')
      setNewContent('')
      setNewCategory('general')
      await loadArticles()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('knowledgeBase.createError', {}, { defaultValue: 'Failed to create article' }),
      )
    } finally {
      setCreating(false)
    }
  }

  return (
    <RapportLayout>
      <div
        data-mol-id="page-knowledge-base"
        className={cm.cn(cm.flex({ direction: 'col', gap: 3 }))}
      >
        <div
          className={cm.cn(
            cm.flex({ justify: 'between', align: 'start' }),
            cm.flexWrap('wrap'),
            cm.gap(4),
          )}
        >
          <div>
            <h1
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('4xl'),
                cm.letterSpacing('tight'),
                cm.textColor('on-background'),
                cm.lineHeight('tight'),
              )}
            >
              {t('knowledgeBase.title', {}, { defaultValue: 'Knowledge that compounds.' })}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.maxW('xl'),
              )}
            >
              {t(
                'knowledgeBase.subtitle',
                { appName: APP_NAME },
                {
                  defaultValue:
                    "Articles power {{appName}}'s answers. Create, edit, and refine the content your bot draws from.",
                },
              )}
            </p>
          </div>
          <button
            data-mol-id="knowledge-new"
            type="button"
            onClick={() => setShowNew((s) => !s)}
            className={cm.cn(
              cm.flex({ align: 'center', gap: 1 }),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.touchTargetCompact,
              cm.cornerRadius('full'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
              cm.transition('transform'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>add</span>
            {t('knowledgeBase.newButton', {}, { defaultValue: 'New article' })}
          </button>
        </div>
      </div>

      {showNew && (
        <form
          data-mol-id="knowledge-new-form"
          onSubmit={handleCreate}
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 3 }),
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.shadow('sm'),
          )}
        >
          <input
            data-mol-id="knowledge-new-title"
            placeholder={t(
              'knowledgeBase.newTitlePlaceholder',
              {},
              { defaultValue: 'Article title' },
            )}
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            required
            className={cm.cn(
              cm.w('full'),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('base'),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-low'),
              cm.borderColor('transparent'),
              cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 30),
              cm.outline('none'),
            )}
          />
          <textarea
            data-mol-id="knowledge-new-content"
            placeholder={t(
              'knowledgeBase.newContentPlaceholder',
              {},
              { defaultValue: 'Write the article body…' },
            )}
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            required
            rows={6}
            className={cm.cn(
              cm.w('full'),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-low'),
              cm.borderColor('transparent'),
              cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 30),
              cm.outline('none'),
              cm.resize('none'),
            )}
          />
          <select
            data-mol-id="knowledge-new-category"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.maxW('[200px]'),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-low'),
              cm.borderColor('transparent'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 30),
              cm.outline('none'),
            )}
          >
            {CATEGORIES.filter((c) => c !== 'All').map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <div className={cm.flex({ gap: 2 })}>
            <button
              data-mol-id="knowledge-new-submit"
              type="submit"
              disabled={creating || !newTitle || !newContent}
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.cornerRadius('full'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
            >
              {creating
                ? t('common.publishingEllipsis', {}, { defaultValue: 'Publishing…' })
                : t('knowledgeBase.publishCta', {}, { defaultValue: 'Publish article' })}
            </button>
            <button
              data-mol-id="knowledge-new-cancel"
              type="button"
              onClick={() => setShowNew(false)}
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.cornerRadius('full'),
                cm.bgColor('surface-container-low'),
                cm.textColor('on-surface'),
                cm.sp('px', 5),
                cm.sp('py', 2),
              )}
            >
              {t('common.cancel', {}, { defaultValue: 'Cancel' })}
            </button>
          </div>
        </form>
      )}

      <div
        className={cm.cn(
          cm.flex({ direction: 'col', gap: 4 }),
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.shadow('sm'),
        )}
      >
        <form
          data-mol-id="knowledge-search-form"
          onSubmit={(e) => {
            e.preventDefault()
          }}
          className={cm.position('relative')}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.position('absolute'),
              cm.offset('left', 4),
              cm.offset('top', '1/2'),
              cm.translateY('-1/2'),
              cm.textColor('outline'),
              cm.pointerEvents('none'),
            )}
          >
            search
          </span>
          <input
            data-mol-id="knowledge-search-input"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(
              'knowledgeBase.searchPlaceholder',
              {},
              { defaultValue: 'Search articles…' },
            )}
            className={cm.cn(
              cm.w('full'),
              cm.sp('pl', 12),
              cm.sp('pr', 4),
              cm.sp('py', 3),
              cm.textSize('base'),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-low'),
              cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 30),
              cm.outline('none'),
              cm.transition('all'),
            )}
          />
        </form>
        <div
          className={cm.cn(cm.flex({ gap: 2 }), cm.flexWrap('wrap'))}
          data-mol-id="knowledge-categories"
        >
          {CATEGORIES.map((c) => {
            const active = c === category
            return (
              <button
                key={c}
                data-mol-id={`knowledge-category-${c.toLowerCase()}`}
                type="button"
                onClick={() => setCategory(c)}
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.textSize('xs'),
                  cm.touchTargetCompact,
                  cm.cornerRadius('full'),
                  cm.sp('px', 4),
                  cm.sp('py', 1.5),
                  cm.transition('colors'),
                  active
                    ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                    : cm.cn(
                        cm.bgColor('surface-container-low'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('surface-container'),
                      ),
                )}
              >
                {c === 'All' ? t('status.all', {}, { defaultValue: 'All' }) : c}
              </button>
            )
          })}
        </div>
      </div>

      {loading ? (
        <div
          data-mol-id="knowledge-loading"
          className={cm.cn(cm.textCenter, cm.sp('p', 8), cm.textColor('on-surface-variant'))}
        >
          {t('knowledgeBase.loading', {}, { defaultValue: 'Loading articles…' })}
        </div>
      ) : error ? (
        <div
          data-mol-id="knowledge-error"
          role="alert"
          className={cm.cn(cm.textCenter, cm.sp('p', 8), cm.textColor('error'))}
        >
          {error}
        </div>
      ) : filtered.length === 0 ? (
        <div
          data-mol-id="knowledge-empty"
          className={cm.cn(
            cm.textCenter,
            cm.sp('p', 12),
            cm.flex({ direction: 'col', gap: 3 }),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize('5xl'),
              cm.textColor('on-surface-variant', 50),
            )}
          >
            menu_book
          </span>
          <span>
            {t(
              'knowledgeBase.empty',
              {},
              { defaultValue: 'No knowledge articles yet — create your first one!' },
            )}
          </span>
          <div
            data-mol-id="knowledge-starters"
            className={cm.cn(
              cm.grid({ cols: 1, gap: 3 }),
              cm.sp('mt', 2),
              cm.textAlign('left'),
              cm.when({ from: 'md' }).gridColumns(2),
            )}
          >
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.columnSpan('full'),
                cm.letterSpacing('widest'),
                cm.textTransform('uppercase'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('knowledgeBase.starterTitle', {}, { defaultValue: 'Start from a template' })}
            </span>
            {STARTERS.map((starter) => (
              <button
                key={starter.key}
                data-mol-id={`knowledge-starter-${starter.key}`}
                type="button"
                onClick={() => void createStarter(starter)}
                disabled={creatingStarter !== null}
                className={cm.cn(
                  cm.flex({ direction: 'col', gap: 1 }),
                  cm.sp('p', 4),
                  cm.textAlign('left'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 30),
                  cm.when({ on: 'hover' }).borderColor('primary', undefined, 50),
                  cm.when({ on: 'hover' }).shadow('sm'),
                  cm.transition('all'),
                  cm.when({ on: 'disabled' }).opacity(60),
                )}
              >
                <span
                  className={cm.cn(
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(
                    `knowledgeBase.starter.${starter.key}.title`,
                    {},
                    { defaultValue: starter.titleDefault },
                  )}
                </span>
                <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                  {creatingStarter === starter.key
                    ? t('common.publishingEllipsis', {}, { defaultValue: 'Publishing…' })
                    : t(
                        `knowledgeBase.starter.${starter.key}.body`,
                        {},
                        { defaultValue: starter.bodyDefault },
                      )}
                </span>
                <span
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.alignSelf('start'),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary', 10),
                    cm.textColor('primary'),
                    cm.sp('px', 2.5),
                    cm.sp('py', 0.5),
                    cm.textSize({ px: 10 }),
                    cm.letterSpacing('widest'),
                    cm.textTransform('uppercase'),
                  )}
                >
                  {starter.category}
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div
          className={cm.cn(
            cm.grid({ cols: 1, gap: 6 }),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(3),
          )}
          data-mol-id="knowledge-grid"
        >
          {filtered.map((article) => (
            <Link
              key={article.id}
              data-mol-id={`knowledge-card-${article.id}`}
              to={`/knowledge/${article.id}`}
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 4 }),
                cm.sp('p', 5),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 30),
                cm.when({ on: 'hover' }).translateY(-0.5),
                cm.when({ on: 'hover' }).shadow('md'),
                cm.transition('all'),
              )}
            >
              <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
                <span
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary', 10),
                    cm.textColor('primary'),
                    cm.sp('px', 2.5),
                    cm.sp('py', 0.5),
                    cm.textSize({ px: 10 }),
                    cm.letterSpacing('widest'),
                    cm.textTransform('uppercase'),
                  )}
                >
                  {article.category}
                </span>
                <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                  {relativeTime(article.updated_at ?? article.created_at)}
                </span>
              </div>
              <h3
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.textSize('lg'),
                  cm.textColor('on-surface'),
                  cm.letterSpacing('tight'),
                  cm.lineHeight('snug'),
                )}
              >
                {article.title}
              </h3>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.lineHeight('relaxed'),
                  cm.lineClamp(3),
                )}
              >
                {snippetOf(article) ||
                  t('knowledgeBase.noBody', {}, { defaultValue: 'No content yet.' })}
              </p>
              <ConfidenceMeter
                value={article.embedding_status === 'ready' ? 0.9 : 0.5}
                label={t('knowledgeBase.confidenceLabel', {}, { defaultValue: 'Indexing' })}
              />
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between' }),
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.fontWeight('semibold'),
                    cm.cornerRadius('full'),
                    cm.sp('px', 2),
                    cm.sp('py', 0.5),
                    article.status === 'published'
                      ? cm.cn(
                          cm.bgColor({ var: '--color-status-resolved-accent' }, 10),
                          cm.textColor({ var: '--color-status-resolved-accent' }),
                        )
                      : cm.cn(cm.bgColor('surface-container'), cm.textColor('on-surface-variant')),
                  )}
                >
                  {article.status}
                </span>
                <span className={cm.cn(cm.flex({ align: 'center', gap: 1 }))}>
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
                    arrow_outward
                  </span>
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </RapportLayout>
  )
}

export default KnowledgeBase
export { KnowledgeBase, KnowledgeBase as KnowledgeBasePage }
