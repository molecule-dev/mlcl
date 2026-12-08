import { useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { WorkbenchLayout } from '../components/WorkbenchLayout.js'

type ProviderId = 'google_drive' | 'slack' | 'zapier' | 'notion' | 'webhook'
type ConnectionStatus = 'pending' | 'connected' | 'revoked' | 'error'

interface IntegrationConnection {
  id: string
  user_id: string
  provider: ProviderId | string
  status: ConnectionStatus | string
  tokens: Record<string, unknown>
  created_at: string
  updated_at: string
}

interface ProviderMeta {
  id: ProviderId
  name: string
  description: string
  category: 'finance' | 'analytics' | 'comms' | 'storage' | 'engineering'
  glyph: string
}

const PROVIDERS: ProviderMeta[] = [
  {
    id: 'google_drive',
    name: 'Google Drive',
    description: 'Attach files inline. Workbook export to Drive on a schedule.',
    category: 'storage',
    glyph: 'cloud',
  },
  {
    id: 'slack',
    name: 'Slack',
    description: 'Send automation alerts and respond to slash commands from any channel.',
    category: 'comms',
    glyph: 'chat',
  },
  {
    id: 'zapier',
    name: 'Zapier',
    description: 'Trigger thousands of downstream apps when a row changes.',
    category: 'engineering',
    glyph: 'electric_bolt',
  },
  {
    id: 'notion',
    name: 'Notion',
    description: 'Two-way sync of selected sheets to Notion databases.',
    category: 'storage',
    glyph: 'description',
  },
  {
    id: 'webhook',
    name: 'Webhook (custom)',
    description: 'POST any row change to a URL of your choosing. HMAC-signed.',
    category: 'engineering',
    glyph: 'link',
  },
]

const STATUS_TINT: Record<string, { bg: string; text: string; label: string }> = {
  connected: {
    get bg() {
      return getClassMap().bgColor('success-light')
    },
    get text() {
      return getClassMap().textColor('success')
    },
    label: 'Connected',
  },
  pending: {
    get bg() {
      return getClassMap().bgColor('warning-light')
    },
    get text() {
      return getClassMap().textColor('warning')
    },
    label: 'Pending',
  },
  available: {
    get bg() {
      return getClassMap().bgColor('surface-container-high')
    },
    get text() {
      return getClassMap().textColor('on-surface-variant')
    },
    label: 'Available',
  },
  revoked: {
    get bg() {
      return getClassMap().bgColor('rose-100')
    },
    get text() {
      return getClassMap().textColor('error')
    },
    label: 'Revoked',
  },
  error: {
    get bg() {
      return getClassMap().bgColor('rose-100')
    },
    get text() {
      return getClassMap().textColor('error')
    },
    label: 'Error',
  },
}

const CATEGORY_LABEL: Record<ProviderMeta['category'], string> = {
  finance: 'Finance',
  analytics: 'Analytics',
  comms: 'Communications',
  storage: 'Storage',
  engineering: 'Engineering',
}

export function Integrations() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [connections, setConnections] = useState<IntegrationConnection[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busyProvider, setBusyProvider] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function fetchConnections() {
      setLoading(true)
      setError(null)
      try {
        const res = await http.get<IntegrationConnection[]>('/integrations')
        if (cancelled) return
        setConnections(Array.isArray(res.data) ? res.data : [])
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    fetchConnections()
    return () => {
      cancelled = true
    }
  }, [http])

  async function connect(provider: ProviderId): Promise<void> {
    setBusyProvider(provider)
    setError(null)
    try {
      const res = await http.post<IntegrationConnection>('/integrations', {
        provider,
        status: 'connected',
      })
      if (res.data) {
        setConnections((prev) => [res.data!, ...prev])
        track({ name: 'integration.connected', properties: { provider } })
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusyProvider(null)
    }
  }

  async function disconnect(connection: IntegrationConnection): Promise<void> {
    setBusyProvider(connection.provider)
    setError(null)
    try {
      await http.delete(`/integrations/${connection.id}`)
      setConnections((prev) => prev.filter((c) => c.id !== connection.id))
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusyProvider(null)
    }
  }

  return (
    <WorkbenchLayout>
      <div>
        <p
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.25 }),
            cm.fontWeight('bold'),
            cm.textColor('primary'),
          )}
        >
          {t(
            'integrations.eyebrow',
            { name: APP_NAME },
            { defaultValue: 'Connect {{name}} to the systems you already run' },
          )}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
            cm.sp('mt', 1),
          )}
        >
          {t('nav.integrations', {}, { defaultValue: 'Integrations' })}
        </h1>
        <p
          className={cm.cn(
            cm.sp('mt', 1),
            cm.textSize('lg'),
            cm.textColor('on-surface-variant'),
            cm.maxW('2xl'),
          )}
        >
          {t(
            'integrations.subhead',
            {},
            {
              defaultValue:
                'Live data, two-way sync, webhooks. Every connection becomes a linked table so formulas can reference real numbers from the systems of record.',
            },
          )}
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className={cm.cn(
            cm.sp('p', 4),
            cm.textSize('sm'),
            cm.textColor('error'),
            cm.bgColor('error-container', 40),
            cm.cornerRadius('2xl'),
          )}
        >
          {error}
        </div>
      )}

      {loading ? (
        <p className={cm.cn(cm.sp('py', 12), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : (
        <div className={cm.cn(cm.grid({ cols: 3, gap: 'lg' }))} data-testid="integrations-grid">
          {PROVIDERS.map((provider) => {
            const connection = connections.find((c) => c.provider === provider.id)
            const status = connection?.status ?? 'available'
            const tint = STATUS_TINT[status] ?? STATUS_TINT.available!
            const isConnected = !!connection && status === 'connected'
            return (
              <article
                key={provider.id}
                data-testid={`integration-${provider.id}`}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                  cm.shadow('sm'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.when({ on: 'hover' }).translateY(-1),
                  cm.when({ on: 'hover' }).shadow('md'),
                  cm.transition('all'),
                  cm.duration(300),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.gap(4),
                )}
              >
                <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(11),
                      cm.h(11),
                      cm.cornerRadius('xl'),
                      cm.bgColor('primary-fixed'),
                      cm.textColor('primary'),
                    )}
                    aria-hidden="true"
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>
                      {provider.glyph}
                    </span>
                  </span>
                  <span
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.cornerRadius('full'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      tint.bg,
                      tint.text,
                    )}
                  >
                    {tint.label}
                  </span>
                </div>
                <div>
                  <h3
                    className={cm.cn(
                      cm.textSize('lg'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tight'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {provider.name}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.sp('mt', 1),
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {provider.description}
                  </p>
                </div>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('mt', 'auto'),
                    cm.sp('pt', 3),
                    cm.borderWidth(undefined, 'top'),
                    cm.borderColor('outline-variant', undefined, 40),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {CATEGORY_LABEL[provider.category]}
                  </span>
                  {isConnected && connection ? (
                    <button
                      onClick={() => disconnect(connection)}
                      disabled={busyProvider === provider.id}
                      type="button"
                      data-testid={`disconnect-${provider.id}`}
                      className={cm.cn(
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                        cm.gap(1),
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).textColor('error'),
                        cm.transition('colors'),
                        cm.when({ on: 'disabled' }).opacity(50),
                      )}
                    >
                      {t('common.disconnect', {}, { defaultValue: 'Disconnect' })}
                    </button>
                  ) : (
                    <button
                      onClick={() => connect(provider.id)}
                      disabled={busyProvider === provider.id}
                      type="button"
                      data-testid={`connect-${provider.id}`}
                      className={cm.cn(
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                        cm.gap(1),
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.textColor('primary'),
                        cm.when({ on: 'hover' }).textDecoration('underline'),
                        cm.when({ on: 'disabled' }).opacity(50),
                      )}
                    >
                      {busyProvider === provider.id
                        ? t('integrations.connecting', {}, { defaultValue: 'Connecting…' })
                        : t('common.connect', {}, { defaultValue: 'Connect' })}
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                        aria-hidden="true"
                      >
                        arrow_forward
                      </span>
                    </button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </WorkbenchLayout>
  )
}

export default Integrations
