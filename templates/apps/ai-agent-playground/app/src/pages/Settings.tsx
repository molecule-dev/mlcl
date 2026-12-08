// Pattern source: ai-chatbot-builder/components/SettingsProfileSection.tsx +
// SettingsAccessSection.tsx — workspace-wide preferences, API keys, defaults.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import type { UserProfile } from '@molecule/app-auth'
import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, ThemeToggle } from '@molecule/app-ui-react'

import { PageHeader } from '../components/PageHeader.js'

// The default vendor is the one every new project has a key for; the other
// bonded vendors stay selectable.
const PROVIDERS = ['openai', 'anthropic', 'google'] as const

interface ApiCredential {
  id: string
  provider: string
  hint: string
  hasKey: boolean
  label?: string | null
  updated_at?: string
}

interface UserPreferences {
  defaultProvider?: string
  defaultModel?: string
  timezone?: string
  apiToken?: string
}

interface OwnedRow {
  id: string
}

const STATUS_TONE_PRESENT = () =>
  getClassMap().cn(
    getClassMap().textColor('emerald-500'),
    getClassMap().borderColor('emerald-500', undefined, 40),
  )
const STATUS_TONE_MISSING = () =>
  getClassMap().cn(
    getClassMap().textColor('tertiary'),
    getClassMap().borderColor('outline-variant', undefined, 30),
  )

interface UserPreferencesRow {
  data?: UserPreferences
}

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { user } = useAuth<UserProfile & { data?: UserPreferences }>()

  const userId = user?.id ?? ''

  const [credentials, setCredentials] = useState<ApiCredential[]>([])
  const [prefs, setPrefs] = useState<UserPreferences>({})
  const [defaultProvider, setDefaultProvider] = useState('openai')
  const [defaultModel, setDefaultModel] = useState('gpt-5.5')
  const [timezone, setTimezone] = useState('UTC')
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [confirmingPurge, setConfirmingPurge] = useState(false)
  // Inline rotate-key editor (provider currently being edited + its input).
  // Replaces the old window.prompt flow — native prompt() is silent-nullptr
  // under headless browsers and offers no inline validation or cancel.
  const [rotatingProvider, setRotatingProvider] = useState<string | null>(null)
  const [rotateValue, setRotateValue] = useState('')

  const loadPrefs = useCallback(async () => {
    try {
      const res = await http.get<UserPreferencesRow>('/user-preferences')
      const next = (res.data?.data as UserPreferences | undefined) ?? {}
      setPrefs(next)
      setDefaultProvider(next.defaultProvider ?? 'openai')
      setDefaultModel(next.defaultModel ?? 'gpt-5.5')
      setTimezone(next.timezone ?? 'UTC')
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }, [http])

  useEffect(() => {
    void loadPrefs()
  }, [loadPrefs])

  const loadCredentials = useCallback(async () => {
    try {
      const res = await http.get<ApiCredential[]>('/api-credentials')
      setCredentials(Array.isArray(res.data) ? res.data : [])
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }, [http])

  useEffect(() => {
    void loadCredentials()
  }, [loadCredentials])

  const credentialByProvider = useMemo(() => {
    const map = new Map<string, ApiCredential>()
    for (const cred of credentials) {
      map.set(cred.provider, cred)
    }
    return map
  }, [credentials])

  async function patchUser(data: UserPreferences): Promise<void> {
    if (!userId) return
    try {
      const next = { ...prefs, ...data }
      await http.patch('/user-preferences', { data: next })
      setPrefs(next)
      track({ name: 'preferences.updated', properties: { userId, keys: Object.keys(data) } })
      setInfo(t('settings.savedToast', {}, { defaultValue: 'Preferences saved.' }))
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  function startRotate(provider: string): void {
    setRotatingProvider(provider)
    setRotateValue('')
  }

  function cancelRotate(): void {
    setRotatingProvider(null)
    setRotateValue('')
  }

  async function confirmRotate(provider: string): Promise<void> {
    const next = rotateValue.trim()
    if (!next) return
    try {
      await http.put('/api-credentials', { provider, key: next })
      setRotatingProvider(null)
      setRotateValue('')
      await loadCredentials()
      setInfo(t('settings.keySavedToast', { provider }, { defaultValue: `${provider} key saved.` }))
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  async function purgeWorkspace(): Promise<void> {
    setConfirmingPurge(false)
    try {
      // The danger-zone copy promises agents, datasets, AND execution logs
      // are wiped — keep the behavior honest by clearing all three.
      const [agentsRes, datasetsRes] = await Promise.all([
        http.get<OwnedRow[]>('/agents'),
        http.get<OwnedRow[]>('/datasets'),
      ])
      const agents = Array.isArray(agentsRes.data) ? agentsRes.data : []
      const datasets = Array.isArray(datasetsRes.data) ? datasetsRes.data : []
      for (const agent of agents) {
        await http.delete(`/agents/${agent.id}`)
      }
      track({
        name: 'workspace.purged',
        properties: { userId, agents: agents.length, datasets: datasets.length },
      })
      for (const dataset of datasets) {
        await http.delete(`/datasets/${dataset.id}`)
      }
      await http.delete('/executions')
      setInfo(
        t(
          'settings.purgedToast',
          { count: agents.length },
          { defaultValue: `Purged ${agents.length} agents.` },
        ),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <div data-mol-id="page-settings">
      <PageHeader
        subtitle={t(
          'settings.subtitle',
          {},
          { defaultValue: 'Provider keys, defaults, and workspace preferences.' },
        )}
        title={t('nav.settings', {}, { defaultValue: 'Settings' })}
      />

      {(error || info) && (
        <div className={cm.cn(cm.sp('mb', 4))}>
          {error && (
            <p
              className={cm.cn(cm.textSize('sm'), cm.textColor('error'), cm.fontFamily('mono'))}
              data-mol-id="settings-error"
              role="alert"
            >
              {error}
            </p>
          )}
          {info && !error && (
            <p
              className={cm.cn(cm.textSize('sm'), cm.textColor('success'), cm.fontFamily('mono'))}
              data-mol-id="settings-info"
            >
              {info}
            </p>
          )}
        </div>
      )}

      <div className={cm.cn(cm.grid({ cols: 12, gap: 6 }))}>
        <nav
          aria-label={t('settings.title', {}, { defaultValue: 'Settings' })}
          className={cm.columnSpan(2)}
        >
          <div className={cm.stack(6)}>
            <div>
              <h2
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.sp('mb', 2),
                  cm.sp('px', 2),
                  cm.fontFamily('mono'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('settings.configuration', {}, { defaultValue: 'Configuration' })}
              </h2>
              <ul>
                {[
                  {
                    href: '/profile',
                    icon: 'person',
                    labelKey: 'settings.nav.account',
                    defaultLabel: 'Account',
                  },
                  {
                    href: '#settings-api-keys',
                    icon: 'key',
                    labelKey: 'settings.apiKeys',
                    defaultLabel: 'API Keys',
                  },
                  {
                    href: '#settings-defaults',
                    icon: 'hub',
                    labelKey: 'settings.nav.providers',
                    defaultLabel: 'Providers',
                  },
                  {
                    href: '/tools',
                    icon: 'build',
                    labelKey: 'settings.nav.toolsMcp',
                    defaultLabel: 'Tools & MCP',
                  },
                  {
                    href: '#settings-appearance',
                    icon: 'palette',
                    labelKey: 'nav.appearance',
                    defaultLabel: 'Appearance',
                  },
                ].map((item) => (
                  <li key={item.href}>
                    <Link
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 2 }),
                        cm.sp('px', 2),
                        cm.sp('py', 2),
                        cm.textSize('xs'),
                        cm.cornerRadius('lg'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                        cm.when({ on: 'hover' }).textColor('on-surface'),
                        cm.transition('colors'),
                      )}
                      data-mol-id={`settings-nav-${item.href.replace(/[^a-z-]/g, '')}`}
                      to={item.href}
                    >
                      <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>
                        {item.icon}
                      </span>
                      <span>{t(item.labelKey, {}, { defaultValue: item.defaultLabel })}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h2
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.sp('mb', 2),
                  cm.sp('px', 2),
                  cm.fontFamily('mono'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('settings.organizationHeading', {}, { defaultValue: 'Organization' })}
              </h2>
              <ul>
                {[
                  {
                    href: '/pricing',
                    icon: 'group',
                    labelKey: 'settings.nav.team',
                    defaultLabel: 'Team',
                  },
                  {
                    href: '#settings-danger',
                    icon: 'shield',
                    labelKey: 'settings.nav.security',
                    defaultLabel: 'Security',
                  },
                  {
                    href: '/notifications',
                    icon: 'notifications',
                    labelKey: 'nav.notifications',
                    defaultLabel: 'Notifications',
                  },
                ].map((item) => (
                  <li key={item.href}>
                    <Link
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 2 }),
                        cm.sp('px', 2),
                        cm.sp('py', 2),
                        cm.textSize('xs'),
                        cm.cornerRadius('lg'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                        cm.when({ on: 'hover' }).textColor('on-surface'),
                        cm.transition('colors'),
                      )}
                      data-mol-id={`settings-nav-${item.href.replace(/[^a-z-]/g, '')}`}
                      to={item.href}
                    >
                      <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>
                        {item.icon}
                      </span>
                      <span>{t(item.labelKey, {}, { defaultValue: item.defaultLabel })}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </nav>

        <section className={cm.columnSpan(6)}>
          <div
            className={cm.cn(
              cm.sp('p', 6),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 15),
            )}
            id="settings-api-keys"
          >
            <h2
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mb', 4),
                cm.fontFamily('mono'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('tertiary'),
              )}
            >
              {t('settings.apiKeys', {}, { defaultValue: 'Provider API Keys' })}
            </h2>
            <div className={cm.cn(cm.stack(3))}>
              {PROVIDERS.map((provider) => {
                const cred = credentialByProvider.get(provider)
                const present = !!cred?.hasKey
                return (
                  <div
                    key={provider}
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'between' }),
                      cm.sp('p', 3),
                      cm.bgColor('surface-container'),
                      cm.cornerRadius('default'),
                    )}
                    data-mol-id={`settings-credential-${provider}`}
                  >
                    <div>
                      <div
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('semibold'),
                          cm.fontFamily('headline'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {provider}
                      </div>
                      <div
                        className={cm.cn(
                          cm.fontFamily('mono'),
                          cm.textSize({ px: 10 }),
                          cm.textColor('tertiary'),
                          cm.sp('mt', 1),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                        )}
                      >
                        {present
                          ? `${cred?.hint} · ${cred?.updated_at ?? ''}`
                          : t('settings.noKey', {}, { defaultValue: 'no key configured' })}
                      </div>
                    </div>
                    <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }))}>
                      <span
                        className={cm.cn(
                          cm.sp('px', 2),
                          cm.sp('py', 1),
                          cm.textSize('xs'),
                          cm.fontFamily('mono'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('wider'),
                          cm.cornerRadius('default'),
                          cm.borderWidth(),
                          cm.bgColor('surface-container-low'),
                          present ? STATUS_TONE_PRESENT() : STATUS_TONE_MISSING(),
                        )}
                      >
                        {present
                          ? t('settings.keyStatus.active', {}, { defaultValue: 'active' })
                          : t('settings.keyStatus.missing', {}, { defaultValue: 'missing' })}
                      </span>
                      {rotatingProvider === provider ? (
                        <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
                          <input
                            aria-label={t(
                              'settings.rotateKeyPrompt',
                              { provider },
                              { defaultValue: `Paste a new API key for ${provider}` },
                            )}
                            autoComplete="off"
                            className={cm.cn(
                              cm.sp('px', 2),
                              cm.sp('py', 1),
                              cm.textSize('xs'),
                              cm.w({ px: 180 }),
                              cm.bgColor('surface-container-lowest'),
                              cm.textColor('on-surface'),
                              cm.fontFamily('mono'),
                              cm.cornerRadius('default'),
                              cm.borderWidth(),
                              cm.borderColor('outline-variant', undefined, 30),
                              cm.when({ on: 'focus' }).borderColor('secondary'),
                              cm.when({ on: 'focus' }).outline('none'),
                            )}
                            data-mol-id={`settings-credential-${provider}-key-input`}
                            onChange={(e) => setRotateValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') void confirmRotate(provider)
                              if (e.key === 'Escape') cancelRotate()
                            }}
                            placeholder={t('settings.keyPlaceholder', {}, { defaultValue: 'sk-…' })}
                            type="password"
                            value={rotateValue}
                          />
                          <button
                            className={cm.cn(
                              cm.sp('px', 3),
                              cm.sp('py', 1),
                              cm.textSize('xs'),
                              cm.fontWeight('semibold'),
                              'btn-primary-gradient',
                              cm.cornerRadius('default'),
                              cm.textColor('on-primary-fixed'),
                              cm.fontFamily('mono'),
                              cm.textTransform('uppercase'),
                              cm.letterSpacing('wider'),
                              cm.when({ on: 'disabled' }).opacity(40),
                            )}
                            data-mol-id={`settings-credential-${provider}-key-save`}
                            disabled={!rotateValue.trim()}
                            onClick={() => void confirmRotate(provider)}
                            type="button"
                          >
                            {t('common.save', {}, { defaultValue: 'Save' })}
                          </button>
                          <button
                            className={cm.cn(
                              cm.sp('px', 2),
                              cm.sp('py', 1),
                              cm.textSize('xs'),
                              cm.fontFamily('mono'),
                              cm.textTransform('uppercase'),
                              cm.letterSpacing('wider'),
                              cm.textColor('tertiary'),
                              cm.when({ on: 'hover' }).textColor('on-surface'),
                              cm.cornerRadius('default'),
                              cm.transition('colors'),
                            )}
                            data-mol-id={`settings-credential-${provider}-key-cancel`}
                            onClick={cancelRotate}
                            type="button"
                          >
                            {t('common.cancel', {}, { defaultValue: 'Cancel' })}
                          </button>
                        </div>
                      ) : (
                        <button
                          className={cm.cn(
                            cm.sp('px', 3),
                            cm.sp('py', 1),
                            cm.textSize('xs'),
                            cm.fontFamily('mono'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('wider'),
                            cm.textColor('on-surface'),
                            cm.bgColor('surface-container-high'),
                            cm.cornerRadius('default'),
                            cm.when({ on: 'hover' }).bgColor('surface-container-highest'),
                            cm.transition('colors'),
                          )}
                          data-mol-id={`settings-credential-${provider}-rotate`}
                          onClick={() => startRotate(provider)}
                          type="button"
                        >
                          {present
                            ? t('settings.rotateKey', {}, { defaultValue: 'Rotate' })
                            : t('common.add', {}, { defaultValue: 'Add' })}
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        <aside className={cm.columnSpan(4)}>
          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.sp('mb', 4),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 15),
            )}
            data-mol-id="settings-personal-keys"
          >
            <h2
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('bold'),
                cm.sp('mb', 1),
                cm.fontFamily('headline'),
                cm.textColor('on-surface'),
              )}
            >
              {t('settings.personalKeys', {}, { defaultValue: 'Personal Keys' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mb', 4),
                cm.textColor('tertiary'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'settings.personalKeysHint',
                {},
                {
                  defaultValue:
                    'Keys scoped to your personal workspace — use them for programmatic API access.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.sp('p', 3),
                cm.sp('mb', 3),
                cm.bgColor('surface-container-lowest'),
                cm.cornerRadius('default'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 15),
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.textColor('on-surface'),
                cm.wordBreak('all'),
              )}
              data-mol-id="settings-personal-key-value"
            >
              {prefs.apiToken
                ? `${prefs.apiToken.slice(0, 9)}${'•'.repeat(Math.max(0, prefs.apiToken.length - 13))}${prefs.apiToken.slice(-4)}`
                : t('settings.noPersonalKey', {}, { defaultValue: 'no personal key issued yet' })}
            </div>
            <Link
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontFamily('mono'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('secondary'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
              )}
              data-mol-id="settings-personal-keys-manage"
              to="/profile"
            >
              {t(
                'settings.personalKeysManage',
                {},
                { defaultValue: 'Manage keys on your profile →' },
              )}
            </Link>
          </section>
          <div
            className={cm.cn(
              cm.sp('p', 6),
              cm.sp('mb', 4),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 15),
            )}
            id="settings-defaults"
          >
            <h2
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mb', 4),
                cm.fontFamily('mono'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('tertiary'),
              )}
            >
              {t('settings.defaults', {}, { defaultValue: 'Workspace Defaults' })}
            </h2>
            <div className={cm.cn(cm.stack(4))}>
              <label className={cm.display('block')}>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontFamily('label'),
                    cm.textColor('on-surface-variant'),
                    cm.display('block'),
                    cm.sp('mb', 1.5),
                  )}
                >
                  {t('settings.defaultProvider', {}, { defaultValue: 'Default Provider' })}
                </span>
                <select
                  className={cm.cn(
                    cm.w('full'),
                    cm.sp('p', 3),
                    cm.textSize('sm'),
                    cm.bgColor('surface-container'),
                    cm.textColor('on-surface'),
                    cm.fontFamily('mono'),
                    cm.cornerRadius('default'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 15),
                    cm.when({ on: 'focus' }).borderColor('secondary'),
                    cm.when({ on: 'focus' }).outline('none'),
                  )}
                  data-mol-id="settings-default-provider"
                  onChange={(e) => {
                    setDefaultProvider(e.target.value)
                    void patchUser({ defaultProvider: e.target.value })
                  }}
                  value={defaultProvider}
                >
                  <option value="openai">OpenAI</option>
                  <option value="anthropic">Anthropic</option>
                  <option value="google">Google</option>
                </select>
              </label>
              <label className={cm.display('block')}>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontFamily('label'),
                    cm.textColor('on-surface-variant'),
                    cm.display('block'),
                    cm.sp('mb', 1.5),
                  )}
                >
                  {t('settings.defaultModel', {}, { defaultValue: 'Default Model' })}
                </span>
                <select
                  className={cm.cn(
                    cm.w('full'),
                    cm.sp('p', 3),
                    cm.textSize('sm'),
                    cm.bgColor('surface-container'),
                    cm.textColor('on-surface'),
                    cm.fontFamily('mono'),
                    cm.cornerRadius('default'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 15),
                    cm.when({ on: 'focus' }).borderColor('secondary'),
                    cm.when({ on: 'focus' }).outline('none'),
                  )}
                  data-mol-id="settings-default-model"
                  onChange={(e) => {
                    setDefaultModel(e.target.value)
                    void patchUser({ defaultModel: e.target.value })
                  }}
                  value={defaultModel}
                >
                  <option value="gpt-5.5">gpt-5.5</option>
                  <option value="gpt-5.3-codex">gpt-5.3-codex</option>
                  <option value="claude-opus-4-7">claude-opus-4-7</option>
                  <option value="claude-sonnet-4-7">claude-sonnet-4-7</option>
                  <option value="claude-haiku-4-5">claude-haiku-4-5</option>
                  <option value="gemini-2.5-pro">gemini-2.5-pro</option>
                  <option value="gemini-2.5-flash">gemini-2.5-flash</option>
                </select>
              </label>
              <label className={cm.display('block')}>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontFamily('label'),
                    cm.textColor('on-surface-variant'),
                    cm.display('block'),
                    cm.sp('mb', 1.5),
                  )}
                >
                  {t('form.timezone', {}, { defaultValue: 'Timezone' })}
                </span>
                <input
                  className={cm.cn(
                    cm.w('full'),
                    cm.sp('p', 3),
                    cm.textSize('sm'),
                    cm.bgColor('surface-container'),
                    cm.textColor('on-surface'),
                    cm.fontFamily('mono'),
                    cm.cornerRadius('default'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 15),
                    cm.when({ on: 'focus' }).borderColor('secondary'),
                    cm.when({ on: 'focus' }).outline('none'),
                  )}
                  data-mol-id="settings-timezone"
                  onBlur={() => void patchUser({ timezone })}
                  onChange={(e) => setTimezone(e.target.value)}
                  type="text"
                  value={timezone}
                />
              </label>
            </div>
          </div>
          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.sp('mb', 4),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 15),
            )}
          >
            <h2
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mb', 2),
                cm.fontFamily('mono'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('tertiary'),
              )}
            >
              {t('footer.language', {}, { defaultValue: 'Language' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mb', 4),
                cm.textColor('tertiary'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'common.chooseTheLanguage',
                {},
                { defaultValue: 'Choose the language used throughout the app.' },
              )}
            </p>
            <LanguagePicker />
          </section>
          <section
            className={cm.cn(
              cm.sp('p', 8),
              cm.sp('mb', 4),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('xl'),
            )}
            id="settings-appearance"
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
          <div
            className={cm.cn(
              cm.sp('p', 6),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.borderColor('error', undefined, 30),
            )}
            id="settings-danger"
          >
            <h2
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mb', 2),
                cm.fontFamily('mono'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('error'),
              )}
            >
              {t('settings.dangerZone', {}, { defaultValue: 'Danger Zone' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mb', 4),
                cm.textColor('tertiary'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'settings.dangerHint',
                {},
                {
                  defaultValue:
                    'Wipe every agent, dataset, and execution log in this workspace. Cannot be undone.',
                },
              )}
            </p>
            {confirmingPurge ? (
              <div className={cm.cn(cm.flex({ gap: 2 }))} data-mol-id="settings-purge-confirm">
                <button
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.fontWeight('semibold'),
                    cm.textSize('xs'),
                    cm.fontFamily('mono'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                    cm.cornerRadius('default'),
                    cm.bgColor('error'),
                    cm.textColor('on-error'),
                  )}
                  data-mol-id="settings-purge-confirm-yes"
                  onClick={purgeWorkspace}
                  type="button"
                >
                  {t('settings.purgeConfirm', {}, { defaultValue: 'Confirm purge' })}
                </button>
                <button
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.fontWeight('medium'),
                    cm.textSize('xs'),
                    cm.fontFamily('mono'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                    cm.cornerRadius('default'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                    cm.textColor('tertiary'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                  )}
                  data-mol-id="settings-purge-confirm-cancel"
                  onClick={() => setConfirmingPurge(false)}
                  type="button"
                >
                  {t('common.cancel', {}, { defaultValue: 'Cancel' })}
                </button>
              </div>
            ) : (
              <button
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.fontWeight('semibold'),
                  cm.textSize('xs'),
                  cm.fontFamily('mono'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.cornerRadius('default'),
                  cm.borderWidth(),
                  cm.borderColor('error'),
                  cm.textColor('error'),
                  cm.when({ on: 'hover' }).bgColor('error'),
                  cm.when({ on: 'hover' }).textColor('on-error'),
                  cm.transition('colors'),
                )}
                data-mol-id="settings-purge"
                onClick={() => setConfirmingPurge(true)}
                type="button"
              >
                {t('settings.purgeWorkspace', {}, { defaultValue: 'Purge Workspace' })}
              </button>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}

export default Settings
