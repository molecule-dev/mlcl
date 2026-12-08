import { useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useAuth, useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, ThemeToggle } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { unwrapList } from '../lib/unwrap.js'

interface ApiTokenRecord {
  id: string
  label: string
  prefix: string
  created_at: string
}

interface IntegrationRecord {
  id: string
  provider: string
  name: string
  icon: string
  description: string
  connected: boolean
}

const DEFAULT_INTEGRATIONS: IntegrationRecord[] = [
  {
    id: 'gdrive',
    provider: 'google-drive',
    name: 'Google Drive',
    icon: 'cloud',
    description: 'Auto-file extracted documents into Drive folders.',
    connected: false,
  },
  {
    id: 'dbox',
    provider: 'dropbox',
    name: 'Dropbox',
    icon: 'cloud_circle',
    description: 'Mirror filed documents into a Dropbox tree.',
    connected: false,
  },
  {
    id: 'onedrv',
    provider: 'onedrive',
    name: 'OneDrive',
    icon: 'cloud_done',
    description: 'Sync filed documents to a OneDrive workspace.',
    connected: false,
  },
  {
    id: 'slack',
    provider: 'slack',
    name: 'Slack',
    icon: 'forum',
    description: 'Notify a channel when documents need review.',
    connected: false,
  },
]

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { user, setUser } = useAuth<{ id: string; email: string; name?: string }>()

  const [accountName, setAccountName, fillAccountName] = useForm({
    defaultValues: { value: user?.name ?? '' },
  }).asState('value')
  const [accountEmail, setAccountEmail, fillAccountEmail] = useForm({
    defaultValues: { value: user?.email ?? '' },
  }).asState('value')
  const [accountSaving, setAccountSaving] = useState(false)
  const [accountSaved, setAccountSaved] = useState(false)
  const [accountError, setAccountError] = useState<string | null>(null)

  const [tokens, setTokens] = useState<ApiTokenRecord[]>([])
  const [tokensLoading, setTokensLoading] = useState(true)
  const [tokenLabel, setTokenLabel] = useState('')
  const [tokenCreating, setTokenCreating] = useState(false)
  const [newTokenSecret, setNewTokenSecret] = useState<string | null>(null)
  const [tokenError, setTokenError] = useState<string | null>(null)

  const [integrations, setIntegrations] = useState<IntegrationRecord[]>(DEFAULT_INTEGRATIONS)
  const [integrationLoading, setIntegrationLoading] = useState<string | null>(null)
  // Two-step revoke: the first click arms the confirm, the second commits.
  const [pendingRevokeId, setPendingRevokeId] = useState<string | null>(null)

  useEffect(() => {
    fillAccountName(user?.name ?? '')
    fillAccountEmail(user?.email ?? '')
  }, [fillAccountEmail, fillAccountName, user])

  useEffect(() => {
    let cancelled = false
    setTokensLoading(true)
    http
      .get('/api/api-tokens')
      .then((res) => {
        if (cancelled) return
        setTokens(unwrapList<ApiTokenRecord>(res))
      })
      .catch(() => {
        if (!cancelled) setTokens([])
      })
      .finally(() => {
        if (!cancelled) setTokensLoading(false)
      })
    http
      .get('/api/integrations')
      .then((res) => {
        if (cancelled) return
        const list = unwrapList<IntegrationRecord>(res)
        if (list.length) setIntegrations(list)
      })
      .catch(() => {
        if (!cancelled) setIntegrations(DEFAULT_INTEGRATIONS)
      })
    return () => {
      cancelled = true
    }
  }, [http])

  const handleAccountSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setAccountSaving(true)
    setAccountSaved(false)
    setAccountError(null)
    try {
      if (user?.id) {
        await http.patch(`/api/users/${user.id}`, { name: accountName, email: accountEmail })
        // Refresh local auth cache so reload reflects the saved name/email.
        setUser({ ...user, name: accountName, email: accountEmail })
      }
      setAccountSaved(true)
    } catch (err) {
      setAccountError(
        err instanceof Error
          ? err.message
          : t('settings.account.error', {}, { defaultValue: 'Failed to save.' }),
      )
    } finally {
      setAccountSaving(false)
    }
  }

  const handleCreateToken = async () => {
    if (!tokenLabel.trim()) return
    setTokenCreating(true)
    setTokenError(null)
    setNewTokenSecret(null)
    try {
      const res = await http.post('/api/api-tokens', { label: tokenLabel })
      const created = (res?.data ?? null) as (ApiTokenRecord & { secret?: string }) | null
      if (created) {
        setTokens((prev) => [created, ...prev])
        if (created.secret) setNewTokenSecret(created.secret)
        void track({ name: 'api_token.created', properties: { token_id: String(created.id) } })
      }
      setTokenLabel('')
    } catch (err) {
      setTokenError(
        err instanceof Error
          ? err.message
          : t('settings.api.error', {}, { defaultValue: 'Failed to create key.' }),
      )
    } finally {
      setTokenCreating(false)
    }
  }

  const handleRevokeToken = async (id: string) => {
    setTokens((prev) => prev.filter((tk) => tk.id !== id))
    try {
      await http.delete(`/api/api-tokens/${id}`)
    } catch (_error) {
      // Optimistic delete failed; attempt to restore the token list from server
      try {
        const res = await http.get('/api/api-tokens')
        setTokens(unwrapList<ApiTokenRecord>(res))
      } catch (_refetchError) {
        // Refetch also failed; leave optimistic state rather than looping
      }
    }
  }

  const handleToggleIntegration = async (record: IntegrationRecord) => {
    setIntegrationLoading(record.id)
    const next = !record.connected
    setIntegrations((prev) => prev.map((r) => (r.id === record.id ? { ...r, connected: next } : r)))
    void track({
      name: next ? 'integration.connected' : 'integration.disconnected',
      properties: { integration_id: record.id, provider: record.provider },
    })
    try {
      if (next) {
        await http.post(`/api/integrations/${record.provider}/connect`)
      } else {
        await http.post(`/api/integrations/${record.provider}/disconnect`)
      }
    } catch (_error) {
      // Optimistic update: roll back connected state on failure
      setIntegrations((prev) =>
        prev.map((r) => (r.id === record.id ? { ...r, connected: !next } : r)),
      )
    } finally {
      setIntegrationLoading(null)
    }
  }

  return (
    <div
      data-mol-id="settings-page"
      className={cm.cn(
        cm.sp('px', 4),
        cm.when({ from: 'sm' }).sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('5xl'),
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
          {t('nav.workspace', {}, { defaultValue: 'Workspace' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'settings.subheading',
            { app: APP_NAME },
            {
              defaultValue:
                'Manage account, API keys, and filing integrations for your {{app}} workspace.',
            },
          )}
        </p>
      </header>

      <section
        data-mol-id="settings-account-section"
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 30),
          cm.shadow('sm'),
        )}
      >
        <header className={cm.cn(cm.sp('mb', 5))}>
          <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
            {t('settings.account', {}, { defaultValue: 'Account' })}
          </h2>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'settings.account.subheading',
              {},
              {
                defaultValue: 'Display name and primary email for notifications and audit history.',
              },
            )}
          </p>
        </header>
        <form
          className={cm.cn(
            cm.grid({ gap: 'md' }),
            cm.gridColumns(1),
            cm.when({ from: 'sm' }).gridColumns(2),
          )}
          onSubmit={handleAccountSave}
        >
          <label className={cm.flex({ direction: 'col', gap: 'xs' })}>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.fontWeight('bold'),
              )}
              style={{ fontSize: 10 }}
            >
              {t('settings.account.nameLabel', {}, { defaultValue: 'Workspace name' })}
            </span>
            <input
              data-mol-id="settings-account-name"
              type="text"
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.cornerRadius('lg'),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).borderColor('primary'),
              )}
            />
          </label>
          <label className={cm.flex({ direction: 'col', gap: 'xs' })}>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.fontWeight('bold'),
              )}
              style={{ fontSize: 10 }}
            >
              {t('settings.account.emailLabel', {}, { defaultValue: 'Notification email' })}
            </span>
            <input
              data-mol-id="settings-account-email"
              type="email"
              value={accountEmail}
              onChange={(e) => setAccountEmail(e.target.value)}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.cornerRadius('lg'),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).borderColor('primary'),
              )}
            />
          </label>
          <div
            className={cm.cn(
              cm.when({ from: 'sm' }).columnSpan(2),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('between'),
              cm.gap(3),
              cm.flexWrap('wrap'),
            )}
          >
            {accountError ? (
              <p
                data-mol-id="settings-account-error"
                role="alert"
                className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}
              >
                {accountError}
              </p>
            ) : accountSaved ? (
              <p
                data-mol-id="settings-account-saved"
                className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}
              >
                {t('common.savedPeriod', {}, { defaultValue: 'Saved.' })}
              </p>
            ) : (
              <span />
            )}
            <button
              type="submit"
              data-mol-id="settings-account-save"
              disabled={accountSaving}
              className={cm.cn(
                cm.sp('px', 6),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.cornerRadius('full'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
            >
              {accountSaving
                ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                : t('common.saveChanges', {}, { defaultValue: 'Save changes' })}
            </button>
          </div>
        </form>
      </section>

      <section
        data-mol-id="settings-language-section"
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 30),
          cm.shadow('sm'),
        )}
      >
        <header className={cm.cn(cm.sp('mb', 5))}>
          <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
            {t('footer.language', {}, { defaultValue: 'Language' })}
          </h2>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'common.chooseTheLanguage',
              {},
              { defaultValue: 'Choose the language used throughout the app.' },
            )}
          </p>
        </header>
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
      <section
        data-mol-id="settings-api-section"
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 30),
          cm.shadow('sm'),
        )}
      >
        <header className={cm.cn(cm.sp('mb', 5))}>
          <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
            {t('settings.api.heading', {}, { defaultValue: 'API keys' })}
          </h2>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'settings.api.subheading',
              {},
              {
                defaultValue:
                  'Use these to push documents from a script or your ERP. Rotate any key at any time.',
              },
            )}
          </p>
        </header>

        <div className={cm.cn(cm.flex({ gap: 'sm', wrap: 'wrap' }), cm.sp('mb', 4))}>
          <input
            data-mol-id="settings-api-label"
            type="text"
            value={tokenLabel}
            onChange={(e) => setTokenLabel(e.target.value)}
            placeholder={t(
              'settings.api.labelPlaceholder',
              {},
              { defaultValue: 'Key label (e.g. CI uploader)' },
            )}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.flexFactor(1),
              cm.minW({ px: 180 }),
              cm.cornerRadius('lg'),
              cm.bgColor('surface-container-low'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).borderColor('primary'),
            )}
          />
          <button
            type="button"
            data-mol-id="settings-api-generate"
            onClick={handleCreateToken}
            disabled={tokenCreating || !tokenLabel.trim()}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.cornerRadius('full'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.when({ on: 'disabled' }).opacity(50),
            )}
            style={{ fontSize: 10 }}
          >
            {tokenCreating
              ? t('settings.api.generating', {}, { defaultValue: 'Generating…' })
              : t('settings.api.newKey', {}, { defaultValue: 'Generate key' })}
          </button>
        </div>

        {tokenError ? (
          <p
            data-mol-id="settings-api-error"
            role="alert"
            className={cm.cn(cm.textSize('sm'), cm.sp('mb', 3), cm.textColor('error'))}
          >
            {tokenError}
          </p>
        ) : null}

        {newTokenSecret ? (
          <div
            data-mol-id="settings-api-secret"
            className={cm.cn(
              cm.sp('p', 3),
              cm.sp('mb', 4),
              cm.cornerRadius('md'),
              cm.bgColor('tertiary', 10),
              cm.borderWidth(),
              cm.borderColor('tertiary', undefined, 30),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.wordBreak('all'),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.fontWeight('bold'),
                cm.sp('mb', 1),
              )}
            >
              {t(
                'settings.api.copyOnce',
                {},
                { defaultValue: 'Copy this key — it will not be shown again' },
              )}
            </p>
            <code>{newTokenSecret}</code>
          </div>
        ) : null}

        <div
          className={cm.cn(
            cm.cornerRadius('lg'),
            cm.bgColor('surface-container-low'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.divider('y'),
            cm.dividerColor('outline-variant', 30),
            cm.fontFamily('mono'),
            cm.textSize('sm'),
          )}
        >
          {tokensLoading ? (
            <div
              className={cm.cn(
                cm.sp('p', 4),
                cm.textCenter,
                cm.textColor('on-surface-variant'),
                cm.textSize('sm'),
              )}
            >
              {t('settings.api.loading', {}, { defaultValue: 'Loading keys…' })}
            </div>
          ) : tokens.length === 0 ? (
            <div
              data-mol-id="settings-api-empty"
              className={cm.cn(
                cm.sp('p', 4),
                cm.textCenter,
                cm.textColor('on-surface-variant'),
                cm.textSize('sm'),
              )}
            >
              {t(
                'settings.api.empty',
                {},
                { defaultValue: 'No API keys yet. Generate one above.' },
              )}
            </div>
          ) : (
            tokens.map((key) => (
              <div
                key={key.id}
                data-mol-id={`settings-api-token-${key.id}`}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.flex({ align: 'center', justify: 'between' }),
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
                    {key.label}
                  </p>
                  <p className={cm.cn(cm.textColor('on-surface'), cm.tabularNumbers)}>
                    {key.prefix}…
                  </p>
                </div>
                <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                  <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {t(
                      'settings.api.createdOn',
                      { date: new Date(key.created_at).toLocaleDateString() },
                      { defaultValue: 'Created {{date}}' },
                    )}
                  </p>
                  <button
                    type="button"
                    data-mol-id={`settings-api-revoke-${key.id}`}
                    onClick={() => {
                      if (pendingRevokeId === key.id) {
                        setPendingRevokeId(null)
                        handleRevokeToken(key.id)
                      } else {
                        setPendingRevokeId(key.id)
                      }
                    }}
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.textSize('xs'),
                      cm.cornerRadius('md'),
                      cm.textColor('error'),
                      cm.when({ on: 'hover' }).bgColor('error', 10),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                    style={{ fontSize: 10 }}
                  >
                    {pendingRevokeId === key.id
                      ? t('settings.api.confirmRevoke', {}, { defaultValue: 'Confirm?' })
                      : t('common.revoke', {}, { defaultValue: 'Revoke' })}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <section
        data-mol-id="settings-integrations-section"
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 30),
          cm.shadow('sm'),
        )}
      >
        <header className={cm.cn(cm.sp('mb', 5))}>
          <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
            {t('settings.integrations.heading', {}, { defaultValue: 'Filing integrations' })}
          </h2>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'settings.integrations.subheading',
              {},
              {
                defaultValue:
                  'Send filed documents to the cloud drive or chat tool your team already lives in.',
              },
            )}
          </p>
        </header>
        <ul
          className={cm.cn(
            cm.grid({ gap: 'md' }),
            cm.gridColumns(1),
            cm.when({ from: 'sm' }).gridColumns(2),
          )}
        >
          {integrations.map((i) => (
            <li
              key={i.id}
              data-mol-id={`settings-integration-${i.provider}`}
              className={cm.cn(
                cm.sp('p', 4),
                cm.flex({ align: 'center', justify: 'between', gap: 'md', wrap: 'wrap' }),
                cm.cornerRadius('lg'),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 30),
              )}
            >
              <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(10),
                    cm.h(10),
                    cm.cornerRadius('lg'),
                    cm.bgColor('primary', 10),
                    cm.textColor('primary'),
                  )}
                  aria-hidden="true"
                >
                  <span className={cm.cn('material-symbols-outlined')} style={{ fontSize: 20 }}>
                    {i.icon}
                  </span>
                </span>
                <div>
                  <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'))}>{i.name}</p>
                  <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {i.description}
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-mol-id={`settings-integration-${i.provider}-toggle`}
                onClick={() => handleToggleIntegration(i)}
                disabled={integrationLoading === i.id}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('full'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.transition('colors'),
                  cm.when({ on: 'disabled' }).opacity(50),
                  i.connected
                    ? cm.cn(
                        cm.bgColor('primary', 10),
                        cm.textColor('primary'),
                        cm.when({ on: 'hover' }).bgColor('primary', 20),
                      )
                    : cm.cn(
                        cm.borderWidth(),
                        cm.borderColor('outline-variant'),
                        cm.textColor('on-surface'),
                        cm.when({ on: 'hover' }).bgColor('surface-container'),
                      ),
                )}
                style={{ fontSize: 10 }}
              >
                {i.connected
                  ? t('common.disconnect', {}, { defaultValue: 'Disconnect' })
                  : t('common.connect', {}, { defaultValue: 'Connect' })}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
