---
name: slack-discord-channels
intent: |
  - "Send alerts to Slack"
  - "Post notifications to a Slack or Discord channel"
  - "Notify my team in chat when something happens"
  - "Telegram / WhatsApp alerts"
  - "ChatOps / ops alerts"
keywords:
  [slack, discord, telegram, whatsapp, channel, chat, alert, notification, chatops, team, webhook]
---

# Team alerts to Slack (swappable to Discord / Telegram / WhatsApp)

**When to copy this example:** the app should post formatted messages into a
team chat channel: a new order, a failed payment, a signup, a job that crashed.
For messages to an END USER use `notifications/transactional-emails/`,
`notifications/sms-alerts/` or `notifications/mobile-push-fcm/` instead.

## What you'll install

```bash
npx mlcl add @molecule/api-channel @molecule/api-channel-slack --inject
```

Run it from the project root. `--inject` wires Slack in `api/src/bonds/` as the
named channel `slack`, the same wire as `api/bonds/channel-slack.ts` here
(`setProvider('slack', slack)` from `@molecule/api-channel`). Keep one of the two.

To add another channel, install its bond and add ONE line next to Slack. The
formatter and the alert fan-out pick it up by name:

```bash
npx mlcl add @molecule/api-channel-discord --inject    # setProvider('discord', discord)
npx mlcl add @molecule/api-channel-telegram --inject   # setProvider('telegram', telegram)
npx mlcl add @molecule/api-channel-whatsapp --inject   # setProvider('whatsapp', whatsapp)
```

## Files in this example

| Path                                   | What it does                                                                                                                                                                                              |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `api/bonds/channel-slack.ts`           | `setupChannels()` registers Slack as the named channel `slack`. Add Discord/Telegram/WhatsApp here, each under its own name.                                                                              |
| `api/lib/format-alert.ts`              | `formatAlert(channel, alert)` renders one provider-neutral `Alert` in each channel's markup (Slack mrkdwn, Discord Markdown, Telegram HTML, plain text) and escapes user input for that channel.          |
| `api/lib/alerts.ts`                    | `sendAlert(alert, only?)` posts to every bonded channel that has a destination env var. Never throws; returns one delivery result per channel. Call it from any feature.                                  |
| `api/handlers/alerts.ts`               | Admin-only: `GET /channels` lists bonded channels and whether each has a destination; `POST /test { channel }` posts a test alert to one (the destination always comes from env). Mount at `/api/alerts`. |
| `app/components/AlertChannelsCard.tsx` | Admin settings card: connected channels plus a "Send test alert" button per channel.                                                                                                                      |

## Mount the route (api/src/App/router.ts)

```ts
import alertsRouter from '../handlers/alerts.js'

router.use('/alerts', alertsRouter) // admin-only (requireAdmin inside)
```

The admin gate reads a `role` column on the framework `users` table, which does
not exist by default. Add it (`ALTER TABLE users ADD COLUMN role TEXT;`) and set
`admin` on the accounts that manage alerts (see `auth/role-based-access/`).

## Send an alert from any feature

```ts
import { sendAlert } from '../lib/alerts.js'

await sendAlert({
  title: 'New order',
  body: `${order.customerName} placed an order`,
  severity: 'info',
  fields: [{ label: 'Total', value: order.totalFormatted }],
  link: { url: `${process.env.SITE_ORIGIN}/admin/orders/${order.id}`, label: 'Open order' },
})
```

`sendAlert()` never throws, so an outage in Slack never fails the order request.
For high-volume events, call it from a background job instead of the request.

## Required env

```
SLACK_BOT_TOKEN=xoxb-...           # Slack app → OAuth & Permissions → Bot User OAuth Token (scope: chat:write)
SLACK_SIGNING_SECRET=...           # Slack app → Basic Information (verifies inbound Slack events)
ALERTS_SLACK_CHANNEL_ID=C0123ABC   # right-click the channel → View channel details → Channel ID

# Only for the channels you add:
ALERTS_DISCORD_CHANNEL_ID=...      # plus CHANNEL_DISCORD_BOT_TOKEN / CHANNEL_DISCORD_PUBLIC_KEY
ALERTS_TELEGRAM_CHAT_ID=...        # plus CHANNEL_TELEGRAM_BOT_TOKEN
ALERTS_WHATSAPP_TO=+15551234567    # plus CHANNEL_WHATSAPP_ACCESS_TOKEN / CHANNEL_WHATSAPP_PHONE_NUMBER_ID
```

Invite the bot to the Slack channel (`/invite @YourBot`) or every post fails
with `not_in_channel`.

## Anti-patterns

- **Never take the destination from the request body.** `POST /alerts/test` names
  a channel only; the channel id comes from env. A body-supplied Slack channel
  or Discord channel id lets any caller post into any channel the bot can see.
- **Never send raw user text.** Slack treats `<!channel>` as a ping to everyone
  and `<url|label>` as a disguised link. Discord pings on `@everyone` (the bond
  sets no `allowed_mentions`). Telegram's HTML parse mode rejects an unescaped `<`.
  Route every alert through `formatAlert()`, which escapes per channel.
- **Do not send Slack mrkdwn to every channel.** Slack's `*bold*` renders as
  italics on Discord, and Telegram's `<b>` shows up as literal text on Slack. Format by the name each provider
  was bonded under, as `sendAlert()` does.
- **In a multi-channel app, address channels by name** (`getAllProviders()` /
  `requireProviderByName('slack')`). The first `setProvider(name, …)` also
  becomes the singleton, so a bare `requireProvider()` silently sends via
  whichever channel registered first.
- Do not invent `@molecule/api-slack`, `@molecule/api-discord` or
  `@molecule/api-notifications-slack`, and do not call the Slack Web API or an
  incoming-webhook URL from a handler. The packages are `@molecule/api-channel`
  (core) + `@molecule/api-channel-slack` / `-discord` / `-telegram` / `-whatsapp`.
  Tokens stay server-side; never post from the browser.
- WhatsApp only delivers free-form text inside the 24-hour customer-service
  window. Ops alerts to a number that has not messaged you need an approved
  template; use Slack, Discord or Telegram for team alerts.

## Verify

Admin opens the settings card → Slack shows **Connected** → **Send test alert**
→ the message appears in the channel. In the sandbox, read it with the
`read_activity` tool (filter type `channel`): it targets `slack`, has a bold
`[INFO] Test alert` title, and contains no `undefined`. Unset
`ALERTS_SLACK_CHANNEL_ID` → the card shows **No destination set** and the test
button is disabled. A non-admin gets 403 from `GET /api/alerts/channels`.
