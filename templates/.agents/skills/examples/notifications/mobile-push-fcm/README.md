---
name: mobile-push-fcm
intent: |
  - "Native push notifications on iOS and Android"
  - "Firebase Cloud Messaging / FCM"
  - "Push to my mobile app"
  - "Register device push tokens"
  - "Capacitor push notifications"
keywords:
  [push, notification, fcm, firebase, ios, android, mobile, native, capacitor, device, token, apns]
---

# Native mobile push (FCM HTTP v1 for Android and iOS)

**When to copy this example:** the app ships as a native iOS/Android app
(Capacitor) and must push notifications to phones: a new message, an order
update, a reminder. For browser-only notifications use
`notifications/web-push/`. Both store their subscription on the same device row,
so `notifyUser()` here reaches browsers too once a Web Push provider is bonded.

## What you'll install

```bash
npx mlcl add @molecule/api-push-notifications @molecule/api-push-notifications-fcm @molecule/api-resource-device --inject
npx mlcl add @molecule/app-push @molecule/app-push-capacitor @molecule/app-i18n --inject
```

Run them from the project root. On the API, `--inject` wires FCM as the named
push bond `fcm` (`api/bonds/push-fcm.ts` is the same wire plus the iOS `apn`
line, so keep one). It also mounts the device routes. On the app, replace the
generated push bond with `app/bonds/push-capacitor.ts`: it adds the Android
notification channel (its name goes through `t()` from `@molecule/app-i18n`,
which the Capacitor bond needs anyway) and keeps the browser build on Web Push. Then run
`npx cap sync` so the native projects pick up `@capacitor/push-notifications`.

`@molecule/api-resource-device` ships the `devices` table migration
(`src/__setup__/devices.sql`). Run the API's migration runner
(`npm run db:setup`) after adding it. Apps with login usually have the table
already. The device row is where each phone's token lives
(`pushPlatform` + `pushSubscription` + `hasPushSubscription`).

## Files in this example

| Path                                  | What it does                                                                                                                                                                                                       |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `api/bonds/push-fcm.ts`               | `setupNativePush()` calls `setNativeProvider('fcm', fcm)` for Android rows and `setNativeProvider('apn', fcm)` for iOS rows registered through Firebase.                                                           |
| `api/lib/notify-user.ts`              | `notifyUser(userId, payload, options)` reads the user's push-enabled devices, sends with `sendToDevices()`, prunes 404/410 tokens by clearing the subscription (never deleting the row). Call it from any feature. |
| `api/handlers/device-push.ts`         | `POST /test` sends a test push to the signed-in user's own devices (no user id or token in the body). Mount at `/api/device-push`.                                                                                 |
| `app/bonds/push-capacitor.ts`         | `setupPush()` bonds `createCapacitorPushProvider()` inside the native shell only. Call it before the first render.                                                                                                 |
| `app/components/MobilePushToggle.tsx` | On/off switch for this device via `enablePushOnCurrentDevice()` / `disablePushOnCurrentDevice()` (saves the token with `PATCH /api/devices/:id`), plus "Send me a test".                                           |
| `app/hooks/usePushDeepLinks.ts`       | `usePushDeepLinks()` navigates to `data.href` when a notification is tapped. Mount once at the app root, inside the router.                                                                                        |

## Mount the route (api/src/App/router.ts)

```ts
import devicePushRouter from '../handlers/device-push.js'

router.use('/device-push', devicePushRouter)
```

Token registration needs no route of yours: `PATCH /api/devices/:id` comes from
`@molecule/api-resource-device` and only lets a user update their OWN device row.

## Send a push from any feature

```ts
import { notifyUser } from '../lib/notify-user.js'

await notifyUser(
  order.user_id,
  {
    title: 'Order shipped',
    options: {
      body: `Order #${order.number} is on its way`,
      data: { href: `/orders/${order.id}` },
    },
  },
  { ttl: 24 * 60 * 60 },
)
```

## Firebase setup

1. Firebase console → add an Android app (package name = Capacitor `appId`) →
   download `google-services.json` into `android/app/`. Capacitor's Android
   template applies the Google services plugin when that file exists.
2. Project settings → Service accounts → **Generate new private key**. Put the
   whole JSON in `FCM_SERVICE_ACCOUNT_JSON` on the API (server-side only).
3. iOS: upload an APNs auth key (Project settings → Cloud Messaging), add an iOS
   app, put `GoogleService-Info.plist` in `ios/App/App/`, add the
   `FirebaseMessaging` pod, and enable the Push Notifications capability in Xcode.

### iOS through Firebase

`@capacitor/push-notifications` hands JavaScript the raw APNs token on iOS, and
FCM cannot send to that. Make the plugin report the Firebase token instead, in
`ios/App/App/AppDelegate.swift`:

```swift
import FirebaseCore
import FirebaseMessaging

// in application(_:didFinishLaunchingWithOptions:)
FirebaseApp.configure()

func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
    Messaging.messaging().apnsToken = deviceToken
    Messaging.messaging().token { token, error in
        if let error = error {
            NotificationCenter.default.post(name: .capacitorDidFailToRegisterForRemoteNotifications, object: error)
        } else if let token = token {
            NotificationCenter.default.post(name: .capacitorDidRegisterForRemoteNotifications, object: token)
        }
    }
}
```

The device row still says `pushPlatform: 'apn'`, and the `'apn'` bond in
`api/bonds/push-fcm.ts` routes it through FCM. Skip this step and every iOS
send fails with `INVALID_ARGUMENT`.

## Required env

```
FCM_SERVICE_ACCOUNT_JSON={"type":"service_account","project_id":"...","client_email":"...","private_key":"..."}
# or, instead of the JSON blob:
FCM_PROJECT_ID=your-project
FCM_CLIENT_EMAIL=firebase-adminsdk@your-project.iam.gserviceaccount.com
FCM_PRIVATE_KEY="<pkcs8-pem-private-key-with-escaped-newlines>"
```

## Anti-patterns

- **Never delete the `devices` row for a dead token.** That row is also the
  user's login session; deleting it signs them out on that phone. Clear
  `pushSubscription` / `hasPushSubscription` instead, as `notifyUser()` does.
  Detect dead tokens from the FAILED entry's `error.statusCode` (404/410; FCM's
  `UNREGISTERED` arrives as 410), never from a resolved result.
- **Do not send raw APNs tokens through FCM.** Either register iOS through
  Firebase Messaging (above) or the iOS rows fail. There is no separate APNs
  bond to fall back on.
- **Never accept a `userId` or token in a send endpoint's body.** Anyone could
  push to anyone. Resolve the recipient server-side. Do not add a custom
  `POST /push/register` either: `enablePushOnCurrentDevice()` already saves the
  token on the caller's own device row with an ownership check.
- Do not invent `@molecule/api-fcm`, `@molecule/api-firebase` or
  `@molecule/app-push-fcm`, and do not install `firebase-admin` in a handler.
  The packages are `@molecule/api-push-notifications` +
  `@molecule/api-push-notifications-fcm` (API) and `@molecule/app-push` +
  `@molecule/app-push-capacitor` (app).
- Do not bond the Capacitor provider unconditionally or late. In a browser it
  has no implementation, and after the first `@molecule/app-push` call the web
  provider is already bonded, so native registration silently never happens.
- Do not put secrets or private details in the title/body. Pushes show on the
  lock screen. Keep payloads small (FCM caps at 4 KB) and send an id in
  `data` so the app loads the details after the tap.
- Do not ask for notification permission on app launch. Ask from the toggle,
  after the user sees why. A denial on iOS is permanent until they open Settings.

## Verify

Sign in on an Android or iOS build → **Turn on notifications** → allow → the
current row in `GET /api/devices` has `hasPushSubscription: true` and
`pushPlatform: 'fcm'` (Android) or `'apn'` (iOS) → **Send me a test** → the
notification appears with the app closed, and tapping it opens `/`. In the
sandbox, read the captured push with the `read_activity` tool (filter type
`push`). Turn it off → the row's `hasPushSubscription` is `false` and
`POST /api/device-push/test` answers 404.
