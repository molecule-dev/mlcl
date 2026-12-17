import { useEffect, useState } from 'react'

import { serverErrorMessage } from '@molecule/app-http'
import type { PushToggleResult } from '@molecule/app-push'
import {
  disablePushOnCurrentDevice,
  enablePushOnCurrentDevice,
  readCurrentDevicePushEnabled,
} from '@molecule/app-push'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { usePush } from '@molecule/app-react/push'
import { getClassMap } from '@molecule/app-ui'

const cm = getClassMap()

/**
 * Push on/off for THIS device plus a "send me a test" button.
 *
 * The whole registration chain is `enablePushOnCurrentDevice()` from
 * `@molecule/app-push`: OS permission → native token (FCM on Android, the
 * Firebase-issued token on iOS) → `PATCH /api/devices/:id` on the signed-in
 * user's current device row, which is exactly where the API's `sendToDevices()`
 * fan-out reads it. Do not hand-roll a token endpoint beside it.
 *
 * The switch reflects SERVER truth (the device row's `hasPushSubscription`), not
 * the OS permission: a granted permission with no stored token still shows "off".
 */
export function MobilePushToggle() {
  const { t } = useTranslation()
  const http = useHttpClient()
  const { requestPermission, register, unregister } = usePush()
  const [enabled, setEnabled] = useState(false)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [testStatus, setTestStatus] = useState<'idle' | 'sending' | 'sent'>('idle')

  useEffect(() => {
    let cancelled = false
    void readCurrentDevicePushEnabled(http).then((value) => {
      if (cancelled) return
      setEnabled(value)
      setBusy(false)
    })
    return () => {
      cancelled = true
    }
  }, [http])

  function failureMessage(result: Exclude<PushToggleResult, { ok: true }>): string {
    switch (result.reason) {
      case 'permission-denied':
        return t('push.permissionDenied', undefined, {
          defaultValue:
            'Notifications are blocked. Allow them in the system settings for this app.',
        })
      case 'server-unconfigured':
        return t('push.serverUnconfigured', undefined, {
          defaultValue: 'Push notifications are not set up on the server yet.',
        })
      case 'register-failed':
        return (
          result.message ??
          t('push.registerFailed', undefined, {
            defaultValue: 'This device could not register for notifications.',
          })
        )
      default:
        return t('push.persistFailed', undefined, {
          defaultValue: 'Could not save this device — try again.',
        })
    }
  }

  async function toggle(): Promise<void> {
    setBusy(true)
    setError(null)
    try {
      const result = enabled
        ? await disablePushOnCurrentDevice({ http, unregister })
        : await enablePushOnCurrentDevice({ http, requestPermission, register })
      if (result.ok) {
        setEnabled(!enabled)
      } else {
        setError(failureMessage(result))
      }
    } catch (_error) {
      // The chain returns typed failures, but the OS permission prompt itself can
      // reject (plugin missing from the native build) — never leave a dead button.
      setError(
        t('push.registerFailed', undefined, {
          defaultValue: 'This device could not register for notifications.',
        }),
      )
    } finally {
      setBusy(false)
    }
  }

  async function sendTest(): Promise<void> {
    setTestStatus('sending')
    setError(null)
    try {
      await http.post('/api/device-push/test')
      setTestStatus('sent')
    } catch (err) {
      setTestStatus('idle')
      setError(
        serverErrorMessage(err) ??
          t('push.test.failed', undefined, { defaultValue: 'The test notification was not sent.' }),
      )
    }
  }

  return (
    <div className={cm.flex({ direction: 'col', gap: 'sm' })}>
      <div className={cm.flex({ align: 'center', gap: 'md' })}>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          disabled={busy}
          onClick={() => void toggle()}
          className={cm.button({ variant: enabled ? 'solid' : 'outline' })}
        >
          {enabled
            ? t('push.on', undefined, { defaultValue: 'Notifications on' })
            : t('push.off', undefined, { defaultValue: 'Turn on notifications' })}
        </button>
        {enabled ? (
          <button
            type="button"
            disabled={testStatus === 'sending'}
            onClick={() => void sendTest()}
            className={cm.button({ variant: 'ghost', size: 'sm' })}
          >
            {testStatus === 'sending'
              ? t('push.test.sending', undefined, { defaultValue: 'Sending…' })
              : t('push.test.send', undefined, { defaultValue: 'Send me a test' })}
          </button>
        ) : null}
      </div>
      {testStatus === 'sent' ? (
        <p className={cm.textSuccess}>
          {t('push.test.sent', undefined, { defaultValue: 'Sent — check your notifications.' })}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className={cm.textError}>
          {error}
        </p>
      ) : null}
    </div>
  )
}
