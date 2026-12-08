import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import type { UserProfile } from '@molecule/app-auth'
import { copyTextWithFallback } from '@molecule/app-clipboard'
import { error as logError } from '@molecule/app-logger'
import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { useListRoute } from '@molecule/app-routing-react-router'
import {
  AuthSection,
  DevicesSection,
  LogOutDeleteSection,
  SettingsContainer,
  ThisDeviceSection,
} from '@molecule/app-settings-panel-react'
import { NotificationsSection } from '@molecule/app-settings-panel-react/notifications'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, ThemeToggle } from '@molecule/app-ui-react'

import { SiftLayout } from '../components/SiftLayout.js'

const TABS = [
  { id: 'team', labelKey: 'settings.tab.team', defaultLabel: 'Team' },
  { id: 'integrations', labelKey: 'settings.tab.integrations', defaultLabel: 'Integrations' },
  { id: 'api', labelKey: 'settings.tab.api', defaultLabel: 'API & webhooks' },
  { id: 'billing', labelKey: 'settings.tab.billing', defaultLabel: 'Billing' },
] as const

type TabId = (typeof TABS)[number]['id']

interface ApiToken {
  id: string
  label: string
  createdAt: string
  last_used_at?: string | null
  /** Returned only on POST /api-tokens (one-time view). */
  token?: string
}

const INTEGRATION_DEFS = [
  { id: 'slack', name: 'Slack', icon: 'forum' },
  { id: 'pagerduty', name: 'PagerDuty', icon: 'crisis_alert' },
  { id: 'zendesk', name: 'Zendesk', icon: 'support_agent' },
  { id: 'jira', name: 'Jira', icon: 'task' },
] as const

type IntegrationId = (typeof INTEGRATION_DEFS)[number]['id']

const INTEGRATION_KEY = 'ai-content-moderator:integrations'
const WEBHOOK_KEY = 'ai-content-moderator:webhook-url'

function loadIntegrations(): Record<IntegrationId, boolean> {
  try {
    const raw = window.localStorage.getItem(INTEGRATION_KEY)
    if (!raw) throw new Error('empty')
    return { ...defaultIntegrations(), ...(JSON.parse(raw) as Record<IntegrationId, boolean>) }
  } catch (_error) {
    // localStorage unavailable or value not valid JSON — fall back to defaults
    return defaultIntegrations()
  }
}

function defaultIntegrations(): Record<IntegrationId, boolean> {
  return { slack: false, pagerduty: false, zendesk: false, jira: false }
}

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { user } = useAuth<UserProfile>()
  const [searchParams, setSearchParams] = useSearchParams()

  const listRoute = useListRoute({ filters: { tab: {} } })
  const tabParam = (listRoute.filters.tab ?? null) as TabId | null
  const tab: TabId = (TABS.some((tab2) => tab2.id === tabParam) ? tabParam : 'team') as TabId
  const setTab = (next: TabId) => {
    const params = new URLSearchParams(searchParams)
    params.set('tab', next)
    setSearchParams(params, { replace: false })
  }

  // API tokens
  const [tokens, setTokens] = useState<ApiToken[] | null>(null)
  const [tokenLabel, setTokenLabel] = useState('Production API key')
  const [pendingToken, setPendingToken] = useState<string | null>(null)
  const [tokenError, setTokenError] = useState<string | null>(null)
  const [tokenBusy, setTokenBusy] = useState(false)

  // Integrations
  const [integrations, setIntegrations] = useState(() => loadIntegrations())
  const [webhookUrl, setWebhookUrl] = useState(() => {
    try {
      return window.localStorage.getItem(WEBHOOK_KEY) ?? ''
    } catch (_error) {
      // localStorage may be unavailable (private mode) — default to empty
      return ''
    }
  })
  const [feedback, setFeedback] = useState<string | null>(null)

  function loadTokens() {
    http
      .get<ApiToken[]>('/api/api-tokens')
      .then((res) => setTokens(res.data ?? []))
      .catch(() => {
        setTokenError(
          t('settings.api.loadError', {}, { defaultValue: 'Could not load API tokens.' }),
        )
        setTokens([])
      })
  }

  useEffect(() => {
    let cancelled = false
    http
      .get<ApiToken[]>('/api/api-tokens')
      .then((res) => {
        if (cancelled) return
        setTokens(res.data ?? [])
      })
      .catch(() => {
        if (cancelled) return
        setTokenError(
          t('settings.api.loadError', {}, { defaultValue: 'Could not load API tokens.' }),
        )
        setTokens([])
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  function persistIntegrations(next: Record<IntegrationId, boolean>) {
    setIntegrations(next)
    try {
      window.localStorage.setItem(INTEGRATION_KEY, JSON.stringify(next))
    } catch (_error) {
      // localStorage may be unavailable (private mode) — integrations survive in React state
    }
  }

  async function createToken() {
    setTokenBusy(true)
    setTokenError(null)
    setPendingToken(null)
    try {
      const res = await http.post<ApiToken>('/api/api-tokens', { label: tokenLabel })
      if (res.data?.token) setPendingToken(res.data.token)
      loadTokens()
    } catch (error) {
      logError('settings.createToken', error)
      setTokenError(
        t('settings.api.createError', {}, { defaultValue: 'Could not create API token.' }),
      )
    } finally {
      setTokenBusy(false)
    }
  }

  async function revokeToken(id: string) {
    setTokenBusy(true)
    setTokenError(null)
    try {
      await http.delete(`/api/api-tokens/${id}`)
      loadTokens()
    } catch (error) {
      logError('settings.revokeToken', error)
      setTokenError(
        t('settings.api.revokeError', {}, { defaultValue: 'Could not revoke API token.' }),
      )
    } finally {
      setTokenBusy(false)
    }
  }

  async function copyToken() {
    if (!pendingToken) return
    if (await copyTextWithFallback(pendingToken)) {
      setFeedback(t('settings.api.copied', {}, { defaultValue: 'Token copied to clipboard.' }))
    } else {
      // Clipboard unavailable — user is shown a fallback message to copy manually
      setFeedback(
        t(
          'settings.api.copyManually',
          {},
          { defaultValue: 'Clipboard unavailable — copy the token manually.' },
        ),
      )
    }
  }

  function saveWebhook() {
    try {
      window.localStorage.setItem(WEBHOOK_KEY, webhookUrl)
      setFeedback(t('settings.api.webhookSaved', {}, { defaultValue: 'Webhook URL saved.' }))
    } catch (_error) {
      // localStorage may be unavailable — user is shown an error message
      setFeedback(
        t('settings.api.webhookSaveError', {}, { defaultValue: 'Could not save webhook locally.' }),
      )
    }
  }

  return (
    <SiftLayout>
      <header>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
            cm.fontFamily('headline'),
            cm.textColor('on-surface'),
            cm.sp('mb', 2),
          )}
        >
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </h1>
        <p className={cm.cn(cm.textColor('on-surface-variant'))}>
          {t(
            'settings.subheading',
            {},
            { defaultValue: 'Manage your account, integrations, API access and billing.' },
          )}
        </p>
      </header>

      {feedback && (
        <div
          role="status"
          className={cm.cn(
            cm.accentCard({ tone: 'success' }),
            cm.cornerRadius('lg'),
            cm.bgColor('emerald-50'),
            cm.sp('pr', 4),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.textColor('emerald-700'),
          )}
        >
          {feedback}
        </div>
      )}

      <section
        className={cm.cn(
          cm.cornerRadius('xl'),
          cm.bgColor('surface-container-lowest'),
          cm.shadow('sm'),
          cm.sp('p', 6),
        )}
      >
        <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.sp('mb', 2))}>
          {t('footer.language', {}, { defaultValue: 'Language' })}
        </h2>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mb', 4), cm.textColor('on-surface-variant'))}>
          {t(
            'common.chooseTheLanguage',
            {},
            { defaultValue: 'Choose the language used throughout the app.' },
          )}
        </p>
        <LanguagePicker />
      </section>

      <section
        className={cm.cn(cm.sp('p', 8), cm.bgColor('surface-container-low'), cm.cornerRadius('xl'))}
      >
        <div className={cm.sp('mb', 6)}>
          <h3
            className={cm.cn(cm.fontWeight('bold'), cm.textSize('lg'), cm.textColor('on-surface'))}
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
      <div
        className={cm.cn(
          cm.display('flex'),
          cm.gap(1),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('surface-container'),
        )}
        role="tablist"
        aria-label={t('nav.settingsSections', {}, { defaultValue: 'Settings sections' })}
      >
        {TABS.map((t2) => (
          <button
            key={t2.id}
            type="button"
            role="tab"
            data-mol-id={`settings-tab-${t2.id}`}
            aria-selected={tab === t2.id}
            onClick={() => setTab(t2.id)}
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wide'),
              cm.transition('colors'),
              tab === t2.id
                ? cm.cn(
                    cm.textColor('primary'),
                    cm.borderWidth(2, 'bottom'),
                    cm.borderColor('primary'),
                  )
                : cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                  ),
            )}
          >
            {t(t2.labelKey, {}, { defaultValue: t2.defaultLabel })}
          </button>
        ))}
      </div>

      {tab === 'team' && (
        <>
          <section
            className={cm.cn(
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-lowest'),
              cm.shadow('sm'),
              cm.overflow('hidden'),
            )}
          >
            <header
              className={cm.cn(
                cm.sp('px', 6),
                cm.sp('py', 4),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor('surface-container'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('between'),
              )}
            >
              <div>
                <h2
                  className={cm.cn(
                    cm.textSize('base'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t('settings.team.heading', {}, { defaultValue: 'Workspace owner' })}
                </h2>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mt', 1),
                  )}
                >
                  {t(
                    'settings.team.body',
                    {},
                    {
                      defaultValue:
                        'Single-tenant workspace. Profile changes apply to the signed-in user.',
                    },
                  )}
                </p>
              </div>
              <Link
                to="/profile"
                className={cm.cn(
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('primary-container'),
                  cm.textColor('white'),
                  cm.fontWeight('bold'),
                  cm.textSize('xs'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wide'),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('lg'),
                  cm.when({ on: 'hover' }).shadow('md'),
                  cm.transition('shadow'),
                )}
              >
                {t('nav.editProfile', {}, { defaultValue: 'Edit profile' })}
              </Link>
            </header>
            <div
              className={cm.cn(
                cm.sp('px', 6),
                cm.sp('py', 5),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(4),
              )}
            >
              <span
                className={cm.cn(
                  cm.w(12),
                  cm.h(12),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary', 10),
                  cm.textColor('primary'),
                  cm.fontWeight('bold'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                )}
              >
                {(user?.name || user?.email || '?')
                  .split(/[\s@]/)
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((p) => p[0]?.toUpperCase() ?? '')
                  .join('') || '?'}
              </span>
              <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
                <p className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
                  {user?.name ||
                    t('settings.team.unnamed', {}, { defaultValue: 'Unnamed reviewer' })}
                </p>
                <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                  {user?.email ?? ''}
                </p>
              </div>
              <span
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface-container-low'),
                )}
              >
                {t('settings.team.role.owner', {}, { defaultValue: 'Owner' })}
              </span>
            </div>
          </section>

          <section
            className={cm.cn(
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-lowest'),
              cm.shadow('sm'),
              cm.overflow('hidden'),
            )}
          >
            <header
              className={cm.cn(
                cm.sp('px', 6),
                cm.sp('py', 4),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor('surface-container'),
              )}
            >
              <h2
                className={cm.cn(
                  cm.textSize('base'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('settings.accountSecurity.heading', {}, { defaultValue: 'Account & security' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                  cm.sp('mt', 1),
                )}
              >
                {t(
                  'settings.accountSecurity.body',
                  {},
                  {
                    defaultValue:
                      'Password, two-factor, push notifications, devices and account actions.',
                  },
                )}
              </p>
            </header>
            <SettingsContainer onClose={() => undefined}>
              <AuthSection />
              <NotificationsSection />
              <DevicesSection />
              <ThisDeviceSection />
              <LogOutDeleteSection />
            </SettingsContainer>
          </section>
        </>
      )}

      {tab === 'integrations' && (
        <section className={cm.cn(cm.grid({ cols: 2, gap: 6 }))}>
          {INTEGRATION_DEFS.map((integration) => {
            const enabled = integrations[integration.id]
            return (
              <article
                key={integration.id}
                className={cm.cn(
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.shadow('sm'),
                  cm.sp('p', 6),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(4),
                )}
              >
                <span
                  aria-hidden="true"
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.sp('p', 3),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary', 10),
                    cm.textColor('primary'),
                    cm.textSize({ px: 24 }),
                  )}
                >
                  {integration.icon}
                </span>
                <div className={cm.cn(cm.flexFactor(1))}>
                  <h3 className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
                    {integration.name}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface-variant'),
                      cm.sp('mt', 1),
                    )}
                  >
                    {enabled
                      ? t('status.connected', {}, { defaultValue: 'Connected' })
                      : t('settings.integrations.available', {}, { defaultValue: 'Available' })}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    persistIntegrations({ ...integrations, [integration.id]: !enabled })
                    setFeedback(
                      enabled
                        ? t(
                            'settings.integrations.disconnectedToast',
                            { name: integration.name },
                            { defaultValue: `Disconnected ${integration.name}.` },
                          )
                        : t(
                            'settings.integrations.connectedToast',
                            { name: integration.name },
                            { defaultValue: `Connected ${integration.name}.` },
                          ),
                    )
                  }}
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wide'),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.cornerRadius('md'),
                    cm.transition('colors'),
                    enabled
                      ? cm.cn(
                          cm.borderWidth(),
                          cm.borderColor('outline-variant'),
                          cm.textColor('on-surface'),
                          cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                        )
                      : cm.cn(
                          cm.bgColor('primary'),
                          cm.textColor('white'),
                          cm.when({ on: 'hover' }).opacity(90),
                        ),
                  )}
                >
                  {enabled
                    ? t('settings.integrations.disconnect', {}, { defaultValue: 'Disconnect' })
                    : t('common.connect', {}, { defaultValue: 'Connect' })}
                </button>
              </article>
            )
          })}
        </section>
      )}

      {tab === 'api' && (
        <section
          className={cm.cn(
            cm.cornerRadius('xl'),
            cm.bgColor('surface-container-lowest'),
            cm.shadow('sm'),
            cm.sp('p', 6),
            cm.spaceBetween(6, 'vertical'),
          )}
        >
          <div>
            <h2
              className={cm.cn(
                cm.textSize('base'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
              )}
            >
              {t('settings.api.heading', {}, { defaultValue: 'API access' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.sp('mt', 1),
              )}
            >
              {t(
                'settings.api.body',
                {},
                {
                  defaultValue:
                    'Use these credentials to send content to the moderation API programmatically.',
                },
              )}
            </p>
          </div>

          {tokenError && (
            <div
              role="alert"
              className={cm.cn(
                cm.accentCard({ tone: 'error' }),
                cm.cornerRadius('lg'),
                cm.bgColor('red-50'),
                cm.sp('pr', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.textColor('red-700'),
              )}
            >
              {tokenError}
            </div>
          )}

          <form
            className={cm.cn(
              cm.display('flex'),
              cm.alignItems('end'),
              cm.gap(3),
              cm.flexWrap('wrap'),
            )}
            onSubmit={(event) => {
              event.preventDefault()
              createToken()
            }}
          >
            <div className={cm.cn(cm.flexFactor(1), cm.minW({ px: 220 }))}>
              <label
                htmlFor="token-label"
                className={cm.cn(
                  cm.display('block'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                  cm.fontFamily('label'),
                  cm.sp('mb', 2),
                )}
              >
                {t('settings.api.tokenLabel', {}, { defaultValue: 'New token label' })}
              </label>
              <input
                id="token-label"
                type="text"
                value={tokenLabel}
                onChange={(event) => setTokenLabel(event.target.value)}
                className={cm.cn(
                  cm.w('full'),
                  cm.bgColor('surface-container-low'),
                  cm.borderWidth(),
                  cm.borderColor('surface-container'),
                  cm.cornerRadius('md'),
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.when({ on: 'focus' }).outline('none'),
                )}
              />
            </div>
            <button
              type="submit"
              data-mol-id="create-token"
              disabled={tokenBusy || tokenLabel.trim() === ''}
              className={cm.cn(
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('primary-container'),
                cm.textColor('white'),
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wide'),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('lg'),
                cm.when({ on: 'hover' }).shadow('md'),
                cm.transition('shadow'),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
            >
              {tokenBusy
                ? t('common.creatingEllipsis', {}, { defaultValue: 'Creating…' })
                : t('settings.api.create', {}, { defaultValue: 'Create token' })}
            </button>
          </form>

          {pendingToken && (
            <div
              className={cm.cn(
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('amber-300'),
                cm.bgColor('amber-50'),
                cm.sp('px', 4),
                cm.sp('py', 3),
              )}
            >
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('amber-800'),
                  cm.sp('mb', 2),
                )}
              >
                {t(
                  'settings.api.oneTimeWarning',
                  {},
                  { defaultValue: 'Copy this token now — it will not be shown again.' },
                )}
              </p>
              <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
                <code
                  className={cm.cn(
                    cm.flexFactor(1),
                    cm.fontFamily('mono'),
                    cm.textSize('sm'),
                    cm.bgColor('white'),
                    cm.borderWidth(),
                    cm.borderColor('amber-200'),
                    cm.cornerRadius('md'),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.wordBreak('all'),
                    cm.userSelect('all'),
                  )}
                >
                  {pendingToken}
                </code>
                <button
                  type="button"
                  onClick={copyToken}
                  className={cm.cn(
                    cm.borderWidth(),
                    cm.borderColor('amber-300'),
                    cm.textColor('amber-800'),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wide'),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.cornerRadius('md'),
                    cm.when({ on: 'hover' }).bgColor('amber-100'),
                    cm.transition('colors'),
                  )}
                >
                  {t('common.copy', {}, { defaultValue: 'Copy' })}
                </button>
              </div>
            </div>
          )}

          <div>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.fontFamily('label'),
                cm.sp('mb', 2),
              )}
            >
              {t('settings.api.existing', {}, { defaultValue: 'Active tokens' })}
            </p>
            {tokens === null ? (
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t('settings.api.loading', {}, { defaultValue: 'Loading tokens…' })}
              </p>
            ) : tokens.length === 0 ? (
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t('settings.api.empty', {}, { defaultValue: 'No tokens yet — create one above.' })}
              </p>
            ) : (
              <ul className={cm.cn(cm.divider('y'), cm.dividerColor('surface-container'))}>
                {tokens.map((token) => (
                  <li
                    key={token.id}
                    data-mol-id={`token-row-${token.id}`}
                    className={cm.cn(
                      cm.sp('py', 3),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(3),
                      cm.flexWrap('wrap'),
                    )}
                  >
                    <span className={cm.cn(cm.flexFactor(1), cm.minW({ px: 200 }))}>
                      <span
                        className={cm.cn(
                          cm.display('block'),
                          cm.textSize('sm'),
                          cm.fontWeight('semibold'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {token.label}
                      </span>
                      <span
                        className={cm.cn(
                          cm.display('block'),
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {t(
                          'settings.api.createdOn',
                          { date: new Date(token.createdAt).toLocaleDateString() },
                          {
                            defaultValue: `Created ${new Date(token.createdAt).toLocaleDateString()}`,
                          },
                        )}
                      </span>
                    </span>
                    <button
                      type="button"
                      data-mol-id="revoke-token"
                      onClick={() => revokeToken(token.id)}
                      disabled={tokenBusy}
                      className={cm.cn(
                        cm.borderWidth(),
                        cm.borderColor('red-300'),
                        cm.textColor('red-600'),
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('wide'),
                        cm.sp('px', 3),
                        cm.sp('py', 2),
                        cm.cornerRadius('md'),
                        cm.when({ on: 'hover' }).bgColor('red-50'),
                        cm.transition('colors'),
                        cm.when({ on: 'disabled' }).opacity(50),
                      )}
                    >
                      {t('settings.api.revoke', {}, { defaultValue: 'Revoke' })}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <label
              htmlFor="webhook"
              className={cm.cn(
                cm.display('block'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.fontFamily('label'),
                cm.sp('mb', 2),
              )}
            >
              {t('settings.api.webhook', {}, { defaultValue: 'Webhook URL' })}
            </label>
            <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
              <input
                id="webhook"
                type="url"
                value={webhookUrl}
                onChange={(event) => setWebhookUrl(event.target.value)}
                placeholder={t(
                  'settings.api.webhookHint',
                  {},
                  { defaultValue: 'https://example.com/sift/webhook' },
                )}
                className={cm.cn(
                  cm.w('full'),
                  cm.fontFamily('mono'),
                  cm.textSize('sm'),
                  cm.bgColor('surface-container-low'),
                  cm.borderWidth(),
                  cm.borderColor('surface-container'),
                  cm.cornerRadius('md'),
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.when({ on: 'focus' }).outline('none'),
                )}
              />
              <button
                type="button"
                onClick={saveWebhook}
                className={cm.cn(
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.textColor('on-surface'),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wide'),
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.cornerRadius('md'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                )}
              >
                {t('common.save', {}, { defaultValue: 'Save' })}
              </button>
            </div>
          </div>
        </section>
      )}

      {tab === 'billing' && (
        <section
          className={cm.cn(
            cm.cornerRadius('xl'),
            cm.bgColor('surface-container-lowest'),
            cm.shadow('sm'),
            cm.sp('p', 6),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('base'),
              cm.fontWeight('bold'),
              cm.textColor('on-surface'),
              cm.sp('mb', 1),
            )}
          >
            {t('nav.planAndBilling', {}, { defaultValue: 'Plan & billing' })}
          </h2>
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mb', 6))}
          >
            {t(
              'settings.billing.body',
              {},
              {
                defaultValue: 'Pricing tiers are managed on the public pricing page.',
              },
            )}
          </p>
          <Link
            to="/pricing"
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-container'),
              cm.textColor('white'),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.cornerRadius('lg'),
              cm.when({ on: 'hover' }).shadow('md'),
              cm.transition('shadow'),
            )}
          >
            <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>
              credit_card
            </span>
            {t('settings.billing.viewPlans', {}, { defaultValue: 'View pricing' })}
          </Link>
        </section>
      )}
    </SiftLayout>
  )
}

export default Settings
