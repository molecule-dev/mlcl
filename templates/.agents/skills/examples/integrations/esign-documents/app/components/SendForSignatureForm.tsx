import { type FormEvent, useState } from 'react'

import { HttpError } from '@molecule/app-http'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import type { Agreement } from '../pages/AgreementsPage.js'

const cm = getClassMap()

type SignerDraft = { name: string; email: string }

const emptySigner = (): SignerDraft => ({ name: '', email: '' })

/** The server's translated `{ error }` message, when the response carried one. */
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
 * "Send for signature" form: title, one or more signers, and an https URL of the
 * PDF to sign. POSTs `/api/agreements`; on success hands the created agreement
 * (status `awaiting_signatures`, never `signed`) to `onSent`.
 *
 * Signers receive a REAL invitation email from the provider — use addresses you
 * control while developing.
 */
export function SendForSignatureForm({ onSent }: { onSent: (agreement: Agreement) => void }) {
  const { t } = useTranslation()
  const http = useHttpClient()
  const [title, setTitle] = useState('')
  const [documentUrl, setDocumentUrl] = useState('')
  const [message, setMessage] = useState('')
  const [signers, setSigners] = useState<SignerDraft[]>([emptySigner()])
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const updateSigner = (index: number, patch: Partial<SignerDraft>): void => {
    setSigners((current) => current.map((s, i) => (i === index ? { ...s, ...patch } : s)))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (sending) return // one billable request per click, even on a double submit
    setSending(true)
    setError(null)
    try {
      const res = await http.post<{ agreement: Agreement }>('/api/agreements', {
        title: title.trim(),
        documentUrl: documentUrl.trim(),
        message: message.trim() || undefined,
        signers: signers.map((s) => ({ name: s.name.trim(), email: s.email.trim() })),
      })
      onSent(res.data.agreement)
      setTitle('')
      setDocumentUrl('')
      setMessage('')
      setSigners([emptySigner()])
    } catch (err) {
      setError(
        serverError(err) ??
          t('esign.form.failed', undefined, {
            defaultValue: 'Could not send the document. Try again.',
          }),
      )
    } finally {
      setSending(false)
    }
  }

  return (
    <form className={cm.cn(cm.card(), cm.sp('p', 6), cm.stack(4))} onSubmit={handleSubmit}>
      <h2 className={cm.cardTitle}>
        {t('esign.form.heading', undefined, { defaultValue: 'Send a document for signature' })}
      </h2>

      <div className={cm.formField}>
        <label className={cm.label({ required: true })} htmlFor="esign-title">
          {t('esign.form.title', undefined, { defaultValue: 'Title' })}
        </label>
        <input
          id="esign-title"
          className={cm.input()}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={200}
          required
        />
      </div>

      <div className={cm.formField}>
        <label className={cm.label({ required: true })} htmlFor="esign-document-url">
          {t('esign.form.documentUrl', undefined, { defaultValue: 'Document URL (PDF)' })}
        </label>
        <input
          id="esign-document-url"
          type="url"
          className={cm.input()}
          value={documentUrl}
          onChange={(e) => setDocumentUrl(e.target.value)}
          placeholder={t('esign.form.documentUrlPlaceholder', undefined, {
            defaultValue: 'https://',
          })}
          required
        />
        <p className={cm.formHint}>
          {t('esign.form.documentUrlHint', undefined, {
            defaultValue: 'A public https link the signature service can download.',
          })}
        </p>
      </div>

      <fieldset className={cm.cn(cm.formFieldset, cm.stack(3))}>
        <legend className={cm.formLabel}>
          {t('esign.form.signers', undefined, { defaultValue: 'Signers' })}
        </legend>
        {signers.map((signer, index) => (
          <div
            key={index}
            className={cm.flex({ direction: 'row', gap: 'sm', align: 'end', wrap: 'wrap' })}
          >
            <div className={cm.formField}>
              <label
                className={cm.label({ required: true })}
                htmlFor={`esign-signer-name-${index}`}
              >
                {t('esign.form.signerName', undefined, { defaultValue: 'Name' })}
              </label>
              <input
                id={`esign-signer-name-${index}`}
                className={cm.input()}
                value={signer.name}
                onChange={(e) => updateSigner(index, { name: e.target.value })}
                required
              />
            </div>
            <div className={cm.formField}>
              <label
                className={cm.label({ required: true })}
                htmlFor={`esign-signer-email-${index}`}
              >
                {t('esign.form.signerEmail', undefined, { defaultValue: 'Email' })}
              </label>
              <input
                id={`esign-signer-email-${index}`}
                type="email"
                className={cm.input()}
                value={signer.email}
                onChange={(e) => updateSigner(index, { email: e.target.value })}
                required
              />
            </div>
            {signers.length > 1 ? (
              <button
                type="button"
                className={cm.button({ variant: 'ghost', size: 'sm' })}
                onClick={() => setSigners((current) => current.filter((_, i) => i !== index))}
              >
                {t('esign.form.removeSigner', undefined, { defaultValue: 'Remove' })}
              </button>
            ) : null}
          </div>
        ))}
        {signers.length < 10 ? (
          <button
            type="button"
            className={cm.button({ variant: 'outline', size: 'sm' })}
            onClick={() => setSigners((current) => [...current, emptySigner()])}
          >
            {t('esign.form.addSigner', undefined, { defaultValue: 'Add signer' })}
          </button>
        ) : null}
      </fieldset>

      <div className={cm.formField}>
        <label className={cm.label()} htmlFor="esign-message">
          {t('esign.form.message', undefined, { defaultValue: 'Message to signers (optional)' })}
        </label>
        <textarea
          id="esign-message"
          className={cm.textarea()}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={2000}
          rows={3}
        />
      </div>

      {error ? (
        <p className={cm.formError} role="alert">
          {error}
        </p>
      ) : null}

      <div className={cm.flex({ direction: 'row', justify: 'end' })}>
        <button type="submit" className={cm.button({ variant: 'solid' })} disabled={sending}>
          {sending
            ? t('esign.form.sending', undefined, { defaultValue: 'Sending…' })
            : t('esign.form.send', undefined, { defaultValue: 'Send for signature' })}
        </button>
      </div>
    </form>
  )
}
