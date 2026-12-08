import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { unwrapList } from '../lib/unwrap.js'

interface Article {
  id: string
  slug: string
  title: string
  category: string
  is_premium: boolean
  published_at: string
  hero_image_key?: string | null
}

const CATEGORY_PALETTE: Record<string, { bg: string; fg: string; icon: string; label: string }> = {
  'sleep-hygiene': {
    bg: 'var(--color-badge-indigo-bg)',
    fg: 'var(--color-badge-indigo-fg)',
    icon: 'self_improvement',
    label: 'Wind-down',
  },
  lifestyle: {
    bg: 'var(--color-badge-violet-bg)',
    fg: 'var(--color-badge-violet-fg)',
    icon: 'schedule',
    label: 'Rhythm',
  },
  recovery: {
    bg: 'var(--color-badge-green-bg)',
    fg: 'var(--color-badge-green-fg)',
    icon: 'monitor_heart',
    label: 'Recovery',
  },
  mind: {
    bg: 'var(--color-badge-amber-bg)',
    fg: 'var(--color-badge-amber-fg)',
    icon: 'spa',
    label: 'Mind',
  },
  default: {
    bg: 'var(--color-badge-indigo-bg)',
    fg: 'var(--color-badge-indigo-fg)',
    icon: 'auto_stories',
    label: 'Article',
  },
}

function paletteFor(category: string) {
  return CATEGORY_PALETTE[category] ?? CATEGORY_PALETTE['default']!
}

export function Coaching() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [articles, setArticles] = useState<Article[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    http
      .get('/api/coaching')
      .then((res) => {
        if (cancelled) return
        setArticles(unwrapList<Article>(res))
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http])

  const featured = articles.find((a) => a.slug.includes('wind-down')) ?? articles[0]

  return (
    <div className={cm.cn(cm.sp('p', 8), cm.spaceBetween(8, 'vertical'))}>
      <header>
        <p
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('coaching.eyebrow', {}, { defaultValue: 'Coaching' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.when({ from: 'md' }).textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.sp('mt', 1),
          )}
        >
          {t('coaching.heading', {}, { defaultValue: 'Programs personalised to your nights' })}
        </h1>
        <p
          className={cm.cn(
            cm.textSize('lg'),
            cm.sp('mt', 3),
            cm.textColor('on-surface-variant'),
            cm.maxW('2xl'),
          )}
        >
          {t(
            'coaching.subheading',
            { appName: APP_NAME },
            {
              defaultValue:
                'Each program adapts to your chronotype, the stages {{appName}} is seeing, and the goals you set.',
            },
          )}
        </p>
      </header>

      {featured && (
        <section
          className={cm.cn(
            cm.sp('p', 8),
            cm.cornerRadius({ rem: 2 }),
            cm.textColor('white'),
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
          style={{
            background:
              'linear-gradient(135deg, var(--color-hero-gradient-start) 0%, #6c5ce7 50%, #a78bfa 100%)',
          }}
          data-testid="coaching-featured"
        >
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('right', -12),
              cm.offset('top', -16),
              cm.w(56),
              cm.h(56),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 15),
              cm.blur('3xl'),
            )}
          />
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('left', -16),
              cm.offset('bottom', -16),
              cm.w(64),
              cm.h(64),
              cm.cornerRadius('full'),
              cm.blur('3xl'),
            )}
            style={{ background: 'rgba(255, 255, 255, 0.15)' }}
          />
          <p
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('white', 75),
              cm.position('relative'),
              cm.zIndex(10),
            )}
          >
            {t('coaching.activeBanner.eyebrow', {}, { defaultValue: 'Featured article' })}
          </p>
          <h2
            className={cm.cn(
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.position('relative'),
              cm.zIndex(10),
              cm.sp('mt', 1),
            )}
          >
            {featured.title}
          </h2>
          <Link
            to={`/coaching/${featured.id}`}
            className={cm.cn(
              cm.sp('mt', 6),
              cm.sp('px', 5),
              cm.sp('py', 2),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.cornerRadius('full'),
              cm.bgColor('surface'),
              cm.shadow('md'),
              cm.when({ on: 'hover' }).shadow('lg'),
              cm.transition('shadow'),
              cm.position('relative'),
              cm.zIndex(10),
            )}
            style={{ color: 'var(--color-primary)' }}
          >
            {t('coaching.activeBanner.continue', {}, { defaultValue: 'Read article' })}
            <span className={cm.cn('material-symbols-outlined')}>arrow_forward</span>
          </Link>
        </section>
      )}

      {!loading && articles.length === 0 ? (
        <section
          className={cm.cn(
            cm.sp('p', 8),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.textAlign('center'),
          )}
          data-testid="coaching-empty"
        >
          <h2
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('coaching.empty.title', {}, { defaultValue: 'No coaching articles yet' })}
          </h2>
          <p className={cm.cn(cm.textSize('sm'), cm.textMuted, cm.sp('mt', 2))}>
            {t(
              'coaching.empty.body',
              {},
              { defaultValue: 'New programs will appear here as they are added.' },
            )}
          </p>
        </section>
      ) : (
        <section
          className={cm.cn(
            cm.grid({ gap: 'lg' }),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(2),
          )}
          data-testid="coaching-list"
        >
          {articles.map((p) => {
            const palette = paletteFor(p.category)
            return (
              <Link
                key={p.id}
                to={`/coaching/${p.id}`}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.display('block'),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).shadow('md'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.transition('all'),
                  'group',
                  cm.accentCard({ tone: 'custom' }),
                )}
                style={{ ['--mol-accent' as string]: palette.fg }}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('mb', 3),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.h(12),
                      cm.w(12),
                      cm.cornerRadius('xl'),
                      cm.flexShrink(0),
                    )}
                    style={{ backgroundColor: palette.bg, color: palette.fg }}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}
                      aria-hidden="true"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      {palette.icon}
                    </span>
                  </span>
                  <span
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.fontWeight('bold'),
                      cm.textSize({ px: 10 }),
                      cm.sp('py', 1),
                      cm.cornerRadius('full'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                    style={{ backgroundColor: palette.bg, color: palette.fg }}
                  >
                    {t(`coaching.category.${p.category}`, {}, { defaultValue: palette.label })}
                  </span>
                </div>
                <h3
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.fontWeight('bold'),
                    cm.when({ group: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {p.title}
                </h3>
                {p.is_premium && (
                  <p
                    className={cm.cn(cm.textSize('xs'), cm.fontWeight('bold'), cm.sp('mt', 2))}
                    style={{ color: palette.fg }}
                  >
                    {t('coaching.premiumBadge', {}, { defaultValue: 'Premium' })}
                  </p>
                )}
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('mt', 4),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {new Date(p.published_at).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </span>
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.fontWeight('bold'),
                      cm.textSize('xs'),
                      cm.textPrimary,
                    )}
                  >
                    {t('coaching.read', {}, { defaultValue: 'Read' })}
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
                      arrow_forward
                    </span>
                  </span>
                </div>
              </Link>
            )
          })}
        </section>
      )}
    </div>
  )
}
