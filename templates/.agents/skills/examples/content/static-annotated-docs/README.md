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

# Static Annotated Documentation

**When to use this example:** you are building a static Markdown documentation
site or research archive that combines cached per-section summaries, strict
authorship provenance over explicitly declared transcripts, strict-CSP margin
notes, and Playwright desktop/phone E2E checks.

## What you'll install

From a `--type static --framework none` project (`@molecule/api-static-site`,
`@molecule/api-content`, `@molecule/api-content-markdown`,
`@molecule/app-markdown-marked`), add:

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

Browser E2E tests use `@molecule/app-e2e-fixtures-default` (included when E2E
is enabled on the scaffold).

## Package-owned building blocks

Import the package-owned subpaths directly rather than hand-writing pipeline or
Playwright geometry code:

- **`@molecule/api-static-site/annotated`**: `prepareAnnotatedDocument`,
  `createAnnotatedSiteHooks`, `createAnnotatedAssetTags`,
  `createTranscriptHref`, `createFixtureSummarizer`, and
  `createMemorySummaryCache`.
- **`@molecule/app-margin-notes-html/testing`**:
  `assertMarginNotesDesktopGeometry`, `assertMarginNotesSwitchToggle`,
  `assertMarginNotesPhonePanel`, `assertMarginNotesTapTargets`, and
  `assertMarginNotesPlainDocument`.

## Files in this example

| Path | What it does |
| ---- | ------------ |
| `api/lib/document-pipeline.ts` | Thin consumer re-exporting `@molecule/api-static-site/annotated` (`prepareAnnotatedDocument`, `createFixtureSummarizer`, `createMemorySummaryCache`, section/transcript helpers). |
| `api/lib/site-hooks.ts` | Connects `createAnnotatedSiteHooks`, `composeAnnotatedSiteHooks`, `createAnnotatedAssetTags`, and `createTranscriptHref` from `@molecule/api-static-site/annotated` into `siteHooks` while keeping `src/content.ts` (`loadPosts`) pure. |
| `api/__tests__/document-pipeline.test.ts` | Zero-cast offline unit tests (no API credentials required) using `createFixtureSummarizer`, `createMemorySummaryCache`, isolated seeded file-cache reuse (`summarizers: []`), `composeAnnotatedSiteHooks`, strict metadata/tag/body validation, localhost prose vs deployment URL verification, runtime-generated secret leak redaction, and declared transcript containment. |
| `app/e2e/margin-notes-assertions.ts` | Thin Playwright wrapper re-exporting `@molecule/app-margin-notes-html/testing` assertions plus a touch-enabled `390x844` phone context helper. |
| `app/e2e/annotated-docs.spec.ts` | Playwright E2E spec with mandatory (never conditionally skipped) assertions from `@molecule/app-margin-notes-html/testing` for annotated desktop geometry, switch toggling, plain-page rendering, and phone panel/tap targets. |

## Snap-together flow

1. **Keep `loadPosts` pure; compose hooks inside `siteHooks`:** wire
   `composeAnnotatedSiteHooks` (or `createAnnotatedSiteHooks`) in `src/site-hooks.ts`
   to populate `post.annotated`, emit `margin-notes.css`, `margin-notes.js`,
   `provenance.json`, `summaries.json`, and declared `transcripts/*` via
   `extraFiles`, and watch the transcripts directory via `watchDirs`.
2. **Offline-safe summaries:** always pass `summarizers` straight through
   (including `summarizers: []` in keyless builds) so committed `.cache` hits
   resolve offline and unavailable sections stay `{ available: false }` in JSON
   without falling back to source prose.
3. **Strict CSP assets:** call `createAnnotatedAssetTags(site, hasNotes)` so
   `margin-notes.css` loads before `site.css` on every reading page and
   `margin-notes.js` loads with `defer` only when `hasNotes` is true.
4. **Mandatory Playwright verification:** import all five assertions from
   `@molecule/app-margin-notes-html/testing` (or `./margin-notes-assertions.js`),
   point desktop/phone tests at an annotated fixture and the plain test at a
   plain fixture without conditional `if (count > 0)` skips, and use a
   `hasTouch: true` mobile context (`390x844`) for phone tap checks.
