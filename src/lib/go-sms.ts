import { CLI_COMMAND } from '#cli-command'

import type { GoApiRegistry } from './schema.js'

type SMS = NonNullable<GoApiRegistry['packages'][string]['sms']>

export function goSMSPackage(registry: GoApiRegistry, packages: string[]): string | undefined {
  const [selected, ...others] = packages.filter((name) => registry.packages[name]?.sms)
  if (others.length) {
    throw new Error(`Select one Go SMS provider. Use ${CLI_COMMAND} swap to change providers.`)
  }
  return selected
}

export async function goSMSWiring(
  module: string,
  provider: SMS | undefined,
  readTemplate: (name: string) => Promise<string>,
): Promise<{ imports: string; setup: string; helpers: string }> {
  if (!provider) return { imports: '', setup: '', helpers: '' }

  const environment = {
    SMS_FROM_ENV: provider.fromEnv,
    SMS_API_ORIGIN: provider.apiOrigin,
    ...(provider.kind === 'twilio'
      ? {
          SMS_ACCOUNT_ENV: provider.accountSIDEnv,
          SMS_TOKEN_ENV: provider.authTokenEnv,
          SMS_MESSAGING_SERVICE_ENV: provider.messagingServiceSIDEnv,
        }
      : { SMS_KEY_ENV: provider.apiKeyEnv, SMS_SECRET_ENV: provider.apiSecretEnv }),
  }
  const setup = (await readTemplate(`sms_${provider.kind}.go`)).replace(
    /\{\{([A-Z_]+)\}\}/g,
    (match, name: keyof typeof environment) => environment[name] ?? match,
  )
  return {
    imports: `\tsmsbackend "${module}/${provider.path}"\n`,
    setup,
    helpers: '\n' + (await readTemplate('sms_settings.go')),
  }
}

export function goSMSEnvironment(provider?: SMS): string[] {
  if (!provider) return []
  if (provider.kind === 'twilio') {
    return [
      '',
      '# Twilio requires an account SID, auth token, and a sender or messaging service SID.',
      `${provider.accountSIDEnv}=`,
      `${provider.authTokenEnv}=`,
      `${provider.fromEnv}=`,
      `${provider.messagingServiceSIDEnv}=`,
    ]
  }
  return [
    '',
    '# Vonage requires an API key, API secret, and a verified sender.',
    `${provider.apiKeyEnv}=`,
    `${provider.apiSecretEnv}=`,
    `${provider.fromEnv}=`,
  ]
}
