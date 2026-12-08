import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapSingle } from '../lib/unwrap.js'

interface Article {
  id: string
  slug: string
  title: string
  body_markdown: string
  category: string
  is_premium: boolean
  hero_image_key?: string | null
  published_at: string
  locked?: boolean
}

function renderMarkdown(
  md: string,
): { type: 'h1' | 'h2' | 'h3' | 'p' | 'ul' | 'li' | 'blank'; text: string }[] {
  const lines = md.split(/\r?\n/)
  return lines.map((raw) => {
    const line = raw.trimEnd()
    if (line.startsWith('### ')) return { type: 'h3', text: line.slice(4) }
    if (line.startsWith('## ')) return { type: 'h2', text: line.slice(3) }
    if (line.startsWith('# ')) return { type: 'h1', text: line.slice(2) }
    if (line.startsWith('- ') || line.startsWith('* ')) return { type: 'li', text: line.slice(2) }
    if (line.length === 0) return { type: 'blank', text: '' }
    return { type: 'p', text: line }
  })
}

/** Editorial community feedback shown beside each coaching article. */
const MEMBER_VOICES = [
  {
    key: 'alex',
    initials: 'AJ',
    stars: 5,
    helpful: 124,
  },
  {
    key: 'sarah',
    initials: 'SM',
    stars: 4,
    helpful: 0,
  },
] as const

export function CoachingDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams()
  const [article, setArticle] = useState<Article | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [locked, setLocked] = useState(false)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    http
      .get(`/api/coaching/${id}`)
      .then((res) => {
        if (cancelled) return
        const a = unwrapSingle<Article>(res)
        if (!a) {
          setNotFound(true)
          return
        }
        if (a.locked) {
          setLocked(true)
          setArticle(a)
          return
        }
        setArticle(a)
      })
      .catch(() => {
        if (!cancelled) setNotFound(true)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, id])

  return (
    <div className={cm.cn(cm.sp('p', 8), cm.spaceBetween(8, 'vertical'))}>
      <header>
        <Link
          to="/coaching"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.textPrimary,
            cm.sp('mb', 2),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>arrow_back</span>
          {t('coachingDetail.backLink', {}, { defaultValue: 'All articles' })}
        </Link>
        <p
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {article?.category ?? t('coachingDetail.eyebrow', {}, { defaultValue: 'Article' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.when({ from: 'md' }).textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.sp('mt', 1),
          )}
          data-testid="coaching-detail-title"
        >
          {loading
            ? t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })
            : (article?.title ??
              t('coachingDetail.unavailable', {}, { defaultValue: 'Article unavailable' }))}
        </h1>
      </header>

      {notFound && (
        <p
          className={cm.cn(cm.textSize('sm'), cm.textMuted)}
          data-testid="coaching-detail-not-found"
        >
          {t('coachingDetail.notFound', {}, { defaultValue: 'We could not find this article.' })}
        </p>
      )}

      {locked && (
        <section
          className={cm.cn(
            cm.sp('p', 8),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.textAlign('center'),
            cm.spaceBetween(3, 'vertical'),
          )}
          data-testid="coaching-detail-locked"
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))} aria-hidden="true">
            lock
          </span>
          <h2
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('coachingDetail.locked.title', {}, { defaultValue: 'This article is premium' })}
          </h2>
          <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
            {t(
              'coachingDetail.locked.body',
              {},
              { defaultValue: 'Upgrade your plan to read this and other premium articles.' },
            )}
          </p>
          <Link
            to="/settings"
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 2),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.cornerRadius('full'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.shadow('md'),
              cm.when({ on: 'hover' }).shadow('lg'),
              cm.transition('shadow'),
            )}
          >
            {t('coachingDetail.locked.cta', {}, { defaultValue: 'Upgrade plan' })}
            <span className={cm.cn('material-symbols-outlined')}>arrow_forward</span>
          </Link>
        </section>
      )}

      {!loading && !notFound && !locked && article && (
        <article
          className={cm.cn(
            cm.sp('p', 8),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
            cm.spaceBetween(3, 'vertical'),
            cm.maxW('3xl'),
          )}
          data-testid="coaching-detail-body"
        >
          {renderMarkdown(article.body_markdown).map((block, idx) => {
            if (block.type === 'blank') return null
            if (block.type === 'h1') {
              return (
                <h1
                  key={idx}
                  className={cm.cn(
                    cm.textSize('3xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {block.text}
                </h1>
              )
            }
            if (block.type === 'h2') {
              return (
                <h2
                  key={idx}
                  className={cm.cn(
                    cm.textSize('2xl'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {block.text}
                </h2>
              )
            }
            if (block.type === 'h3') {
              return (
                <h3
                  key={idx}
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {block.text}
                </h3>
              )
            }
            if (block.type === 'li') {
              return (
                <li
                  key={idx}
                  className={cm.cn(cm.textSize('base'), cm.listStyle('disc'), cm.sp('ml', 6))}
                >
                  {block.text}
                </li>
              )
            }
            return (
              <p
                key={idx}
                className={cm.cn(
                  cm.textSize('base'),
                  cm.textColor('on-surface-variant'),
                  cm.lineHeight('relaxed'),
                )}
              >
                {block.text}
              </p>
            )
          })}
        </article>
      )}

      {!loading && !notFound && !locked && article && (
        <section
          className={cm.cn(
            cm.sp('p', 8),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
            cm.spaceBetween(5, 'vertical'),
            cm.maxW('3xl'),
          )}
          data-testid="coaching-detail-community"
          aria-labelledby="coaching-community-heading"
        >
          <h2
            id="coaching-community-heading"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.textSize('base'),
              cm.fontWeight('bold'),
            )}
          >
            <span
              aria-hidden="true"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.h(7),
                cm.w(7),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.cornerRadius('full'),
                cm.bgColor('primary', 10),
                cm.textColor('primary'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}>forum</span>
            </span>
            {t('coachingDetail.community.heading', {}, { defaultValue: 'Members are saying' })}
          </h2>
          {MEMBER_VOICES.map((voice, idx) => (
            <figure
              key={voice.key}
              className={cm.cn(
                cm.sp('pb', 4),
                cm.spaceBetween(2, 'vertical'),
                idx < MEMBER_VOICES.length - 1 &&
                  cm.cn(
                    cm.borderWidth(undefined, 'bottom'),
                    cm.borderColor('outline-variant', undefined, 40),
                  ),
              )}
              data-testid={`coaching-community-voice-${voice.key}`}
            >
              <figcaption className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
                <span className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                  <span
                    aria-hidden="true"
                    className={cm.cn(
                      cm.display('inline-flex'),
                      cm.h(6),
                      cm.w(6),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.cornerRadius('full'),
                      cm.gradientDirection('br'),
                      cm.gradientFrom('primary'),
                      'to-accent',
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('bold'),
                      cm.textColor('on-primary'),
                    )}
                  >
                    {voice.initials}
                  </span>
                  <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}>
                    {t(
                      `coachingDetail.community.${voice.key}.name`,
                      {},
                      {
                        defaultValue: voice.key === 'alex' ? 'Alex J.' : 'Sarah M.',
                      },
                    )}
                  </span>
                </span>
                <span
                  className={cm.cn(cm.flex({ gap: 'xs' }), 'text-accent')}
                  role="img"
                  aria-label={t(
                    'coachingDetail.community.ratingAria',
                    { stars: voice.stars },
                    { defaultValue: 'Rated {{stars}} out of 5 stars' },
                  )}
                >
                  {[1, 2, 3, 4, 5].map((star) => (
                    <span
                      key={star}
                      aria-hidden="true"
                      className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))}
                      style={{ fontVariationSettings: `'FILL' ${star <= voice.stars ? 1 : 0}` }}
                    >
                      star
                    </span>
                  ))}
                </span>
              </figcaption>
              <blockquote
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.italic,
                  cm.lineHeight('relaxed'),
                )}
              >
                {t(
                  `coachingDetail.community.${voice.key}.quote`,
                  {},
                  {
                    defaultValue:
                      voice.key === 'alex'
                        ? '“This protocol changed my nights. The light-dimming rule alone added 45 minutes to my deep sleep.”'
                        : '“Simple but effective. I struggled with consistency before this plan.”',
                  },
                )}
              </blockquote>
              {voice.helpful > 0 && (
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.textSize('sm'),
                    cm.textMuted,
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                  >
                    thumb_up
                  </span>
                  {t(
                    'coachingDetail.community.helpful',
                    { count: voice.helpful },
                    { defaultValue: '{{count}} found this helpful' },
                  )}
                </span>
              )}
            </figure>
          ))}
        </section>
      )}
    </div>
  )
}
