import { setNativeProvider } from '@molecule/api-push-notifications'
import { provider as fcm } from '@molecule/api-push-notifications-fcm'

/**
 * Wires Firebase Cloud Messaging (FCM HTTP v1) for native mobile push. Call once
 * at startup.
 *
 * - `'fcm'` serves Android device rows (`pushPlatform: 'fcm'`).
 * - `'apn'` serves iOS device rows (`pushPlatform: 'apn'`). Routing them through
 *   FCM is correct ONLY when the iOS app registers with Firebase Messaging, so the
 *   token it saves is an FCM registration token (see "iOS through Firebase" in the
 *   README). A raw APNs device token is rejected by FCM with INVALID_ARGUMENT.
 *
 * Native providers are NAMED bonds that sit beside the Web Push singleton
 * (`setProvider(webPushProvider)`), so browser and mobile devices can share one
 * `sendToDevices()` fan-out.
 */
export function setupNativePush(): void {
  setNativeProvider('fcm', fcm)
  setNativeProvider('apn', fcm)
}
