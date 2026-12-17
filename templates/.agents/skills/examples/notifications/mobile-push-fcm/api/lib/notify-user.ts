import { get, getLogger } from '@molecule/api-bond'
import { updateById } from '@molecule/api-database'
import type { NotificationPayload, SendOptions } from '@molecule/api-push-notifications'
import { sendToDevices } from '@molecule/api-push-notifications'
import type { DeviceService } from '@molecule/api-resource-device'

const logger = getLogger()

export type NotifyResult = { devices: number; sent: number; pruned: number; failed: number }

/** The HTTP status a push provider attached to a failed send (FCM and web-push both set `statusCode`). */
function statusOf(error: Error | undefined): number | undefined {
  const record = error as { statusCode?: unknown; status?: unknown } | undefined
  const code = record?.statusCode ?? record?.status
  return typeof code === 'number' ? code : undefined
}

/**
 * Sends one notification to every device of `userId` that has push enabled —
 * Android (FCM), iOS (FCM via the `'apn'` bond) and browsers (Web Push) in one
 * fan-out. Use it from any feature: a new message, an order update, a reminder.
 *
 * Dead tokens are pruned the same way on every platform: the provider reports an
 * unregistered/expired token as a FAILED send with `statusCode` 404 or 410 (the
 * FCM bond normalizes `UNREGISTERED` to 410). Pruning CLEARS the subscription on
 * the device row — it never deletes the row, because a `devices` row is also the
 * user's login session and deleting it signs them out.
 *
 * @param userId - The recipient; resolve it from your own data, never from a request body.
 * @param payload - `{ title, options: { body, data } }`. Put a deep link in
 *   `options.data.href` (an in-app path like `/orders/123`); FCM requires data
 *   values to be strings and the bond stringifies them.
 * @param options - Delivery hints: `ttl` (seconds), `urgency: 'high'` for time-critical pushes.
 */
export async function notifyUser(
  userId: string,
  payload: NotificationPayload,
  options?: SendOptions,
): Promise<NotifyResult> {
  // The device service is bonded by @molecule/api-resource-device ('device').
  // Reading it from the bond (not importing the default instance) honors an app
  // that configured its own via createDeviceService().
  const deviceService = get<DeviceService>('device')
  if (!deviceService) {
    throw new Error('Device service is not bonded — install @molecule/api-resource-device.')
  }

  const targets = await deviceService.getWithPushSubscription(userId)
  const outcome: NotifyResult = { devices: targets.length, sent: 0, pruned: 0, failed: 0 }
  if (targets.length === 0) return outcome

  const results = await sendToDevices(targets, payload, options)
  for (const entry of results) {
    if (entry.result) {
      outcome.sent++
      continue
    }
    const status = statusOf(entry.error)
    if ((status === 404 || status === 410) && entry.target.id) {
      await updateById('devices', entry.target.id, {
        pushSubscription: null,
        hasPushSubscription: false,
      })
      outcome.pruned++
      continue
    }
    outcome.failed++
    logger.warn('push send failed', {
      deviceId: entry.target.id,
      platform: entry.platform,
      status,
      error: entry.error?.message,
    })
  }
  return outcome
}
