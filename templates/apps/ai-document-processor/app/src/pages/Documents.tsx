import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { DocumentCard, type ProcessingStatus } from '../components/DocumentCard.js'
import type { DocumentType } from '../components/DocumentTypeBadge.js'
import { unwrapList } from '../lib/unwrap.js'

interface DocumentSummary {
  id: string
  original_name: string
  document_type: DocumentType | null
  processing_status: ProcessingStatus
  classification_confidence: number | null
  page_count: number | null
  file_size: number | null
  created_at: string
}

const FILTERS: Array<{ key: 'all' | DocumentType; defaultLabel: string; icon?: string }> = [
  { key: 'all', defaultLabel: 'All', icon: 'all_inbox' },
  { key: 'invoice', defaultLabel: 'Invoices', icon: 'receipt_long' },
  { key: 'receipt', defaultLabel: 'Receipts', icon: 'receipt' },
  { key: 'contract', defaultLabel: 'Contracts', icon: 'gavel' },
  { key: 'form', defaultLabel: 'Forms', icon: 'assignment' },
  { key: 'report', defaultLabel: 'Reports', icon: 'analytics' },
  { key: 'identification', defaultLabel: 'IDs', icon: 'badge' },
  { key: 'other', defaultLabel: 'Other', icon: 'description' },
]

export function Documents() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [items, setItems] = useState<DocumentSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeFilter, setActiveFilter] = useState<'all' | DocumentType>('all')
  const [search, setSearch] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    http
      .get('/api/documents')
      .then((res) => {
        if (cancelled) return
        setItems(unwrapList<DocumentSummary>(res))
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : t('documents.loadError', {}, { defaultValue: 'Failed to load documents.' }),
          )
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t, reloadKey])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return items.filter((d) => {
      if (activeFilter !== 'all' && d.document_type !== activeFilter) return false
      if (q && !d.original_name.toLowerCase().includes(q)) return false
      return true
    })
  }, [items, activeFilter, search])

  return (
    <div
      data-mol-id="documents-page"
      className={cm.cn(
        cm.sp('px', 4),
        cm.when({ from: 'sm' }).sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('7xl'),
        cm.mxAuto,
        cm.stack(8),
      )}
    >
      <header className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
            cm.fontWeight('bold'),
          )}
          style={{ fontSize: 10 }}
        >
          {t('nav.library', {}, { defaultValue: 'Library' })}
        </p>
        <div
          className={cm.flex({ align: 'baseline', justify: 'between', wrap: 'wrap', gap: 'md' })}
        >
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('documents.heading', {}, { defaultValue: 'All documents' })}
          </h1>
          <Link
            data-mol-id="documents-upload-cta"
            to="/upload"
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.cornerRadius('full'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).opacity(90),
              cm.transition('opacity'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
            )}
          >
            <span
              className={cm.cn('material-symbols-outlined')}
              style={{ fontSize: 18 }}
              aria-hidden="true"
            >
              add
            </span>
            {t('documents.uploadCta', {}, { defaultValue: 'Upload documents' })}
          </Link>
        </div>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'documents.subheading',
            { count: items.length },
            { defaultValue: '{{count}} documents in your library, sorted newest first.' },
          )}
        </p>
      </header>

      <section
        className={cm.cn(cm.flex({ wrap: 'wrap', gap: 'sm', align: 'center', justify: 'between' }))}
      >
        <div className={cm.cn(cm.flex({ wrap: 'wrap', gap: 'xs' }))}>
          {FILTERS.map((f) => {
            const active = activeFilter === f.key
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setActiveFilter(f.key)}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('full'),
                  cm.transition('colors'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(1),
                  active
                    ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'), cm.shadow('sm'))
                    : cm.cn(
                        cm.bgColor('surface-container-low'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('surface-container'),
                      ),
                )}
                style={{ fontSize: 10 }}
              >
                {f.icon ? (
                  <span
                    className={cm.cn('material-symbols-outlined')}
                    style={{ fontSize: 14 }}
                    aria-hidden="true"
                  >
                    {f.icon}
                  </span>
                ) : null}
                {t(`documents.filter.${f.key}`, {}, { defaultValue: f.defaultLabel })}
              </button>
            )
          })}
        </div>
        <label className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.position('relative'))}>
          <span className={cm.cn(cm.srOnly)}>
            {t('documents.searchLabel', {}, { defaultValue: 'Search documents' })}
          </span>
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.position('absolute'),
              cm.offset('left', 3),
              cm.textColor('on-surface-variant'),
            )}
            style={{ fontSize: 18 }}
            aria-hidden="true"
          >
            search
          </span>
          <input
            data-mol-id="documents-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(
              'documents.searchPlaceholder',
              {},
              { defaultValue: 'Search documents…' },
            )}
            className={cm.cn(
              cm.sp('pl', 10),
              cm.sp('pr', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.bgColor('surface-container-low'),
              cm.w(64),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).borderColor('primary'),
            )}
          />
        </label>
      </section>

      {error ? (
        <div
          role="alert"
          className={cm.cn(
            cm.sp('p', 4),
            cm.flex({ align: 'center', justify: 'between', gap: 'sm', wrap: 'wrap' }),
            cm.cornerRadius('lg'),
            cm.bgColor('error', 10),
            cm.borderWidth(),
            cm.borderColor('error', undefined, 30),
          )}
        >
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>{error}</p>
          <button
            type="button"
            data-mol-id="documents-retry"
            onClick={() => setReloadKey((k) => k + 1)}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('error', undefined, 40),
              cm.textColor('error'),
              cm.when({ on: 'hover' }).bgColor('error', 10),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
            style={{ fontSize: 10 }}
          >
            {t('common.retry', {}, { defaultValue: 'Retry' })}
          </button>
        </div>
      ) : null}

      {loading && !loading && items.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('documents.loading', {}, { defaultValue: 'Loading library…' })}
        </p>
      ) : filtered.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('documents.empty', {}, { defaultValue: 'No documents match the current filters.' })}
        </p>
      ) : (
        <section
          className={cm.cn(
            cm.grid({ gap: 'lg' }),
            cm.gridColumns(1),
            cm.when({ from: 'sm' }).gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(3),
            cm.when({ from: 'xl' }).gridColumns(4),
          )}
        >
          {filtered.map((d) => (
            <DocumentCard
              key={d.id}
              id={d.id}
              filename={d.original_name}
              type={d.document_type}
              status={d.processing_status}
              confidence={d.classification_confidence}
              pageCount={d.page_count}
              fileSize={d.file_size}
              uploadedAt={d.created_at}
            />
          ))}
        </section>
      )}
    </div>
  )
}
