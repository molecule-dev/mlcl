import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

import { type AuditAction, AuditEntry, type AuditEntryData } from '../components/AuditEntry.js'

const TABS = ['rules', 'used_in', 'audit'] as const
type Tab = (typeof TABS)[number]

interface SegmentApi {
  id: string
  key: string
  name: string
  description?: string
  conditions: unknown
  created_at?: string
  updated_at?: string
}

interface AuditApi {
  id: string
  action: string
  actor: string
  actor_email?: string | null
  target?: string | null
  occurred_at?: string
  message?: string
}

interface FlagApi {
  id: string
  key: string
  state?: string
  is_enabled?: boolean
  environment?: string | null
  rules?: Array<{ attribute?: string; value?: unknown }>
}

/**
 * True when any targeting rule on the flag references this segment
 * (attribute `segment`/`segments` with the segment key among its values).
 * Rule values are jsonb and may arrive either parsed or JSON-encoded.
 */
const referencesSegment = (rules: FlagApi['rules'], segmentKey: string): boolean => {
  if (!Array.isArray(rules)) return false
  return rules.some((rule) => {
    const attr = typeof rule.attribute === 'string' ? rule.attribute.toLowerCase() : ''
    if (attr !== 'segment' && attr !== 'segments') return false
    let v = rule.value
    if (typeof v === 'string') {
      try {
        v = JSON.parse(v)
      } catch (_error) {
        // Not JSON — treat the raw string as a single value.
      }
    }
    const values = Array.isArray(v) ? v.map(String) : v == null ? [] : [String(v)]
    return values.includes(segmentKey)
  })
}

interface RuleRow {
  id: string
  attribute: string
  operator: string
  values: string[]
}

const KNOWN_ACTIONS: ReadonlyArray<AuditAction> = [
  'created',
  'updated',
  'toggled_on',
  'toggled_off',
  'deleted',
  'targeting_changed',
  'rollout_changed',
  'killed',
]
const toAuditAction = (s: string): AuditAction =>
  (KNOWN_ACTIONS as readonly string[]).includes(s) ? (s as AuditAction) : 'updated'

const toRuleRows = (conds: unknown): RuleRow[] => {
  if (!Array.isArray(conds)) return []
  return conds.map((c, idx): RuleRow => {
    const obj = (c ?? {}) as Record<string, unknown>
    const attribute = typeof obj.attribute === 'string' ? obj.attribute : ''
    const operator = typeof obj.operator === 'string' ? obj.operator : 'is'
    const v = obj.value
    const values = Array.isArray(v) ? v.map(String) : v == null ? [] : [String(v)]
    return { id: `r${idx}`, attribute, operator, values }
  })
}

const OPERATORS = ['equals', 'in', 'contains', 'starts_with', 'ends_with', 'is'] as const

export function SegmentDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { key } = useParams<{ key: string }>()
  const [tab, setTab] = useState<Tab>('rules')

  const [segment, setSegment] = useState<SegmentApi | null>(null)
  const [audit, setAudit] = useState<AuditEntryData[]>([])
  const [flags, setFlags] = useState<FlagApi[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [showAddRule, setShowAddRule] = useState(false)
  const [ruleAttr, setRuleAttr] = useState('country')
  const [ruleOp, setRuleOp] = useState<(typeof OPERATORS)[number]>('in')
  const [ruleValue, setRuleValue] = useState('US, CA')
  const [savingRule, setSavingRule] = useState(false)

  const [pendingDescription, setPendingDescription] = useState<string | null>(null)
  const [savingSegment, setSavingSegment] = useState(false)

  const reload = useCallback(async () => {
    if (!key) return
    try {
      const segRes = await http.get<SegmentApi>(`/api/segments/${key}`)
      const data = segRes.data
      if (!data || typeof data !== 'object' || !data.id) {
        setSegment(null)
        setError('not_found')
        return
      }
      setSegment(data)
      setError(null)

      const auditRes = await http.get<AuditApi[]>(
        `/api/audit-log?target=${encodeURIComponent(key)}&limit=20`,
      )
      const arr = Array.isArray(auditRes.data) ? auditRes.data : []
      setAudit(
        arr.map((a) => ({
          id: a.id,
          actor: a.actor_email ?? a.actor ?? 'system',
          action: toAuditAction(a.action),
          target: a.target ?? '',
          created_at: a.occurred_at ?? new Date().toISOString(),
          message: a.message ?? '',
        })),
      )

      // "Used in" must only list flags whose targeting rules actually
      // reference this segment — listing every flag was misleading. The
      // list endpoint omits rules, so fetch each flag's detail (bounded).
      const flagsRes = await http.get<FlagApi[]>('/api/flags')
      const flagsArr = Array.isArray(flagsRes.data) ? flagsRes.data : []
      const details = await Promise.all(
        flagsArr.slice(0, 25).map(async (f) => {
          try {
            const res = await http.get<FlagApi>(`/api/flags/${f.key}`)
            return res.data ?? null
          } catch (_error) {
            return null
          }
        }),
      )
      setFlags(
        details.filter((d): d is FlagApi => d != null && referencesSegment(d.rules, data.key)),
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : 'load failed')
    }
  }, [http, key])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        await reload()
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [reload])

  const onAddRule = async () => {
    if (!segment) return
    setSavingRule(true)
    try {
      const value =
        ruleOp === 'in'
          ? ruleValue
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : [ruleValue.trim()]
      const next = [
        ...(Array.isArray(segment.conditions) ? segment.conditions : []),
        { attribute: ruleAttr, operator: ruleOp, value },
      ]
      await http.put(`/api/segments/${segment.id}`, { conditions: next })
      void track({
        name: 'segment.rule_added',
        properties: {
          segment_id: segment.id,
          key: segment.key,
          attribute: ruleAttr,
          operator: ruleOp,
        },
      })
      setShowAddRule(false)
      setRuleValue('US, CA')
      await reload()
    } finally {
      setSavingRule(false)
    }
  }

  const onRemoveRule = async (idx: number) => {
    if (!segment) return
    const conds = Array.isArray(segment.conditions) ? segment.conditions : []
    const next = conds.filter((_, i) => i !== idx)
    await http.put(`/api/segments/${segment.id}`, { conditions: next })
    void track({
      name: 'segment.rule_removed',
      properties: { segment_id: segment.id, key: segment.key },
    })
    await reload()
  }

  const onSaveDescription = async () => {
    if (!segment || pendingDescription === null) return
    setSavingSegment(true)
    try {
      await http.put(`/api/segments/${segment.id}`, { description: pendingDescription })
      void track({
        name: 'segment.updated',
        properties: { segment_id: segment.id, key: segment.key, fields: ['description'] },
      })
      setPendingDescription(null)
      await reload()
    } finally {
      setSavingSegment(false)
    }
  }

  const onDelete = async () => {
    if (!segment) return
    await http.delete(`/api/segments/${segment.id}`)
    void track({
      name: 'segment.deleted',
      properties: { segment_id: segment.id, key: segment.key },
    })
    navigate('/segments')
  }

  if (loading) {
    return (
      <div className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }))}>
        <p className={cm.textMuted}>
          {t('segmentDetail.loading', {}, { defaultValue: 'Loading segment…' })}
        </p>
      </div>
    )
  }

  if (!segment) {
    return (
      <div className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }))}>
        <p className={cm.cn(cm.textSize('sm'))} style={{ color: 'var(--color-error-chip-text)' }}>
          {error === 'not_found'
            ? t(
                'segmentDetail.notFound',
                { key: key ?? '' },
                { defaultValue: 'Segment {{key}} not found.' },
              )
            : t(
                'segmentDetail.error',
                { message: error ?? '' },
                { defaultValue: 'Could not load segment ({{message}}).' },
              )}
        </p>
        <Link
          to="/segments"
          className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'))}
          style={{ color: 'var(--color-text-link)' }}
        >
          ← {t('segmentDetail.backToSegments', {}, { defaultValue: 'Back to segments' })}
        </Link>
      </div>
    )
  }

  const rules = toRuleRows(segment.conditions)
  const description = pendingDescription ?? segment.description ?? ''
  const dirtyDescription = pendingDescription !== null

  return (
    <div
      className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }))}
      data-mol-id="page-segment-detail"
    >
      <div>
        <nav
          className={cm.flex({ align: 'center', gap: 'xs' })}
          aria-label={t('nav.breadcrumb', {}, { defaultValue: 'Breadcrumb' })}
        >
          <Link
            to="/segments"
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).opacity(80),
              cm.transition('opacity'),
            )}
          >
            {t('segmentDetail.crumb.segments', {}, { defaultValue: 'Segments' })}
          </Link>
          <span className={cm.cn(cm.textColor('on-surface-variant'))} aria-hidden="true">
            /
          </span>
          <span
            className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'), cm.textColor('on-surface'))}
          >
            {segment.key}
          </span>
        </nav>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'md' }),
            cm.sp('mt', 2),
          )}
        >
          <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
            <p
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize('2xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {segment.key}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
                cm.sp('mt', 1),
              )}
            >
              {segment.name}
            </h1>
            <textarea
              className={cm.cn(
                cm.sp('mt', 2),
                cm.w('full'),
                cm.maxW('2xl'),
                cm.cornerRadius('md'),
                cm.sp('p', 2),
                cm.textSize('sm'),
              )}
              style={{
                backgroundColor: 'var(--color-code-block)',
                border: '1px solid rgba(30, 41, 59, 0.7)',
                color: 'var(--color-text-code)',
              }}
              rows={2}
              value={description}
              onChange={(e) => setPendingDescription(e.target.value)}
              data-mol-id="segment-detail-description"
              aria-label={t(
                'segmentDetail.descriptionAria',
                {},
                { defaultValue: 'Segment description' },
              )}
            />
            {dirtyDescription ? (
              <button
                type="button"
                onClick={() => void onSaveDescription()}
                disabled={savingSegment}
                className={cm.cn(
                  cm.sp('mt', 2),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.cornerRadius('md'),
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.fontFamily('mono'),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
                style={{
                  backgroundColor: 'var(--color-primary)',
                  color: 'var(--color-on-primary-cta)',
                }}
                data-mol-id="segment-detail-save-description"
              >
                {savingSegment
                  ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                  : t('segmentDetail.save', {}, { defaultValue: 'Save description' })}
              </button>
            ) : null}
          </div>
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'end', gap: 'sm' }),
              cm.flexShrink(0),
            )}
          >
            {/* Two-step destructive action: arm → confirm label → commit.
                Escape disarms, 6s auto-disarm, aria-live announces the arm. */}
            <ConfirmButton
              label={t('segmentDetail.delete', {}, { defaultValue: 'Delete segment' })}
              confirmLabel={t(
                'segmentDetail.deleteConfirm',
                { key: segment.key },
                { defaultValue: 'Delete segment {{key}}?' },
              )}
              onConfirm={onDelete}
              color="error"
              size="sm"
              disarmSeconds={6}
              data-mol-id="segment-detail-delete"
            />
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div
        className={cm.cn(cm.cornerRadius('xl'))}
        style={{
          backgroundColor: 'var(--color-surface)',
          border: '1px solid rgba(30, 41, 59, 0.7)',
        }}
      >
        <div
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(1),
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.borderWidth(undefined, 'bottom'),
            cm.overflow('auto', 'x'),
          )}
          style={{ borderColor: 'rgba(30, 41, 59, 0.7)' }}
        >
          {TABS.map((label) => {
            const active = tab === label
            return (
              <button
                key={label}
                type="button"
                onClick={() => setTab(label)}
                className={cm.cn(
                  cm.cornerRadius('md'),
                  cm.sp('px', 3),
                  cm.sp('py', 1.5),
                  cm.fontFamily('mono'),
                  cm.textSize('xs'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.transition('colors'),
                  cm.whiteSpace('nowrap'),
                )}
                style={
                  active
                    ? {
                        backgroundColor: 'var(--color-emerald-chip-bg)',
                        color: 'var(--color-env-filter-active-text)',
                        fontWeight: 700,
                      }
                    : { color: 'var(--color-text-muted)' }
                }
                data-mol-id={`segment-detail-tab-${label}`}
              >
                {t(`segmentDetail.tab.${label}`, {}, { defaultValue: label.replace('_', ' ') })}
              </button>
            )
          })}
        </div>

        <div className={cm.cn(cm.sp('p', 5))}>
          {tab === 'rules' ? (
            <div>
              <div
                className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 4))}
              >
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'segmentDetail.rules.intro',
                    { count: rules.length },
                    {
                      defaultValue: '{{count}} predicates. Users matching all of them are members.',
                    },
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => setShowAddRule((v) => !v)}
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(1.5),
                    cm.cornerRadius('md'),
                    cm.sp('px', 3),
                    cm.sp('py', 1.5),
                    cm.fontFamily('mono'),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                  )}
                  style={{
                    backgroundColor: 'var(--color-accent-chip-bg)',
                    color: 'var(--color-accent-chip-text)',
                  }}
                  data-mol-id="segment-detail-toggle-add-rule"
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                    aria-hidden="true"
                  >
                    add
                  </span>
                  {showAddRule
                    ? t('common.cancel', {}, { defaultValue: 'Cancel' })
                    : t('segmentDetail.addRule', {}, { defaultValue: 'Add rule' })}
                </button>
              </div>

              {showAddRule ? (
                <div
                  className={cm.cn(
                    cm.sp('p', 4),
                    cm.sp('mb', 4),
                    cm.display('grid'),
                    cm.gap(3),
                    cm.when({ from: 'sm' }).gridTemplate([{ fr: 1 }, { fr: 1 }, { fr: 2 }, 'auto']),
                    cm.cornerRadius('md'),
                  )}
                  style={{
                    backgroundColor: 'var(--color-surface-secondary)',
                    border: '1px solid rgba(30, 41, 59, 0.8)',
                  }}
                  data-mol-id="segment-detail-add-rule-form"
                >
                  <input
                    value={ruleAttr}
                    onChange={(e) => setRuleAttr(e.target.value)}
                    placeholder={t('rules.attributePh', {}, { defaultValue: 'attribute' })}
                    className={cm.cn(
                      cm.h(9),
                      cm.cornerRadius('md'),
                      cm.sp('px', 2),
                      cm.fontFamily('mono'),
                      cm.textSize('sm'),
                    )}
                    style={{
                      backgroundColor: 'var(--color-code-block)',
                      border: '1px solid rgba(30, 41, 59, 0.8)',
                      color: 'var(--color-text-code)',
                    }}
                    aria-label={t('rules.attribute', {}, { defaultValue: 'Attribute' })}
                  />
                  <select
                    value={ruleOp}
                    onChange={(e) => setRuleOp(e.target.value as (typeof OPERATORS)[number])}
                    className={cm.cn(
                      cm.h(9),
                      cm.cornerRadius('md'),
                      cm.sp('px', 2),
                      cm.fontFamily('mono'),
                      cm.textSize('sm'),
                    )}
                    style={{
                      backgroundColor: 'var(--color-code-block)',
                      border: '1px solid rgba(30, 41, 59, 0.8)',
                      color: 'var(--color-text-code)',
                    }}
                    aria-label={t('rules.operator', {}, { defaultValue: 'Operator' })}
                  >
                    {OPERATORS.map((op) => (
                      <option key={op} value={op}>
                        {op}
                      </option>
                    ))}
                  </select>
                  <input
                    value={ruleValue}
                    onChange={(e) => setRuleValue(e.target.value)}
                    placeholder={t(
                      'segmentDetail.valuePh',
                      {},
                      { defaultValue: 'value (comma for in)' },
                    )}
                    className={cm.cn(
                      cm.h(9),
                      cm.cornerRadius('md'),
                      cm.sp('px', 2),
                      cm.fontFamily('mono'),
                      cm.textSize('sm'),
                    )}
                    style={{
                      backgroundColor: 'var(--color-code-block)',
                      border: '1px solid rgba(30, 41, 59, 0.8)',
                      color: 'var(--color-text-code)',
                    }}
                    aria-label={t('rules.value', {}, { defaultValue: 'Value' })}
                  />
                  <button
                    type="button"
                    onClick={() => void onAddRule()}
                    disabled={savingRule}
                    className={cm.cn(
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.cornerRadius('md'),
                      cm.sp('px', 4),
                      cm.sp('py', 2),
                      cm.fontFamily('mono'),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.when({ on: 'disabled' }).opacity(50),
                    )}
                    style={{
                      backgroundColor: 'var(--color-primary)',
                      color: 'var(--color-on-primary-cta)',
                    }}
                    data-mol-id="segment-detail-save-rule"
                  >
                    {savingRule
                      ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                      : t('segmentDetail.saveRule', {}, { defaultValue: 'Save rule' })}
                  </button>
                </div>
              ) : null}

              {rules.length === 0 ? (
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'segmentDetail.noRules',
                    {},
                    { defaultValue: 'No predicates yet — add one above.' },
                  )}
                </p>
              ) : (
                <ul className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
                  {rules.map((rule, idx) => (
                    <li
                      key={rule.id}
                      className={cm.cn(cm.cornerRadius('lg'), cm.sp('p', 4))}
                      style={{
                        backgroundColor: 'var(--color-surface-secondary)',
                        border: '1px solid rgba(30, 41, 59, 0.7)',
                      }}
                    >
                      <div className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
                        <span
                          className={cm.cn(
                            cm.fontFamily('mono'),
                            cm.textSize('sm'),
                            cm.cornerRadius('default'),
                            cm.sp('px', 2),
                            cm.sp('py', 1),
                          )}
                          style={{
                            backgroundColor: 'var(--color-emerald-chip-bg)',
                            color: 'var(--color-emerald-chip-text)',
                          }}
                        >
                          {rule.attribute}
                        </span>
                        <span
                          className={cm.cn(
                            cm.fontFamily('mono'),
                            cm.textSize('xs'),
                            cm.fontWeight('bold'),
                            cm.textColor('on-surface-variant'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                          )}
                        >
                          {rule.operator}
                        </span>
                        <span
                          className={cm.cn(
                            cm.fontFamily('mono'),
                            cm.textSize('sm'),
                            cm.textColor('on-surface'),
                          )}
                        >
                          [{rule.values.map((v) => `"${v}"`).join(', ')}]
                        </span>
                        <button
                          type="button"
                          onClick={() => void onRemoveRule(idx)}
                          className={cm.cn(
                            cm.sp('ml', 'auto'),
                            cm.display('inline-flex'),
                            cm.alignItems('center'),
                            cm.cornerRadius('md'),
                            cm.sp('p', 1),
                            cm.textColor('on-surface-variant'),
                            cm.when({ on: 'hover' }).textColor('on-surface'),
                            cm.transition('colors'),
                          )}
                          aria-label={t(
                            'segmentDetail.removeRuleAria',
                            {},
                            { defaultValue: 'Remove rule' },
                          )}
                          data-mol-id={`segment-detail-remove-rule-${idx}`}
                        >
                          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
                            delete
                          </span>
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}

          {tab === 'used_in' ? (
            flags.length === 0 ? (
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'segmentDetail.noFlags',
                  {},
                  {
                    defaultValue:
                      "No flags yet. Reference this segment from a flag's targeting rule.",
                  },
                )}
              </p>
            ) : (
              <ul className={cm.cn(cm.spaceBetween(2, 'vertical'))}>
                {flags.map((flag) => (
                  <li
                    key={flag.id}
                    className={cm.cn(
                      cm.cornerRadius('lg'),
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(3),
                    )}
                    style={{
                      backgroundColor: 'var(--color-surface-secondary)',
                      border: '1px solid rgba(30, 41, 59, 0.7)',
                    }}
                  >
                    <Link
                      to={`/flags/${flag.key}`}
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.textColor('on-surface'),
                        cm.flexFactor(1),
                        cm.when({ on: 'hover' }).opacity(80),
                        cm.textTruncate,
                      )}
                    >
                      {flag.key}
                    </Link>
                    <span
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 11 }),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {flag.environment ?? 'production'}
                    </span>
                    <span
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.sp('px', 2),
                        cm.sp('py', 0.5),
                        cm.cornerRadius('full'),
                      )}
                      style={
                        flag.is_enabled
                          ? {
                              backgroundColor: 'var(--color-emerald-chip-bg)',
                              color: 'var(--color-emerald-chip-text)',
                            }
                          : {
                              backgroundColor: 'var(--color-surface-container-high)',
                              color: 'var(--color-text-muted)',
                            }
                      }
                    >
                      {flag.is_enabled
                        ? t('segmentDetail.flagOn', {}, { defaultValue: 'on' })
                        : t('segmentDetail.flagOff', {}, { defaultValue: 'off' })}
                    </span>
                  </li>
                ))}
              </ul>
            )
          ) : null}

          {tab === 'audit' ? (
            audit.length === 0 ? (
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'segmentDetail.noAudit',
                  {},
                  { defaultValue: 'No history for this segment yet.' },
                )}
              </p>
            ) : (
              <ul>
                {audit.map((entry, i, arr) => (
                  <AuditEntry key={entry.id} entry={entry} noBorder={i === arr.length - 1} />
                ))}
              </ul>
            )
          ) : null}
        </div>
      </div>
    </div>
  )
}
