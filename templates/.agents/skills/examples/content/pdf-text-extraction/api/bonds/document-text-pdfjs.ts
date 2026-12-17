/**
 * Document-text bond: wires `@molecule/api-document-text-pdfjs` into the `@molecule/api-document-text`
 * core through the core's `setProvider()` accessor. `npx mlcl add @molecule/api-document-text-pdfjs
 * --inject` writes this same file to `api/src/bonds/` and calls it from `api/src/bonds/index.ts`.
 *
 * pdf.js parses in this process: no vendor account, no network. To move parsing off your servers,
 * swap in `@molecule/api-document-text-molecule` (the hosted service, 8 MB cap) here; the handler
 * keeps calling `extractDocumentText()` from the core.
 */
import { setProvider } from '@molecule/api-document-text'
import { provider } from '@molecule/api-document-text-pdfjs'

/** Bond the in-process pdf.js text extractor. */
export function setupDocumentTextPdfjs(): void {
  setProvider(provider)
}
