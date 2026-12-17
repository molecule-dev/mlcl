import { getLogger } from '@molecule/api-bond'
import type { ChannelName, ChannelProvider } from '@molecule/api-channel'
import { getAllProviders, getProvider } from '@molecule/api-channel'

import type { Alert } from './format-alert.js'
import { formatAlert } from './format-alert.js'

const logger = getLogger()

/**
 * Where each channel posts — SERVER configuration, never request input. Recipient
 * ids are channel-native and not interchangeable: a Slack channel id (`C0123ABC`),
 * a Discord channel id (a snowflake), a Telegram chat id, a WhatsApp E.164 number.
 */
const DESTINATION_ENV: Record<string, string> = {
  slack: 'ALERTS_SLACK_CHANNEL_ID',
  discord: 'ALERTS_DISCORD_CHANNEL_ID',
  telegram: 'ALERTS_TELEGRAM_CHAT_ID',
  whatsapp: 'ALERTS_WHATSAPP_TO',
}

/** The configured destination for a channel, or `undefined` when none is set. */
export function destinationFor(channel: ChannelName): string | undefined {
  const envName = DESTINATION_ENV[channel]
  const value = envName ? process.env[envName]?.trim() : undefined
  return value ? value : undefined
}

/** Every bonded channel by name (falls back to a singleton-bonded provider). */
export function bondedChannels(): Map<ChannelName, ChannelProvider> {
  const named = getAllProviders()
  if (named.size > 0) return named
  const single = getProvider()
  return new Map<ChannelName, ChannelProvider>(single ? [[single.name, single]] : [])
}

export type AlertDelivery = {
  channel: ChannelName
  ok: boolean
  messageId?: string
  error?: string
}

/**
 * Posts an alert to every bonded channel that has a destination (or only the
 * channels named in `only`). Call it from any feature — a new order, a failed
 * job, a signup — and it never throws: a broken channel is logged and reported
 * in the result instead of failing the request that triggered the alert.
 *
 * @example
 * ```ts
 * await sendAlert({
 *   title: 'New order',
 *   body: `${order.customerName} placed an order`,
 *   severity: 'info',
 *   fields: [{ label: 'Total', value: order.totalFormatted }],
 *   link: { url: `${process.env.SITE_ORIGIN}/admin/orders/${order.id}`, label: 'Open order' },
 * })
 * ```
 */
export async function sendAlert(alert: Alert, only?: ChannelName[]): Promise<AlertDelivery[]> {
  const deliveries: AlertDelivery[] = []
  for (const [channel, provider] of bondedChannels()) {
    if (only && !only.includes(channel)) continue
    const to = destinationFor(channel)
    if (!to) {
      deliveries.push({
        channel,
        ok: false,
        error: `No destination configured (${DESTINATION_ENV[channel] ?? 'unknown channel'}).`,
      })
      continue
    }
    if (!provider.listSupportedFeatures().text) {
      deliveries.push({ channel, ok: false, error: 'Channel does not support text messages.' })
      continue
    }
    try {
      // Format per channel by the name it was BONDED under — Slack mrkdwn sent to
      // Discord (or HTML to Slack) shows raw symbols and skips the escaping.
      const result = await provider.sendMessage(to, formatAlert(channel, alert))
      deliveries.push({ channel, ok: true, messageId: result.messageId })
    } catch (error) {
      // The channel bonds scrub tokens from their errors, so the message is safe
      // to log and to show staff; it is still never echoed to end users.
      logger.error('channel alert failed', { channel, error })
      deliveries.push({
        channel,
        ok: false,
        error: error instanceof Error ? error.message : 'Send failed.',
      })
    }
  }
  return deliveries
}
