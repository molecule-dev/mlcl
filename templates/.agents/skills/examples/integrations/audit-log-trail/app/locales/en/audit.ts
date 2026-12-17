/**
 * English strings for the audit log screen (`audit.*` keys). Each key is also
 * passed inline as `defaultValue`; register this file with your app's i18n setup
 * to translate it.
 */
export const audit = {
  page: {
    title: 'Audit log',
    description: 'Who did what, to which record, and when. Entries cannot be edited or deleted.',
    forbidden: 'Only admins can view the audit log.',
  },
  filters: {
    heading: 'Filter',
    actor: 'Actor',
    action: 'Action',
    resource: 'Resource type',
    resourceId: 'Resource ID',
    actorHint: 'user:123',
    actionHint: 'project.delete',
    resourceHint: 'project',
    resourceIdHint: 'Exact ID',
    from: 'From',
    to: 'To',
    apply: 'Apply filters',
    clear: 'Clear',
  },
  list: {
    loading: 'Loading…',
    loadFailed: 'Could not load the audit log.',
    total: 'Matching entries: {{count}}',
    empty: 'No entries match these filters.',
    when: 'When',
    actor: 'Actor',
    action: 'Action',
    resource: 'Resource',
    details: 'Details',
  },
  export: {
    csv: 'Export CSV',
    json: 'Export JSON',
    working: 'Exporting…',
    failed: 'The export failed. Try again.',
    window:
      'Exports use the filters above. Without dates they cover the last 30 days; at most one year.',
  },
  pagination: {
    label: 'Audit log pages',
    previous: 'Newer',
    next: 'Older',
    pageOf: 'Page {{page}} of {{totalPages}}',
  },
}
