import { setProvider } from '@molecule/api-emails-inbound'
import { provider } from '@molecule/api-emails-inbound-agentmail'

/**
 * Wires AgentMail as the inbound-email provider. Call once at startup, from the
 * same bonds setup that wires the rest of the API.
 *
 * Swap providers by changing ONLY this import — `@molecule/api-emails-inbound-mailgun`
 * and `@molecule/api-emails-inbound-ses` implement the same interface, and the
 * handlers never import a vendor package.
 */
export function setupInboundEmail(): void {
  setProvider(provider)
}
