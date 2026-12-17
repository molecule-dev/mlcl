/**
 * Image-generation bond: wires `@molecule/api-ai-image-generation-openai` into the
 * `@molecule/api-ai-image-generation` core through the core's `setProvider()` accessor.
 *
 * `npx mlcl add @molecule/api-ai-image-generation-openai --inject` writes a plain version of this
 * file to `api/src/bonds/` and calls it from `api/src/bonds/index.ts`. Replace that file's body
 * with this one to get the cheaper development quality default below.
 *
 * Swapping vendors changes this file only: `@molecule/api-ai-image-generation-stability` (or
 * `-minimax`, `-molecule`, ...) exposes the same `createProvider()`, and `handlers/images.ts`
 * keeps calling `requireProvider().generate(...)` from the core.
 */
import { setProvider } from '@molecule/api-ai-image-generation'
import { createProvider } from '@molecule/api-ai-image-generation-openai'

/**
 * gpt-image-1 accepts `low | medium | high | auto`. Outside production default to `low` (roughly
 * 15x cheaper per image than `high`) so local testing does not spend the image budget. In
 * production leave it unset: OpenAI's own default applies unless the request picks a quality.
 * `OPENAI_IMAGE_QUALITY` overrides both.
 *
 * @returns The quality the provider sends when a request names none.
 */
function defaultQuality(): string | undefined {
  if (process.env.OPENAI_IMAGE_QUALITY) return process.env.OPENAI_IMAGE_QUALITY
  return process.env.NODE_ENV === 'production' ? undefined : 'low'
}

/** Bond the OpenAI image provider. `createProvider()` reads `OPENAI_API_KEY` (server-side only). */
export function setupAiImageGenerationOpenai(): void {
  // This bond exports createProvider() only: there is no eager `provider` constant to import.
  setProvider(createProvider({ defaultQuality: defaultQuality() }))
}
