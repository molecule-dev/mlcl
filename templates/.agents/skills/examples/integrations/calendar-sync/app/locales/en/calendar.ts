/**
 * English strings for the calendar screens (`calendar.*` keys). Each key is also
 * passed inline as `defaultValue`; register this file with your app's i18n setup
 * to translate it.
 */
export const calendar = {
  connect: {
    title: 'Google Calendar',
    checking: 'Checking connection…',
    connected: 'Connected',
    notConnected: 'Connect your calendar to see free times and book meetings.',
    connect: 'Connect Google Calendar',
    disconnect: 'Disconnect',
    justConnected: 'Google Calendar connected.',
    denied: 'Calendar access was not granted. Allow every requested permission to connect.',
    callbackFailed: 'The connection did not complete. Try connecting again.',
    failed: 'Could not start the Google Calendar connection. Try again.',
    disconnectFailed: 'Could not disconnect. Try again.',
  },
  booking: {
    title: 'Book a meeting',
    description: 'Find a free time across your calendars and add the meeting in one click.',
    busyCalendars: 'Calendars that count as busy',
    date: 'Day',
    duration: 'Length',
    minutes: '{{count}} min',
    addTo: 'Add the event to',
    find: 'Find free times',
    searching: 'Finding free times…',
    slotsFailed: 'Could not load free times. Try again.',
    noSlots: 'No free time that day. Try another day or a shorter length.',
    selected: '{{start}} – {{end}}',
    eventTitle: 'Title',
    attendee: 'Invite (email, optional)',
    book: 'Book',
    booking: 'Booking…',
    booked: 'Booked for {{time}}.',
    failed: 'Could not book that time.',
    loadFailed: 'Could not load your calendars.',
  },
}
