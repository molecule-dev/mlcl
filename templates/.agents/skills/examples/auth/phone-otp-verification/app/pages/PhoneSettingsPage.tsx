import { useCallback, useEffect, useState } from 'react'

import { PhoneVerification } from '@molecule/app-phone-verification-react'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

const cm = getClassMap()

/** The body of `GET /api/phone-verification/status` (api/handlers/phone-verification.ts). */
type PhoneStatus = {
  verified: boolean
  maskedPhone: string | null
  cooldownEndsAt: string | null
}

/**
 * A 2xx proves the route answered, not that the body is a status. A proxy rewrite or an
 * unmatched mock route answers `{}`, and treating that as "not verified" would invite a
 * user with a verified number to verify it again.
 */
const isPhoneStatus = (body: unknown): body is PhoneStatus =>
  typeof body === 'object' &&
  body !== null &&
  typeof (body as PhoneStatus).verified === 'boolean' &&
  ((body as PhoneStatus).maskedPhone === null ||
    typeof (body as PhoneStatus).maskedPhone === 'string') &&
  ((body as PhoneStatus).cooldownEndsAt === null ||
    typeof (body as PhoneStatus).cooldownEndsAt === 'string')

/**
 * Account settings section for the signed-in user's phone number.
 *
 * Reads the server's verification state and renders the shared `<PhoneVerification>` row
 * from `@molecule/app-phone-verification-react`, whose modal posts to
 * `/api/phone-verification/request` and `/confirm`. Do not rebuild the two-step form.
 *
 * The page shows only the MASKED number the server returns. Once the number is verified,
 * the row asks for the current password before it can be replaced
 * (`requirePasswordOnChange`), matching the `verifyReauth` check in the API bond.
 */
export function PhoneSettingsPage() {
  const { t } = useTranslation()
  const http = useHttpClient()
  const [status, setStatus] = useState<PhoneStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)

  const load = useCallback(async (): Promise<void> => {
    setLoading(true)
    setLoadFailed(false)
    try {
      const res = await http.get('/api/phone-verification/status')
      if (isPhoneStatus(res.data)) {
        setStatus(res.data)
      } else {
        setLoadFailed(true)
      }
    } catch (_error) {
      // Offline, 401 or 500: say so instead of showing "Not set" for a number that may
      // well be verified.
      setLoadFailed(true)
    } finally {
      setLoading(false)
    }
  }, [http])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <section className={cm.stack(4)} data-mol-id="phone-settings">
      <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}>
        {t('phoneSettings.title', undefined, { defaultValue: 'Phone number' })}
      </h2>
      <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
        {t('phoneSettings.intro', undefined, {
          defaultValue: 'We text a one-time code to confirm the number belongs to you.',
        })}
      </p>

      {loading && !status ? (
        <p className={cm.textMuted}>
          {t('phoneSettings.loading', undefined, { defaultValue: 'Loading…' })}
        </p>
      ) : null}

      {loadFailed ? (
        <div className={cm.flex({ direction: 'row', align: 'center', gap: 'sm' })}>
          <p className={cm.textError}>
            {t('phoneSettings.loadFailed', undefined, {
              defaultValue: 'Could not load your phone number.',
            })}
          </p>
          <button
            type="button"
            onClick={() => void load()}
            className={cm.button({ variant: 'outline', size: 'sm' })}
            data-mol-id="phone-settings-retry"
          >
            {t('phoneSettings.retry', undefined, { defaultValue: 'Try again' })}
          </button>
        </div>
      ) : null}

      {status ? (
        <PhoneVerification
          // Pass the number only once verified. While unverified the row would prefill the
          // modal with it, and a masked number is not a number anyone can text.
          phone={status.verified ? status.maskedPhone : null}
          verified={status.verified}
          requirePasswordOnChange
          // Re-read the server's state: the server, not the modal, decides "verified".
          onVerified={() => void load()}
        >
          {status.cooldownEndsAt ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
              {t(
                'phoneSettings.changeCooldown',
                { date: new Date(status.cooldownEndsAt).toLocaleString() },
                {
                  defaultValue: 'You can change this number again after {{date}}.',
                },
              )}
            </p>
          ) : null}
        </PhoneVerification>
      ) : null}
    </section>
  )
}
