import { useCallback, useEffect, useRef, useState } from 'react'

import { HttpError } from '@molecule/app-http'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { SendForSignatureForm } from '../components/SendForSignatureForm.js'

const cm = getClassMap()

type AgreementStatus = 'awaiting_signatures' | 'signed' | 'declined' | 'cancelled' | 'expired'
type SignerStatus = 'pending' | 'signed' | 'declined' | 'expired'

/** What `/api/agreements` returns — the app's own record, never the provider id. */
export interface Agreement {
  id: string
  title: string
  status: AgreementStatus
  signers: { name: string; email: string; status: SignerStatus; signedAt?: string }[]
  signedAt: string | null
  createdAt: string
  updatedAt: string
}

const STATUS_BADGE: Record<AgreementStatus, 'warning' | 'success' | 'error' | 'secondary'> = {
  awaiting_signatures: 'warning',
  signed: 'success',
  declined: 'error',
  cancelled: 'secondary',
  expired: 'secondary',
}

const isAgreement = (value: unknown): value is Agreement =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as Agreement).id === 'string' &&
  typeof (value as Agreement).title === 'string' &&
  typeof (value as Agreement).status === 'string' &&
  Array.isArray((value as Agreement).signers)

function serverError(error: unknown): string | null {
  if (!(error instanceof HttpError)) return null
  const data = error.response?.data
  if (
    typeof data === 'object' &&
    data !== null &&
    typeof (data as { error?: unknown }).error === 'string'
  ) {
    return (data as { error: string }).error
  }
  return null
}

/**
 * Documents the user sent for e-signature: status per document and per signer,
 * a "Check status" poll, cancel while pending, and the signed-PDF download —
 * offered ONLY once the status is `signed` (the API refuses it before that too).
 *
 * Status changes arrive through the provider webhook on the server; the list
 * reloads on mount, after every action, and when the tab regains focus.
 */
export function AgreementsPage() {
  const { t } = useTranslation()
  const http = useHttpClient()
  const [agreements, setAgreements] = useState<Agreement[]>([])
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  // Only the newest list request may write state (focus reloads can overlap).
  const loadSeq = useRef(0)

  const load = useCallback(async () => {
    const ticket = ++loadSeq.current
    try {
      const res = await http.get<{ agreements?: unknown }>('/api/agreements')
      if (ticket !== loadSeq.current) return
      const rows = Array.isArray(res.data.agreements) ? res.data.agreements.filter(isAgreement) : []
      setAgreements(rows)
      setLoadFailed(false)
    } catch (_error) {
      // Keep whatever list is on screen; say the refresh failed.
      if (ticket === loadSeq.current) setLoadFailed(true)
    } finally {
      if (ticket === loadSeq.current) setLoading(false)
    }
  }, [http])

  useEffect(() => {
    void load()
    const onFocus = (): void => void load()
    window.addEventListener('focus', onFocus)
    return () => {
      window.removeEventListener('focus', onFocus)
      loadSeq.current++
    }
  }, [load])

  const replace = (updated: Agreement): void => {
    setAgreements((current) => current.map((a) => (a.id === updated.id ? updated : a)))
  }

  async function refresh(agreement: Agreement): Promise<void> {
    setBusyId(agreement.id)
    setActionError(null)
    try {
      const res = await http.post<{ agreement: Agreement }>(
        `/api/agreements/${agreement.id}/refresh`,
      )
      if (isAgreement(res.data.agreement)) replace(res.data.agreement)
    } catch (err) {
      setActionError(
        serverError(err) ??
          t('esign.list.refreshFailed', undefined, { defaultValue: 'Could not check the status.' }),
      )
    } finally {
      setBusyId(null)
    }
  }

  async function cancel(agreement: Agreement): Promise<void> {
    setBusyId(agreement.id)
    setActionError(null)
    try {
      const res = await http.post<{ agreement: Agreement }>(
        `/api/agreements/${agreement.id}/cancel`,
      )
      if (isAgreement(res.data.agreement)) replace(res.data.agreement)
    } catch (err) {
      setActionError(
        serverError(err) ??
          t('esign.list.cancelFailed', undefined, {
            defaultValue: 'Could not cancel the request.',
          }),
      )
    } finally {
      setBusyId(null)
    }
  }

  async function download(agreement: Agreement): Promise<void> {
    setBusyId(agreement.id)
    setActionError(null)
    try {
      // Fetched through the authenticated client (not a bare link) so it works
      // with header-based auth as well as cookie sessions.
      const res = await http.get(`/api/agreements/${agreement.id}/document.pdf`, {
        responseType: 'blob',
      })
      const url = URL.createObjectURL(res.data)
      const link = document.createElement('a')
      link.href = url
      link.download = `${agreement.title}.pdf`
      link.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      setActionError(
        serverError(err) ??
          t('esign.list.downloadFailed', undefined, {
            defaultValue: 'Could not download the signed document.',
          }),
      )
    } finally {
      setBusyId(null)
    }
  }

  const statusLabel = (status: AgreementStatus): string =>
    ({
      awaiting_signatures: t('esign.status.awaiting', undefined, {
        defaultValue: 'Awaiting signatures',
      }),
      signed: t('esign.status.signed', undefined, { defaultValue: 'Signed' }),
      declined: t('esign.status.declined', undefined, { defaultValue: 'Declined' }),
      cancelled: t('esign.status.cancelled', undefined, { defaultValue: 'Cancelled' }),
      expired: t('esign.status.expired', undefined, { defaultValue: 'Expired' }),
    })[status]

  const signerLabel = (status: SignerStatus): string =>
    ({
      pending: t('esign.signer.pending', undefined, { defaultValue: 'Pending' }),
      signed: t('esign.signer.signed', undefined, { defaultValue: 'Signed' }),
      declined: t('esign.signer.declined', undefined, { defaultValue: 'Declined' }),
      expired: t('esign.signer.expired', undefined, { defaultValue: 'Expired' }),
    })[status]

  return (
    <div className={cm.cn(cm.page, cm.maxW('4xl'), cm.mxAuto, cm.sp('p', 6), cm.stack(6))}>
      <header className={cm.pageHeader}>
        <h1 className={cm.pageHeaderTitle}>
          {t('esign.page.title', undefined, { defaultValue: 'Agreements' })}
        </h1>
        <p className={cm.pageHeaderDescription}>
          {t('esign.page.description', undefined, {
            defaultValue: 'Send documents for e-signature and track who has signed.',
          })}
        </p>
      </header>

      <SendForSignatureForm
        onSent={(agreement) => setAgreements((current) => [agreement, ...current])}
      />

      {actionError ? (
        <div className={cm.alert({ variant: 'error' })} role="alert">
          {actionError}
        </div>
      ) : null}
      {loadFailed ? (
        <div className={cm.alert({ variant: 'warning' })} role="status">
          {t('esign.list.loadFailed', undefined, {
            defaultValue: 'Could not load your agreements. Showing the last known list.',
          })}
        </div>
      ) : null}

      {loading ? (
        <p className={cm.textMuted}>
          {t('esign.list.loading', undefined, { defaultValue: 'Loading…' })}
        </p>
      ) : agreements.length === 0 && !loadFailed ? (
        <div className={cm.emptyState}>
          <p className={cm.emptyStateTitle}>
            {t('esign.list.empty', undefined, { defaultValue: 'No documents sent yet.' })}
          </p>
        </div>
      ) : (
        <ul className={cm.stack(4)}>
          {agreements.map((agreement) => {
            const busy = busyId === agreement.id
            return (
              <li key={agreement.id} className={cm.cn(cm.card(), cm.sp('p', 4), cm.stack(3))}>
                <div
                  className={cm.flex({
                    direction: 'row',
                    justify: 'between',
                    align: 'center',
                    gap: 'sm',
                  })}
                >
                  <h3 className={cm.cn(cm.textSize('base'), cm.fontWeight('semibold'))}>
                    {agreement.title}
                  </h3>
                  <span className={cm.badge({ variant: STATUS_BADGE[agreement.status] })}>
                    {statusLabel(agreement.status)}
                  </span>
                </div>

                <ul className={cm.stack(1)}>
                  {agreement.signers.map((signer) => (
                    <li
                      key={signer.email}
                      className={cm.flex({ direction: 'row', justify: 'between', gap: 'sm' })}
                    >
                      <span>
                        {signer.name} <span className={cm.textMuted}>{signer.email}</span>
                      </span>
                      <span className={signer.status === 'signed' ? cm.textSuccess : cm.textMuted}>
                        {signerLabel(signer.status)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className={cm.flex({ direction: 'row', gap: 'sm', wrap: 'wrap' })}>
                  {agreement.status === 'awaiting_signatures' ? (
                    <>
                      <button
                        type="button"
                        className={cm.button({ variant: 'outline', size: 'sm' })}
                        onClick={() => void refresh(agreement)}
                        disabled={busy}
                      >
                        {t('esign.list.refresh', undefined, { defaultValue: 'Check status' })}
                      </button>
                      <button
                        type="button"
                        className={cm.button({ variant: 'ghost', size: 'sm', color: 'error' })}
                        onClick={() => void cancel(agreement)}
                        disabled={busy}
                      >
                        {t('esign.list.cancel', undefined, { defaultValue: 'Cancel request' })}
                      </button>
                    </>
                  ) : null}
                  {agreement.status === 'signed' ? (
                    <button
                      type="button"
                      className={cm.button({ variant: 'solid', size: 'sm' })}
                      onClick={() => void download(agreement)}
                      disabled={busy}
                    >
                      {t('esign.list.download', undefined, { defaultValue: 'Download signed PDF' })}
                    </button>
                  ) : null}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
