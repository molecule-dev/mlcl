/**
 * English strings for `CollaborativeEditor` (`t('collab.<key>')`). Register this
 * object under the `collab` namespace with your app's other English
 * translations; every `t()` call also carries the same text as its `defaultValue`.
 */
export const collab = {
  loading: 'Opening…',
  loadFailed: 'Could not open this document.',
  retry: 'Try again',
  peersLabel: 'Also editing',
  anonymous: 'Someone',
  editorLabel: 'Document text',
  status: {
    synced: 'All changes synced',
    connecting: 'Connecting…',
    reconnecting: 'Offline — your edits will sync when you reconnect.',
    denied: 'You no longer have access to this document.',
  },
  sharing: {
    on: 'Anyone signed in with the link can edit.',
    off: 'Only you can open this document.',
    enable: 'Share with link',
    disable: 'Stop sharing',
    failed: 'Sharing was not changed — try again.',
  },
}
