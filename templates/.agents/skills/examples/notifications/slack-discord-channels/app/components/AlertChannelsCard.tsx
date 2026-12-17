import { useEffect, useState } from 'react'

import { serverErrorMessage } from '@molecule/app-http'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

const cm = getClassMap()

/** One row of `GET /api/alerts/channels` (see api/handlers/alerts.ts). */
type Channel = { name: string; configured: boolean }

const isChannel = (row: unknown): row is Channel =>
  typeof row === 'object' &&
  row !== null &&
  typeof (row as Channel).name === 'string' &&
  typeof (row as Channel).configured === 'boolean'

type TestState = { status: 'sending' | 'sent' | 'failed'; message?: string }

/**
 * Admin settings card: lists every chat channel the API has bonded, whether it
 * has a destination configured, and sends a test alert to one. The browser only
 * ever names a channel — tokens and destination ids stay on the server.
 */
export function AlertChannelsCard() {
  const { t } = useTranslation()
  const http = useHttpClient()
  const [channels, setChannels] = useState<Channel[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [tests, setTests] = useState<Record<string, TestState>>({})

  useEffect(() => {
    let cancelled = false
    async function load(): Promise<void> {
      try {
        const res = await http.get('/api/alerts/channels')
        if (cancelled) return
        if (!Array.isArray(res.data) || !res.data.every(isChannel)) {
          setLoadError(
            t('alerts.loadFailed', undefined, { defaultValue: 'Could not load alert channels.' }),
          )
          return
        }
        setChannels(res.data)
      } catch (error) {
        if (cancelled) return
        setLoadError(
          serverErrorMessage(error) ??
            t('alerts.loadFailed', undefined, { defaultValue: 'Could not load alert channels.' }),
        )
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [http, t])

  async function sendTest(channel: string): Promise<void> {
    setTests((prev) => ({ ...prev, [channel]: { status: 'sending' } }))
    try {
      await http.post('/api/alerts/test', { channel })
      setTests((prev) => ({ ...prev, [channel]: { status: 'sent' } }))
    } catch (error) {
      setTests((prev) => ({
        ...prev,
        [channel]: {
          status: 'failed',
          message:
            serverErrorMessage(error) ??
            t('alerts.test.failed', undefined, {
              defaultValue: 'The test alert was not delivered.',
            }),
        },
      }))
    }
  }

  return (
    <section className={cm.cn(cm.card({ variant: 'outline' }), cm.sp('p', 6))}>
      <div className={cm.flex({ direction: 'col', gap: 'md' })}>
        <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}>
          {t('alerts.title', undefined, { defaultValue: 'Team alerts' })}
        </h2>
        {loadError ? (
          <p role="alert" className={cm.textError}>
            {loadError}
          </p>
        ) : null}
        {loading ? (
          <p className={cm.textMuted}>
            {t('alerts.loading', undefined, { defaultValue: 'Loading…' })}
          </p>
        ) : !loadError && channels.length === 0 ? (
          <p className={cm.textMuted}>
            {t('alerts.none', undefined, {
              defaultValue: 'No chat channel is connected. Install a channel bond on the API.',
            })}
          </p>
        ) : (
          <ul className={cm.flex({ direction: 'col', gap: 'sm' })}>
            {channels.map((channel) => {
              const test = tests[channel.name]
              return (
                <li key={channel.name} className={cm.flex({ align: 'center', gap: 'md' })}>
                  <span className={cm.fontWeight('semibold')}>{channel.name}</span>
                  {channel.configured ? (
                    <span className={cm.badge({ variant: 'success', size: 'sm' })}>
                      {t('alerts.configured', undefined, { defaultValue: 'Connected' })}
                    </span>
                  ) : (
                    <span className={cm.badge({ variant: 'warning', size: 'sm' })}>
                      {t('alerts.noDestination', undefined, {
                        defaultValue: 'No destination set',
                      })}
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={!channel.configured || test?.status === 'sending'}
                    onClick={() => void sendTest(channel.name)}
                    className={cm.button({ variant: 'outline', size: 'sm' })}
                  >
                    {test?.status === 'sending'
                      ? t('alerts.test.sending', undefined, { defaultValue: 'Sending…' })
                      : t('alerts.test.send', undefined, { defaultValue: 'Send test alert' })}
                  </button>
                  {test?.status === 'sent' ? (
                    <span className={cm.textSuccess}>
                      {t('alerts.test.sent', undefined, { defaultValue: 'Sent' })}
                    </span>
                  ) : null}
                  {test?.status === 'failed' ? (
                    <span role="alert" className={cm.textError}>
                      {test.message}
                    </span>
                  ) : null}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
