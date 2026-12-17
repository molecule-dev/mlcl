import { setProvider } from '@molecule/api-channel'
import { provider as slack } from '@molecule/api-channel-slack'

/**
 * Wires every chat channel the app posts alerts to. Call once at startup.
 *
 * Channels are a NAMED multi-provider bond: each channel is registered under its
 * own name and `api/lib/alerts.ts` addresses them by that name. Add a channel by
 * installing its bond and adding one line — never by replacing Slack:
 *
 *   setProvider('discord', discord)    // @molecule/api-channel-discord
 *   setProvider('telegram', telegram)  // @molecule/api-channel-telegram
 *   setProvider('whatsapp', whatsapp)  // @molecule/api-channel-whatsapp
 *
 * The name must match the provider's own `name` ('slack', 'discord', …) — the
 * alert formatter picks each channel's markup by it.
 */
export function setupChannels(): void {
  setProvider('slack', slack)
}
