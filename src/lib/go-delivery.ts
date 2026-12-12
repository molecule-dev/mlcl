import { CLI_COMMAND } from '#cli-command'

import type { GoApiRegistry } from './schema.js'

type GoApiPackage = GoApiRegistry['packages'][string]
type DeliverySelection = {
  smtp: GoApiPackage['smtp']
  emailTransport: GoApiPackage['emailTransport']
  webPush: GoApiPackage['webPush']
}

export function goEmailTransportPackage(
  registry: GoApiRegistry,
  packages: string[],
): string | undefined {
  const [selected, ...others] = packages.filter(
    (name) => registry.packages[name]?.smtp || registry.packages[name]?.emailTransport,
  )
  if (others.length) {
    throw new Error(`Select one Go email transport. Use ${CLI_COMMAND} swap to change transports.`)
  }
  return selected
}

export function goDeliverySelection(
  registry: GoApiRegistry,
  packages: string[],
): DeliverySelection {
  const selected = goEmailTransportPackage(registry, packages)
  const mail = registry.packages[selected ?? '']
  const [webPush, ...otherWebPush] = packages
    .map((name) => registry.packages[name]?.webPush)
    .filter((value) => value !== undefined)
  if (otherWebPush.length) throw new Error('Select one Go Web Push provider.')
  return { smtp: mail?.smtp, emailTransport: mail?.emailTransport, webPush }
}

function renderSettings(template: string, names: Record<string, string>): string {
  return template.replace(/\{\{([A-Z_]+)\}\}/g, (match, name: string) => names[name] ?? match)
}

export async function goDeliveryWiring(
  module: string,
  { smtp, emailTransport, webPush }: DeliverySelection,
  readTemplate: (name: string) => Promise<string>,
): Promise<{
  imports: string
  emailSetup: string
  emailHelpers: string
  smtpSetup: string
  pushSetup: string
}> {
  const imports = [
    smtp && `\tsmtpbackend "${module}/${smtp.path}"\n`,
    emailTransport && `\temailbackend "${module}/${emailTransport.path}"\n`,
    emailTransport?.kind === 'capture' &&
      `\temailactivity "${module}/${emailTransport.sinkPath}"\n`,
    webPush &&
      `\twebpushbackend "${module}/${webPush.path}"\n\t"${module}/core/pushnotifications"\n`,
  ]
    .filter(Boolean)
    .join('')
  let emailSetup = ''
  let emailHelpers = ''
  if (emailTransport) {
    const capture = emailTransport.kind === 'capture'
    emailSetup = renderSettings(await readTemplate('email_transport.go'), {
      EMAIL_FROM_ENV: emailTransport.fromEnv,
      EMAIL_ORIGIN_ENV: emailTransport.originEnv,
      EMAIL_REQUIRE_ORIGIN: String(!capture),
      EMAIL_DEFAULT_FROM: capture ? 'no-reply@example.test' : '',
    })
    emailHelpers = await readTemplate('email_transport_settings.go')
    if (emailTransport.kind === 'capture') {
      emailSetup += await readTemplate('email_capture.go')
    } else if (emailTransport.kind === 'sendmail') {
      emailSetup += renderSettings(await readTemplate('email_sendmail.go'), {
        SENDMAIL_PATH_ENV: emailTransport.executableEnv,
      })
    } else if (emailTransport.kind === 'mailgun') {
      emailSetup += renderSettings(await readTemplate('email_mailgun.go'), {
        EMAIL_KEY_ENV: emailTransport.apiKeyEnv,
        MAILGUN_DOMAIN_ENV: emailTransport.domainEnv,
        MAILGUN_HOST_ENV: emailTransport.apiHostEnv,
        MAILGUN_SANDBOX_ENV: emailTransport.sandboxEnv,
        MAILGUN_US_ORIGIN: emailTransport.apiOrigin,
        MAILGUN_EU_ORIGIN: emailTransport.euApiOrigin,
      })
      emailHelpers += '\n' + (await readTemplate('email_hosted_settings.go'))
    } else if (emailTransport.kind === 'ses') {
      emailSetup += renderSettings(await readTemplate('email_ses.go'), {
        SES_REGION_ENV: emailTransport.regionEnv,
        SES_ENDPOINT_ENV: emailTransport.endpointEnv,
      })
    } else {
      emailSetup += renderSettings(await readTemplate('email_hosted.go'), {
        EMAIL_KEY_ENV: emailTransport.apiKeyEnv,
        EMAIL_API_ORIGIN: emailTransport.apiOrigin,
        EMAIL_TRANSPORT: emailTransport.kind,
        EMAIL_SENDER_CONFIG:
          emailTransport.kind === 'resend' ? '\n\t\tFrom:    mailFrom.String(),' : '',
      })
      emailHelpers += '\n' + (await readTemplate('email_hosted_settings.go'))
    }
  }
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
  return { imports, emailSetup, emailHelpers, smtpSetup, pushSetup }
}

export function goDeliveryEnvironment({
  smtp,
  emailTransport,
  webPush,
}: DeliverySelection): string[] {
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
  if (emailTransport) {
    const { kind } = emailTransport
    const hosted = 'apiKeyEnv' in emailTransport
    lines.push(
      '',
      kind === 'capture'
        ? '# Email capture records local metadata. Sender and reset origin are optional.'
        : kind === 'ses'
          ? '# Amazon SES requires a verified sender and uses the API process AWS credential chain.'
          : hosted
            ? '# Hosted email requires a verified sender, HTTPS reset origin, and server-side API key.'
            : '# Sendmail requires a configured sender, reset origin, and local executable.',
      `${emailTransport.fromEnv}=`,
      `${emailTransport.originEnv}=`,
    )
    if (kind === 'sendmail') lines.push(`${emailTransport.executableEnv}=`)
    if ('apiKeyEnv' in emailTransport) lines.push(`${emailTransport.apiKeyEnv}=`)
    if (emailTransport.kind === 'ses') lines.push(`${emailTransport.regionEnv}=us-east-1`)
    if (emailTransport.kind === 'mailgun') {
      lines.push(
        `${emailTransport.domainEnv}=`,
        `${emailTransport.apiHostEnv}=${new URL(emailTransport.apiOrigin).hostname}`,
        `${emailTransport.sandboxEnv}=false`,
      )
    }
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
