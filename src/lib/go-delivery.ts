import type { GoApiRegistry } from './schema.js'

type GoApiPackage = GoApiRegistry['packages'][string]
type DeliverySelection = {
  smtp: GoApiPackage['smtp']
  webPush: GoApiPackage['webPush']
}

export function goDeliverySelection(
  registry: GoApiRegistry,
  packages: string[],
): DeliverySelection {
  const [smtp, ...otherSMTP] = packages
    .map((name) => registry.packages[name]?.smtp)
    .filter((value) => value !== undefined)
  const [webPush, ...otherWebPush] = packages
    .map((name) => registry.packages[name]?.webPush)
    .filter((value) => value !== undefined)
  if (otherSMTP.length) throw new Error('Select one Go SMTP provider.')
  if (otherWebPush.length) throw new Error('Select one Go Web Push provider.')
  return { smtp, webPush }
}

function renderSettings(template: string, names: Record<string, string>): string {
  return template.replace(/\{\{([A-Z_]+)\}\}/g, (match, name: string) => names[name] ?? match)
}

export async function goDeliveryWiring(
  module: string,
  { smtp, webPush }: DeliverySelection,
  readTemplate: (name: string) => Promise<string>,
): Promise<{ imports: string; smtpSetup: string; pushSetup: string }> {
  const imports = [
    smtp && `\tsmtpbackend "${module}/${smtp.path}"\n`,
    webPush &&
      `\twebpushbackend "${module}/${webPush.path}"\n\t"${module}/core/pushnotifications"\n`,
  ]
    .filter(Boolean)
    .join('')
  const smtpSetup = smtp
    ? renderSettings(await readTemplate('smtp.go'), {
        SMTP_HOST_ENV: smtp.hostEnv,
        SMTP_PORT_ENV: smtp.portEnv,
        SMTP_TLS_ENV: smtp.tlsEnv,
        SMTP_USER_ENV: smtp.userEnv,
        SMTP_PASSWORD_ENV: smtp.passwordEnv,
        SMTP_ACCESS_TOKEN_ENV: smtp.accessTokenEnv,
        SMTP_FROM_ENV: smtp.fromEnv,
        SMTP_ORIGIN_ENV: smtp.originEnv,
      })
    : ''
  const pushSetup = webPush
    ? renderSettings(await readTemplate('web_push.go'), {
        PUSH_SUBJECT_ENV: webPush.subjectEnv,
        PUSH_PUBLIC_KEY_ENV: webPush.publicKeyEnv,
        PUSH_PRIVATE_KEY_ENV: webPush.privateKeyEnv,
      })
    : ''
  return { imports, smtpSetup, pushSetup }
}

export function goDeliveryEnvironment({ smtp, webPush }: DeliverySelection): string[] {
  const lines: string[] = []
  if (smtp) {
    lines.push(
      '',
      '# SMTP requires a host, port and sender. STARTTLS is the default.',
      ...[
        smtp.hostEnv,
        smtp.portEnv,
        smtp.tlsEnv,
        smtp.userEnv,
        smtp.passwordEnv,
        smtp.accessTokenEnv,
        smtp.fromEnv,
        smtp.originEnv,
      ].map((name) => `${name}=`),
    )
  }
  if (webPush) {
    lines.push(
      '',
      '# Web Push requires a matching VAPID key pair and a contact.',
      ...[webPush.subjectEnv, webPush.publicKeyEnv, webPush.privateKeyEnv].map(
        (name) => `${name}=`,
      ),
    )
  }
  return lines
}
