import { useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useOptimisticValue, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { type DocumentType, DocumentTypeBadge } from '../components/DocumentTypeBadge.js'
import { unwrapList } from '../lib/unwrap.js'

interface FilingRule {
  id: string
  name: string
  matchedType: DocumentType
  conditions: string[]
  action: string
  destination: string
  enabled: boolean
  matched_count_30d: number
}

interface ExtractionTemplate {
  id: string
  name: string
  type: DocumentType
  fields: string[]
  last_used: string
}

interface RuleDraft {
  name: string
  matchedType: DocumentType
  destination: string
}

const DOCUMENT_TYPES: DocumentType[] = [
  'invoice',
  'receipt',
  'contract',
  'form',
  'report',
  'identification',
  'letter',
  'other',
]

const EMPTY_DRAFT: RuleDraft = {
  name: '',
  matchedType: 'invoice',
  destination: '',
}

export function Rules() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [rules, setRules] = useState<FilingRule[]>([])
  const [templates, setTemplates] = useState<ExtractionTemplate[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showNewRule, setShowNewRule] = useState(false)
  const [draft, setDraft] = useState<RuleDraft>(EMPTY_DRAFT)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    Promise.all([
      http.get('/api/extraction-rules').catch(() => null),
      http.get('/api/extraction-templates').catch(() => null),
    ])
      .then(([rRes, tRes]) => {
        if (cancelled) return
        setRules(unwrapList<FilingRule>(rRes))
        setTemplates(unwrapList<ExtractionTemplate>(tRes))
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : t('rules.loadError', {}, { defaultValue: 'Failed to load rules.' }),
          )
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!draft.name.trim() || !draft.destination.trim()) return
    setSaving(true)
    setError(null)
    try {
      const res = await http.post('/api/extraction-rules', {
        name: draft.name,
        matchedType: draft.matchedType,
        destination: draft.destination,
        enabled: true,
      })
      const created = res?.data as FilingRule | undefined
      if (created) {
        setRules((prev) => [created, ...prev])
        void track({
          name: 'rule.created',
          properties: { rule_id: String(created.id), matched_type: created.matchedType },
        })
      } else {
        setRules((prev) => [
          {
            id: `local-${Date.now()}`,
            name: draft.name,
            matchedType: draft.matchedType,
            conditions: [`classification = ${draft.matchedType}`],
            action: 'File to',
            destination: draft.destination,
            enabled: true,
            matched_count_30d: 0,
          },
          ...prev,
        ])
      }
      setDraft(EMPTY_DRAFT)
      setShowNewRule(false)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('rules.saveError', {}, { defaultValue: 'Failed to save rule.' }),
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      data-mol-id="rules-page"
      className={cm.cn(
        cm.sp('px', 4),
        cm.when({ from: 'sm' }).sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('7xl'),
        cm.mxAuto,
        cm.stack(8),
      )}
    >
      <header className={cm.flex({ direction: 'col', gap: 'xs' })}>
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
          {t('rules.eyebrow', {}, { defaultValue: 'Automation' })}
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
            {t('rules.heading', {}, { defaultValue: 'Filing rules' })}
          </h1>
          <button
            type="button"
            data-mol-id="rules-new"
            onClick={() => setShowNewRule((v) => !v)}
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
              {showNewRule ? 'close' : 'add'}
            </span>
            {showNewRule
              ? t('common.cancel', {}, { defaultValue: 'Cancel' })
              : t('rules.newRule', {}, { defaultValue: 'New rule' })}
          </button>
        </div>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'rules.subheading',
            {},
            {
              defaultValue:
                'Tell the system where each kind of document should go. Conditions chain top-to-bottom — first match wins.',
            },
          )}
        </p>
        {error ? (
          <p
            data-mol-id="rules-error"
            role="alert"
            className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}
          >
            {error}
          </p>
        ) : null}
      </header>

      {showNewRule ? (
        <form
          data-mol-id="rules-new-form"
          onSubmit={handleCreateRule}
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
            cm.shadow('sm'),
            cm.spaceBetween(4, 'vertical'),
          )}
        >
          <div
            className={cm.cn(
              cm.grid({ gap: 'md' }),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(3),
            )}
          >
            <label className={cm.stack(1)}>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                  cm.fontWeight('bold'),
                )}
              >
                {t('rules.form.name', {}, { defaultValue: 'Rule name' })}
              </span>
              <input
                data-mol-id="rules-form-name"
                type="text"
                required
                value={draft.name}
                onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.cornerRadius('md'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.bgColor('surface-container-low'),
                )}
              />
            </label>
            <label className={cm.stack(1)}>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                  cm.fontWeight('bold'),
                )}
              >
                {t('rules.form.type', {}, { defaultValue: 'Document type' })}
              </span>
              <select
                data-mol-id="rules-form-type"
                value={draft.matchedType}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, matchedType: e.target.value as DocumentType }))
                }
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.cornerRadius('md'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.bgColor('surface-container-low'),
                )}
              >
                {DOCUMENT_TYPES.map((dt) => (
                  <option key={dt} value={dt}>
                    {dt}
                  </option>
                ))}
              </select>
            </label>
            <label className={cm.stack(1)}>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                  cm.fontWeight('bold'),
                )}
              >
                {t('rules.form.destination', {}, { defaultValue: 'File to' })}
              </span>
              <input
                data-mol-id="rules-form-destination"
                type="text"
                required
                value={draft.destination}
                onChange={(e) => setDraft((d) => ({ ...d, destination: e.target.value }))}
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.cornerRadius('md'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.bgColor('surface-container-low'),
                )}
              />
            </label>
          </div>
          <button
            type="submit"
            data-mol-id="rules-form-submit"
            disabled={saving || !draft.name.trim() || !draft.destination.trim()}
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 2),
              cm.cornerRadius('full'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.fontWeight('semibold'),
              cm.when({ on: 'disabled' }).opacity(60),
            )}
          >
            {saving
              ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
              : t('rules.form.save', {}, { defaultValue: 'Save rule' })}
          </button>
        </form>
      ) : null}

      <section className={cm.stack(4)}>
        <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}>
          {t('rules.activeHeading', {}, { defaultValue: 'Active rules' })}
        </h2>
        {loading ? (
          <p
            data-mol-id="rules-loading"
            className={cm.cn(cm.sp('py', 6), cm.textColor('on-surface-variant'), cm.textSize('sm'))}
          >
            {t('rules.loading', {}, { defaultValue: 'Loading rules…' })}
          </p>
        ) : rules.length === 0 ? (
          <p
            data-mol-id="rules-empty"
            className={cm.cn(cm.sp('py', 6), cm.textColor('on-surface-variant'), cm.textSize('sm'))}
          >
            {t(
              'rules.empty',
              {},
              { defaultValue: 'No filing rules yet. Use New rule to add one.' },
            )}
          </p>
        ) : (
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
            {rules.map((rule) => (
              <RuleCard key={rule.id} rule={rule} />
            ))}
          </div>
        )}
      </section>

      <section className={cm.stack(4)}>
        <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}>
          {t('rules.templatesHeading', {}, { defaultValue: 'Extraction templates' })}
        </h2>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'rules.templatesSubheading',
            {},
            { defaultValue: 'Field schemas the extractor uses for each document type.' },
          )}
        </p>
        {!loading && templates.length === 0 ? (
          <p
            data-mol-id="templates-empty"
            className={cm.cn(cm.sp('py', 6), cm.textColor('on-surface-variant'), cm.textSize('sm'))}
          >
            {t('rules.templatesEmpty', {}, { defaultValue: 'No extraction templates yet.' })}
          </p>
        ) : (
          <div
            className={cm.cn(
              cm.grid({ gap: 'md' }),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(4),
            )}
          >
            {templates.map((tpl) => (
              <article
                key={tpl.id}
                data-mol-id={`template-${tpl.id}`}
                className={cm.cn(
                  cm.sp('p', 5),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 30),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).shadow('md'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.transition('all'),
                )}
              >
                <header
                  className={cm.cn(cm.flex({ justify: 'between', align: 'start' }), cm.sp('mb', 3))}
                >
                  <DocumentTypeBadge type={tpl.type} withLabel={false} />
                  <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {tpl.last_used
                      ? t(
                          'rules.lastUsed',
                          { date: String(tpl.last_used) },
                          { defaultValue: 'Used {{date}}' },
                        )
                      : t('rules.neverUsed', {}, { defaultValue: 'Never used' })}
                  </span>
                </header>
                <h3 className={cm.cn(cm.textSize('base'), cm.fontWeight('bold'))}>{tpl.name}</h3>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.sp('mt', 1),
                    cm.sp('mb', 3),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    'rules.fieldsCount',
                    { count: tpl.fields.length },
                    { defaultValue: '{{count}} fields' },
                  )}
                </p>
                <ul className={cm.cn(cm.flex({ wrap: 'wrap', gap: 'xs' }))}>
                  {tpl.fields.slice(0, 5).map((f) => (
                    <li
                      key={f}
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.sp('py', 1),
                        cm.textSize('xs'),
                        cm.cornerRadius('md'),
                        cm.bgColor('surface-container'),
                        cm.fontFamily('mono'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {f}
                    </li>
                  ))}
                  {tpl.fields.length > 5 ? (
                    <li
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.sp('py', 1),
                        cm.textSize('xs'),
                        cm.cornerRadius('md'),
                        cm.bgColor('surface-container'),
                        cm.fontWeight('bold'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      +{tpl.fields.length - 5}
                    </li>
                  ) : null}
                </ul>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

/**
 * One filing rule. Its on/off switch changes at once and saves in order, so quick clicks never
 * leave it showing a value the server does not hold. Keyed per rule by the list.
 */
function RuleCard({ rule }: { rule: FilingRule }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const enabled = useOptimisticValue({
    value: rule.enabled,
    commit: async (next) => {
      await http.patch(`/api/extraction-rules/${rule.id}`, { enabled: next })
    },
  })

  const toggle = () => {
    const next = !enabled.value
    enabled.set(next)
    void track({ name: 'rule.toggled', properties: { rule_id: rule.id, enabled: next } })
  }

  return (
    <article
      data-mol-id={`rule-${rule.id}`}
      className={cm.cn(
        cm.sp('p', 6),
        cm.cornerRadius('xl'),
        cm.bgColor('surface-container-lowest'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 30),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.transition('shadow'),
        cm.accentCard({ tone: 'custom' }),
      )}
      style={{
        ['--mol-accent' as string]: enabled.value
          ? 'var(--color-primary)'
          : 'var(--color-surface-dim)',
      }}
    >
      <header
        className={cm.cn(cm.flex({ align: 'start', justify: 'between', gap: 'md', wrap: 'wrap' }))}
      >
        <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
          <div className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
            <h3 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>{rule.name}</h3>
            <DocumentTypeBadge type={rule.matchedType} />
          </div>
          <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {t(
              'rules.matched30d',
              { count: rule.matched_count_30d },
              { defaultValue: '{{count}} documents matched in the last 30 days' },
            )}
          </p>
        </div>
        <label
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('xs'),
            cm.fontWeight('semibold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
            cm.cursor('pointer'),
          )}
          style={{ fontSize: 10 }}
        >
          <input
            type="checkbox"
            data-mol-id={`rule-${rule.id}-toggle`}
            checked={enabled.value}
            onChange={toggle}
            className={cm.cn(cm.srOnly, 'peer')}
          />
          <span
            className={cm.cn(
              cm.w(9),
              cm.h(5),
              cm.cornerRadius('full'),
              cm.bgColor('surface-container'),
              cm.position('relative'),
              cm.transition('colors'),
              cm.when({ peer: 'checked' }).bgColor('primary'),
            )}
            aria-hidden="true"
          >
            <span
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('top', 0.5),
                cm.offset('left', 0.5),
                cm.w(4),
                cm.h(4),
                cm.cornerRadius('full'),
                cm.bgColor('surface'),
                cm.shadow('sm'),
                cm.transition('transform'),
              )}
              style={{ transform: enabled.value ? 'translateX(16px)' : 'translateX(0)' }}
            />
          </span>
          {enabled.value
            ? t('status.active', {}, { defaultValue: 'Active' })
            : t('status.paused', {}, { defaultValue: 'Paused' })}
        </label>
      </header>

      <div
        className={cm.cn(
          cm.grid({ gap: 'md' }),
          cm.sp('mt', 4),
          cm.gridColumns(1),
          cm.when({ from: 'md' }).gridColumns(2),
        )}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.fontWeight('bold'),
            )}
            style={{ fontSize: 10 }}
          >
            {t('form.when', {}, { defaultValue: 'When' })}
          </p>
          <ul className={cm.cn(cm.sp('mt', 2), cm.spaceBetween(1, 'vertical'))}>
            {rule.conditions.map((c, i) => (
              <li
                key={i}
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.textColor('on-surface'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                  style={{ fontSize: 16 }}
                  aria-hidden="true"
                >
                  filter_alt
                </span>
                <span className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'))}>{c}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.fontWeight('bold'),
            )}
            style={{ fontSize: 10 }}
          >
            {t('rules.then', {}, { defaultValue: 'Then' })}
          </p>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('mt', 2),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.textColor('on-surface'),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('tertiary'))}
              style={{ fontSize: 16 }}
              aria-hidden="true"
            >
              double_arrow
            </span>
            <span>
              <span className={cm.cn(cm.fontWeight('bold'))}>{rule.action}:</span>{' '}
              <span className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'))}>
                {rule.destination}
              </span>
            </span>
          </p>
        </div>
      </div>
    </article>
  )
}
