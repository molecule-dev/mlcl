import { useEffect, useMemo, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

type Severity = 'high' | 'med' | 'low' | 'info' | 'warning'

interface CustomRuleRow {
  id: string
  name: string
  description: string | null
  language: string
  pattern: string
  severity: Severity
  enabled: boolean
}

const SEVERITY_OPTIONS: ReadonlyArray<Severity> = ['high', 'med', 'low', 'info', 'warning']

const SEVERITY_TINT: Record<Severity, string> = {
  get high() {
    return getClassMap().cn(getClassMap().bgColor('red-500', 15), getClassMap().textColor('error'))
  },
  get med() {
    return getClassMap().cn(
      getClassMap().bgColor('amber-500', 15),
      getClassMap().textColor('warning'),
    )
  },
  get low() {
    return getClassMap().cn(
      getClassMap().bgColor('violet-500', 15),
      getClassMap().textColor('violet-600'),
    )
  },
  get warning() {
    return getClassMap().cn(
      getClassMap().bgColor('amber-500', 15),
      getClassMap().textColor('warning'),
    )
  },
  get info() {
    return getClassMap().cn(
      getClassMap().bgColor('cyan-500', 15),
      getClassMap().textColor('cyan-600'),
    )
  },
}

interface NewRuleDraft {
  name: string
  description: string
  language: string
  pattern: string
  severity: Severity
}

const EMPTY_DRAFT: NewRuleDraft = {
  name: '',
  description: '',
  language: 'any',
  pattern: '',
  severity: 'warning',
}

// Built-in security presets shown alongside the user's own rules — read-only
// catalog entries the engine ships with (create your own via the form above).
const SECURITY_PRESETS = [
  {
    key: 'sqlInjection',
    title: 'SQL Injection Detection',
    description: 'Flags concatenated strings interpolated into SQL queries.',
    severityLabel: 'Critical',
    get severityClass() {
      return getClassMap().cn(
        getClassMap().bgColor('red-500', 15),
        getClassMap().textColor('error'),
      )
    },
    pattern: 'SELECT\\s+.*\\s+FROM\\s+.*\\s+WHERE\\s+.*\\+.*',
  },
  {
    key: 'hardcodedSecrets',
    title: 'Hardcoded Secrets',
    description: 'Catches API keys, tokens, and passwords committed in source.',
    severityLabel: 'Warning',
    get severityClass() {
      return getClassMap().cn(
        getClassMap().bgColor('amber-500', 15),
        getClassMap().textColor('warning'),
      )
    },
    pattern: '(?i)(api_key|password|secret)\\s*[=:]\\s*["\'][a-zA-Z0-9_-]{10,}["\']',
  },
  {
    key: 'idor',
    title: 'Insecure Direct Object Reference',
    description: 'Finds resource reads that skip an ownership check on the caller.',
    severityLabel: 'Critical',
    get severityClass() {
      return getClassMap().cn(
        getClassMap().bgColor('red-500', 15),
        getClassMap().textColor('error'),
      )
    },
    pattern: '(find|get)By(Id|User)\\(req\\.(params|query|body)\\.',
  },
] as const

const AI_SUGGESTIONS = [
  'Anchor patterns with word boundaries (\\b) so identifiers like userId do not match user.',
  'Prefer severity "warning" for style-level rules so must-fix signal stays loud.',
  'Scope language-specific rules with the language field instead of mega-patterns.',
] as const

export function RulesEditor() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [rules, setRules] = useState<CustomRuleRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const [pendingChanges, setPendingChanges] = useState<Record<string, Partial<CustomRuleRow>>>({})
  const [draft, setDraft] = useState<NewRuleDraft>(EMPTY_DRAFT)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [showSuggestions, setShowSuggestions] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    http
      .get('/api/custom-rules')
      .catch(() => null)
      .then((res) => {
        if (!cancelled) setRules(unwrapList<CustomRuleRow>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('rulesEditor.loadError', {}, { defaultValue: 'Failed to load rules.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const enabledRules = useMemo(() => rules.filter((r) => r.enabled), [rules])

  const queueChange = (id: string, change: Partial<CustomRuleRow>) => {
    setPendingChanges((prev) => ({ ...prev, [id]: { ...prev[id], ...change } }))
  }

  const toggle = (id: string) => {
    setRules((prev) => prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)))
    const next = rules.find((r) => r.id === id)
    if (next) queueChange(id, { enabled: !next.enabled })
  }

  const setSeverity = (id: string, severity: Severity) => {
    setRules((prev) => prev.map((r) => (r.id === id ? { ...r, severity } : r)))
    queueChange(id, { severity })
  }

  const handleSave = async () => {
    setSaving(true)
    setError(null)
    try {
      const ids = Object.keys(pendingChanges)
      await Promise.all(ids.map((id) => http.put(`/api/custom-rules/${id}`, pendingChanges[id])))
      track({
        name: 'rule.updated',
        properties: { rule_count: ids.length },
      })
      setPendingChanges({})
      setSavedAt(new Date().toISOString())
    } catch (err) {
      console.error('[rules-editor] save failed', err)
      setError(t('rulesEditor.saveError', {}, { defaultValue: 'Failed to save policy.' }))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    setError(null)
    const previous = rules
    setRules((prev) => prev.filter((r) => r.id !== id))
    try {
      await http.delete(`/api/custom-rules/${id}`)
      track({
        name: 'rule.deleted',
        properties: { rule_id: id },
      })
    } catch (err) {
      console.error('[rules-editor] delete failed', err)
      setRules(previous)
      setError(t('rulesEditor.deleteError', {}, { defaultValue: 'Failed to delete rule.' }))
    }
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreateError(null)
    if (!draft.name.trim() || !draft.pattern.trim()) {
      setCreateError(
        t('rulesEditor.createMissing', {}, { defaultValue: 'Name and pattern are required.' }),
      )
      return
    }
    try {
      new RegExp(draft.pattern)
    } catch (_error) {
      // SyntaxError from invalid regex is the expected signal; error message is shown to user below
      setCreateError(
        t(
          'rulesEditor.invalidRegex',
          {},
          { defaultValue: 'Pattern must be a valid regular expression.' },
        ),
      )
      return
    }
    setCreating(true)
    try {
      const res = await http.post('/api/custom-rules', {
        name: draft.name.trim(),
        description: draft.description.trim() || undefined,
        language: draft.language.trim() || 'any',
        pattern: draft.pattern,
        severity: draft.severity,
        enabled: true,
      })
      const created = unwrapSingle<CustomRuleRow>(res)
      if (created) {
        setRules((prev) => [created, ...prev])
      } else {
        const refreshed = await http.get('/api/custom-rules').catch(() => null)
        setRules(unwrapList<CustomRuleRow>(refreshed))
      }
      setDraft(EMPTY_DRAFT)
      track({
        name: 'rule.created',
        properties: {
          rule_id: created?.id,
          language: draft.language.trim() || 'any',
          severity: draft.severity,
        },
      })
    } catch (err) {
      console.error('[rules-editor] create failed', err)
      const message = err instanceof Error ? err.message : ''
      setCreateError(
        message.includes('Invalid')
          ? t(
              'rulesEditor.invalidRegex',
              {},
              { defaultValue: 'Pattern must be a valid regular expression.' },
            )
          : t('rulesEditor.createError', {}, { defaultValue: 'Failed to create rule.' }),
      )
    } finally {
      setCreating(false)
    }
  }

  const dirty = Object.keys(pendingChanges).length > 0

  return (
    <div className={cm.cn(cm.flex1, cm.sp('px', 8), cm.sp('py', 8), cm.stack(8))}>
      <header
        className={cm.flex({ align: 'baseline', justify: 'between', wrap: 'wrap', gap: 'md' })}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
              cm.fontFamily('mono'),
            )}
          >
            {t(
              'rulesEditor.eyebrow',
              { appName: APP_NAME },
              { defaultValue: '{{appName}} · review policy' },
            )}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('bold'),
              cm.sp('mt', 1),
              cm.letterSpacing('tight'),
            )}
          >
            {t('rulesEditor.heading', {}, { defaultValue: 'Rule editor' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {t(
              'rulesEditor.subheading',
              { appName: APP_NAME },
              {
                defaultValue:
                  'Curate the lint rules {{appName}} enforces and tune severities per category.',
              },
            )}
          </p>
        </div>
        <button
          type="button"
          disabled={!dirty || saving}
          onClick={handleSave}
          data-mol-id="rules-save-btn"
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.cornerRadius('full'),
            cm.bgColor('primary-dark'),
            cm.textColor('white'),
            cm.when({ on: 'hover' }).opacity(90),
            cm.transition('opacity'),
            cm.shadow('sm'),
            cm.when({ on: 'disabled' }).opacity(50),
          )}
        >
          {saving
            ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
            : t('rulesEditor.saveCta', {}, { defaultValue: 'Save policy' })}
        </button>
      </header>

      {error ? (
        <p
          className={cm.cn(cm.sp('py', 4), cm.textCenter, cm.textColor('error'))}
          data-mol-id="rules-error"
        >
          {error}
        </p>
      ) : null}

      {savedAt ? (
        <p
          className={cm.cn(cm.textSize('xs'), cm.textColor('success'), cm.fontFamily('mono'))}
          data-mol-id="rules-saved-at"
        >
          {t(
            'rulesEditor.savedAt',
            { time: new Date(savedAt).toLocaleTimeString() },
            { defaultValue: 'Saved {{time}}' },
          )}
        </p>
      ) : null}

      <section
        className={cm.cn(
          cm.sp('p', 5),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 30),
          cm.bgColor('surface-container-lowest'),
          cm.shadow('sm'),
        )}
        aria-labelledby="rules-create-heading"
      >
        <h2
          id="rules-create-heading"
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('bold'),
            cm.sp('mb', 4),
            cm.letterSpacing('tight'),
          )}
        >
          {t('rulesEditor.createHeading', {}, { defaultValue: 'New rule' })}
        </h2>
        <form onSubmit={handleCreate} className={cm.stack(3)} data-mol-id="rules-create-form">
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.gap(3),
            )}
          >
            <label className={cm.cn(cm.stack(1), cm.textSize('xs'))}>
              <span
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                  cm.fontFamily('mono'),
                )}
              >
                {t('form.name', {}, { defaultValue: 'Name' })}
              </span>
              <input
                type="text"
                value={draft.name}
                onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                required
                data-mol-id="rules-new-name"
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.cornerRadius('md'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.bgColor('surface'),
                  cm.textSize('sm'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.when({ on: 'focus' }).outline('none'),
                )}
              />
            </label>
            <label className={cm.cn(cm.stack(1), cm.textSize('xs'))}>
              <span
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                  cm.fontFamily('mono'),
                )}
              >
                {t('footer.language', {}, { defaultValue: 'Language' })}
              </span>
              <input
                type="text"
                value={draft.language}
                onChange={(e) => setDraft((d) => ({ ...d, language: e.target.value }))}
                placeholder="any | typescript | python …"
                data-mol-id="rules-new-language"
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.cornerRadius('md'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.bgColor('surface'),
                  cm.textSize('sm'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.when({ on: 'focus' }).outline('none'),
                )}
              />
            </label>
          </div>
          <label className={cm.cn(cm.stack(1), cm.textSize('xs'))}>
            <span
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.fontFamily('mono'),
              )}
            >
              {t('rulesEditor.field.pattern', {}, { defaultValue: 'Regex pattern' })}
            </span>
            <input
              type="text"
              value={draft.pattern}
              onChange={(e) => setDraft((d) => ({ ...d, pattern: e.target.value }))}
              required
              spellCheck={false}
              data-mol-id="rules-new-pattern"
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.cornerRadius('md'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.bgColor('surface'),
                cm.fontFamily('mono'),
                cm.textSize('sm'),
                cm.textColor('on-surface'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).outline('none'),
              )}
            />
          </label>
          <label className={cm.cn(cm.stack(1), cm.textSize('xs'))}>
            <span
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.fontFamily('mono'),
              )}
            >
              {t('form.descriptionOptional', {}, { defaultValue: 'Description (optional)' })}
            </span>
            <input
              type="text"
              value={draft.description}
              onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
              data-mol-id="rules-new-description"
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.cornerRadius('md'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.bgColor('surface'),
                cm.textSize('sm'),
                cm.textColor('on-surface'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).outline('none'),
              )}
            />
          </label>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }))}>
            <div
              className={cm.cn(cm.flex({ gap: 'xs', wrap: 'wrap' }))}
              role="group"
              aria-label={t('rulesEditor.field.severity', {}, { defaultValue: 'Severity' })}
            >
              {SEVERITY_OPTIONS.map((sev) => {
                const active = draft.severity === sev
                return (
                  <button
                    key={sev}
                    type="button"
                    onClick={() => setDraft((d) => ({ ...d, severity: sev }))}
                    aria-pressed={active}
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.minH({ px: 40 }),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('extrabold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.fontFamily('mono'),
                      cm.cornerRadius('md'),
                      cm.transition('all'),
                      active
                        ? [SEVERITY_TINT[sev], cm.ring(2), cm.ringColor('current', 40)].join(' ')
                        : cm.cn(
                            cm.textColor('on-surface-variant'),
                            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                          ),
                    )}
                  >
                    {t(`rulesEditor.severity.${sev}`, {}, { defaultValue: sev })}
                  </button>
                )
              })}
            </div>
            <button
              type="submit"
              disabled={creating}
              data-mol-id="rules-create-btn"
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.sp('ml', 'auto'),
                cm.cornerRadius('full'),
                cm.bgColor('primary-dark'),
                cm.textColor('white'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
                cm.shadow('sm'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
            >
              {creating
                ? t('rulesEditor.creating', {}, { defaultValue: 'Creating…' })
                : t('rulesEditor.createCta', {}, { defaultValue: 'Add rule' })}
            </button>
          </div>
          {createError ? (
            <p
              className={cm.cn(cm.textSize('xs'), cm.textColor('error'))}
              data-mol-id="rules-create-error"
            >
              {createError}
            </p>
          ) : null}
        </form>
      </section>

      {loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textMuted)}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : rules.length === 0 ? (
        <p
          className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textMuted)}
          data-mol-id="rules-empty"
        >
          {t(
            'rulesEditor.empty',
            {},
            { defaultValue: 'No custom rules yet — use the form above to add your first one.' },
          )}
        </p>
      ) : (
        <section
          className={cm.cn(
            cm.sp('p', 5),
            cm.accentCard({ tone: 'custom' }),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.shadow('sm'),
          )}
          style={{ ['--mol-accent' as string]: 'var(--color-violet-500)' }}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mb', 4))}>
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textColor('on-surface-variant'),
                cm.textSize({ px: 20 }),
              )}
              aria-hidden="true"
            >
              gavel
            </span>
            <h2
              className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
            >
              {t('rulesEditor.allRulesHeading', {}, { defaultValue: 'Custom rules' })}
            </h2>
            <span
              className={cm.cn(
                cm.sp('ml', 'auto'),
                cm.textSize('xs'),
                cm.fontFamily('mono'),
                cm.textColor('on-surface-variant'),
              )}
              data-mol-id="rules-enabled-count"
            >
              {t(
                'rulesEditor.enabledCount',
                { on: enabledRules.length, total: rules.length },
                { defaultValue: '{{on}} / {{total}} enabled' },
              )}
            </span>
          </div>
          <ul className={cm.stack(3)} data-mol-id="rules-list">
            {rules.map((r) => (
              <li
                key={r.id}
                data-mol-id="rule-row"
                data-rule-id={r.id}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }),
                  cm.sp('p', 3),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.bgColor('surface'),
                )}
              >
                <button
                  type="button"
                  onClick={() => toggle(r.id)}
                  aria-pressed={r.enabled}
                  data-mol-id="rule-toggle"
                  aria-label={
                    r.enabled
                      ? t('rulesEditor.disableRule', {}, { defaultValue: 'Disable rule' })
                      : t('rulesEditor.enableRule', {}, { defaultValue: 'Enable rule' })
                  }
                  className={cm.cn(
                    cm.flexShrink(0),
                    cm.w(12),
                    cm.h(7),
                    cm.cornerRadius('full'),
                    cm.position('relative'),
                    cm.transition('colors'),
                    r.enabled ? cm.bgColor('primary') : cm.bgColor('surface-variant'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('top', 1),
                      cm.w(5),
                      cm.h(5),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface'),
                      cm.shadow(),
                      cm.transition('transform'),
                    )}
                    style={{ left: r.enabled ? 'calc(100% - 1.5rem)' : '0.25rem' }}
                  />
                </button>
                <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface'),
                    )}
                    data-mol-id="rule-name"
                  >
                    {r.name}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {r.description ?? r.pattern}
                  </p>
                </div>
                <div className={cm.cn(cm.flex({ gap: 'xs', wrap: 'wrap' }), cm.flexShrink(0))}>
                  {SEVERITY_OPTIONS.map((sev) => {
                    const active = r.severity === sev
                    return (
                      <button
                        key={sev}
                        type="button"
                        onClick={() => setSeverity(r.id, sev)}
                        aria-pressed={active}
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.minH({ px: 40 }),
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('extrabold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.fontFamily('mono'),
                          cm.cornerRadius('md'),
                          cm.transition('all'),
                          active
                            ? [SEVERITY_TINT[sev], cm.ring(2), cm.ringColor('current', 40)].join(
                                ' ',
                              )
                            : cm.cn(
                                cm.textColor('on-surface-variant'),
                                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                              ),
                        )}
                      >
                        {t(`rulesEditor.severity.${sev}`, {}, { defaultValue: sev })}
                      </button>
                    )
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(r.id)}
                  aria-label={t('rulesEditor.deleteRule', {}, { defaultValue: 'Delete rule' })}
                  data-mol-id="rule-delete"
                  className={cm.cn(
                    cm.flexShrink(0),
                    cm.w(10),
                    cm.h(10),
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.cornerRadius('md'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).bgColor('red-500', 10),
                    cm.when({ on: 'hover' }).textColor('error'),
                    cm.transition('colors'),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
                    aria-hidden="true"
                  >
                    delete
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section
        className={cm.cn(
          cm.sp('p', 5),
          cm.accentCard({ tone: 'custom' }),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.shadow('sm'),
        )}
        style={{ ['--mol-accent' as string]: 'var(--color-red-500)' }}
        aria-labelledby="rules-security-heading"
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mb', 4))}>
          <span
            className={cm.cn(
              cm.w(7),
              cm.h(7),
              cm.cornerRadius('md'),
              cm.bgColor('red-500', 10),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
            )}
            aria-hidden="true"
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }), cm.textColor('error'))}
            >
              shield
            </span>
          </span>
          <h2
            id="rules-security-heading"
            className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
          >
            {t('rulesEditor.securityRulesHeading', {}, { defaultValue: 'Security rules' })}
          </h2>
          <span
            className={cm.cn(
              cm.sp('ml', 'auto'),
              cm.textSize('xs'),
              cm.fontFamily('mono'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'rulesEditor.securityPresetsCount',
              { count: SECURITY_PRESETS.length },
              { defaultValue: '{{count}} built-in presets' },
            )}
          </span>
        </div>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mb', 4))}>
          {t(
            'rulesEditor.securityPresetsNote',
            {},
            {
              defaultValue:
                'Shipped with the review engine and always on. Clone any preset as a starting point by copying its pattern into the form above.',
            },
          )}
        </p>
        <ul className={cm.stack(3)}>
          {SECURITY_PRESETS.map((preset) => (
            <li
              key={preset.key}
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'sm' }),
                cm.sp('p', 3),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.bgColor('surface'),
              )}
              data-mol-id={`rules-preset-${preset.key}`}
            >
              <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                <h3
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(`rulesEditor.preset.${preset.key}.title`, {}, { defaultValue: preset.title })}
                </h3>
                <span
                  className={cm.cn(
                    cm.sp('ml', 'auto'),
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.sp('px', 2),
                    cm.sp('py', 0.5),
                    cm.cornerRadius('default'),
                    cm.textSize({ px: 9 }),
                    cm.fontWeight('extrabold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.fontFamily('mono'),
                    preset.severityClass,
                  )}
                >
                  {t(
                    `rulesEditor.preset.${preset.key}.severity`,
                    {},
                    { defaultValue: preset.severityLabel },
                  )}
                </span>
              </div>
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t(
                  `rulesEditor.preset.${preset.key}.description`,
                  {},
                  { defaultValue: preset.description },
                )}
              </p>
              <pre
                className={cm.cn(
                  cm.sp('p', 2),
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('default'),
                  cm.textSize({ px: 10 }),
                  cm.fontFamily('mono'),
                  cm.whiteSpace('pre-wrap'),
                  cm.wordBreak('words'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {preset.pattern}
              </pre>
            </li>
          ))}
        </ul>
      </section>

      <section
        className={cm.cn(
          cm.sp('p', 5),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 30),
          cm.bgColor('surface-container-lowest'),
          cm.shadow('sm'),
        )}
        aria-labelledby="rules-ai-heading"
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
          <span
            className={cm.cn(
              cm.w(7),
              cm.h(7),
              cm.cornerRadius('md'),
              cm.bgColor('primary', 10),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
            )}
            aria-hidden="true"
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }), cm.textColor('primary'))}
            >
              auto_awesome
            </span>
          </span>
          <h3
            id="rules-ai-heading"
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.fontFamily('mono'),
            )}
          >
            {t('rulesEditor.aiAssistanceHeading', {}, { defaultValue: 'AI assistance' })}
          </h3>
          <button
            type="button"
            onClick={() => setShowSuggestions((v) => !v)}
            aria-expanded={showSuggestions}
            data-mol-id="rules-ai-toggle"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.sp('ml', 'auto'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(1),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('primary', undefined, 40),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).bgColor('primary', 10),
              cm.transition('colors'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
              auto_awesome
            </span>
            {t('rulesEditor.aiSuggestionsCta', {}, { defaultValue: 'Review suggestions' })}
          </button>
        </div>
        {showSuggestions ? (
          <ul className={cm.cn(cm.stack(2), cm.sp('mt', 4))} data-mol-id="rules-ai-suggestions">
            {AI_SUGGESTIONS.map((tip, i) => (
              <li
                key={i}
                className={cm.cn(cm.flex({ align: 'start', gap: 'sm' }), cm.textSize('xs'))}
              >
                <span
                  className={cm.cn(
                    cm.w(1.5),
                    cm.h(1.5),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary'),
                    cm.sp('mt', 1.5),
                    cm.flexShrink(0),
                  )}
                  aria-hidden="true"
                />
                <span
                  className={cm.cn(cm.textColor('on-surface-variant'), cm.lineHeight('relaxed'))}
                >
                  {tip}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </div>
  )
}
