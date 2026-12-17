/**
 * Formula-safe CSV for audit exports.
 *
 * Audit fields carry user-influenced text (the caller's user-agent string, a
 * resource id). A cell that starts with `=`, `+`, `-`, `@`, tab or CR runs
 * as a FORMULA when the export is opened in Excel / Sheets / LibreOffice
 * (CWE-1236: `=HYPERLINK(...)`, `=IMPORTXML(...)` exfiltration). The bonded
 * provider's own CSV only quotes commas and quotes, so the export handler asks the
 * provider for JSON and builds the CSV here, prefixing such cells with `'`.
 */

/** The parsed JSON export of one audit record (timestamps are ISO strings). */
export interface ExportedAuditRecord {
  id: string
  actor: string
  action: string
  resource: string
  resourceId?: string
  details?: Record<string, unknown>
  ip?: string
  userAgent?: string
  timestamp: string
}

const COLUMNS = [
  'timestamp',
  'actor',
  'action',
  'resource',
  'resourceId',
  'details',
  'ip',
  'userAgent',
  'id',
] as const

function cell(value: unknown): string {
  if (value === undefined || value === null) return ''
  let text = typeof value === 'string' ? value : JSON.stringify(value)
  // Neutralize formula triggers — but leave a plain number (e.g. -5) numeric.
  if (!/^-?\d+(\.\d+)?$/.test(text) && /^[=+\-@\t\r]/.test(text)) text = `'${text}`
  if (/[",\r\n]/.test(text)) text = `"${text.replace(/"/g, '""')}"`
  return text
}

/** Validates the provider's JSON export, dropping anything that is not a record. */
export function parseExportedRecords(json: string): ExportedAuditRecord[] {
  const value: unknown = JSON.parse(json)
  if (!Array.isArray(value)) throw new Error('Audit export is not an array.')
  return value.filter(
    (r): r is ExportedAuditRecord =>
      typeof r === 'object' &&
      r !== null &&
      typeof (r as ExportedAuditRecord).id === 'string' &&
      typeof (r as ExportedAuditRecord).actor === 'string' &&
      typeof (r as ExportedAuditRecord).action === 'string' &&
      typeof (r as ExportedAuditRecord).resource === 'string' &&
      typeof (r as ExportedAuditRecord).timestamp === 'string',
  )
}

export function auditRecordsToCsv(records: ExportedAuditRecord[]): string {
  const lines = [COLUMNS.join(',')]
  for (const record of records) lines.push(COLUMNS.map((column) => cell(record[column])).join(','))
  return `${lines.join('\r\n')}\r\n`
}
