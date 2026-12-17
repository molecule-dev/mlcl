/**
 * English strings for the e-signature screens (`esign.*` keys). Every key here is
 * also passed inline as `defaultValue`, so the UI reads correctly before this file
 * is registered; register it with your app's i18n setup to translate it.
 */
export const esign = {
  page: {
    title: 'Agreements',
    description: 'Send documents for e-signature and track who has signed.',
  },
  form: {
    heading: 'Send a document for signature',
    title: 'Title',
    documentUrl: 'Document URL (PDF)',
    documentUrlPlaceholder: 'https://',
    documentUrlHint: 'A public https link the signature service can download.',
    signers: 'Signers',
    signerName: 'Name',
    signerEmail: 'Email',
    removeSigner: 'Remove',
    addSigner: 'Add signer',
    message: 'Message to signers (optional)',
    sending: 'Sending…',
    send: 'Send for signature',
    failed: 'Could not send the document. Try again.',
  },
  list: {
    loading: 'Loading…',
    empty: 'No documents sent yet.',
    loadFailed: 'Could not load your agreements. Showing the last known list.',
    refresh: 'Check status',
    cancel: 'Cancel request',
    download: 'Download signed PDF',
    refreshFailed: 'Could not check the status.',
    cancelFailed: 'Could not cancel the request.',
    downloadFailed: 'Could not download the signed document.',
  },
  status: {
    awaiting: 'Awaiting signatures',
    signed: 'Signed',
    declined: 'Declined',
    cancelled: 'Cancelled',
    expired: 'Expired',
  },
  signer: {
    pending: 'Pending',
    signed: 'Signed',
    declined: 'Declined',
    expired: 'Expired',
  },
}
