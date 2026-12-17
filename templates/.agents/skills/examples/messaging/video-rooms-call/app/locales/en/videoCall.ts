/**
 * English strings for the video call components (`t('videoCall.<key>')`).
 * Register this object under the `videoCall` namespace with your app's other
 * English translations; every `t()` call also carries the same text as its
 * `defaultValue`. The controls bar and tiles (`call.*` keys) are translated by
 * `@molecule/app-locales-video-call-controls`.
 */
export const videoCall = {
  loading: 'Loading…',
  loadFailed: 'Could not load this call.',
  retry: 'Try again',
  notFound: 'This call does not exist or you do not have access to it.',
  locked: 'The host has locked this call.',
  ended: 'This call has ended.',
  notConfigured: 'Video calls are not set up on this server yet.',
  join: 'Join call',
  rejoin: 'Rejoin',
  joining: 'Joining…',
  joinHint: 'Your camera and microphone turn on when you join.',
  joinFailed: 'Could not join the call.',
  participant: 'Participant',
  inCall: '{{count}} in call',
  reconnecting: 'Reconnecting…',
  lockedBadge: 'Locked',
  startAudio: 'Click to hear the call',
  screenLabel: '{{name}} (screen)',
  screenOf: '{{name}} is sharing their screen',
  cameraOf: 'Camera of {{name}}',
  lock: 'Lock',
  unlock: 'Unlock',
  endForEveryone: 'End for everyone',
  endConfirm: 'End the call for everyone? No one can rejoin it.',
  hostActionFailed: 'That did not work. Try again.',
  start: 'Start a call',
  creating: 'Starting…',
  createFailed: 'Could not start a call.',
  titleLabel: 'Call name',
  titlePlaceholder: 'Weekly sync',
  endReason: {
    left: 'You left the call.',
    hostEnded: 'The host ended the call.',
    removed: 'You were removed from the call.',
    otherTab: 'You joined this call from another tab or device.',
    connectionLost: 'The connection was lost.',
    joinFailed: 'Could not connect to the call.',
  },
  media: {
    denied:
      'Camera or microphone access is blocked. Allow it in your browser’s site settings, then turn it on again.',
    notFound: 'No camera or microphone was found.',
    inUse: 'Your camera or microphone is being used by another app.',
    other: 'Could not start your camera or microphone.',
  },
}
