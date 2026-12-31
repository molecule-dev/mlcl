---
name: static-annotated-docs
intent: |
  - "Build a static technical documentation or research notes site with margin notes"
  - "Add cached per-section AI summaries that work offline without an API key"
  - "Publish text provenance JSON separating original authorship from generated summaries"
  - "Attach margin notes to Markdown blocks at render time without regex HTML surgery"
keywords: [static site, margin notes, provenance, summaries, summary cache, markdown blocks, attribution, documentation, research notes, strict csp]
planPhrases: [margin notes with summaries, static document provenance, cached section summaries]
---

# Static Annotated Documentation (M1 summaries + M2 provenance + M3 margin notes)

**When to copy this example:** you are building a static Markdown documentation
site, research archive, or technical handbook that needs cached section
summaries, machine-readable authorship provenance, and responsive margin notes
with strict CSP external assets.

## What you'll install

From a `--type static --framework none` project (which already includes
`@molecule/api-static-site`, `@molecule/api-content`, `@molecule/api-content-markdown`,
and `@molecule/app-markdown-marked`), add the summarization, provenance,
transcript, and margin-notes packages:

```bash
npm install \
  @molecule/api-ai-summarization \
  @molecule/api-ai-summarization-llm \
  @molecule/api-agent-transcript \
  @molecule/api-text-provenance \
  @molecule/api-text-provenance-overlap \
  @molecule/app-margin-notes-html
```

For browser E2E verification, install `@molecule/app-e2e-fixtures-default` (already
installed when E2E is enabled on the scaffold).

## Files in this example

| Path | What it does |
| ---- | ------------ |
| `api/lib/document-pipeline.ts` | Composes `createPublishedSummaries` (cache-first, including `summarizers: []`), `createPublishedProvenance` (strict separation of original spans from auxiliary summaries), and `parseMarkdownBlocks` + `createMarginNotesPieceAttributes` + `renderMarginNotes` with strict-CSP external assets. |
| `api/__tests__/document-pipeline.test.ts` | Unit tests covering warm offline cache reuse (`summarizers: []`), cold misses without prose-copying fallbacks, accurate word counts on zero-session docs, auxiliary model isolation, strict unresolved-metadata rejection, and unambiguous AST annotation across repeated identical paragraphs and list items. |
| `app/e2e/annotated-docs.spec.ts` | Browser E2E spec using accessible Playwright role locators (`getByRole`), touch-enabled mobile viewport (`hasTouch: true`), and `getMarginNotesReadingLineTop` / `scrollMarginNotesSectionIntoView` for reading-position verification. |

## How the three layers compose

1. **Summaries (`createPublishedSummaries`):** pass `summarizers` straight
   through, including `summarizers: []` in keyless builds. Verified `.cache`
   entries still resolve to `{ available: true, cached: true, summary, model, prompt, contentKey }`,
   while uncached sections degrade cleanly to `{ available: false, reason: 'provider-missing', contentKey }`.
   Never write a second local summary validator or copy opening prose as a fallback.
2. **Provenance (`createPublishedProvenance`):** map each `PublishedSummary` row
   into an auxiliary entry (`sectionId: row.id`, `contentHash: row.contentKey`).
   Original `words`, `aiWords`, `aiShare`, `models`, and `spans` cover original
   authored prose only (even when `sessions` is `[]`, `words` reports real word
   counts and `models` excludes summary models). Strict mode throws
   `ProvenancePublicationError` if an AI-attributed original span lacks a valid
   `prompt` or `model`.
3. **Render-time Markdown + Margin Notes (`parseMarkdownBlocks` + `createMarginNotesPieceAttributes` + `renderMarginNotes`):**
   attach `data-mn-target`, `data-mn-notes`, and `data-mn-marked` during the
   Markdown AST render pass by piece identity so repeated identical paragraphs,
   nested lists, blockquotes, and table rows annotate unambiguously without
   `indexOf` or regex HTML surgery. Emit `marginNotesCss` as an external
   stylesheet loaded BEFORE `site.css` on every reading page, and load
   `marginNotesScript` with `defer` only when `layout.hasNotes` is true.

## Anti-patterns

- Do not short-circuit before opening the summary cache when no API key is set:
  pass `summarizers: []` into `createPublishedSummaries` so committed cache
  entries still serve offline.
- Do not copy source prose or headings as a fallback summary when a summary is
  unavailable (`available: false`): omit the summary note instead.
- Do not mix generated summary models into top-level provenance `models`, or
  conflate `sectionId` with `contentHash`.
- Do not patch rendered HTML strings with `indexOf` or regexes to insert
  `data-mn-target`: pass `createMarginNotesPieceAttributes(...)` to
  `parseMarkdownBlocks`.
- Do not call Playwright `page.tap()` without `hasTouch: true` in the browser
  context, and do not assume `headingTop - 120` activates a section when a
  heading-free lead still intersects below `--mn-sticky-top`.
