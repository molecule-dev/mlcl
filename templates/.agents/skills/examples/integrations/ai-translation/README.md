---
name: ai-translation
intent: |
  - "Translate user posts / comments"
  - "See translation button"
  - "Translate documents between languages"
  - "Machine translation with DeepL / Google Translate"
  - "Let users read content in their own language"
keywords: [translation, translate, deepl, google-translate, machine-translation, multilingual, ugc, see-translation, language, document]
---

# Translate user content and documents (DeepL, swappable)

**When to copy this example:** the user wants to translate CONTENT at runtime:
a "See translation" link under posts, comments or reviews, or a page where
people paste a document and get it back in another language. The server calls
the bonded `@molecule/api-ai-translation` provider (DeepL here; Google, Amazon
or the app's LLM by swapping one bond) and caches every paragraph.

**Not this example:** translating the app's own buttons and labels. That is
the i18n system (`t()` + locale bonds), see `integrations/localization-setup/`.

## What you'll install

```bash
npx mlcl add @molecule/api-ai-translation-deepl --inject
npx mlcl add @molecule/api-rate-limit-memory --inject
```

Run these from the project root. The first installs DeepL with its core,
`@molecule/api-ai-translation`, and writes `setupAiTranslationDeepl()` into
`api/src/bonds/`. The second wires the provider behind `consume()` and
`refund()` from `@molecule/api-rate-limit`; skip it if your app already has a
rate-limit bond (use `@molecule/api-rate-limit-redis` with several replicas).

To swap the translator, replace the bond only:
`@molecule/api-ai-translation-google`, `@molecule/api-ai-translation-amazon`
or `@molecule/api-ai-translation-llm` (translates with your bonded
`@molecule/api-ai` model). The handler, cache and UI stay the same.

## Files in this example

| Path                                | What it does                                                                                                                                                                                                                                                                          |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `api/bonds/ai-translation-deepl.ts` | `setupAiTranslationDeepl()`: `setProvider(provider)` from the core. The comment lists the drop-in Google / Amazon / LLM bonds.                                                                                                                                                        |
| `api/lib/translate.ts`              | `getLanguages()` (provider lists, cached 1 h), `resolveLanguage()` (`en` → `EN-US`, `pt-BR` → `PT-BR`), `translateDocument()`: splits on blank lines, reuses cached paragraphs from `content_translations`, translates the rest in batches of 50, keeps the original layout. |
| `api/handlers/translate.ts`         | `GET /translate/languages` → `{ source, target }`; `POST /translate { text, targetLang, sourceLang?, formality? }` → `{ text, detectedSourceLang, targetLang, billedCharacters, cachedParagraphs }`. Auth, 20,000 characters per request, 100,000 billed characters per user per hour. |
| `app/components/TranslatePanel.tsx` | Document translator: text box, From (auto-detect) / To pickers filled from the provider's lists, a Tone picker only for targets that support formality, the result with "Translated from …".                                                                                           |
| `app/components/SeeTranslation.tsx` | `<SeeTranslation text={post.body} />` under any user content: translates into the reader's app locale on click, toggles back to the original, notes text already in the reader's language.                                                                                          |

Mount the router in `api/src/handlers/index.ts` (served under `/api`):

```ts
import translate from './translate.js'

router.use('/translate', translate)
```

## Database migration

`lib/translate.ts` caches translations in a `content_translations` table so
the same paragraph is never billed twice. Add this migration as
`api/migrations/<timestamp>_content_translations.sql` and run
`npm run db:setup` in `api/`. The store supplies `id`.

```sql
CREATE TABLE content_translations (
  id                   UUID        PRIMARY KEY NOT NULL,
  source_hash          TEXT        NOT NULL UNIQUE,
  translated_text      TEXT        NOT NULL,
  detected_source_lang TEXT,
  created_at           TIMESTAMPTZ NOT NULL
);
```

`source_hash` is the SHA-256 of target language, source language, formality
and the paragraph, so a cache hit needs the identical text.

## Required env

```
DEEPL_API_KEY=...        # server-side only; free keys end in ":fx" and use api-free.deepl.com
# DEEPL_BASE_URL=...     # optional: a gateway or proxy in front of DeepL
# GOOGLE_TRANSLATE_API_KEY=... for @molecule/api-ai-translation-google
```

## Anti-patterns

- Do not hardcode a language list or guess codes. DeepL targets need a region
  for English and Portuguese (`EN-US`, `PT-BR`) while sources are bare (`EN`),
  and other bonds use other codes. Fill pickers from
  `getSupportedLanguages('target')` and resolve every requested code against
  that list on the server, as `resolveLanguage()` does.
- Do not translate one string per request in a loop, or the same post for
  every reader. Send `text: string[]` (at most 50 per request) and cache each
  paragraph. Translation is billed per character.
- Do not call DeepL or Google from the browser, or expose an anonymous,
  unmetered translate endpoint. The key would leak and anyone could spend the
  quota. Require auth and charge characters with `consume()`; the rate-limit
  provider (`@molecule/api-rate-limit-memory`) must be wired.
- Do not send `formality` for every target. DeepL refuses it for languages
  without formality support; send it only when the target's
  `supportsFormality` is true.
- Do not invent `@molecule/api-deepl` or `@molecule/api-translate`, and do not
  wire with `bond('translation', ...)`. The core is
  `@molecule/api-ai-translation`, the bond is
  `@molecule/api-ai-translation-deepl`, and wiring is `setProvider(provider)`.
- Do not hide provider failures as the original text. A failed call throws an
  `Error` with `status` (DeepL 456 = monthly quota used up): answer an error
  the UI shows, never a silent echo of the source.

## Verify

Open the translator, paste two English paragraphs, leave From on "Detect
automatically", pick Spanish, click **Translate** → the result is recognizably
Spanish, keeps both paragraphs, and says "Translated from English". Switch the
target to German and translate again → German output. Under a French comment,
click **See translation** with the app in English → English text; click
**See original** → the French returns. Translate the same text again: the
response reports `billedCharacters: 0` (served from the cache).
