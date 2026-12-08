import { useEffect, useMemo, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { VersalDocumentCard } from '../components/VersalDocumentCard.js'
import {
  type DocumentRow,
  type FolderRow,
  makeExcerpt,
  relativeLabel,
  tagsOf,
} from '../lib/types.js'

interface DailyBar {
  day: string
  words: number
}

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/**
 * Stats — derives every figure from the live document list.
 *
 * No mock data: every KPI ("today", "streak", "last 7 days") is computed
 * from `/api/documents`. The bar chart bucketises updated_at into the
 * trailing 7 days; the highlighted documents are the most-recently
 * touched rows.
 */
export function Stats() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [docs, setDocs] = useState<DocumentRow[]>([])
  const [folders, setFolders] = useState<FolderRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.all([http.get<DocumentRow[]>('/documents'), http.get<FolderRow[]>('/folders')])
      .then(([docsRes, foldersRes]) => {
        if (cancelled) return
        setDocs(Array.isArray(docsRes.data) ? docsRes.data : [])
        setFolders(Array.isArray(foldersRes.data) ? foldersRes.data : [])
        setError(null)
      })
      .catch(() => {
        if (cancelled) return
        setError(t('stats.loadFailed', {}, { defaultValue: 'Could not load stats.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const today = useMemo(() => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    return d
  }, [])

  const totalWords = useMemo(() => docs.reduce((sum, d) => sum + (d.word_count ?? 0), 0), [docs])
  const wordsToday = useMemo(
    () =>
      docs
        .filter((d) => new Date(d.updated_at) >= today)
        .reduce((sum, d) => sum + (d.word_count ?? 0), 0),
    [docs, today],
  )
  const drafts = useMemo(() => docs.filter((d) => d.status === 'draft').length, [docs])
  const published = useMemo(() => docs.filter((d) => d.status === 'published').length, [docs])

  const dailyBars: ReadonlyArray<DailyBar> = useMemo(() => {
    const start = new Date(today)
    start.setDate(start.getDate() - 6)
    const buckets = new Map<string, number>()
    for (let i = 0; i < 7; i++) {
      const d = new Date(start)
      d.setDate(start.getDate() + i)
      buckets.set(d.toDateString(), 0)
    }
    for (const doc of docs) {
      const updated = new Date(doc.updated_at)
      const key = new Date(
        updated.getFullYear(),
        updated.getMonth(),
        updated.getDate(),
      ).toDateString()
      if (buckets.has(key)) {
        buckets.set(key, (buckets.get(key) ?? 0) + (doc.word_count ?? 0))
      }
    }
    return Array.from(buckets.entries()).map(([key, words]) => ({
      day: DAY_LABELS[new Date(key).getDay()] ?? '',
      words,
    }))
  }, [docs, today])

  const wordsLast7 = useMemo(() => dailyBars.reduce((sum, b) => sum + b.words, 0), [dailyBars])

  const recent = useMemo(
    () =>
      [...docs]
        .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
        .slice(0, 6),
    [docs],
  )

  const maxBar = Math.max(1, ...dailyBars.map((b) => b.words))

  if (loading) {
    return (
      <div
        className={cm.cn(
          cm.sp('p', 12),
          cm.textAlign('center'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {t('stats.loading', {}, { defaultValue: 'Crunching numbers…' })}
      </div>
    )
  }

  return (
    <div
      className={cm.cn(
        cm.sp('mx', 'auto'),
        cm.w('full'),
        cm.maxW({ px: 1080 }),
        cm.sp('px', 6),
        cm.sp('py', 12),
        cm.when({ from: 'lg' }).sp('px', 10),
        cm.when({ from: 'lg' }).sp('py', 16),
        cm.spaceBetween(12, 'vertical'),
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
          {t('stats.eyebrow', { appName: APP_NAME }, { defaultValue: '{{appName}} · Stats' })}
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
          {t('stats.title', {}, { defaultValue: 'How the writing has been going.' })}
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
            'stats.subtitle',
            {},
            {
              defaultValue:
                'Every figure on this page is derived from your real documents. No demo data.',
            },
          )}
        </p>
      </header>

      {error ? (
        <div
          role="alert"
          className={cm.cn(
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

      <section
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(2),
          cm.when({ from: 'lg' }).gridColumns(4),
          cm.gap(3),
        )}
      >
        {[
          {
            key: 'today',
            label: t('status.today', {}, { defaultValue: 'Today' }),
            value: wordsToday.toLocaleString(),
            sub: t('stats.kpi.todaySub', {}, { defaultValue: 'words written' }),
            icon: 'edit_note',
          },
          {
            key: 'last7',
            label: t('stats.kpi.last7', {}, { defaultValue: 'Last 7 days' }),
            value: wordsLast7.toLocaleString(),
            sub: t('stats.kpi.last7Sub', {}, { defaultValue: 'words across snapshots' }),
            icon: 'show_chart',
          },
          {
            key: 'total',
            label: t('stats.kpi.total', {}, { defaultValue: 'All time' }),
            value: totalWords.toLocaleString(),
            sub: t(
              'stats.kpi.totalSub',
              { count: docs.length },
              { defaultValue: '{{count}} documents' },
            ),
            icon: 'auto_stories',
          },
          {
            key: 'status',
            label: t('nav.status', {}, { defaultValue: 'Status' }),
            value: `${drafts} / ${published}`,
            sub: t('stats.kpi.statusSub', {}, { defaultValue: 'drafts vs published' }),
            icon: 'rule',
          },
        ].map((kpi) => (
          <div
            key={kpi.key}
            data-testid={`stats-kpi-${kpi.key}`}
            className={cm.cn(
              cm.sp('p', 5),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            <div
              className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 2))}
            >
              <span
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing({ em: 0.32 }),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {kpi.label}
              </span>
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize({ px: 18 }),
                  cm.textColor('primary'),
                )}
                aria-hidden="true"
              >
                {kpi.icon}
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
              {kpi.value}
            </p>
            <p
              className={cm.cn(
                cm.textSize({ px: 12 }),
                cm.textColor('on-surface-variant'),
                cm.sp('mt', 1),
              )}
            >
              {kpi.sub}
            </p>
          </div>
        ))}
      </section>

      <section
        data-testid="stats-bars"
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('3xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 4))}>
          <h2
            className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.textColor('on-surface'))}
          >
            {t('stats.weekHeading', {}, { defaultValue: 'Words per day, last 7 days' })}
          </h2>
          <span
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('bold'),
              cm.tabularNumbers,
              cm.textColor('on-surface-variant'),
            )}
          >
            {wordsLast7.toLocaleString()} total
          </span>
        </div>
        <div className={cm.cn(cm.display('flex'), cm.alignItems('end'), cm.gap(3), cm.h(40))}>
          {dailyBars.map((bar, idx) => {
            const heightPct = (bar.words / maxBar) * 100
            return (
              <div
                key={idx}
                className={cm.cn(
                  cm.flexFactor(1),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.alignItems('center'),
                  cm.justifyContent('end'),
                  cm.h('full'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('bold'),
                    cm.tabularNumbers,
                    cm.textColor('on-surface-variant'),
                    cm.sp('mb', 1),
                  )}
                >
                  {bar.words.toLocaleString()}
                </span>
                <div
                  className={cm.cn(
                    cm.w('full'),
                    cm.cornerRadius('md', 'top'),
                    cm.bgColor('primary', 70),
                  )}
                  style={{ height: `${Math.max(2, heightPct)}%` }}
                  aria-label={`${bar.day}: ${bar.words} words`}
                />
                <span
                  className={cm.cn(
                    cm.sp('mt', 2),
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {bar.day}
                </span>
              </div>
            )
          })}
        </div>
      </section>

      <section>
        <h2
          className={cm.cn(
            cm.textSize('2xl'),
            cm.when({ from: 'md' }).textSize('3xl'),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
            cm.sp('mb', 4),
          )}
          style={{
            fontFamily:
              'Charter, Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
          }}
        >
          {t('stats.recentHeading', {}, { defaultValue: 'Recent edits' })}
        </h2>
        {recent.length === 0 ? (
          <div
            className={cm.cn(
              cm.sp('p', 8),
              cm.cornerRadius('2xl'),
              cm.borderWidth(),
              cm.borderStyle('dashed'),
              cm.borderColor('outline-variant'),
              cm.textAlign('center'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'stats.recentEmpty',
              {},
              {
                defaultValue: 'Once you start writing, your most-recent documents will land here.',
              },
            )}
          </div>
        ) : (
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'lg' }).gridColumns(2),
              cm.gap(4),
            )}
          >
            {recent.map((d) => (
              <VersalDocumentCard
                key={d.id}
                density="compact"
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
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

export default Stats
