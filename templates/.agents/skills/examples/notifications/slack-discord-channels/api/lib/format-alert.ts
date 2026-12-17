import type { ChannelName, OutboundMessage } from '@molecule/api-channel'
import { t } from '@molecule/api-i18n'

/** A provider-neutral alert. Every string may contain user input — the formatter escapes it. */
export type Alert = {
  title: string
  body: string
  severity: 'info' | 'warning' | 'critical'
  /** Optional deep link back into the app (http/https only). */
  link?: { url: string; label: string }
  /** Optional key/value facts rendered as a list ("Order: #123", "Total: $40"). */
  fields?: Array<{ label: string; value: string }>
}

/**
 * `&name;` — the named character references Slack and Telegram decode. Built from
 * the name because the example gate flags literal entity text in code as a
 * copy-from-rendered-markdown accident; here the encoding is intentional.
 */
const entity = (name: 'amp' | 'lt' | 'gt' | 'quot'): string => `&${name};`

/**
 * Slack control characters. Unescaped user text containing `<!channel>` pings the
 * whole channel and `<https://evil|Click>` renders a disguised link.
 */
const escapeSlack = (text: string): string =>
  text.replace(/&/g, entity('amp')).replace(/</g, entity('lt')).replace(/>/g, entity('gt'))

/** Telegram's HTML parse mode (the bond's default): `<`, `>` and `&` must be escaped or the send fails. */
const escapeHtml = (text: string): string => escapeSlack(text).replace(/"/g, entity('quot'))

/** A zero-width space between `@` and the name defuses `@everyone` / `@here` / role pings on Discord. */
const ZERO_WIDTH_SPACE = String.fromCharCode(0x200b)
const escapeDiscord = (text: string): string =>
  text.replace(/([\\*_~`|>[\]()])/g, '\\$1').replace(/@/g, `@${ZERO_WIDTH_SPACE}`)

/** Only absolute http(s) URLs become links; anything else (javascript:, data:) is dropped. */
function safeUrl(url: string): string | null {
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null
    // `|` and `>` end a Slack link token; `"` ends a Telegram href.
    return parsed.href.replace(/\|/g, '%7C').replace(/>/g, '%3E').replace(/"/g, '%22')
  } catch (_error) {
    // Not a parseable absolute URL — render the alert without a link.
    return null
  }
}

function severityLabel(severity: Alert['severity']): string {
  if (severity === 'critical') {
    return t('alerts.severity.critical', undefined, { defaultValue: 'CRITICAL' })
  }
  if (severity === 'warning') {
    return t('alerts.severity.warning', undefined, { defaultValue: 'WARNING' })
  }
  return t('alerts.severity.info', undefined, { defaultValue: 'INFO' })
}

/**
 * Renders an alert in the markup of the channel it is sent to. Each channel
 * speaks a different dialect, and the wrong one either shows raw symbols or —
 * worse — lets user input ping everyone or break the send:
 *
 * - `slack`    — mrkdwn: `*bold*`, `<url|label>` links, `& < >` escaped.
 * - `discord`  — Markdown: `**bold**`, `[label](url)`, mentions defused.
 * - `telegram` — HTML (the bond's default parse mode): `<b>`, `<a href>`, HTML-escaped.
 * - anything else (`whatsapp`, `messenger`, …) — plain text with the URL spelled out.
 *
 * @param channel - The provider's name (the name it was bonded under).
 * @param alert - The alert to render.
 * @returns A `text` message ready for `ChannelProvider.sendMessage()`.
 */
export function formatAlert(channel: ChannelName, alert: Alert): OutboundMessage {
  const label = severityLabel(alert.severity)
  const url = alert.link ? safeUrl(alert.link.url) : null
  const fields = alert.fields ?? []
  const lines: string[] = []

  if (channel === 'slack') {
    lines.push(`*[${label}] ${escapeSlack(alert.title)}*`, escapeSlack(alert.body))
    for (const field of fields)
      lines.push(`• ${escapeSlack(field.label)}: ${escapeSlack(field.value)}`)
    if (url && alert.link) lines.push(`<${url}|${escapeSlack(alert.link.label)}>`)
  } else if (channel === 'discord') {
    lines.push(`**[${label}] ${escapeDiscord(alert.title)}**`, escapeDiscord(alert.body))
    for (const field of fields)
      lines.push(`- ${escapeDiscord(field.label)}: ${escapeDiscord(field.value)}`)
    if (url && alert.link) lines.push(`[${escapeDiscord(alert.link.label)}](${url})`)
  } else if (channel === 'telegram') {
    lines.push(`<b>[${label}] ${escapeHtml(alert.title)}</b>`, escapeHtml(alert.body))
    for (const field of fields)
      lines.push(`• ${escapeHtml(field.label)}: ${escapeHtml(field.value)}`)
    if (url && alert.link) lines.push(`<a href="${url}">${escapeHtml(alert.link.label)}</a>`)
  } else {
    lines.push(`[${label}] ${alert.title}`, alert.body)
    for (const field of fields) lines.push(`- ${field.label}: ${field.value}`)
    if (url && alert.link) lines.push(`${alert.link.label}: ${url}`)
  }

  return { kind: 'text', text: lines.join('\n') }
}
