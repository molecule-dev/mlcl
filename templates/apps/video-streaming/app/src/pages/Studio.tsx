import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { ACCENT_COLOR, BRAND_COLOR } from '../branding.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface StudioStats {
  total_views: number
  watch_time_hours: number
  subscribers: number
  subscribers_delta_7d: number
  revenue_cents: number
  revenue_delta_pct: number
  ctr_pct: number
}

interface StudioVideo {
  id: string
  title: string
  status: 'published' | 'draft' | 'scheduled' | 'processing'
  views: number
  likes: number
  comments: number
  published_at: string
  cover_index: number
  duration_seconds: number
}

const SAMPLE_STATS: StudioStats = {
  total_views: 38_400_000,
  watch_time_hours: 124_700,
  subscribers: 482_000,
  subscribers_delta_7d: 4_120,
  revenue_cents: 1_842_300,
  revenue_delta_pct: 12.4,
  ctr_pct: 8.2,
}

const SAMPLE_VIDEOS: StudioVideo[] = [
  {
    id: 'sv-1',
    title: 'How a film label fell in love with reels again',
    status: 'published',
    views: 482_000,
    likes: 18_400,
    comments: 1_120,
    published_at: new Date(Date.now() - 4 * 86400000).toISOString(),
    cover_index: 0,
    duration_seconds: 1458,
  },
  {
    id: 'sv-2',
    title: 'Inside an indie 4K transfer studio',
    status: 'published',
    views: 180_000,
    likes: 9_400,
    comments: 412,
    published_at: new Date(Date.now() - 12 * 86400000).toISOString(),
    cover_index: 2,
    duration_seconds: 740,
  },
  {
    id: 'sv-3',
    title: 'A walking tour of our Brooklyn studio',
    status: 'scheduled',
    views: 0,
    likes: 0,
    comments: 0,
    published_at: new Date(Date.now() + 2 * 86400000).toISOString(),
    cover_index: 1,
    duration_seconds: 482,
  },
  {
    id: 'sv-4',
    title: 'Untitled draft — synth pedal review',
    status: 'draft',
    views: 0,
    likes: 0,
    comments: 0,
    published_at: new Date().toISOString(),
    cover_index: 3,
    duration_seconds: 0,
  },
  {
    id: 'sv-5',
    title: 'Restoring a 16mm print frame by frame',
    status: 'processing',
    views: 0,
    likes: 0,
    comments: 0,
    published_at: new Date().toISOString(),
    cover_index: 4,
    duration_seconds: 2_640,
  },
]

const COVER_GRADIENTS = [
  'linear-gradient(135deg, #7c3aed 0%, #6d28d9 50%, #4c1d95 100%)',
  'linear-gradient(135deg, #f43f5e 0%, #db2777 50%, #9d174d 100%)',
  'linear-gradient(135deg, #06b6d4 0%, #0891b2 50%, #155e75 100%)',
  'linear-gradient(135deg, #f59e0b 0%, #ea580c 50%, #c2410c 100%)',
  'linear-gradient(135deg, #10b981 0%, #059669 50%, #047857 100%)',
]

const STATUS_LABEL: Record<StudioVideo['status'], string> = {
  published: 'Published',
  draft: 'Draft',
  scheduled: 'Scheduled',
  processing: 'Processing',
}

const STATUS_TINT: Record<StudioVideo['status'], string> = {
  get published() {
    return getClassMap().cn(
      getClassMap().bgColor('emerald-500', 20),
      getClassMap().textColor('success'),
    )
  },
  get draft() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
  get scheduled() {
    return getClassMap().cn(
      getClassMap().bgColor('amber-500', 20),
      getClassMap().textColor('warning'),
    )
  },
  get processing() {
    return getClassMap().cn(
      getClassMap().bgColor('violet-500', 20),
      getClassMap().textColor('violet-700'),
    )
  },
}

function fmt(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`
  return String(n)
}

function fmtDuration(s: number): string {
  if (s === 0) return '—'
  const m = Math.floor(s / 60)
  const sec = Math.floor(s % 60)
  return `${m}:${sec.toString().padStart(2, '0')}`
}

function fmtCurrency(c: number): string {
  return `$${(c / 100).toLocaleString(undefined, { maximumFractionDigits: 0 })}`
}

export function Studio() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [stats, setStats] = useState<StudioStats>(SAMPLE_STATS)
  const [videos, setVideos] = useState<StudioVideo[]>(SAMPLE_VIDEOS)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      http.get('/api/studio/stats').catch(() => null),
      http.get('/api/studio/videos').catch(() => null),
    ]).then(([s, v]) => {
      if (cancelled) return
      if (s) {
        const apiS = unwrapSingle<StudioStats>(s)
        if (apiS) setStats(apiS)
      }
      if (v) {
        const apiV = unwrapList<StudioVideo>(v)
        if (apiV.length > 0) setVideos(apiV)
      }
    })
    return () => {
      cancelled = true
    }
  }, [http])

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('7xl'),
        cm.mxAuto,
        cm.spaceBetween(10, 'vertical'),
      )}
    >
      <header className={cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'md' })}>
        <div className={cm.cn(cm.spaceBetween(2, 'vertical'))}>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('studio.eyebrow', {}, { defaultValue: 'Creator studio' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.lineHeight({ ratio: 1.05 }),
            )}
          >
            {t('studio.heading', {}, { defaultValue: 'Channel analytics' })}
          </h1>
        </div>
        <Link
          to="/upload"
          className={cm.cn(
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.sp('px', 6),
            cm.h(12),
            cm.cornerRadius('full'),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('white'),
            cm.shadow(),
            cm.when({ on: 'hover' }).opacity(90),
            cm.transition('opacity'),
          )}
          style={{ background: `linear-gradient(135deg, ${BRAND_COLOR}, ${ACCENT_COLOR})` }}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
            add
          </span>
          {t('studio.uploadCta', {}, { defaultValue: 'Upload video' })}
        </Link>
      </header>

      <section
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.textColor('white'),
          cm.sp('p', 8),
          cm.when({ from: 'md' }).sp('p', 10),
          cm.shadow('2xl'),
        )}
        style={{ background: `linear-gradient(135deg, ${BRAND_COLOR} 0%, ${ACCENT_COLOR} 100%)` }}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -20),
            cm.offset('bottom', -20),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 15),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'lg' }).gridColumns(12),
            cm.gap(6),
            cm.alignItems('center'),
          )}
        >
          <div
            className={cm.cn(cm.when({ from: 'lg' }).columnSpan(7), cm.spaceBetween(3, 'vertical'))}
          >
            <span
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.cornerRadius('full'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.bgColor('surface', 20),
                cm.backdropBlur('md'),
                cm.display('inline-block'),
              )}
            >
              {t('studio.heroEyebrow', {}, { defaultValue: 'Last 28 days' })}
            </span>
            <p
              className={cm.cn(
                cm.textSize('6xl'),
                cm.when({ from: 'md' }).textSize('7xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tighter'),
                cm.tabularNumbers,
              )}
            >
              {fmt(stats.total_views)}
            </p>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.when({ from: 'md' }).textSize('base'),
                cm.textColor('white', 85),
              )}
            >
              {t(
                'studio.heroDescription',
                {},
                { defaultValue: 'Total views across all your published videos.' },
              )}
            </p>
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(3),
                cm.sp('mt', 2),
              )}
            >
              <span
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(1),
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.cornerRadius('full'),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.bgColor('surface', 20),
                  cm.backdropBlur('md'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                  aria-hidden="true"
                >
                  trending_up
                </span>
                {t(
                  'studio.heroDelta',
                  { pct: stats.revenue_delta_pct.toFixed(1) },
                  { defaultValue: '+{{pct}}% vs last 28 days' },
                )}
              </span>
            </div>
          </div>
          <div
            className={cm.cn(
              cm.when({ from: 'lg' }).columnSpan(5),
              cm.display('flex'),
              cm.justifyContent('center'),
              cm.when({ from: 'lg' }).justifyContent('end'),
            )}
          >
            <div
              className={cm.cn(
                cm.w(48),
                cm.h(48),
                cm.cornerRadius('2xl'),
                cm.shadow('2xl'),
                cm.shadowColor('black', 30),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
              )}
              style={{ background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(8px)' }}
              aria-hidden="true"
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize({ px: 120 }),
                  cm.textColor('white', 85),
                )}
              >
                analytics
              </span>
            </div>
          </div>
        </div>
      </section>

      <ul
        className={cm.cn(
          cm.grid({ gap: 'md' }),
          cm.gridColumns(2),
          cm.when({ from: 'md' }).gridColumns(4),
        )}
      >
        <li
          className={cm.cn(
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.sp('p', 5),
            cm.when({ on: 'hover' }).translateY(-0.5),
            cm.transition('transform'),
            cm.accentCard({ tone: 'primary' }),
          )}
        >
          <p className={cm.accentCardLabel({ tone: 'primary' })}>
            {t('studio.kpiWatch', {}, { defaultValue: 'Watch time' })}
          </p>
          <p
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.tabularNumbers,
              cm.sp('mt', 1),
            )}
          >
            {fmt(stats.watch_time_hours)}h
          </p>
        </li>
        <li
          className={cm.cn(
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.sp('p', 5),
            cm.when({ on: 'hover' }).translateY(-0.5),
            cm.transition('transform'),
            cm.accentCard({ tone: 'custom' }),
          )}
          style={{ ['--mol-accent' as string]: 'var(--color-rose-500)' }}
        >
          <p className={cm.accentCardLabel({ tone: 'custom' })}>
            {t('nav.subscribers', {}, { defaultValue: 'Subscribers' })}
          </p>
          <p
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.tabularNumbers,
              cm.sp('mt', 1),
            )}
          >
            {fmt(stats.subscribers)}
          </p>
          <p
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('bold'),
              cm.textColor('success'),
              cm.tabularNumbers,
              cm.sp('mt', 1),
            )}
          >
            {t(
              'studio.kpiSubscribersDelta',
              { count: fmt(stats.subscribers_delta_7d) },
              { defaultValue: '+{{count}} this week' },
            )}
          </p>
        </li>
        <li
          className={cm.cn(
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.sp('p', 5),
            cm.when({ on: 'hover' }).translateY(-0.5),
            cm.transition('transform'),
            cm.accentCard({ tone: 'custom' }),
          )}
          style={{ ['--mol-accent' as string]: 'var(--color-emerald-500)' }}
        >
          <p className={cm.accentCardLabel({ tone: 'custom' })}>
            {t('studio.kpiRevenue', {}, { defaultValue: 'Revenue (mo)' })}
          </p>
          <p
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.tabularNumbers,
              cm.sp('mt', 1),
            )}
          >
            {fmtCurrency(stats.revenue_cents)}
          </p>
          <p
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('bold'),
              cm.textColor('success'),
              cm.tabularNumbers,
              cm.sp('mt', 1),
            )}
          >
            {t(
              'studio.kpiRevenueDelta',
              { pct: stats.revenue_delta_pct.toFixed(1) },
              { defaultValue: '+{{pct}}% vs last month' },
            )}
          </p>
        </li>
        <li
          className={cm.cn(
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.sp('p', 5),
            cm.when({ on: 'hover' }).translateY(-0.5),
            cm.transition('transform'),
            cm.accentCard({ tone: 'custom' }),
          )}
          style={{ ['--mol-accent' as string]: 'var(--color-amber-500)' }}
        >
          <p className={cm.accentCardLabel({ tone: 'custom' })}>
            {t('studio.kpiCtr', {}, { defaultValue: 'CTR' })}
          </p>
          <p
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.tabularNumbers,
              cm.sp('mt', 1),
            )}
          >
            {stats.ctr_pct.toFixed(1)}%
          </p>
          <p
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.textColor('on-surface-variant'),
              cm.sp('mt', 1),
            )}
          >
            {t('studio.kpiCtrSub', {}, { defaultValue: 'Impression → click' })}
          </p>
        </li>
      </ul>

      <section className={cm.cn(cm.spaceBetween(4, 'vertical'))}>
        <div className={cm.flex({ align: 'baseline', justify: 'between' })}>
          <h2
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('studio.videosHeading', {}, { defaultValue: 'Your videos' })}
          </h2>
          <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {t(
              'studio.videosSub',
              { count: videos.length },
              { defaultValue: '{{count}} total · most recent first' },
            )}
          </span>
        </div>
        <div
          className={cm.cn(
            cm.overflow('hidden'),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
          )}
        >
          <div
            className={cm.cn(
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('flex'),
              cm.alignItems('center'),
              cm.gap(4),
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span className={cm.cn(cm.flexFactor(1))}>
              {t('studio.colVideo', {}, { defaultValue: 'Video' })}
            </span>
            <span className={cm.cn(cm.w(28))}>
              {t('nav.status', {}, { defaultValue: 'Status' })}
            </span>
            <span className={cm.cn(cm.w(24), cm.textAlign('right'))}>
              {t('studio.colViews', {}, { defaultValue: 'Views' })}
            </span>
            <span className={cm.cn(cm.w(24), cm.textAlign('right'))}>
              {t('studio.colLikes', {}, { defaultValue: 'Likes' })}
            </span>
            <span className={cm.cn(cm.w(32), cm.textAlign('right'))}>
              {t('studio.colComments', {}, { defaultValue: 'Comments' })}
            </span>
          </div>
          <ul className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 40))}>
            {videos.map((v) => {
              const grad = COVER_GRADIENTS[v.cover_index % COVER_GRADIENTS.length]
              return (
                <li
                  key={v.id}
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(4),
                    cm.sp('px', 5),
                    cm.sp('py', 4),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                    cm.transition('colors'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.position('relative'),
                      cm.w(32),
                      cm.aspectRatio('video'),
                      cm.cornerRadius('xl'),
                      cm.flexShrink(0),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.overflow('hidden'),
                    )}
                    style={{ background: grad }}
                    aria-hidden="true"
                  >
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize({ px: 28 }),
                        cm.textColor('white', 40),
                      )}
                    >
                      play_circle
                    </span>
                    {v.duration_seconds > 0 && (
                      <span
                        className={cm.cn(
                          cm.position('absolute'),
                          cm.offset('bottom', 1),
                          cm.offset('right', 1),
                          cm.sp('px', 1.5),
                          cm.sp('py', 0.5),
                          cm.cornerRadius('default'),
                          cm.textSize({ px: 10 }),
                          cm.fontFamily('mono'),
                          cm.tabularNumbers,
                          cm.bgColor('foreground', 75),
                          cm.textColor('white'),
                        )}
                      >
                        {fmtDuration(v.duration_seconds)}
                      </span>
                    )}
                  </div>
                  <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
                    <h3
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.letterSpacing('tight'),
                        cm.lineClamp(1),
                      )}
                    >
                      {v.title}
                    </h3>
                    <p
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor('on-surface-variant'),
                        cm.tabularNumbers,
                        cm.sp('mt', 0.5),
                      )}
                    >
                      {v.status === 'scheduled'
                        ? t(
                            'studio.scheduledFor',
                            { date: new Date(v.published_at).toLocaleDateString() },
                            { defaultValue: 'Scheduled · {{date}}' },
                          )
                        : new Date(v.published_at).toLocaleDateString()}
                    </p>
                  </div>
                  <span
                    className={cm.cn(
                      cm.w(28),
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.cornerRadius('full'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textAlign('center'),
                      STATUS_TINT[v.status],
                    )}
                  >
                    {t(`studio.status.${v.status}`, {}, { defaultValue: STATUS_LABEL[v.status] })}
                  </span>
                  <span
                    className={cm.cn(
                      cm.w(24),
                      cm.textAlign('right'),
                      cm.textSize('sm'),
                      cm.fontWeight('bold'),
                      cm.tabularNumbers,
                    )}
                  >
                    {fmt(v.views)}
                  </span>
                  <span
                    className={cm.cn(
                      cm.w(24),
                      cm.textAlign('right'),
                      cm.textSize('sm'),
                      cm.tabularNumbers,
                    )}
                  >
                    {fmt(v.likes)}
                  </span>
                  <span
                    className={cm.cn(
                      cm.w(32),
                      cm.textAlign('right'),
                      cm.textSize('sm'),
                      cm.tabularNumbers,
                    )}
                  >
                    {fmt(v.comments)}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      </section>
    </div>
  )
}
