import { useCallback, useEffect, useMemo, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface Document {
  id: string
  name: string
  type: 'pdf' | 'doc' | 'xls' | 'img'
  size_label: string
  category: string
  uploader_name: string
  uploader_initial: string
  uploaded_at: string
  url: string
  shared_with: string
}

const TYPE_COLOR: Record<Document['type'], string> = {
  pdf: 'var(--color-doc-pdf)',
  doc: 'var(--color-doc-word)',
  xls: 'var(--color-doc-excel)',
  img: 'var(--color-doc-image)',
}

const TYPE_ICON: Record<Document['type'], string> = {
  pdf: 'picture_as_pdf',
  doc: 'description',
  xls: 'table_chart',
  img: 'image',
}

const CATEGORY_FILTERS: { key: 'all' | string; defaultLabel: string }[] = [
  { key: 'all', defaultLabel: 'All' },
  { key: 'Policy', defaultLabel: 'Policies' },
  { key: 'Contract', defaultLabel: 'Contracts' },
  { key: 'Reports', defaultLabel: 'Reports' },
  { key: 'Confidential', defaultLabel: 'Confidential' },
  { key: 'Performance', defaultLabel: 'Performance' },
]

export function Documents() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [docs, setDocs] = useState<Document[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<(typeof CATEGORY_FILTERS)[number]['key']>('all')
  const [composing, setComposing] = useState(false)
  const [draft, setDraft] = useState({
    name: '',
    type: 'pdf' as Document['type'],
    category: 'Policy',
    size_label: '',
    url: '',
    shared_with: 'All employees',
  })
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const load = useCallback((): Promise<void> => {
    setLoading(true)
    return http
      .get('/api/documents')
      .then((res) => {
        setDocs(unwrapList<Document>(res))
      })
      .catch(() => {
        setError(t('nav.failedToLoad', {}, { defaultValue: 'Failed to load.' }))
      })
      .finally(() => {
        setLoading(false)
      })
  }, [http, t])

  useEffect(() => {
    void load()
  }, [load])

  async function submitNew() {
    setSubmitError(null)
    if (!draft.name.trim()) {
      setSubmitError(t('documents.nameRequired', {}, { defaultValue: 'File name is required.' }))
      return
    }
    setSubmitting(true)
    try {
      const res = await http.post('/api/documents', {
        name: draft.name,
        type: draft.type,
        category: draft.category,
        size_label: draft.size_label || '0 KB',
        url: draft.url || '#',
        shared_with: draft.shared_with,
      })
      const created = unwrapSingle<Document>(res)
      track({
        name: 'document.uploaded',
        properties: { document_id: created?.id, type: draft.type, category: draft.category },
      })
      if (created) setDocs((prev) => [created, ...prev])
      setComposing(false)
      setDraft({
        name: '',
        type: 'pdf',
        category: 'Policy',
        size_label: '',
        url: '',
        shared_with: 'All employees',
      })
    } catch (err) {
      const msg =
        (err && typeof err === 'object' && 'message' in err ? String(err.message) : '') ||
        t('documents.submitFailed', {}, { defaultValue: 'Failed to add document.' })
      setSubmitError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return docs.filter((d) => {
      if (filter !== 'all' && d.category !== filter) return false
      if (!q) return true
      return d.name.toLowerCase().includes(q) || d.uploader_name.toLowerCase().includes(q)
    })
  }, [docs, query, filter])

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.stack(6))}>
      <header className={cm.flex({ align: 'end', justify: 'between', wrap: 'wrap', gap: 'md' })}>
        <div>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary-dark'),
            )}
          >
            {t('documents.eyebrow', {}, { defaultValue: 'Document library' })}
          </p>
          <h1
            className={cm.cn(
              cm.sp('mt', 2),
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('documents.heading', {}, { defaultValue: 'Documents' })}
          </h1>
          <p
            className={cm.cn(
              cm.sp('mt', 1),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'documents.subheading',
              {},
              { defaultValue: 'Handbook, contracts, reports — scoped per role and audit-logged.' },
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setComposing((v) => !v)}
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.cornerRadius('xl'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.shadow('md'),
            cm.shadowColor('primary', 20),
            cm.when({ on: 'hover' }).opacity(90),
            cm.transition('opacity'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
            {composing ? 'close' : 'upload'}
          </span>
          {composing
            ? t('common.cancel', {}, { defaultValue: 'Cancel' })
            : t('documents.upload', {}, { defaultValue: 'Upload document' })}
        </button>
      </header>

      {composing ? (
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 20),
            cm.shadow('sm'),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('documents.compose.heading', {}, { defaultValue: 'Add a document' })}
          </h2>
          <p
            className={cm.cn(cm.sp('mt', 1), cm.textSize('xs'), cm.textColor('on-surface-variant'))}
          >
            {t(
              'documents.compose.note',
              {},
              {
                defaultValue:
                  'Paste a hosted file URL — full upload pipeline ships with the S3 bond.',
              },
            )}
          </p>
          <div
            className={cm.cn(
              cm.sp('mt', 4),
              cm.display('grid'),
              cm.gap(4),
              cm.when({ from: 'sm' }).gridColumns(2),
            )}
          >
            <DocField
              label={t('form.name', {}, { defaultValue: 'Name' })}
              value={draft.name}
              onChange={(v) => setDraft({ ...draft, name: v })}
            />
            <DocField
              label={t('documents.field.size', {}, { defaultValue: 'Size' })}
              value={draft.size_label}
              onChange={(v) => setDraft({ ...draft, size_label: v })}
              placeholder={t(
                'documents.field.sizePlaceholder',
                {},
                { defaultValue: 'e.g. 240 KB' },
              )}
            />
            <DocField
              label={t('documents.field.url', {}, { defaultValue: 'URL' })}
              value={draft.url}
              onChange={(v) => setDraft({ ...draft, url: v })}
              placeholder="https://…"
            />
            <DocField
              label={t('documents.field.sharedWith', {}, { defaultValue: 'Shared with' })}
              value={draft.shared_with}
              onChange={(v) => setDraft({ ...draft, shared_with: v })}
            />
            <label className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
              <span
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('documents.field.category', {}, { defaultValue: 'Category' })}
              </span>
              <select
                value={draft.category}
                onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 30),
                  cm.bgColor('surface-container-low'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.outline('none'),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface'),
                )}
              >
                <option value="Policy">Policy</option>
                <option value="Contract">Contract</option>
                <option value="Reports">Reports</option>
                <option value="Confidential">Confidential</option>
                <option value="Performance">Performance</option>
              </select>
            </label>
            <label className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
              <span
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('form.type', {}, { defaultValue: 'Type' })}
              </span>
              <select
                value={draft.type}
                onChange={(e) => setDraft({ ...draft, type: e.target.value as Document['type'] })}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 30),
                  cm.bgColor('surface-container-low'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.outline('none'),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface'),
                )}
              >
                <option value="pdf">PDF</option>
                <option value="doc">DOC</option>
                <option value="xls">XLS</option>
                <option value="img">Image</option>
              </select>
            </label>
          </div>
          {submitError ? (
            <p
              className={cm.cn(
                cm.sp('mt', 3),
                cm.textColor('error'),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
              )}
            >
              {submitError}
            </p>
          ) : null}
          <div className={cm.cn(cm.sp('mt', 4), cm.flex({ align: 'center', gap: 'sm' }))}>
            <button
              type="button"
              onClick={submitNew}
              disabled={submitting}
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 3),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.shadow('md'),
                cm.shadowColor('primary', 20),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
            >
              {submitting
                ? t('common.addingEllipsis', {}, { defaultValue: 'Adding…' })
                : t('documents.compose.submit', {}, { defaultValue: 'Add document' })}
            </button>
          </div>
        </section>
      ) : null}

      <div
        className={cm.cn(
          cm.sp('p', 4),
          cm.flex({ align: 'center', wrap: 'wrap', gap: 'md' }),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.shadow('sm'),
        )}
      >
        <div
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.display('flex'),
            cm.flexFactor(1),
            cm.alignItems('center'),
            cm.gap(3),
            cm.cornerRadius('full'),
            cm.bgColor('surface-container-low'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 20),
            cm.when({ on: 'focus-within' }).borderColor('primary'),
            cm.when({ on: 'focus-within' }).ring(2),
            cm.when({ on: 'focus-within' }).ringColor('primary', 20),
            cm.transition('all'),
            cm.minW({ rem: 14 }),
          )}
        >
          <span
            aria-hidden="true"
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize({ px: 18 }),
              cm.textColor('on-surface-variant'),
            )}
          >
            search
          </span>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(
              'documents.searchPlaceholder',
              {},
              { defaultValue: 'Search by file name or uploader…' },
            )}
            className={cm.cn(
              cm.fontWeight('medium'),
              cm.textSize('sm'),
              cm.flexFactor(1),
              cm.bgColor('transparent'),
              cm.borderStyle('none'),
              cm.outline('none'),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 70),
            )}
          />
        </div>
        <div className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
          {CATEGORY_FILTERS.map((f) => {
            const active = filter === f.key
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.cornerRadius('full'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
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
                {t(`documents.filter.${f.key.toLowerCase()}`, {}, { defaultValue: f.defaultLabel })}
              </button>
            )
          })}
        </div>
      </div>

      <section
        className={cm.cn(
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.shadow('sm'),
        )}
      >
        {loading ? (
          <p className={cm.cn(cm.sp('p', 8), cm.textColor('on-surface-variant'))}>
            {t('documents.loading', {}, { defaultValue: 'Loading…' })}
          </p>
        ) : error ? (
          <LoadErrorBanner message={error} onRetry={load} />
        ) : filtered.length === 0 ? (
          <p className={cm.cn(cm.sp('p', 8), cm.textCenter, cm.textColor('on-surface-variant'))}>
            {t('documents.empty', {}, { defaultValue: 'No documents match.' })}
          </p>
        ) : (
          <ul className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 20))}>
            {filtered.map((d) => (
              <li
                key={d.id}
                className={cm.cn(
                  cm.sp('p', 4),
                  cm.flex({ align: 'center', gap: 'md' }),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.h(10),
                    cm.w(10),
                    cm.display('grid'),
                    cm.placeItems('center'),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface-container-low'),
                    cm.textSize({ px: 24 }),
                    cm.iconGlyphFont,
                    cm.flexShrink(0),
                  )}
                  style={{ color: TYPE_COLOR[d.type] }}
                  aria-hidden="true"
                >
                  {TYPE_ICON[d.type]}
                </span>
                <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface'),
                      cm.textTruncate,
                    )}
                  >
                    {d.name}
                  </p>
                  <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {d.size_label} · {d.uploader_name} ·{' '}
                    {new Date(d.uploaded_at).toLocaleDateString()}
                  </p>
                </div>
                <span
                  className={cm.cn(
                    cm.sp('px', 2),
                    cm.sp('py', 1),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary', 10),
                    cm.textColor('primary-dark'),
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                  )}
                >
                  {d.category}
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.display('hidden'),
                    cm.when({ from: 'md' }).display('inline'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {d.shared_with}
                </span>
                <a
                  href={d.url || '#'}
                  target={d.url ? '_blank' : undefined}
                  rel={d.url ? 'noreferrer noopener' : undefined}
                  aria-label={t('documents.openAria', {}, { defaultValue: 'Open document' })}
                  className={cm.cn(
                    cm.h(9),
                    cm.w(9),
                    cm.display('grid'),
                    cm.placeItems('center'),
                    cm.cornerRadius('full'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                    cm.transition('colors'),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                    aria-hidden="true"
                  >
                    open_in_new
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

interface DocFieldProps {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
}

function DocField({ label, value, onChange, placeholder }: DocFieldProps) {
  const cm = getClassMap()
  return (
    <label className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
      <span
        className={cm.cn(
          cm.textSize({ px: 10 }),
          cm.fontWeight('black'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {label}
      </span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cm.cn(
          cm.sp('px', 4),
          cm.sp('py', 3),
          cm.cornerRadius('xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 30),
          cm.bgColor('surface-container-low'),
          cm.when({ on: 'focus' }).borderColor('primary'),
          cm.outline('none'),
          cm.textSize('sm'),
          cm.fontWeight('medium'),
          cm.textColor('on-surface'),
        )}
      />
    </label>
  )
}
