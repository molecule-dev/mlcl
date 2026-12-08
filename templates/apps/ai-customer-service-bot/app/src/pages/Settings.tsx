import { useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { get, post, put } from '@molecule/app-http'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, ThemeToggle } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { AccountPanel } from '../components/AccountPanel.js'
import { RapportLayout } from '../components/RapportLayout.js'

const SECTIONS = [
  {
    id: 'account',
    icon: 'account_circle',
    titleKey: 'settings.section.account',
    titleDefault: 'Account',
  },
  {
    id: 'bot',
    icon: 'smart_toy',
    titleKey: 'settings.section.bot',
    titleDefault: 'Bot configuration',
  },
  {
    id: 'integrations',
    icon: 'extension',
    titleKey: 'settings.section.integrations',
    titleDefault: 'Integrations',
  },
  { id: 'api', icon: 'key', titleKey: 'settings.section.api', titleDefault: 'API access' },
  {
    id: 'language',
    icon: 'translate',
    titleKey: 'settings.section.language',
    titleDefault: 'Language',
  },
] as const

const INTEGRATIONS = [
  {
    id: 'zendesk',
    name: 'Zendesk',
    descKey: 'settings.integration.zendesk',
    descDefault: 'Two-way ticket sync with custom field mapping.',
  },
  {
    id: 'intercom',
    name: 'Intercom',
    descKey: 'settings.integration.intercom',
    descDefault: 'Sync inboxes and surface context across both tools.',
  },
  {
    id: 'slack',
    name: 'Slack',
    descKey: 'settings.integration.slack',
    descDefault: 'Notify channels on escalations or CSAT dips.',
  },
  {
    id: 'segment',
    name: 'Segment',
    descKey: 'settings.integration.segment',
    descDefault: 'Push conversation events to your warehouse.',
  },
] as const

interface SettingsRow {
  id: string
  user_id: string
  bot_tone: string
  auto_escalate: boolean
  greeting: string
  signature: string
  notify_escalations: boolean
  notify_mentions: boolean
  notify_digest: boolean
  quiet_hours: boolean
}

interface ApiTokenRow {
  id: string
  label: string
  scopes_json: string[] | null
  created_at: string
  last_used_at: string | null
  revoked_at: string | null
  plaintext?: string
}

function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [active, setActive] = useState<(typeof SECTIONS)[number]['id']>('bot')
  const [settings, setSettings] = useState<SettingsRow | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [savedMessage, setSavedMessage] = useState<string | null>(null)
  const [tokens, setTokens] = useState<ApiTokenRow[]>([])
  const [tokenLabel, setTokenLabel] = useState('')
  const [creatingToken, setCreatingToken] = useState(false)
  const [newToken, setNewToken] = useState<string | null>(null)
  const [connectedIntegrations, setConnectedIntegrations] = useState<Record<string, boolean>>({
    zendesk: false,
    intercom: false,
    slack: false,
    segment: false,
  })

  async function loadSettings() {
    setLoading(true)
    setError(null)
    try {
      const response = await get<SettingsRow>('/api/settings')
      setSettings(response.data ?? null)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('settings.loadError', {}, { defaultValue: 'Failed to load settings' }),
      )
    } finally {
      setLoading(false)
    }
  }

  async function loadTokens() {
    try {
      const response = await get<ApiTokenRow[]>('/api/api-tokens')
      const rows = Array.isArray(response.data) ? response.data : []
      setTokens(rows)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('settings.tokensError', {}, { defaultValue: 'Failed to load tokens' }),
      )
    }
  }

  useEffect(() => {
    void loadSettings()
    void loadTokens()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function patch(field: keyof SettingsRow, value: unknown) {
    if (!settings) return
    setSettings({ ...settings, [field]: value } as SettingsRow)
  }

  async function handleSave() {
    if (!settings) return
    setSaving(true)
    setError(null)
    try {
      await put('/api/settings', {
        bot_tone: settings.bot_tone,
        auto_escalate: settings.auto_escalate,
        greeting: settings.greeting,
        signature: settings.signature,
        notify_escalations: settings.notify_escalations,
        notify_mentions: settings.notify_mentions,
        notify_digest: settings.notify_digest,
        quiet_hours: settings.quiet_hours,
      })
      track({
        name: 'settings.updated',
        properties: { bot_tone: settings.bot_tone, auto_escalate: settings.auto_escalate },
      })
      setSavedMessage(t('settings.savedConfirm', {}, { defaultValue: 'Settings saved' }))
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('settings.saveError', {}, { defaultValue: 'Failed to save' }),
      )
    } finally {
      setSaving(false)
    }
  }

  async function handleCreateToken(e: React.FormEvent) {
    e.preventDefault()
    if (!tokenLabel.trim()) return
    setCreatingToken(true)
    setError(null)
    try {
      const response = await post<ApiTokenRow>('/api/api-tokens', {
        label: tokenLabel.trim(),
        scopes: ['conversations:read', 'conversations:write'],
      })
      const created = response.data
      if (created?.plaintext) setNewToken(created.plaintext)
      track({ name: 'api_token.created', properties: { token_id: created?.id } })
      setTokenLabel('')
      await loadTokens()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('settings.tokenCreateError', {}, { defaultValue: 'Failed to create token' }),
      )
    } finally {
      setCreatingToken(false)
    }
  }

  async function handleRevokeToken(id: string) {
    setError(null)
    try {
      await post(`/api/api-tokens/${id}/revoke`, {})
      track({ name: 'api_token.revoked', properties: { token_id: id } })
      await loadTokens()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('settings.tokenRevokeError', {}, { defaultValue: 'Failed to revoke token' }),
      )
    }
  }

  function handleToggleIntegration(id: string) {
    setConnectedIntegrations((prev) => ({ ...prev, [id]: !prev[id] }))
    setSavedMessage(
      t('settings.integrationToggled', {}, { defaultValue: 'Integration preference updated' }),
    )
  }

  return (
    <RapportLayout>
      <div data-mol-id="page-settings" className={cm.cn(cm.flex({ direction: 'col', gap: 3 }))}>
        <h1
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('4xl'),
            cm.letterSpacing('tight'),
            cm.textColor('on-background'),
            cm.lineHeight('tight'),
          )}
        >
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'settings.subtitle',
            { appName: APP_NAME },
            {
              defaultValue:
                "Tune {{appName}}'s voice, knowledge sources, and the tools it talks to.",
            },
          )}
        </p>
      </div>

      {savedMessage && (
        <div
          data-mol-id="settings-saved"
          role="status"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 2 }),
            cm.sp('p', 3),
            cm.cornerRadius('lg'),
            cm.bgColor('primary', 10),
            cm.textColor('primary'),
            cm.textSize('sm'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>check_circle</span>
          <span>{savedMessage}</span>
        </div>
      )}

      {error && (
        <div
          data-mol-id="settings-error"
          role="alert"
          className={cm.cn(
            cm.sp('p', 3),
            cm.cornerRadius('lg'),
            cm.bgColor('error', 10),
            cm.textColor('error'),
            cm.textSize('sm'),
          )}
        >
          {error}
        </div>
      )}

      <div className={cm.cn(cm.grid({ cols: 1, gap: 6 }), cm.when({ from: 'lg' }).gridColumns(12))}>
        <nav
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 1 }),
            cm.sp('p', 3),
            cm.when({ from: 'lg' }).columnSpan(3),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.shadow('sm'),
            cm.h('fit'),
          )}
          data-mol-id="settings-nav"
        >
          {SECTIONS.map((s) => {
            const isActive = active === s.id
            return (
              <button
                key={s.id}
                data-mol-id={`settings-tab-${s.id}`}
                type="button"
                onClick={() => setActive(s.id)}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 3 }),
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.fontWeight('medium'),
                  cm.textSize('sm'),
                  cm.cornerRadius('lg'),
                  cm.transition('colors'),
                  cm.textAlign('left'),
                  isActive
                    ? cm.cn(cm.bgColor('primary', 10), cm.textColor('primary'))
                    : cm.cn(
                        cm.textColor('on-surface'),
                        cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                      ),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}>{s.icon}</span>
                {t(s.titleKey, {}, { defaultValue: s.titleDefault })}
              </button>
            )
          })}
        </nav>

        <section
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 6 }),
            cm.sp('p', 8),
            cm.when({ from: 'lg' }).columnSpan(9),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.shadow('sm'),
          )}
        >
          {active === 'account' ? (
            <AccountPanel />
          ) : loading ? (
            <div
              data-mol-id="settings-loading"
              className={cm.cn(cm.textCenter, cm.sp('p', 8), cm.textColor('on-surface-variant'))}
            >
              {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
            </div>
          ) : !settings ? (
            <div
              data-mol-id="settings-empty"
              className={cm.cn(cm.textCenter, cm.sp('p', 8), cm.textColor('on-surface-variant'))}
            >
              {t('settings.empty', {}, { defaultValue: 'Settings not available.' })}
            </div>
          ) : active === 'bot' ? (
            <div data-mol-id="settings-section-bot">
              <h2
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('xl'),
                  cm.textColor('on-surface'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('settings.bot.behaviorTitle', {}, { defaultValue: 'Bot Behavior' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.sp('mt', 1),
                  cm.sp('mb', 4),
                )}
              >
                {t(
                  'settings.bot.behaviorSubtitle',
                  { appName: APP_NAME },
                  { defaultValue: 'Shape how {{appName}} interacts with your customers.' },
                )}
              </p>
              <form
                data-mol-id="settings-bot-form"
                onSubmit={(e) => {
                  e.preventDefault()
                  void handleSave()
                }}
                className={cm.cn(cm.flex({ direction: 'col', gap: 6 }))}
              >
                <section
                  className={cm.cn(
                    cm.flex({ direction: 'col', gap: 4 }),
                    cm.sp('p', 5),
                    cm.cornerRadius('2xl'),
                    cm.bgColor('surface-container-low'),
                  )}
                >
                  <h3
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 2 }),
                      cm.fontWeight('bold'),
                      cm.textSize('lg'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}>
                      psychology
                    </span>
                    {t('settings.bot.personalityTitle', {}, { defaultValue: 'Tone & Personality' })}
                  </h3>
                  <label className={cm.cn(cm.flex({ direction: 'col', gap: 2 }))}>
                    <span
                      className={cm.cn(
                        cm.fontWeight('semibold'),
                        cm.textSize({ px: 10 }),
                        cm.letterSpacing('widest'),
                        cm.textTransform('uppercase'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t('settings.bot.toneLabel', {}, { defaultValue: 'Voice & tone' })}
                    </span>
                    <select
                      data-mol-id="settings-bot-tone"
                      value={settings.bot_tone}
                      onChange={(e) => patch('bot_tone', e.target.value)}
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 3),
                        cm.textSize('sm'),
                        cm.cornerRadius('xl'),
                        cm.bgColor('surface-container-lowest'),
                        cm.borderColor('transparent'),
                        cm.when({ on: 'focus' }).bgColor('surface-container'),
                        cm.when({ on: 'focus' }).ring(2),
                        cm.when({ on: 'focus' }).ringColor('primary', 30),
                        cm.outline('none'),
                      )}
                    >
                      <option value="warm">
                        {t(
                          'settings.bot.toneWarm',
                          {},
                          { defaultValue: 'Warm + attentive (recommended)' },
                        )}
                      </option>
                      <option value="brief">
                        {t('settings.bot.toneBrief', {}, { defaultValue: 'Brief + direct' })}
                      </option>
                      <option value="formal">
                        {t('settings.bot.toneFormal', {}, { defaultValue: 'Formal' })}
                      </option>
                    </select>
                  </label>
                  <label className={cm.cn(cm.flex({ direction: 'col', gap: 2 }))}>
                    <span
                      className={cm.cn(
                        cm.fontWeight('semibold'),
                        cm.textSize({ px: 10 }),
                        cm.letterSpacing('widest'),
                        cm.textTransform('uppercase'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t(
                        'settings.bot.greetingLabel',
                        {},
                        { defaultValue: 'First-message greeting' },
                      )}
                    </span>
                    <textarea
                      data-mol-id="settings-bot-greeting"
                      rows={3}
                      value={settings.greeting}
                      onChange={(e) => patch('greeting', e.target.value)}
                      placeholder={t(
                        'settings.bot.greetingPlaceholder',
                        {},
                        { defaultValue: 'Hi there — how can I help today?' },
                      )}
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 3),
                        cm.textSize('sm'),
                        cm.cornerRadius('xl'),
                        cm.bgColor('surface-container-lowest'),
                        cm.borderColor('transparent'),
                        cm.when({ on: 'focus' }).bgColor('surface-container'),
                        cm.when({ on: 'focus' }).ring(2),
                        cm.when({ on: 'focus' }).ringColor('primary', 30),
                        cm.outline('none'),
                        cm.resize('none'),
                      )}
                    />
                  </label>
                  <div
                    className={cm.cn(
                      cm.cornerRadius('xl'),
                      cm.bgColor('surface-container'),
                      cm.sp('p', 4),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 20),
                    )}
                  >
                    <p
                      className={cm.cn(
                        cm.fontWeight('semibold'),
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('primary'),
                      )}
                    >
                      {t('settings.bot.livePreview', {}, { defaultValue: 'Live preview' })}
                    </p>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.textColor('on-surface'),
                        cm.italic,
                        cm.sp('mt', 1),
                      )}
                    >
                      {settings.greeting ||
                        t(
                          'settings.bot.livePreviewEmpty',
                          {},
                          {
                            defaultValue:
                              'Write a greeting above to preview the bot’s first message.',
                          },
                        )}
                    </p>
                  </div>
                </section>

                <section
                  className={cm.cn(
                    cm.flex({ direction: 'col', gap: 4 }),
                    cm.sp('p', 5),
                    cm.cornerRadius('2xl'),
                    cm.bgColor('surface-container-low'),
                  )}
                >
                  <h3
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 2 }),
                      cm.fontWeight('bold'),
                      cm.textSize('lg'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}>
                      analytics
                    </span>
                    {t(
                      'settings.bot.confidenceTitle',
                      {},
                      { defaultValue: 'Confidence Threshold' },
                    )}
                  </h3>
                  <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {t(
                      'settings.bot.confidenceDesc',
                      {},
                      {
                        defaultValue:
                          'How sure the AI must be before it sends a reply without looping in a human. Lower it to automate more; raise it to escalate more.',
                      },
                    )}
                  </p>
                  <div>
                    <div
                      className={cm.cn(
                        cm.h(2),
                        cm.cornerRadius('full'),
                        cm.bgColor('surface-container-high'),
                        cm.overflow('hidden'),
                      )}
                    >
                      <div
                        className={cm.cn(
                          cm.h('full'),
                          cm.w({ percent: 70 }),
                          cm.cornerRadius('full'),
                          cm.bgColor('primary'),
                        )}
                      />
                    </div>
                    <div
                      className={cm.cn(
                        cm.flex({ justify: 'between' }),
                        cm.textSize('xs'),
                        cm.textColor('on-surface-variant'),
                        cm.sp('mt', 2),
                        cm.letterSpacing('widest'),
                        cm.textTransform('uppercase'),
                        cm.fontWeight('medium'),
                      )}
                    >
                      <span>
                        {t(
                          'settings.bot.confidenceMoreEscalations',
                          {},
                          { defaultValue: 'More escalations' },
                        )}
                      </span>
                      <span>
                        {t(
                          'settings.bot.confidenceMoreAutomation',
                          {},
                          { defaultValue: 'More automation' },
                        )}
                      </span>
                    </div>
                  </div>
                  <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {t(
                      'settings.bot.confidenceNote',
                      {},
                      {
                        defaultValue:
                          'Today a sentiment score below -0.3 always escalates, whatever the confidence band.',
                      },
                    )}
                  </p>
                </section>

                <section
                  className={cm.cn(
                    cm.flex({ direction: 'col', gap: 4 }),
                    cm.sp('p', 5),
                    cm.cornerRadius('2xl'),
                    cm.bgColor('surface-container-low'),
                  )}
                >
                  <h3
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 2 }),
                      cm.fontWeight('bold'),
                      cm.textSize('lg'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textColor('secondary-container'))}>
                      warning
                    </span>
                    {t(
                      'settings.bot.escalationRulesTitle',
                      {},
                      { defaultValue: 'Auto-escalation Rules' },
                    )}
                  </h3>
                  <label
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'between' }),
                      cm.sp('p', 4),
                      cm.cornerRadius('xl'),
                      cm.bgColor('surface-container-lowest'),
                      cm.cursor('pointer'),
                    )}
                  >
                    <div className={cm.cn(cm.flex({ direction: 'col' }))}>
                      <span
                        className={cm.cn(
                          cm.fontWeight('semibold'),
                          cm.textSize('sm'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {t(
                          'settings.bot.ruleSentiment',
                          {},
                          { defaultValue: 'Negative sentiment detected' },
                        )}
                      </span>
                      <span
                        className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                      >
                        {t(
                          'settings.bot.ruleSentimentDesc',
                          {},
                          { defaultValue: 'Escalate to a human agent immediately' },
                        )}
                      </span>
                    </div>
                    <input
                      data-mol-id="settings-bot-auto-escalate"
                      type="checkbox"
                      checked={settings.auto_escalate}
                      onChange={(e) => patch('auto_escalate', e.target.checked)}
                      className={cm.cn(cm.h(5), cm.w(5), cm.accentColor('primary'))}
                    />
                  </label>
                </section>

                <div className={cm.flex({ gap: 2 })}>
                  <button
                    data-mol-id="settings-bot-save"
                    type="submit"
                    disabled={saving}
                    className={cm.cn(
                      cm.fontWeight('semibold'),
                      cm.textSize('sm'),
                      cm.touchTargetCompact,
                      cm.cornerRadius('full'),
                      cm.bgColor('primary'),
                      cm.textColor('on-primary'),
                      cm.sp('px', 5),
                      cm.sp('py', 2),
                      cm.when({ on: 'disabled' }).opacity(50),
                    )}
                  >
                    {saving
                      ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                      : t('common.saveChanges', {}, { defaultValue: 'Save changes' })}
                  </button>
                </div>
              </form>
            </div>
          ) : active === 'integrations' ? (
            <div data-mol-id="settings-section-integrations">
              <h2
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.textSize('xl'),
                  cm.textColor('on-surface'),
                  cm.letterSpacing('tight'),
                  cm.sp('mb', 4),
                )}
              >
                {t('nav.integrations', {}, { defaultValue: 'Integrations' })}
              </h2>
              <div
                className={cm.cn(
                  cm.grid({ cols: 1, gap: 4 }),
                  cm.when({ from: 'sm' }).gridColumns(2),
                )}
              >
                {INTEGRATIONS.map((i) => (
                  <div
                    key={i.id}
                    data-mol-id={`settings-integration-${i.id}`}
                    className={cm.cn(
                      cm.flex({ direction: 'col', gap: 3 }),
                      cm.sp('p', 5),
                      cm.cornerRadius('2xl'),
                      cm.bgColor('surface-container-low'),
                    )}
                  >
                    <div className={cm.flex({ justify: 'between', align: 'center' })}>
                      <span
                        className={cm.cn(
                          cm.fontWeight('semibold'),
                          cm.textSize('base'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {i.name}
                      </span>
                      {connectedIntegrations[i.id] && (
                        <span
                          data-mol-id={`settings-integration-${i.id}-status`}
                          className={cm.cn(
                            cm.fontWeight('bold'),
                            cm.cornerRadius('full'),
                            cm.bgColor({ var: '--color-success-container' }),
                            cm.textColor({ var: '--color-on-success-container' }),
                            cm.sp('px', 2),
                            cm.sp('py', 0.5),
                            cm.textSize({ px: 10 }),
                            cm.letterSpacing('widest'),
                            cm.textTransform('uppercase'),
                          )}
                        >
                          {t('status.connected', {}, { defaultValue: 'Connected' })}
                        </span>
                      )}
                    </div>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                        cm.lineHeight('relaxed'),
                      )}
                    >
                      {t(i.descKey, {}, { defaultValue: i.descDefault })}
                    </p>
                    <button
                      data-mol-id={`settings-integration-${i.id}-toggle`}
                      type="button"
                      onClick={() => handleToggleIntegration(i.id)}
                      className={cm.cn(
                        cm.fontWeight('semibold'),
                        cm.textSize('xs'),
                        cm.touchTargetCompact,
                        cm.alignSelf('start'),
                        cm.cornerRadius('full'),
                        cm.sp('px', 4),
                        cm.sp('py', 1.5),
                        cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
                        cm.transition('transform'),
                        connectedIntegrations[i.id]
                          ? cm.cn(
                              cm.bgColor('surface-container-low'),
                              cm.textColor('on-surface'),
                              cm.borderWidth(),
                              cm.borderColor('outline-variant'),
                            )
                          : cm.cn(cm.bgColor('primary'), cm.textColor('on-primary')),
                      )}
                    >
                      {connectedIntegrations[i.id]
                        ? t('common.disconnect', {}, { defaultValue: 'Disconnect' })
                        : t('common.connect', {}, { defaultValue: 'Connect' })}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : active === 'api' ? (
            <div
              data-mol-id="settings-section-api"
              className={cm.flex({ direction: 'col', gap: 4 })}
            >
              <h2
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.textSize('xl'),
                  cm.textColor('on-surface'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('settings.api.title', {}, { defaultValue: 'API access' })}
              </h2>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'settings.api.description',
                  { appName: APP_NAME },
                  {
                    defaultValue:
                      'Generate scoped tokens for integrating {{appName}} with your stack. Tokens are shown ONCE — copy immediately.',
                  },
                )}
              </p>

              <form
                data-mol-id="settings-api-form"
                onSubmit={handleCreateToken}
                className={cm.cn(cm.flex({ gap: 2 }), cm.flexWrap('wrap'))}
              >
                <input
                  data-mol-id="settings-api-token-label"
                  type="text"
                  value={tokenLabel}
                  onChange={(e) => setTokenLabel(e.target.value)}
                  placeholder={t(
                    'settings.api.tokenLabelPlaceholder',
                    {},
                    { defaultValue: 'Token label (e.g. CI server)' },
                  )}
                  required
                  className={cm.cn(
                    cm.flex1,
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.minW({ px: 240 }),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-low'),
                    cm.borderColor('transparent'),
                    cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary', 30),
                    cm.outline('none'),
                  )}
                />
                <button
                  data-mol-id="settings-api-create"
                  type="submit"
                  disabled={creatingToken || !tokenLabel.trim()}
                  className={cm.cn(
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.when({ on: 'disabled' }).opacity(50),
                  )}
                >
                  {creatingToken
                    ? t('common.creatingEllipsis', {}, { defaultValue: 'Creating…' })
                    : t('settings.api.createCta', {}, { defaultValue: 'Create token' })}
                </button>
              </form>

              {newToken && (
                <div
                  data-mol-id="settings-api-new-token"
                  role="alert"
                  className={cm.cn(
                    cm.flex({ direction: 'col', gap: 2 }),
                    cm.sp('p', 4),
                    cm.cornerRadius('xl'),
                    cm.bgColor('on-background'),
                    cm.textColor('primary-fixed'),
                    cm.fontFamily('mono'),
                    cm.textSize('sm'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.letterSpacing('widest'),
                      cm.textTransform('uppercase'),
                      cm.textColor('inverse-primary'),
                    )}
                  >
                    {t(
                      'settings.api.newToken',
                      {},
                      { defaultValue: "New token (copy now — won't be shown again)" },
                    )}
                  </span>
                  <code
                    data-mol-id="settings-api-new-token-value"
                    className={cm.cn(cm.display('block'), cm.wordBreak('all'))}
                  >
                    {newToken}
                  </code>
                  <button
                    data-mol-id="settings-api-new-token-dismiss"
                    type="button"
                    onClick={() => setNewToken(null)}
                    className={cm.cn(
                      cm.alignSelf('start'),
                      cm.textSize('xs'),
                      cm.textColor('primary-fixed'),
                      cm.textDecoration('underline'),
                    )}
                  >
                    {t('settings.api.dismissed', {}, { defaultValue: "I've copied it" })}
                  </button>
                </div>
              )}

              <div
                className={cm.cn(cm.flex({ direction: 'col', gap: 2 }))}
                data-mol-id="settings-api-token-list"
              >
                {tokens.length === 0 ? (
                  <div
                    data-mol-id="settings-api-empty"
                    className={cm.cn(
                      cm.textCenter,
                      cm.sp('p', 6),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('settings.api.empty', {}, { defaultValue: 'No tokens yet.' })}
                  </div>
                ) : (
                  tokens.map((token) => (
                    <div
                      key={token.id}
                      data-mol-id={`settings-api-token-${token.id}`}
                      className={cm.cn(
                        cm.flex({ justify: 'between', align: 'center' }),
                        cm.sp('p', 4),
                        cm.cornerRadius('xl'),
                        cm.bgColor('surface-container-low'),
                      )}
                    >
                      <div className={cm.flex({ direction: 'col' })}>
                        <span
                          className={cm.cn(
                            cm.fontWeight('semibold'),
                            cm.textSize('sm'),
                            cm.textColor('on-surface'),
                          )}
                        >
                          {token.label}
                        </span>
                        <span
                          className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                        >
                          {token.revoked_at
                            ? t(
                                'settings.api.revokedOn',
                                { date: new Date(token.revoked_at).toLocaleDateString() },
                                { defaultValue: 'Revoked {{date}}' },
                              )
                            : t(
                                'settings.api.createdOn',
                                { date: new Date(token.created_at).toLocaleDateString() },
                                { defaultValue: 'Created {{date}}' },
                              )}
                        </span>
                      </div>
                      {!token.revoked_at && (
                        <button
                          data-mol-id={`settings-api-revoke-${token.id}`}
                          type="button"
                          onClick={() => void handleRevokeToken(token.id)}
                          className={cm.cn(
                            cm.fontWeight('semibold'),
                            cm.textSize('xs'),
                            cm.touchTargetCompact,
                            cm.cornerRadius('full'),
                            cm.bgColor('error', 10),
                            cm.textColor('error'),
                            cm.sp('px', 3),
                            cm.sp('py', 1.5),
                          )}
                        >
                          {t('common.revoke', {}, { defaultValue: 'Revoke' })}
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : active === 'language' ? (
            <div
              data-mol-id="settings-section-language"
              className={cm.flex({ direction: 'col', gap: 4 })}
            >
              <h2
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.textSize('xl'),
                  cm.textColor('on-surface'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('footer.language', {}, { defaultValue: 'Language' })}
              </h2>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'common.chooseTheLanguage',
                  {},
                  { defaultValue: 'Choose the language used throughout the app.' },
                )}
              </p>
              <LanguagePicker />
            </div>
          ) : null}
        </section>
        <section
          className={cm.cn(
            cm.sp('p', 8),
            cm.when({ from: 'lg' }).columnSpan(12),
            cm.bgColor('surface-container-low'),
            cm.cornerRadius('xl'),
          )}
        >
          <div className={cm.sp('mb', 6)}>
            <h3
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('lg'),
                cm.textColor('on-surface'),
              )}
            >
              {t('nav.appearance', {}, { defaultValue: 'Appearance' })}
            </h3>
            <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {t(
                'common.toggleLightDark',
                {},
                { defaultValue: 'Toggle between light and dark mode.' },
              )}
            </p>
          </div>
          <ThemeToggle />
        </section>
      </div>
    </RapportLayout>
  )
}

export default Settings
export { Settings, Settings as SettingsPage }
