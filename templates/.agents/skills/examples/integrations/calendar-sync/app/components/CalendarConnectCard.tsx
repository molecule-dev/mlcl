import { useEffect, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

const cm = getClassMap()

type Outcome = 'connected' | 'denied' | 'error'

/**
 * Reads the `?calendar=<outcome>` the OAuth callback appends, then removes it
 * from the address bar so a reload does not show the banner again.
 */
function takeCallbackOutcome(): Outcome | null {
  const params = new URLSearchParams(window.location.search)
  const value = params.get('calendar')
  if (value !== 'connected' && value !== 'denied' && value !== 'error') return null
  params.delete('calendar')
  const query = params.toString()
  window.history.replaceState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}`)
  return value
}

/**
 * Connect / disconnect Google Calendar. "Connect" asks the API for Google's
 * consent URL and navigates there; Google sends the browser back to the calendar
 * page through the API callback. The browser never sees a token or the client
 * secret.
 */
export function CalendarConnectCard({
  connected,
  onChange,
}: {
  connected: boolean | null
  onChange: () => void
}) {
  const { t } = useTranslation()
  const http = useHttpClient()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [outcome, setOutcome] = useState<Outcome | null>(null)

  useEffect(() => {
    setOutcome(takeCallbackOutcome())
  }, [])

  async function connect(): Promise<void> {
    setBusy(true)
    setError(null)
    try {
      const res = await http.post<{ url?: unknown }>('/api/calendar/connect')
      if (typeof res.data.url !== 'string') throw new Error('missing consent URL')
      window.location.assign(res.data.url)
    } catch (_error) {
      setError(
        t('calendar.connect.failed', undefined, {
          defaultValue: 'Could not start the Google Calendar connection. Try again.',
        }),
      )
      setBusy(false)
    }
  }

  async function disconnect(): Promise<void> {
    setBusy(true)
    setError(null)
    try {
      await http.delete('/api/calendar/connect')
      setOutcome(null)
      onChange()
    } catch (_error) {
      setError(
        t('calendar.connect.disconnectFailed', undefined, {
          defaultValue: 'Could not disconnect. Try again.',
        }),
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className={cm.cn(cm.card(), cm.sp('p', 4), cm.stack(3))}>
      <div
        className={cm.flex({ direction: 'row', justify: 'between', align: 'center', gap: 'sm' })}
      >
        <div>
          <h2 className={cm.cardTitle}>
            {t('calendar.connect.title', undefined, { defaultValue: 'Google Calendar' })}
          </h2>
          <p className={cm.textMuted}>
            {connected === null
              ? t('calendar.connect.checking', undefined, { defaultValue: 'Checking connection…' })
              : connected
                ? t('calendar.connect.connected', undefined, { defaultValue: 'Connected' })
                : t('calendar.connect.notConnected', undefined, {
                    defaultValue: 'Connect your calendar to see free times and book meetings.',
                  })}
          </p>
        </div>
        {connected === null ? null : connected ? (
          <button
            type="button"
            className={cm.button({ variant: 'outline', size: 'sm' })}
            onClick={() => void disconnect()}
            disabled={busy}
          >
            {t('calendar.connect.disconnect', undefined, { defaultValue: 'Disconnect' })}
          </button>
        ) : (
          <button
            type="button"
            className={cm.button({ variant: 'solid', size: 'sm' })}
            onClick={() => void connect()}
            disabled={busy}
          >
            {t('calendar.connect.connect', undefined, { defaultValue: 'Connect Google Calendar' })}
          </button>
        )}
      </div>

      {outcome === 'connected' ? (
        <div className={cm.alert({ variant: 'success' })} role="status">
          {t('calendar.connect.justConnected', undefined, {
            defaultValue: 'Google Calendar connected.',
          })}
        </div>
      ) : outcome === 'denied' ? (
        <div className={cm.alert({ variant: 'warning' })} role="status">
          {t('calendar.connect.denied', undefined, {
            defaultValue:
              'Calendar access was not granted. Allow every requested permission to connect.',
          })}
        </div>
      ) : outcome === 'error' ? (
        <div className={cm.alert({ variant: 'error' })} role="alert">
          {t('calendar.connect.callbackFailed', undefined, {
            defaultValue: 'The connection did not complete. Try connecting again.',
          })}
        </div>
      ) : null}

      {error ? (
        <p className={cm.formError} role="alert">
          {error}
        </p>
      ) : null}
    </section>
  )
}
