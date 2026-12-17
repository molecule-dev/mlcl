import { useCallback, useEffect, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

const cm = getClassMap()

type KycPageStatus = 'none' | 'pending' | 'requires_input' | 'processing' | 'verified' | 'canceled'

/** The body of `GET /api/kyc/status` (api/handlers/kyc.ts). */
type StatusBody = { status: KycPageStatus; lastErrorReason: string | null }

const STATUSES: readonly string[] = [
  'none',
  'pending',
  'requires_input',
  'processing',
  'verified',
  'canceled',
]

/** A 2xx proves the route answered, not that the body is a status. */
const isStatusBody = (body: unknown): body is StatusBody =>
  typeof body === 'object' &&
  body !== null &&
  STATUSES.includes((body as StatusBody).status) &&
  ((body as StatusBody).lastErrorReason === null ||
    typeof (body as StatusBody).lastErrorReason === 'string')

const isStartBody = (body: unknown): body is { url: string } =>
  typeof body === 'object' &&
  body !== null &&
  typeof (body as { url?: unknown }).url === 'string' &&
  (body as { url: string }).url.startsWith('https://')

/**
 * Identity verification page, served at `/identity/verify` (the return URL the API gives
 * Stripe). It shows the SERVER's stored status and starts a Stripe-hosted session.
 *
 * Coming back from Stripe proves nothing, so the page never assumes success from the URL.
 * It re-reads `GET /api/kyc/status`, and while the check is still running it polls every
 * few seconds until the server reports a decision.
 */
export function IdentityVerificationPage() {
  const { t } = useTranslation()
  const http = useHttpClient()
  const [status, setStatus] = useState<StatusBody | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [starting, setStarting] = useState(false)
  const [startError, setStartError] = useState<string | null>(null)

  const load = useCallback(async (): Promise<void> => {
    try {
      const res = await http.get('/api/kyc/status')
      if (isStatusBody(res.data)) {
        setStatus(res.data)
        setLoadFailed(false)
      } else {
        setLoadFailed(true)
      }
    } catch (_error) {
      setLoadFailed(true)
    }
  }, [http])

  useEffect(() => {
    void load()
  }, [load])

  // Stripe reviews in the background. Poll only while the decision is outstanding.
  const undecided = status?.status === 'pending' || status?.status === 'processing'
  useEffect(() => {
    if (!undecided) return
    const timer = setInterval(() => void load(), 5000)
    return () => clearInterval(timer)
  }, [undecided, load])

  async function start(): Promise<void> {
    setStarting(true)
    setStartError(null)
    try {
      const res = await http.post('/api/kyc/sessions')
      if (!isStartBody(res.data)) {
        setStartError(
          t('kyc.startFailed', undefined, {
            defaultValue: 'Could not start identity verification. Try again.',
          }),
        )
        return
      }
      // Hand the user to Stripe's hosted flow. Never build a document-upload form.
      window.location.assign(res.data.url)
    } catch (_error) {
      setStartError(
        t('kyc.startFailed', undefined, {
          defaultValue: 'Could not start identity verification. Try again.',
        }),
      )
      // A 409 means the server already knows a decision or a review is running.
      void load()
    } finally {
      setStarting(false)
    }
  }

  const current = status?.status
  const canStart = current === 'none' || current === 'requires_input' || current === 'canceled'

  return (
    <section className={cm.stack(4)} data-mol-id="identity-verification">
      <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}>
        {t('kyc.title', undefined, { defaultValue: 'Verify your identity' })}
      </h2>

      {loadFailed ? (
        <p className={cm.textError}>
          {t('kyc.loadFailed', undefined, {
            defaultValue: 'Could not load your verification status.',
          })}
        </p>
      ) : null}

      {!status && !loadFailed ? (
        <p className={cm.textMuted}>{t('kyc.loading', undefined, { defaultValue: 'Loading…' })}</p>
      ) : null}

      {current === 'none' ? (
        <p>
          {t('kyc.intro', undefined, {
            defaultValue:
              'You will take a photo of a government-issued ID and a selfie on a secure page run by Stripe.',
          })}
        </p>
      ) : null}

      {current === 'pending' || current === 'processing' ? (
        <p className={cm.textMuted} data-mol-id="kyc-status-pending">
          {t('kyc.inReview', undefined, {
            defaultValue: 'Checking your documents. This page updates by itself.',
          })}
        </p>
      ) : null}

      {current === 'verified' ? (
        <p className={cm.textSuccess} data-mol-id="kyc-status-verified">
          {t('kyc.verified', undefined, { defaultValue: 'Your identity is verified.' })}
        </p>
      ) : null}

      {current === 'requires_input' ? (
        <div className={cm.stack(2)} data-mol-id="kyc-status-requires-input">
          <p className={cm.textError}>
            {t('kyc.requiresInput', undefined, {
              defaultValue: 'We could not verify your documents. Try again with a clear photo.',
            })}
          </p>
          {status?.lastErrorReason ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>{status.lastErrorReason}</p>
          ) : null}
        </div>
      ) : null}

      {current === 'canceled' ? (
        <p className={cm.textMuted}>
          {t('kyc.canceled', undefined, { defaultValue: 'Verification was canceled.' })}
        </p>
      ) : null}

      {canStart ? (
        <button
          type="button"
          onClick={() => void start()}
          disabled={starting}
          className={cm.button({ variant: 'solid' })}
          data-mol-id="kyc-start"
        >
          {starting
            ? t('kyc.starting', undefined, { defaultValue: 'Opening…' })
            : current === 'none'
              ? t('kyc.start', undefined, { defaultValue: 'Start verification' })
              : t('kyc.retry', undefined, { defaultValue: 'Try again' })}
        </button>
      ) : null}

      {startError ? <p className={cm.textError}>{startError}</p> : null}
    </section>
  )
}
