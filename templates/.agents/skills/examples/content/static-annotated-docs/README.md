---
name: static-annotated-docs
intent: |
  - "Build a static technical documentation or research notes site with margin notes"
  - "Add cached per-section AI summaries that work offline without an API key"
  - "Publish text provenance JSON separating original authorship from generated summaries"
  - "Attach margin notes to Markdown blocks at render time without regex HTML surgery"
keywords: [static site, margin notes, provenance, summaries, summary cache, markdown blocks, attribution, documentation, research notes, strict csp, siteHooks, enrichPosts, playwright assertions]
planPhrases: [margin notes with summaries, static document provenance, cached section summaries]
---

# Static Annotated Documentation (M1 summaries + M2 provenance + M3 margin notes)

**When to copy this example:** you are building a static Markdown documentation
site, research archive, or technical handbook that needs cached section
summaries, machine-readable authorship provenance from declared transcripts,
responsive margin notes with strict-CSP external assets, and browser E2E
coverage for desktop and phone touch interactions.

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
  @molecule/api-agent-transcript-autodetect \
  @molecule/api-text-provenance \
  @molecule/api-text-provenance-overlap \
  @molecule/app-margin-notes-html
```

For browser E2E verification, install `@molecule/app-e2e-fixtures-default` (already
installed when E2E is enabled on the scaffold).

## Package-owned reusable building blocks

Use the package-owned subpaths directly in new annotated static documentation sites so you do not have to copy boilerplate helpers by hand:

- **`@molecule/api-static-site/annotated`**: exports `prepareAnnotatedDocument`, `createAnnotatedSiteHooks`, `createFixtureSummarizer`, and `createMemorySummaryCache` for build-time summary caching, strict provenance, declared transcript containment, and `siteHooks` wiring.
- **`@molecule/app-margin-notes-html/testing`**: exports `assertMarginNotesDesktopGeometry`, `assertMarginNotesSwitchToggle`, `assertMarginNotesPhonePanel`, and `assertMarginNotesTapTargets` for desktop sticky/switch/parity and phone touch Playwright verification.

The local reference files in this example (`api/lib/document-pipeline.ts`, `api/lib/site-hooks.ts`, and `app/e2e/margin-notes-assertions.ts`) remain standalone-compilable reference implementations showing how every layer composes end to end.

## Files in this example

| Path | What it does |
| ---- | ------------ |
| `api/lib/document-pipeline.ts` | Generalized `prepareAnnotatedDocument` composition accepting pre-parsed Markdown blocks or raw Markdown, configurable `sectionPolicy` (`headingLevel`, `minWords`, `maxWords`, `maxCharacters`), root-contained declared `transcripts`, injected `summarizers`/`cache`/`failurePolicy`, and configurable `presentation` (`kinds`, `align`, `markLabel`). |
| `api/lib/site-hooks.ts` | Connects `prepareAnnotatedDocument` through `siteHooks.enrichPosts`, `extraFiles`, and `watchDirs` while keeping `loadPosts` (`src/content.ts`) purely responsible for reading and validating Markdown. |
| `api/__tests__/document-pipeline.test.ts` | Unit tests covering warm offline cache reuse (`summarizers: []`), configurable heading/word policies, terminal failure policies (`'omit'`, `'throw'`, `'throw-on-provider-error'`), root-contained declared transcripts, strict unresolved-metadata rejection, and `siteHooks` integration. |
| `app/e2e/margin-notes-assertions.ts` | Reusable Playwright browser assertion helpers for desktop sticky positioning, switch state sync, two-way hover/focus parity, empty-gutter behavior, and phone (`390px`, `hasTouch: true`) reading-line scroll tracking and tap dismissal. |
| `app/e2e/annotated-docs.spec.ts` | Browser E2E spec combining accessible Playwright role locators (`getByRole`) with the reusable helpers in `app/e2e/margin-notes-assertions.ts`. |

## How the layers compose

1. **Keep `loadPosts` pure; enrich inside `siteHooks.enrichPosts`:** leave
   `src/content.ts` focused on reading and validating Markdown into `Post`
   records (`body`, `blocks`, `frontMatter`). Run `prepareAnnotatedDocument`
   inside `siteHooks.enrichPosts` (opening the summary cache once per build),
   emit `margin-notes.css`, `margin-notes.js`, `provenance.json`,
   `summaries.json`, and declared `transcripts/*` from `siteHooks.extraFiles`,
   and register the transcripts folder in `siteHooks.watchDirs`.
2. **Summaries (`createPublishedSummaries`):** pass `summarizers` straight
   through, including `summarizers: []` in keyless builds. Verified `.cache`
   entries resolve to `{ available: true, cached: true, summary, model, prompt, contentKey }`
   and publish `row.summary` unchanged (never post-processed with regex
   sentence splitters). Uncached sections stay as `{ available: false, reason, contentKey }`
   in JSON and `provenance.auxiliary` while being filtered out of reader-facing
   margin notes (or failing loudly under `failurePolicy: 'throw'` /
   `'throw-on-provider-error'`).
3. **Provenance (`createPublishedProvenance(..., { mode: 'strict' })`):** validate
   that `transcriptsDir` stays inside `site.rootDir`, then pass
   `rootDir: transcriptsDir` (not `site.rootDir`) to `prepareAnnotatedDocument`
   / `resolveDeclaredTranscripts` so explicitly declared transcripts stay
   strictly contained inside `transcriptsDir` (realpath containment +
   `readTranscriptFiles` + `prepareTranscriptArtifacts`). When rendering HTML
   links to published transcript artifacts, encode the filename segment with
   `encodeURIComponent(artifact.outputName)` first, then escape the full href
   with `escapeHtml(...)` (see `renderTranscriptLinks` in `api/lib/site-hooks.ts`).
   Map each `PublishedSummary` row into an auxiliary entry (`sectionId: row.id`,
   `contentHash: row.contentKey`), and serialize in strict mode. Original
   `words`, `aiWords`, `aiShare`, `models`, and `spans` cover original authored
   prose only; never mutate span origins without recomputing totals or fall back
   to unrelated session models.
4. **Render-time Markdown + Margin Notes (`parseMarkdownBlocks` + `createMarginNotesPieceAttributes` + `renderMarginNotes`):**
   attach `data-mn-target`, `data-mn-notes`, and `data-mn-marked` during the
   Markdown AST render pass by piece identity so repeated identical paragraphs,
   nested lists, blockquotes, and table rows annotate unambiguously without
   `indexOf` or regex HTML surgery. Load `margin-notes.css` BEFORE `site.css`
   on every reading page, and load `margin-notes.js` with `defer` only when
   `layout.hasNotes` is true. Keep `summary` on `panel: 'follow'` (active while
   switched on) and `provenance` on `panel: 'tap'` (follows when switched on,
   tap-to-reveal on marked passages when switched off).
5. **Reusable Playwright verification (`@molecule/app-margin-notes-html/testing` and `app/e2e/margin-notes-assertions.ts`):**
   prefer `@molecule/app-margin-notes-html/testing`
   (`assertMarginNotesDesktopGeometry`, `assertMarginNotesSwitchToggle`,
   `assertMarginNotesPhonePanel`, `assertMarginNotesTapTargets`) or the local
   reference helpers (`assertDesktopStickyPositioning`,
   `assertDesktopSwitchStates`, `assertDesktopTwoWayParity`,
   `assertEmptyGutterBehavior`, `createPhoneTouchContext`,
   `assertPhoneReadingLineTracking`, and `assertPhoneTapDismissal`) across
   static docs projects.

## Anti-patterns

- Do not stuff summarization, provenance, or transcript I/O into `src/content.ts`
  (`loadPosts`): run cross-post and async enrichment inside `siteHooks.enrichPosts`.
- Do not short-circuit before opening the summary cache when no API key is set:
  pass `summarizers: []` into `createPublishedSummaries` so committed cache
  entries still serve offline.
- Do not copy source prose or headings as a fallback summary or post-process
  accepted `row.summary` text with regex sentence splitters: keep
  `{ available: false }` in JSON and omit unavailable items from margin notes.
- Do not mix generated summary models into top-level provenance `models`,
  mutate span origins after `createPublishedProvenance`, or sweep undeclared
  transcript files from disk.
- Do not patch rendered HTML strings with `indexOf` or regexes to insert
  `data-mn-target`: pass `createMarginNotesPieceAttributes(...)` to
  `parseMarkdownBlocks`.
- Do not call Playwright `page.tap()` without `hasTouch: true` in the browser
  context, and do not assume `headingTop - 120` activates a section when a
  heading-free lead still intersects below `--mn-sticky-top`.
