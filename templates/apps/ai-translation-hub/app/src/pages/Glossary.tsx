import { type FormEvent, useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { LanguagePairBadge } from '../components/LanguagePairBadge.js'
import { PageHeading } from '../components/PageHeading.js'
import { unwrapList } from '../lib/unwrap.js'

interface GlossaryTerm {
  id: string
  source_term: string
  target_term: string
  source_lang: string
  target_lang: string
  domain: string
  approved: boolean
  notes?: string
}

interface ApiTermRow {
  id?: unknown
  source_term?: unknown
  target_term?: unknown
  source_lang?: unknown
  target_lang?: unknown
  notes?: unknown
  project_id?: unknown
}

const ALL_DOMAIN = 'all'

function adapt(row: ApiTermRow, idx: number): GlossaryTerm {
  return {
    id: String(row.id ?? `g_${idx}`),
    source_term: String(row.source_term ?? ''),
    target_term: String(row.target_term ?? ''),
    source_lang: String(row.source_lang ?? 'EN').toLowerCase(),
    target_lang: String(row.target_lang ?? 'ES').toLowerCase(),
    domain: row.project_id != null ? 'Project' : 'General',
    approved: row.notes != null,
    notes: typeof row.notes === 'string' && row.notes ? row.notes : undefined,
  }
}

export function Glossary() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [terms, setTerms] = useState<ReadonlyArray<GlossaryTerm>>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [domain, setDomain] = useState<string>(ALL_DOMAIN)
  const [addStatus, setAddStatus] = useState<string | null>(null)
  const [showAddForm, setShowAddForm] = useState(false)
  const [draftSourceTerm, setDraftSourceTerm] = useState('')
  const [draftTargetTerm, setDraftTargetTerm] = useState('')
  const [draftSourceLang, setDraftSourceLang] = useState('EN')
  const [draftTargetLang, setDraftTargetLang] = useState('ES')
  const [draftNotes, setDraftNotes] = useState('')
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    http
      .get('/glossary')
      .then((res) => {
        if (cancelled) return
        const list = unwrapList<ApiTermRow>(res)
        setTerms(list.map((g, i) => adapt(g, i)))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('glossary.loadError', {}, { defaultValue: 'Failed to load glossary.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const handleAdd = () => {
    setShowAddForm((prev) => !prev)
    setAddStatus(null)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!draftSourceTerm.trim() || !draftTargetTerm.trim() || creating) return
    setCreating(true)
    setAddStatus(null)
    try {
      const res = await http.post('/glossary', {
        source_term: draftSourceTerm,
        target_term: draftTargetTerm,
        source_lang: draftSourceLang.toUpperCase(),
        target_lang: draftTargetLang.toUpperCase(),
        notes: draftNotes || null,
      })
      const body = res as unknown as { data?: ApiTermRow } & ApiTermRow
      const row = (body.data ?? body) as ApiTermRow
      setTerms((prev) => [adapt(row, prev.length), ...prev])
      // Domain event: a glossary term was committed (success point).
      void track({
        name: 'glossary.added',
        properties: {
          term_id: row.id != null ? String(row.id) : null,
          source_lang: draftSourceLang.toUpperCase(),
          target_lang: draftTargetLang.toUpperCase(),
        },
      })
      setDraftSourceTerm('')
      setDraftTargetTerm('')
      setDraftNotes('')
      setShowAddForm(false)
      setAddStatus(t('glossary.added', {}, { defaultValue: 'Term added to glossary.' }))
    } catch (_error) {
      // Term creation failed — surface the error message to the user.
      setAddStatus(t('glossary.addFailed', {}, { defaultValue: 'Failed to add term.' }))
    } finally {
      setCreating(false)
    }
  }

  const domains = Array.from(new Set(terms.map((d) => d.domain)))
  const filtered = terms.filter((d) => {
    if (domain !== ALL_DOMAIN && d.domain !== domain) return false
    if (query && !d.source_term.toLowerCase().includes(query.toLowerCase())) return false
    return true
  })

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', gap: 'lg' }),
        cm.sp('p', 8),
        cm.maxW('7xl'),
        cm.mxAuto,
        cm.minH('screen'),
        cm.w('full'),
      )}
    >
      <PageHeading
        eyebrow={t('glossary.eyebrow', {}, { defaultValue: 'Terminology' })}
        title={t('glossary.title', {}, { defaultValue: 'Glossary' })}
        subtitle={t(
          'glossary.subtitle',
          {},
          { defaultValue: 'Approved and pending terms across every locale.' },
        )}
        actions={
          <button
            data-mol-id="glossary-add-toggle"
            onClick={handleAdd}
            type="button"
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 2),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.cornerRadius('full'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.textColor('on-primary'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-container'),
              cm.when({ on: 'hover' }).opacity(90),
              cm.shadow('sm'),
              cm.shadowColor('primary', 30),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              add
            </span>
            {t('glossary.addTerm', {}, { defaultValue: 'Add term' })}
          </button>
        }
      />

      {showAddForm && (
        <form
          onSubmit={handleSubmit}
          data-mol-id="glossary-add-form"
          className={cm.cn(
            cm.sp('p', 5),
            cm.flex({ direction: 'col', gap: 'sm' }),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('surface-container', undefined, 50),
            cm.shadow('sm'),
          )}
        >
          <div
            className={cm.cn(
              cm.grid({ gap: 'sm' }),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(2),
            )}
          >
            <label
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'xs' }),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('glossary.field.source', {}, { defaultValue: 'Source term' })}
              <input
                data-mol-id="glossary-add-source-term"
                value={draftSourceTerm}
                onChange={(e) => setDraftSourceTerm(e.target.value)}
                required
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('lg'),
                  cm.bgColor('surface-container-low'),
                  cm.borderWidth(0),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('primary', 30),
                  cm.when({ on: 'focus' }).outline('none'),
                  'font-serif-content',
                  cm.textSize('base'),
                )}
              />
            </label>
            <label
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'xs' }),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('glossary.field.target', {}, { defaultValue: 'Target term' })}
              <input
                data-mol-id="glossary-add-target-term"
                value={draftTargetTerm}
                onChange={(e) => setDraftTargetTerm(e.target.value)}
                required
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('lg'),
                  cm.bgColor('surface-container-low'),
                  cm.borderWidth(0),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('primary', 30),
                  cm.when({ on: 'focus' }).outline('none'),
                  'font-serif-content',
                  cm.textSize('base'),
                )}
              />
            </label>
            <label
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'xs' }),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('glossary.field.sourceLang', {}, { defaultValue: 'Source language (e.g. EN)' })}
              <input
                data-mol-id="glossary-add-source-lang"
                value={draftSourceLang}
                onChange={(e) => setDraftSourceLang(e.target.value)}
                maxLength={10}
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('lg'),
                  cm.bgColor('surface-container-low'),
                  cm.borderWidth(0),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('primary', 30),
                  cm.when({ on: 'focus' }).outline('none'),
                  cm.fontFamily('mono'),
                  cm.textTransform('uppercase'),
                )}
              />
            </label>
            <label
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'xs' }),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('glossary.field.targetLang', {}, { defaultValue: 'Target language (e.g. ES)' })}
              <input
                data-mol-id="glossary-add-target-lang"
                value={draftTargetLang}
                onChange={(e) => setDraftTargetLang(e.target.value)}
                maxLength={10}
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('lg'),
                  cm.bgColor('surface-container-low'),
                  cm.borderWidth(0),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('primary', 30),
                  cm.when({ on: 'focus' }).outline('none'),
                  cm.fontFamily('mono'),
                  cm.textTransform('uppercase'),
                )}
              />
            </label>
          </div>
          <label
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'xs' }),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('glossary.field.notes', {}, { defaultValue: 'Notes (optional)' })}
            <textarea
              data-mol-id="glossary-add-notes"
              value={draftNotes}
              onChange={(e) => setDraftNotes(e.target.value)}
              rows={2}
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('lg'),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(0),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 30),
                cm.when({ on: 'focus' }).outline('none'),
                'font-serif-content',
              )}
            />
          </label>
          <div className={cm.flex({ align: 'center', gap: 'sm' })}>
            <button
              type="submit"
              data-mol-id="glossary-add-submit"
              disabled={creating || !draftSourceTerm.trim() || !draftTargetTerm.trim()}
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.cornerRadius('full'),
                cm.textColor('on-primary'),
                cm.bgColor('primary'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
            >
              {creating
                ? t('common.addingEllipsis', {}, { defaultValue: 'Adding…' })
                : t('glossary.submit', {}, { defaultValue: 'Save term' })}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAddForm(false)
                setAddStatus(null)
              }}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.cornerRadius('full'),
                cm.bgColor('surface-container-low'),
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
              )}
            >
              {t('common.cancel', {}, { defaultValue: 'Cancel' })}
            </button>
          </div>
        </form>
      )}

      {addStatus && (
        <div
          role="status"
          className={cm.cn(
            cm.sp('p', 3),
            cm.cornerRadius('xl'),
            cm.bgColor('primary-fixed', 40),
            cm.textColor('on-primary-fixed'),
            cm.textSize('sm'),
          )}
        >
          {addStatus}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className={cm.cn(
            cm.sp('p', 4),
            cm.cornerRadius('xl'),
            cm.bgColor('error-container'),
            cm.textColor('on-error-container'),
            cm.textSize('sm'),
          )}
        >
          {error}
        </div>
      )}

      {loading && (
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('glossary.loading', {}, { defaultValue: 'Loading glossary…' })}
        </p>
      )}

      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }),
          cm.sp('p', 4),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('xl'),
          cm.borderWidth(),
          cm.borderColor('surface-container', undefined, 50),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.position('relative'),
            cm.w('full'),
            cm.when({ from: 'md' }).w(72),
          )}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.position('absolute'),
              cm.offset('left', 3),
              cm.offset('top', '1/2'),
              cm.translateY('-1/2'),
              cm.textColor('on-surface-variant'),
              cm.textSize({ px: 20 }),
            )}
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('glossary.searchPlaceholder', {}, { defaultValue: 'Search terms…' })}
            className={cm.cn(
              cm.w('full'),
              cm.fontWeight('medium'),
              cm.bgColor('surface-container-low'),
              cm.borderWidth(0),
              cm.cornerRadius('lg'),
              cm.sp('pl', 10),
              cm.sp('pr', 4),
              cm.sp('py', 2.5),
              cm.textSize('sm'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 30),
              cm.when({ on: 'focus' }).outline('none'),
            )}
          />
        </div>
        <div className={cm.flex({ align: 'center', gap: 'sm' })}>
          <button
            type="button"
            onClick={() => setDomain(ALL_DOMAIN)}
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.fontWeight('medium'),
              cm.textSize('xs'),
              cm.cornerRadius('full'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.minH({ px: 32 }),
              domain === ALL_DOMAIN
                ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                : cm.cn(
                    cm.bgColor('surface-container-low'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                  ),
            )}
          >
            {t('glossary.allDomains', {}, { defaultValue: 'All domains' })}
          </button>
          {domains.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDomain(d)}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.fontWeight('medium'),
                cm.textSize('xs'),
                cm.cornerRadius('full'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.minH({ px: 32 }),
                domain === d
                  ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                  : cm.cn(
                      cm.bgColor('surface-container-low'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container'),
                    ),
              )}
            >
              {t(`glossary.domain.${d}`, {}, { defaultValue: d })}
            </button>
          ))}
        </div>
      </div>

      {terms.length === 0 && !loading ? (
        <div
          className={cm.cn(
            cm.sp('p', 8),
            cm.textCenter,
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('surface-container', undefined, 50),
            cm.textColor('on-surface-variant'),
            cm.textSize('sm'),
          )}
        >
          {t(
            'glossary.empty',
            {},
            {
              defaultValue:
                'No glossary terms yet — capture terminology while translating to start building consistency.',
            },
          )}
        </div>
      ) : (
        <div
          className={cm.cn(
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('surface-container', undefined, 50),
            cm.overflow('hidden'),
            cm.shadow('sm'),
          )}
        >
          {/* 6 columns won't fit a 390px phone — scroll horizontally instead of
              clipping cells. */}
          <div className={cm.overflow('auto', 'x')}>
            <table className={cm.cn(cm.w('full'), cm.textSize('sm'), cm.minW({ px: 640 }))}>
              <thead>
                <tr
                  className={cm.cn(
                    cm.bgColor('surface-container-low'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <th
                    className={cm.cn(
                      cm.textAlign('left'),
                      cm.sp('px', 5),
                      cm.sp('py', 3),
                      cm.fontWeight('bold'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                  >
                    {t('glossary.col.source', {}, { defaultValue: 'Source term' })}
                  </th>
                  <th
                    className={cm.cn(
                      cm.textAlign('left'),
                      cm.sp('px', 5),
                      cm.sp('py', 3),
                      cm.fontWeight('bold'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                  >
                    {t('glossary.col.target', {}, { defaultValue: 'Target term' })}
                  </th>
                  <th
                    className={cm.cn(
                      cm.textAlign('left'),
                      cm.sp('px', 5),
                      cm.sp('py', 3),
                      cm.fontWeight('bold'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                  >
                    {t('glossary.col.pair', {}, { defaultValue: 'Locale' })}
                  </th>
                  <th
                    className={cm.cn(
                      cm.textAlign('left'),
                      cm.sp('px', 5),
                      cm.sp('py', 3),
                      cm.fontWeight('bold'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                  >
                    {t('glossary.col.domain', {}, { defaultValue: 'Domain' })}
                  </th>
                  <th
                    className={cm.cn(
                      cm.textAlign('left'),
                      cm.sp('px', 5),
                      cm.sp('py', 3),
                      cm.fontWeight('bold'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                  >
                    {t('nav.status', {}, { defaultValue: 'Status' })}
                  </th>
                  <th
                    className={cm.cn(
                      cm.textAlign('left'),
                      cm.sp('px', 5),
                      cm.sp('py', 3),
                      cm.fontWeight('bold'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                  >
                    {t('form.notes', {}, { defaultValue: 'Notes' })}
                  </th>
                </tr>
              </thead>
              <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('surface-container'))}>
                {filtered.map((g) => (
                  <tr
                    key={g.id}
                    className={cm.cn(cm.when({ on: 'hover' }).bgColor('surface-container-low'))}
                  >
                    <td
                      className={cm.cn(
                        cm.sp('px', 5),
                        cm.sp('py', 4),
                        cm.fontFamily('mono'),
                        cm.textColor('primary'),
                        cm.fontWeight('bold'),
                      )}
                    >
                      {g.source_term}
                    </td>
                    <td className={cm.cn(cm.sp('px', 5), cm.sp('py', 4), 'font-serif-content')}>
                      {g.target_term}
                    </td>
                    <td className={cm.cn(cm.sp('px', 5), cm.sp('py', 4))}>
                      <LanguagePairBadge source={g.source_lang} target={g.target_lang} size="sm" />
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 5),
                        cm.sp('py', 4),
                        cm.textColor('on-surface-variant'),
                        cm.textSize('xs'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.fontWeight('bold'),
                      )}
                    >
                      {g.domain}
                    </td>
                    <td className={cm.cn(cm.sp('px', 5), cm.sp('py', 4))}>
                      {g.approved ? (
                        <span
                          className={cm.cn(
                            cm.display('inline-flex'),
                            cm.alignItems('center'),
                            cm.gap(1),
                            cm.sp('px', 2),
                            cm.sp('py', 0.5),
                            cm.cornerRadius('full'),
                            cm.bgColor('success-light'),
                            cm.textColor('success'),
                            cm.textSize({ px: 10 }),
                            cm.fontWeight('bold'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                          )}
                        >
                          <span
                            className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                            aria-hidden="true"
                          >
                            check_circle
                          </span>
                          {t('glossary.approved', {}, { defaultValue: 'Approved' })}
                        </span>
                      ) : (
                        <span
                          className={cm.cn(
                            cm.display('inline-flex'),
                            cm.alignItems('center'),
                            cm.sp('px', 2),
                            cm.sp('py', 0.5),
                            cm.cornerRadius('full'),
                            cm.bgColor('warning-light'),
                            cm.textColor('warning'),
                            cm.textSize({ px: 10 }),
                            cm.fontWeight('bold'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                          )}
                        >
                          {t('status.pending', {}, { defaultValue: 'Pending' })}
                        </span>
                      )}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 5),
                        cm.sp('py', 4),
                        cm.textColor('on-surface-variant'),
                        cm.textSize('xs'),
                        cm.lineHeight('relaxed'),
                        cm.maxW('xs'),
                      )}
                    >
                      {g.notes ?? '—'}
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && !loading && (
                  <tr>
                    <td
                      colSpan={6}
                      className={cm.cn(
                        cm.sp('px', 5),
                        cm.sp('py', 12),
                        cm.textAlign('center'),
                        cm.textColor('on-surface-variant'),
                        cm.textSize('sm'),
                      )}
                    >
                      {t(
                        'glossary.emptyFiltered',
                        {},
                        { defaultValue: 'No terms match your filter.' },
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

export default Glossary
export { Glossary as GlossaryPage }
