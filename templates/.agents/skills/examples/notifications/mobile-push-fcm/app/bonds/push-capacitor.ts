import { t } from '@molecule/app-i18n'
import { setProvider } from '@molecule/app-push'
import { createCapacitorPushProvider } from '@molecule/app-push-capacitor'

/** Whether the app is running inside the native Capacitor shell (iOS/Android), not a browser. */
function isNativeShell(): boolean {
  const capacitor = (globalThis as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor
  return typeof capacitor?.isNativePlatform === 'function' && capacitor.isNativePlatform()
}

/**
 * Bonds the native push provider. Call it in the app's bond setup BEFORE the
 * first render: the first `@molecule/app-push` call silently bonds the WEB
 * provider when nothing is bonded yet, and native registration then never runs.
 *
 * Only inside the native shell — the same build served to a browser keeps the
 * built-in Web Push provider (`@capacitor/push-notifications` has no web
 * implementation).
 */
export function setupPush(): void {
  if (!isNativeShell()) return
  setProvider(
    createCapacitorPushProvider({
      // Android 8+ shows nothing without a notification channel; the name is
      // what users see under the app's notification settings.
      androidChannelId: 'default',
      androidChannelName: t('push.channel.name', undefined, { defaultValue: 'Notifications' }),
    }),
  )
}
