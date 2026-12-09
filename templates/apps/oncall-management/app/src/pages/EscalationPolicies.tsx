import { useCallback, useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BRAND_COLOR } from '../branding.js'
import { unwrapList } from '../lib/unwrap.js'

interface RosterMember {
  id: string
  name: string
  email: string
}

interface PolicyRule {
  id?: string
  position: number
  notify_member_id: string | null
  notify_member_name?: string | null
  notify_channel: string | null
  wait_minutes: number
}

interface PolicyRow {
  id: string
  name: string
  description: string
  repeat_cycles: number
  is_active: boolean
  rules: PolicyRule[]
}

interface DraftRule {
  notify_member_id: string
  notify_channel: string
  wait_minutes: number
}

const emptyDraftRule = (): DraftRule => ({
  notify_member_id: '',
  notify_channel: '',
  wait_minutes: 0,
})

export function EscalationPolicies() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [policies, setPolicies] = useState<PolicyRow[]>([])
  const [team, setTeam] = useState<RosterMember[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // create-form state
  const [name, setName] = useState('')
  const [repeatCycles, setRepeatCycles] = useState(1)
  const [draftRules, setDraftRules] = useState<DraftRule[]>([emptyDraftRule()])

  const refetch = useCallback(() => {
    setLoading(true)
    return http
      .get('/api/escalation-policies')
      .then((res) => setPolicies(unwrapList<PolicyRow>(res)))
      .catch(() =>
        setError(
          t('policies.loadError', {}, { defaultValue: "Couldn't load escalation policies." }),
        ),
      )
      .finally(() => setLoading(false))
  }, [http, t])

  useEffect(() => {
    refetch()
  }, [refetch])

  useEffect(() => {
    http
      .get('/api/team')
      .then((res) => {
        const data = res.data
        const rows = Array.isArray(data)
          ? data
          : ((data as { members?: RosterMember[] })?.members ?? [])
        setTeam(
          rows
            .filter(
              (m) =>
                String((m as { member_status?: string }).member_status ?? 'active') === 'active',
            )
            .map((m) => ({
              id: String(m.id),
              name: String(m.name ?? m.email ?? 'Responder'),
              email: String(m.email ?? ''),
            })),
        )
      })
      .catch(() => {})
  }, [http])

  const onCreate = async () => {
    if (!name.trim()) return
    setSaving(true)
    setError(null)
    try {
      await http.post('/api/escalation-policies', {
        name: name.trim(),
        repeat_cycles: repeatCycles,
        rules: draftRules
          .filter((r) => r.notify_member_id || r.notify_channel.trim())
          .map((r) => ({
            notify_member_id: r.notify_member_id || null,
            notify_channel: r.notify_channel.trim() || null,
            wait_minutes: r.wait_minutes,
          })),
      })
      setName('')
      setRepeatCycles(1)
      setDraftRules([emptyDraftRule()])
      void track({
        name: 'escalation_policy.created',
        properties: { name: name.trim(), rule_count: draftRules.length },
      })
      await refetch()
    } catch (_error) {
      setError(t('policies.createError', {}, { defaultValue: "Couldn't create the policy." }))
    } finally {
      setSaving(false)
    }
  }

  /** Toggle a policy's is_active flag. */
  const toggleActive = async (policy: PolicyRow) => {
    setSaving(true)
    setError(null)
    try {
      await http.put(`/api/escalation-policies/${policy.id}`, { is_active: !policy.is_active })
      void track({
        name: 'escalation_policy.updated',
        properties: { policy_id: policy.id, is_active: !policy.is_active },
      })
      await refetch()
    } catch (_error) {
      setError(t('policies.updateError', {}, { defaultValue: "Couldn't update the policy." }))
    } finally {
      setSaving(false)
    }
  }

  /** Two-step inline confirm for the destructive delete. */
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  const deletePolicy = async (policy: PolicyRow) => {
    if (confirmDeleteId !== policy.id) {
      setConfirmDeleteId(policy.id)
      return
    }
    setConfirmDeleteId(null)
    setSaving(true)
    setError(null)
    try {
      await http.delete(`/api/escalation-policies/${policy.id}`)
      void track({
        name: 'escalation_policy.deleted',
        properties: { policy_id: policy.id },
      })
      await refetch()
    } catch (_error) {
      setError(t('policies.deleteError', {}, { defaultValue: "Couldn't delete the policy." }))
    } finally {
      setSaving(false)
    }
  }

  const ruleTargetLabel = (rule: PolicyRule | DraftRule): string => {
    if ('notify_member_name' in rule && rule.notify_member_name) return rule.notify_member_name
    if (rule.notify_member_id) {
      return team.find((m) => m.id === rule.notify_member_id)?.name ?? 'responder'
    }
    return rule.notify_channel || '—'
  }

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8))}>
      <header className={cm.cn(cm.sp('mb', 8))}>
        <p
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.sp('mb', 2),
          )}
          style={{ color: BRAND_COLOR }}
        >
          {t('policies.eyebrow', {}, { defaultValue: '$ klaxon escalation cat' })}
        </p>
        <h1
          className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
          style={{ color: 'var(--color-text)' }}
        >
          {t('nav.escalationPolicies', {}, { defaultValue: 'Escalation Policies' })}
        </h1>
        <p
          className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1))}
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {t(
            'policies.subheading',
            {},
            {
              defaultValue: 'Ordered ladders: notify someone, wait N minutes, page the next layer.',
            },
          )}
        </p>
      </header>

      {error ? (
        <p
          className={cm.cn(
            cm.sp('py', 4),
            cm.sp('px', 4),
            cm.cornerRadius('md'),
            cm.textSize('xs'),
            cm.sp('mb', 4),
          )}
          style={{
            color: 'var(--color-severity-warning)',
            backgroundColor: 'var(--color-severity-warning-light)',
            border: '1px solid var(--color-severity-warning)',
          }}
        >
          {error}
        </p>
      ) : null}

      {loading ? (
        <p
          className={cm.cn(cm.sp('py', 16), cm.textCenter)}
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {t('policies.loading', {}, { defaultValue: 'Loading policies…' })}
        </p>
      ) : policies.length === 0 ? (
        <div
          className={cm.cn(
            cm.sp('py', 16),
            cm.textAlign('center'),
            cm.sp('mb', 8),
            cm.cornerRadius('xl'),
          )}
          style={{
            color: 'var(--color-text-secondary)',
            backgroundColor: 'var(--color-surface)',
            border: '1px dashed var(--color-border)',
          }}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize('5xl'),
              cm.opacity(40),
              cm.sp('mb', 3),
              cm.display('inline-block'),
            )}
            aria-hidden="true"
          >
            moving
          </span>
          <p className={cm.cn(cm.textSize('sm'))}>
            {t(
              'policies.empty',
              {},
              {
                defaultValue:
                  'No escalation policies yet — create one below so pages have a ladder to climb.',
              },
            )}
          </p>
        </div>
      ) : (
        <ul className={cm.cn(cm.spaceBetween(4, 'vertical'), cm.sp('mb', 8))}>
          {policies.map((policy) => (
            <li
              key={policy.id}
              data-mol-id={`policy-card-${policy.id}`}
              className={cm.cn(cm.cornerRadius('xl'), cm.sp('p', 5))}
              style={{
                backgroundColor: 'var(--color-surface)',
                border: `1px solid ${policy.is_active ? 'var(--color-border)' : 'var(--color-border-subtle)'}`,
                opacity: policy.is_active ? 1 : 0.7,
              }}
            >
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('start'),
                  cm.justifyContent('between'),
                  cm.gap(4),
                  cm.flexWrap('wrap'),
                )}
              >
                <div>
                  <h2
                    className={cm.cn(
                      cm.textSize('lg'),
                      cm.fontWeight('bold'),
                      cm.letterSpacing('tight'),
                    )}
                    style={{ color: 'var(--color-text)' }}
                  >
                    {policy.name}
                  </h2>
                  <p
                    className={cm.cn(cm.textSize('sm'), cm.sp('mt', 0.5))}
                    style={{ color: 'var(--color-text-secondary)' }}
                  >
                    {policy.description}
                  </p>
                </div>
                <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
                  <span
                    className={cm.cn(
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(1),
                      cm.sp('px', 2),
                      cm.sp('py', 0.5),
                      cm.cornerRadius('full'),
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 9 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                    style={{
                      backgroundColor: policy.is_active
                        ? 'var(--color-severity-resolved-light)'
                        : 'color-mix(in srgb, var(--color-severity-muted) 12%, transparent)',
                      color: policy.is_active
                        ? 'var(--color-severity-resolved)'
                        : 'var(--color-text-secondary)',
                    }}
                  >
                    {policy.is_active
                      ? t('policies.active', {}, { defaultValue: 'active' })
                      : t('policies.paused', {}, { defaultValue: 'paused' })}
                  </span>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => toggleActive(policy)}
                    data-mol-id={`policy-toggle-${policy.id}`}
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 1.5),
                      cm.cornerRadius('md'),
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.borderWidth(),
                      cm.when({ on: 'disabled' }).opacity(50),
                    )}
                    style={{
                      borderColor: 'var(--color-border-secondary)',
                      color: 'var(--color-text)',
                    }}
                  >
                    {policy.is_active
                      ? t('policies.pause', {}, { defaultValue: 'Pause' })
                      : t('policies.activate', {}, { defaultValue: 'Activate' })}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => deletePolicy(policy)}
                    data-mol-id={`policy-delete-${policy.id}`}
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 1.5),
                      cm.cornerRadius('md'),
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.borderWidth(),
                      cm.when({ on: 'disabled' }).opacity(50),
                    )}
                    style={{
                      borderColor: 'var(--color-severity-critical)',
                      color: 'var(--color-severity-critical)',
                    }}
                  >
                    {confirmDeleteId === policy.id
                      ? t('common.confirmDelete', {}, { defaultValue: 'Confirm delete' })
                      : t('common.delete', {}, { defaultValue: 'Delete' })}
                  </button>
                </div>
              </div>

              <ol className={cm.cn(cm.sp('mt', 4), cm.spaceBetween(0, 'vertical'))}>
                {policy.rules.map((rule, idx) => (
                  <li
                    key={rule.id ?? idx}
                    className={cm.cn(
                      cm.position('relative'),
                      cm.display('flex'),
                      cm.gap(3),
                      cm.sp('pb', 3),
                    )}
                  >
                    {idx < policy.rules.length - 1 ? (
                      <span
                        className={cm.cn(
                          cm.position('absolute'),
                          cm.offset('left', { px: 13 }),
                          cm.offset('top', 7),
                          cm.offset('bottom', 0),
                          cm.w('px'),
                        )}
                        style={{ backgroundColor: 'var(--color-border-secondary)' }}
                        aria-hidden="true"
                      />
                    ) : null}
                    <span
                      className={cm.cn(
                        cm.h(7),
                        cm.w(7),
                        cm.flexShrink(0),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                        cm.cornerRadius('full'),
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 11 }),
                        cm.fontWeight('black'),
                        cm.zIndex(10),
                      )}
                      style={{
                        backgroundColor: 'var(--color-background-tertiary)',
                        border: '1px solid var(--color-border-secondary)',
                        color: BRAND_COLOR,
                      }}
                    >
                      {rule.position + 1}
                    </span>
                    <div
                      className={cm.cn(
                        cm.flexFactor(1),
                        cm.cornerRadius('lg'),
                        cm.sp('px', 4),
                        cm.sp('py', 2),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.gap(3),
                        cm.flexWrap('wrap'),
                      )}
                      style={{ backgroundColor: 'var(--color-background-tertiary)' }}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                        style={{ color: BRAND_COLOR }}
                        aria-hidden="true"
                      >
                        {rule.notify_member_id ? 'person' : 'campaign'}
                      </span>
                      <span
                        className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'))}
                        style={{ color: 'var(--color-text)' }}
                      >
                        {ruleTargetLabel(rule)}
                      </span>
                      <span
                        className={cm.cn(
                          cm.sp('ml', 'auto'),
                          cm.fontFamily('mono'),
                          cm.textSize({ px: 11 }),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                        )}
                        style={{ color: 'var(--color-text-secondary)' }}
                      >
                        {rule.wait_minutes === 0
                          ? t('policies.immediately', {}, { defaultValue: 'page immediately' })
                          : t(
                              'policies.waitThen',
                              { minutes: rule.wait_minutes },
                              { defaultValue: 'then wait {{minutes}}m' },
                            )}
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
              <p
                className={cm.cn(cm.sp('mt', 2), cm.fontFamily('mono'), cm.textSize({ px: 11 }))}
                style={{ color: 'var(--color-text-tertiary)' }}
              >
                {t(
                  'policies.repeatNote',
                  { cycles: policy.repeat_cycles },
                  { defaultValue: 'the whole ladder repeats up to {{cycles}}× before giving up' },
                )}
              </p>
            </li>
          ))}
        </ul>
      )}

      {/* Create policy */}
      <section
        className={cm.cn(cm.cornerRadius('xl'), cm.sp('p', 5))}
        style={{
          backgroundColor: 'var(--color-surface)',
          border: '1px solid var(--color-border)',
        }}
      >
        <h2
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
            cm.sp('mb', 4),
          )}
          style={{ color: 'var(--color-text)' }}
        >
          {t('policies.createNew', {}, { defaultValue: 'Create Escalation Ladder' })}
        </h2>
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gap(4),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.sp('mb', 4),
          )}
        >
          <div>
            <label
              htmlFor="policy-name"
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.display('block'),
                cm.sp('mb', 1.5),
              )}
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {t('policies.nameLabel', {}, { defaultValue: 'Name' })}
            </label>
            <input
              id="policy-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.cornerRadius('md'),
                cm.textSize('sm'),
                cm.outline('none'),
              )}
              style={{
                backgroundColor: 'var(--color-input-background)',
                border: '1px solid var(--color-border)',
                color: 'var(--color-text)',
              }}
              placeholder={t(
                'policies.namePlaceholder',
                {},
                { defaultValue: 'e.g. Sev1 war path' },
              )}
              data-mol-id="policy-name-input"
            />
          </div>
          <div>
            <label
              htmlFor="policy-repeat"
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.display('block'),
                cm.sp('mb', 1.5),
              )}
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {t('policies.repeatLabel', {}, { defaultValue: 'Repeat cycles' })}
            </label>
            <input
              id="policy-repeat"
              type="number"
              min={1}
              max={10}
              value={repeatCycles}
              onChange={(e) =>
                setRepeatCycles(Math.max(1, Math.min(10, Number(e.target.value) || 1)))
              }
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.cornerRadius('md'),
                cm.textSize('sm'),
                cm.outline('none'),
              )}
              style={{
                backgroundColor: 'var(--color-input-background)',
                border: '1px solid var(--color-border)',
                color: 'var(--color-text)',
              }}
              data-mol-id="policy-repeat-input"
            />
          </div>
        </div>

        <p
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.sp('mb', 2),
          )}
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {t('policies.rulesLabel', {}, { defaultValue: 'Rules (in order)' })}
        </p>
        <div className={cm.cn(cm.spaceBetween(2, 'vertical'))}>
          {draftRules.map((rule, idx) => (
            <div
              key={idx}
              data-mol-id={`policy-draft-rule-${idx}`}
              className={cm.cn(
                cm.cornerRadius('lg'),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(3),
                cm.flexWrap('wrap'),
              )}
              style={{ backgroundColor: 'var(--color-background-tertiary)' }}
            >
              <span
                className={cm.cn(
                  cm.h(6),
                  cm.w(6),
                  cm.flexShrink(0),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.cornerRadius('full'),
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('black'),
                )}
                style={{ border: '1px solid var(--color-border-secondary)', color: BRAND_COLOR }}
              >
                {idx + 1}
              </span>
              <select
                value={rule.notify_member_id}
                onChange={(e) =>
                  setDraftRules((prev) =>
                    prev.map((r, i) =>
                      i === idx ? { ...r, notify_member_id: e.target.value } : r,
                    ),
                  )
                }
                aria-label={t('policies.notifyMember', {}, { defaultValue: 'Notify member' })}
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.cornerRadius('md'),
                  cm.textSize('sm'),
                  cm.outline('none'),
                )}
                style={{
                  backgroundColor: 'var(--color-input-background)',
                  border: '1px solid var(--color-border)',
                  color: 'var(--color-text)',
                }}
                data-mol-id={`policy-rule-member-${idx}`}
              >
                <option value="">
                  {t('policies.pickMember', {}, { defaultValue: 'Member…' })}
                </option>
                {team.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={rule.notify_channel}
                onChange={(e) =>
                  setDraftRules((prev) =>
                    prev.map((r, i) => (i === idx ? { ...r, notify_channel: e.target.value } : r)),
                  )
                }
                placeholder={t(
                  'policies.channelPlaceholder',
                  {},
                  { defaultValue: '…or channel (#incidents, ops@…)' },
                )}
                aria-label={t('policies.notifyChannel', {}, { defaultValue: 'Or notify channel' })}
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.cornerRadius('md'),
                  cm.textSize('sm'),
                  cm.outline('none'),
                  cm.flexFactor(1),
                  cm.minW({ rem: 12 }),
                )}
                style={{
                  backgroundColor: 'var(--color-input-background)',
                  border: '1px solid var(--color-border)',
                  color: 'var(--color-text)',
                }}
                data-mol-id={`policy-rule-channel-${idx}`}
              />
              <label
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(1.5),
                )}
                style={{ color: 'var(--color-text-secondary)' }}
              >
                {t('policies.wait', {}, { defaultValue: 'wait' })}
                <input
                  type="number"
                  min={0}
                  max={1440}
                  value={rule.wait_minutes}
                  onChange={(e) =>
                    setDraftRules((prev) =>
                      prev.map((r, i) =>
                        i === idx
                          ? { ...r, wait_minutes: Math.max(0, Number(e.target.value) || 0) }
                          : r,
                      ),
                    )
                  }
                  className={cm.cn(
                    cm.w(16),
                    cm.sp('px', 2),
                    cm.sp('py', 1.5),
                    cm.cornerRadius('md'),
                    cm.textSize('sm'),
                    cm.outline('none'),
                  )}
                  style={{
                    backgroundColor: 'var(--color-input-background)',
                    border: '1px solid var(--color-border)',
                    color: 'var(--color-text)',
                  }}
                  data-mol-id={`policy-rule-wait-${idx}`}
                />
                m
              </label>
            </div>
          ))}
        </div>
        <div
          className={cm.cn(cm.sp('mt', 3), cm.display('flex'), cm.alignItems('center'), cm.gap(2))}
        >
          <button
            type="button"
            onClick={() => setDraftRules((prev) => [...prev, emptyDraftRule()])}
            data-mol-id="policy-add-rule"
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 1.5),
              cm.cornerRadius('md'),
              cm.fontFamily('mono'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.borderWidth(),
            )}
            style={{ borderColor: 'var(--color-border-secondary)', color: 'var(--color-text)' }}
          >
            + {t('policies.addRule', {}, { defaultValue: 'Add rule' })}
          </button>
          <button
            type="button"
            disabled={!name.trim() || saving}
            onClick={onCreate}
            data-mol-id="policy-create-submit"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 1.5),
              cm.cornerRadius('md'),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.borderWidth(),
              cm.when({ on: 'disabled' }).opacity(50),
            )}
            style={{ borderColor: BRAND_COLOR, color: BRAND_COLOR }}
          >
            {saving
              ? t('policies.creating', {}, { defaultValue: 'Creating…' })
              : t('policies.createSubmit', {}, { defaultValue: 'Create policy' })}
          </button>
        </div>
      </section>
    </div>
  )
}
