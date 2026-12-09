import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { CairnArticleRow } from '../components/CairnArticleRow.js'
import type { CairnArticleStatus } from '../components/CairnArticleStatusPill.js'
import { CairnKpiCard } from '../components/CairnKpiCard.js'
import { extractExcerpt } from '../lib/markdown.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface MeProps {
  id: string
  name: string | null
  email: string
}

interface MeResponse {
  props: MeProps
}

interface ApiSpace {
  id: string
  key: string
  name: string
  color: string | null
}

interface ApiArticle {
  id: string
  space_id: string
  author_user_id: string
  title: string
  body_md?: string
  status: CairnArticleStatus
  updated_at: string
}

interface ApiBookmark {
  id: string
  resourceType: string
  resourceId: string
}

const SPACE_COLORS = ['#0f766e', '#d97706', '#7c3aed', '#b91c1c', '#16a34a', '#0d9488']

function deriveInitials(name: string | null | undefined, email: string): string {
  const source = (name?.trim() || email.split('@')[0] || '').replace(/[^a-zA-Z\s.]/g, ' ')
  const parts = source.split(/\s+|\./).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function Profile() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [me, setMe] = useState<MeProps | null>(null)
  const [spaces, setSpaces] = useState<ApiSpace[]>([])
  const [articles, setArticles] = useState<ApiArticle[]>([])
  const [bookmarkCount, setBookmarkCount] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.all([
      http.get('/users/me').catch(() => null),
      http.get('/spaces').catch(() => null),
      http.get('/articles').catch(() => null),
      http.get('/bookmarks').catch(() => null),
    ])
      .then(([meRes, spacesRes, articlesRes, bookmarksRes]) => {
        if (cancelled) return
        const u = unwrapSingle<MeResponse>(meRes)
        if (u?.props) setMe(u.props)
        setSpaces(unwrapList<ApiSpace>(spacesRes))
        setArticles(unwrapList<ApiArticle>(articlesRes))
        setBookmarkCount(unwrapList<ApiBookmark>(bookmarksRes).length)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http])

  const userName = me?.name?.trim() || me?.email?.split('@')[0] || ''
  const userEmail = me?.email ?? ''
  const initials = deriveInitials(me?.name, userEmail)

  const myArticles = me ? articles.filter((a) => a.author_user_id === me.id) : []
  const publishedCount = myArticles.filter((a) => a.status === 'published').length
  const draftsCount = myArticles.filter((a) => a.status === 'draft').length
  const recent = [...myArticles]
    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
    .slice(0, 5)
  const spaceById = new Map(spaces.map((s) => [s.id, s]))

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.sp('mx', 'auto'),
        cm.w('full'),
        cm.maxW('3xl'),
        cm.spaceBetween(8, 'vertical'),
      )}
    >
      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.ring(1),
          cm.ringColor('outline-variant'),
        )}
      >
        <div className={cm.flex({ align: 'start', gap: 'md', wrap: 'wrap' })}>
          <span
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.h(24),
              cm.w(24),
              cm.flexShrink(0),
              cm.cornerRadius('full'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('secondary'),
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.textColor('white'),
              cm.shadow('lg'),
            )}
            aria-hidden="true"
          >
            {initials}
          </span>
          <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('extrabold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('secondary'),
              )}
            >
              {t('profile.eyebrow', {}, { defaultValue: 'Authoring profile' })}
            </p>
            <h1
              className={cm.cn(
                cm.sp('mt', 1),
                cm.textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {loading
                ? '\u2026'
                : userName || t('profile.unknown', {}, { defaultValue: 'Workspace member' })}
            </h1>
            {userEmail ? (
              <p
                className={cm.cn(
                  cm.sp('mt', 1),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {userEmail}
              </p>
            ) : null}
          </div>
          <Link
            to="/settings"
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.fontWeight('extrabold'),
              cm.textSize('sm'),
              cm.cornerRadius('full'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('secondary'),
              cm.textColor('white'),
              cm.shadow('md'),
              cm.transition('transform'),
              cm.when({ on: 'hover' }).translateY(-0.5),
            )}
          >
            {t('nav.editProfile', {}, { defaultValue: 'Edit profile' })}
          </Link>
        </div>
      </section>

      <section
        className={cm.cn(cm.grid({ cols: 2, gap: 'md' }), cm.when({ from: 'sm' }).gridColumns(4))}
      >
        <CairnKpiCard
          label={t('profile.stats.published', {}, { defaultValue: 'Articles published' })}
          value={publishedCount}
          tone="primary"
          hint={t(
            'profile.stats.publishedHint',
            {},
            { defaultValue: 'Across all spaces you author' },
          )}
        />
        <CairnKpiCard
          label={t('profile.stats.drafts', {}, { defaultValue: 'Drafts in flight' })}
          value={draftsCount}
          tone="warning"
          hint={t('profile.stats.draftsHint', {}, { defaultValue: 'Open for the next pass' })}
        />
        <CairnKpiCard
          label={t('profile.stats.bookmarks', {}, { defaultValue: 'Articles bookmarked' })}
          value={bookmarkCount}
          tone="info"
          hint={t('profile.stats.bookmarksHint', {}, { defaultValue: 'Saved for later' })}
        />
        <CairnKpiCard
          label={t('profile.stats.spaces', {}, { defaultValue: 'Spaces you maintain' })}
          value={spaces.length}
          tone="success"
          hint={t('profile.stats.spacesHint', {}, { defaultValue: 'Owned or co-maintained' })}
        />
      </section>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.ring(1),
          cm.ringColor('outline-variant'),
        )}
      >
        <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('extrabold'))}>
          {t('profile.spaces', {}, { defaultValue: 'Spaces I maintain' })}
        </h2>
        {!loading && spaces.length === 0 ? (
          <p
            className={cm.cn(cm.sp('mt', 4), cm.textSize('sm'), cm.textColor('on-surface-variant'))}
          >
            {t(
              'profile.spacesEmpty',
              {},
              { defaultValue: 'You don\u2019t own any spaces yet. Create one to start writing.' },
            )}
          </p>
        ) : (
          <ul className={cm.cn(cm.sp('mt', 4), cm.spaceBetween(2, 'vertical'))}>
            {spaces.map((s, idx) => (
              <li key={s.id}>
                <Link
                  to={`/spaces/${s.key}`}
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'sm' }),
                    cm.sp('p', 3),
                    cm.cornerRadius('xl'),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                  )}
                >
                  <span
                    className={cm.cn(cm.h(3), cm.w(3), cm.flexShrink(0), cm.cornerRadius('full'))}
                    style={{ backgroundColor: s.color ?? SPACE_COLORS[idx % SPACE_COLORS.length] }}
                    aria-hidden="true"
                  />
                  <span
                    className={cm.cn(
                      cm.fontWeight('extrabold'),
                      cm.flexFactor(1),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {s.name}
                  </span>
                  <span
                    className={cm.cn(
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.cornerRadius('full'),
                      cm.sp('px', 2.5),
                      cm.sp('py', 0.5),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.bgColor('primary', 15),
                      cm.textColor('primary'),
                    )}
                  >
                    {t('profile.roleEditor', {}, { defaultValue: 'Editor' })}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('extrabold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t(
            'profile.recentHeading',
            { name: userName || 'you' },
            { defaultValue: 'Recent articles by {{name}}' },
          )}
        </h2>
        {recent.length === 0 ? (
          <p
            className={cm.cn(
              cm.sp('mt', 4),
              cm.sp('py', 8),
              cm.textAlign('center'),
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'profile.recentEmpty',
              {},
              {
                defaultValue:
                  'You haven\u2019t published or drafted anything yet. The first article is the hardest.',
              },
            )}
          </p>
        ) : (
          <div className={cm.cn(cm.sp('mt', 4), cm.spaceBetween(3, 'vertical'))}>
            {recent.map((a) => (
              <CairnArticleRow
                key={a.id}
                id={a.id}
                title={a.title}
                excerpt={extractExcerpt(a.body_md ?? '')}
                spaceName={spaceById.get(a.space_id)?.name ?? ''}
                authorName={userName}
                authorInitials={initials}
                status={a.status}
                updatedAt={a.updated_at}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

export default Profile
