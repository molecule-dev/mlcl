/**
 * Translation bond: wires `@molecule/api-ai-translation-deepl` into the `@molecule/api-ai-translation`
 * core through the core's `setProvider()` accessor. `npx mlcl add @molecule/api-ai-translation-deepl
 * --inject` writes this same file to `api/src/bonds/` and calls it from `api/src/bonds/index.ts`.
 *
 * Swapping the translator changes only this file. Each of these exports the same lazy `provider`
 * (and `createProvider(config)`), and `lib/translate.ts` keeps calling the core:
 *   - `@molecule/api-ai-translation-google`  (GOOGLE_TRANSLATE_API_KEY)
 *   - `@molecule/api-ai-translation-amazon`  (AWS credentials)
 *   - `@molecule/api-ai-translation-llm`     (the bonded `@molecule/api-ai` model)
 */
import { setProvider } from '@molecule/api-ai-translation'
import { provider } from '@molecule/api-ai-translation-deepl'

/** Bond DeepL. The provider is lazy: it reads `DEEPL_API_KEY` on first use (`:fx` keys use the free API). */
export function setupAiTranslationDeepl(): void {
  setProvider(provider)
}
