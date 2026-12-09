import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import type { UserProfile } from '@molecule/app-auth'
import { error as logError } from '@molecule/app-logger'
import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import {
  AccountSection,
  AuthSection,
  DevicesSection,
  LogOutDeleteSection,
  SettingsContainer,
  ThisDeviceSection,
} from '@molecule/app-settings-panel-react'
import { NotificationsSection } from '@molecule/app-settings-panel-react/notifications'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, ThemeToggle } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { unwrapList } from '../lib/unwrap.js'

interface ApiCredentialRow {
  id: string
  provider: 'github' | 'gitlab'
  scopes_json: string[] | null
  expires_at: string | null
}

const INTEGRATION_DESCRIPTIONS: Record<
  'github' | 'gitlab',
  { label: string; description: string; icon: string }
> = {
  github: {
    label: 'GitHub',
    description: 'Connect a GitHub workspace to review PRs on push.',
    icon: 'hub',
  },
  gitlab: {
    label: 'GitLab',
    description: 'Connect a GitLab token to review merge requests.',
    icon: 'merge_type',
  },
}

const STATUS_TINT = {
  connected: {
    get bg() {
      return getClassMap().bgColor('emerald-500', 15)
    },
    get fg() {
      return getClassMap().textColor('emerald-600')
    },
    label: 'Connected',
  },
  available: {
    get bg() {
      return getClassMap().bgColor('slate-400', 15)
    },
    get fg() {
      return getClassMap().textColor('slate-500')
    },
    label: 'Connect',
  },
} as const

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { user } = useAuth<UserProfile>()
  const [credentials, setCredentials] = useState<ApiCredentialRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [savingProvider, setSavingProvider] = useState<'github' | 'gitlab' | null>(null)
  const [dangerArmed, setDangerArmed] = useState(false)
  const [dangerBusy, setDangerBusy] = useState(false)
  const dangerTimer = useRef<number | null>(null)

  const loadCredentials = () => {
    setLoading(true)
    setError(null)
    http
      .get('/api/api-credentials')
      .catch(() => null)
      .then((res) => setCredentials(unwrapList<ApiCredentialRow>(res)))
      .catch(() =>
        setError(t('settings.loadError', {}, { defaultValue: 'Failed to load settings.' })),
      )
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    http
      .get('/api/api-credentials')
      .catch(() => null)
      .then((res) => {
        if (!cancelled) setCredentials(unwrapList<ApiCredentialRow>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('settings.loadError', {}, { defaultValue: 'Failed to load settings.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const integrationStatus = useMemo(() => {
    return (Object.keys(INTEGRATION_DESCRIPTIONS) as Array<'github' | 'gitlab'>).map((provider) => {
      const existing = credentials.find((c) => c.provider === provider)
      return { provider, existing }
    })
  }, [credentials])

  const handleConnect = async (provider: 'github' | 'gitlab') => {
    setSavingProvider(provider)
    try {
      await http.post('/api/api-credentials', {
        provider,
        encrypted_token: `pending-${provider}-${Date.now()}`,
        scopes_json: ['repo'],
      })
      track({
        name: 'integration.connected',
        properties: { provider },
      })
      loadCredentials()
    } catch (err) {
      logError(err instanceof Error ? err : new Error(String(err)))
      setError(t('settings.connectError', {}, { defaultValue: 'Failed to connect provider.' }))
    } finally {
      setSavingProvider(null)
    }
  }

  const handleDisconnect = async (provider: 'github' | 'gitlab', id: string) => {
    setSavingProvider(provider)
    try {
      await http.delete(`/api/api-credentials/${id}`)
      track({
        name: 'integration.disconnected',
        properties: { provider },
      })
      loadCredentials()
    } catch (err) {
      logError(err instanceof Error ? err : new Error(String(err)))
      setError(
        t('settings.disconnectError', {}, { defaultValue: 'Failed to disconnect provider.' }),
      )
    } finally {
      setSavingProvider(null)
    }
  }

  const ownerName = user?.name || user?.email || t('nav.you', {}, { defaultValue: 'You' })
  const ownerEmail = user?.email || ''

  const armDanger = () => {
    setDangerArmed(true)
    if (dangerTimer.current) window.clearTimeout(dangerTimer.current)
    dangerTimer.current = window.setTimeout(() => setDangerArmed(false), 6000)
  }

  const handleDisconnectAll = async () => {
    if (dangerTimer.current) window.clearTimeout(dangerTimer.current)
    setDangerArmed(false)
    setDangerBusy(true)
    setError(null)
    try {
      for (const credential of credentials) {
        await http.delete(`/api/api-credentials/${credential.id}`)
      }
      track({
        name: 'integration.disconnected',
        properties: { provider: 'all', count: credentials.length },
      })
      loadCredentials()
    } catch (err) {
      logError(err instanceof Error ? err : new Error(String(err)))
      setError(
        t('settings.disconnectError', {}, { defaultValue: 'Failed to disconnect provider.' }),
      )
    } finally {
      setDangerBusy(false)
    }
  }

  return (
    <div className={cm.cn(cm.flex1, cm.sp('px', 8), cm.sp('py', 8), cm.stack(8))}>
      <header>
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
            'settings.eyebrow',
            { appName: APP_NAME },
            { defaultValue: '{{appName}} · workspace' },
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
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}>
          {t(
            'settings.subheading',
            {},
            { defaultValue: 'Integrations, API keys, team members, and notifications.' },
          )}
        </p>
      </header>

      {error ? (
        <p className={cm.cn(cm.sp('py', 4), cm.textCenter, cm.textColor('error'))}>{error}</p>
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
        aria-labelledby="settings-config-heading"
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
            tune
          </span>
          <h2
            id="settings-config-heading"
            className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
          >
            {t('settings.configurationHeading', {}, { defaultValue: 'Configuration' })}
          </h2>
        </div>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mb', 3))}>
          {t(
            'settings.configurationNote',
            {},
            {
              defaultValue:
                'How this workspace reviews code. Review behavior follows the webhook trigger configured at install time.',
            },
          )}
        </p>
        <dl className={cm.cn(cm.stack(2), cm.textSize('sm'))}>
          {(
            [
              {
                key: 'trigger',
                label: 'Review trigger',
                value: 'Every push (webhook)',
              },
              {
                key: 'branch',
                label: 'Default branch',
                value: 'main',
              },
              {
                key: 'scale',
                label: 'Score scale',
                value: '0 – 10',
              },
              {
                key: 'retention',
                label: 'Source retention',
                value: 'None — diffs analyzed in memory',
              },
            ] as const
          ).map((row) => (
            <div key={row.key} className={cm.flex({ justify: 'between', gap: 'md' })}>
              <dt className={cm.textMuted}>
                {t(`settings.configuration.${row.key}`, {}, { defaultValue: row.label })}
              </dt>
              <dd
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textColor('on-surface'),
                  cm.textAlign('right'),
                )}
              >
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section
        className={cm.cn(
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 30),
          cm.bgColor('surface-container-lowest'),
          cm.shadow('sm'),
        )}
      >
        <SettingsContainer onClose={() => navigate('/dashboard')}>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textColor('on-surface-variant'),
                cm.textSize({ px: 20 }),
              )}
              aria-hidden="true"
            >
              manage_accounts
            </span>
            <h2
              className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
            >
              {t('settings.section.account', {}, { defaultValue: 'Account & security' })}
            </h2>
          </div>
          <AccountSection />
          <AuthSection />
          <NotificationsSection />
          <DevicesSection />
          <ThisDeviceSection />
          <LogOutDeleteSection />
        </SettingsContainer>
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
            hub
          </span>
          <h2
            className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
          >
            {t('nav.integrations', {}, { defaultValue: 'Integrations' })}
          </h2>
        </div>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mb', 3))}>
          {t(
            'settings.integrationsIntro',
            {},
            { defaultValue: 'Connect this workspace to your code hosting tools.' },
          )}
        </p>
        <h3
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.sp('mb', 2),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
            cm.fontFamily('mono'),
          )}
        >
          {t('settings.codeHostingHeading', {}, { defaultValue: 'Code hosting' })}
        </h3>
        {loading ? (
          <p className={cm.cn(cm.sp('py', 4), cm.textMuted)}>
            {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
          </p>
        ) : (
          <ul className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 30))}>
            {integrationStatus.map(({ provider, existing }) => {
              const meta = INTEGRATION_DESCRIPTIONS[provider]
              const status = existing ? 'connected' : 'available'
              const tint = STATUS_TINT[status]
              const busy = savingProvider === provider
              return (
                <li
                  key={provider}
                  className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.sp('py', 3))}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textColor('on-surface-variant'),
                      cm.textSize({ px: 18 }),
                    )}
                    aria-hidden="true"
                  >
                    {meta.icon}
                  </span>
                  <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {t(
                        `settings.integration.${provider}.label`,
                        {},
                        { defaultValue: meta.label },
                      )}
                    </p>
                    <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {t(
                        `settings.integration.${provider}.description`,
                        {},
                        { defaultValue: meta.description },
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      existing ? handleDisconnect(provider, existing.id) : handleConnect(provider)
                    }
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.minH({ px: 40 }),
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.cornerRadius('md'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('extrabold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.fontFamily('mono'),
                      cm.when({ on: 'disabled' }).opacity(50),
                      tint.bg,
                      tint.fg,
                    )}
                  >
                    {busy
                      ? t('settings.saving', {}, { defaultValue: 'Saving…' })
                      : existing
                        ? t('common.disconnect', {}, { defaultValue: 'Disconnect' })
                        : t(`settings.status.${status}`, {}, { defaultValue: tint.label })}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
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
            key
          </span>
          <h2
            className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
          >
            {t('settings.section.apiKeys', {}, { defaultValue: 'API keys' })}
          </h2>
        </div>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'settings.apiKeys.integrationsNote',
            {},
            {
              defaultValue: 'Provider access tokens are managed in the Integrations section above.',
            },
          )}
        </p>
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
            group
          </span>
          <h2
            className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
          >
            {t('nav.team', {}, { defaultValue: 'Team' })}
          </h2>
        </div>
        <ul className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 30))}>
          <li className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.sp('py', 3))}>
            <span
              className={cm.cn(
                cm.w(9),
                cm.h(9),
                cm.cornerRadius('full'),
                cm.bgColor('surface-variant'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.textSize({ px: 12 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.textColor('on-surface'),
              )}
              aria-hidden="true"
            >
              {String(ownerName).slice(0, 2)}
            </span>
            <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface'),
                )}
              >
                {t(
                  'settings.team.owner',
                  { name: ownerName },
                  { defaultValue: '{{name}} — Owner' },
                )}
              </p>
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {ownerEmail}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/profile')}
              className={cm.cn(
                cm.sp('px', 3),
                cm.minH({ px: 40 }),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.cornerRadius('md'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('extrabold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.fontFamily('mono'),
                cm.bgColor('surface-container-low'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('nav.profile', {}, { defaultValue: 'Profile' })}
            </button>
          </li>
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
            language
          </span>
          <h2
            className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
          >
            {t('footer.language', {}, { defaultValue: 'Language' })}
          </h2>
        </div>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mb', 3))}>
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
        <ThemeToggle className={cm.cn(cm.w(11), cm.h(11))} />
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
            notifications
          </span>
          <h2
            className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
          >
            {/* Not "Notifications": NotificationsSection above already owns that
                heading and holds the actual delivery preferences. This card only
                links to the inbox, so two headings announced identically left it
                ambiguous which one a screen-reader user was landing on. */}
            {t('settings.notificationCenter', {}, { defaultValue: 'Notification center' })}
          </h2>
        </div>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mb', 3))}>
          {t(
            'settings.notifications.description',
            {},
            {
              defaultValue: 'Visit the notifications page to view and manage delivery preferences.',
            },
          )}
        </p>
        <button
          type="button"
          onClick={() => navigate('/notifications')}
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.minH({ px: 40 }),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.cornerRadius('full'),
            cm.bgColor('primary-dark'),
            cm.textColor('white'),
            cm.when({ on: 'hover' }).opacity(90),
            cm.transition('opacity'),
            cm.shadow('sm'),
          )}
        >
          {t('settings.notifications.openCta', {}, { defaultValue: 'Open notifications' })}
        </button>
      </section>

      <section
        className={cm.cn(
          cm.sp('p', 5),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('red-500', undefined, 40),
          cm.bgColor('surface-container-lowest'),
          cm.shadow('sm'),
        )}
        aria-labelledby="settings-danger-heading"
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mb', 3))}>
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
              warning
            </span>
          </span>
          <h3
            id="settings-danger-heading"
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('bold'),
              cm.textColor('error'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('settings.dangerZoneHeading', {}, { defaultValue: 'Danger zone' })}
          </h3>
        </div>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mb', 4))}>
          {t(
            'settings.dangerZoneBody',
            {},
            {
              defaultValue:
                'Disconnecting all integrations immediately halts every active sync and webhook for this workspace. Reviews stop until a provider is reconnected. This action cannot be undone from this page.',
            },
          )}
        </p>
        <button
          type="button"
          onClick={dangerArmed ? handleDisconnectAll : armDanger}
          disabled={dangerBusy || credentials.length === 0}
          data-mol-id="danger-disconnect-all"
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.minH({ px: 40 }),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.cornerRadius('full'),
            cm.transition('colors'),
            cm.when({ on: 'disabled' }).opacity(50),
            dangerArmed
              ? cm.cn(cm.bgColor('error'), cm.textColor('white'))
              : cm.cn(
                  cm.borderWidth(),
                  cm.borderColor('error', undefined, 50),
                  cm.textColor('error'),
                  cm.when({ on: 'hover' }).bgColor('error', 10),
                ),
          )}
        >
          {dangerBusy
            ? t('settings.dangerDisconnecting', {}, { defaultValue: 'Disconnecting…' })
            : dangerArmed
              ? t('settings.dangerConfirmCta', {}, { defaultValue: 'Confirm — disconnect all' })
              : t('settings.dangerArmCta', {}, { defaultValue: 'Disconnect all integrations' })}
        </button>
        {!loading && credentials.length === 0 ? (
          <p
            className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'), cm.sp('mt', 2))}
          >
            {t(
              'settings.dangerNothingConnected',
              {},
              { defaultValue: 'No integrations are connected.' },
            )}
          </p>
        ) : null}
      </section>
    </div>
  )
}
