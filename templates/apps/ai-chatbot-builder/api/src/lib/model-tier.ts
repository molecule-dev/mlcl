/**
 * The model a bot's engine tier asks for.
 *
 * The picker stores a tier (`standard`, `advanced`, `fast`), not a model id.
 * Which model a tier means depends on the vendor that is bonded, so it is
 * configuration rather than code: `AI_MODEL_STANDARD`, `AI_MODEL_ADVANCED` and
 * `AI_MODEL_FAST` each name one model. A tier with no model named, or any other
 * stored value, lets the bonded provider answer on its own default model.
 */

/** Engine tier → the environment variable that names its model. */
export const MODEL_TIERS: Readonly<Record<string, string>> = {
  standard: 'AI_MODEL_STANDARD',
  advanced: 'AI_MODEL_ADVANCED',
  fast: 'AI_MODEL_FAST',
}

/**
 * Resolves a stored engine tier to the model it asks for.
 *
 * @param stored - The bot's stored `model` value.
 * @returns The configured model for that tier, or `undefined` for the provider's default.
 */
export function tierModel(stored: unknown): string | undefined {
  const variable = typeof stored === 'string' ? MODEL_TIERS[stored] : undefined
  return variable ? process.env[variable] || undefined : undefined
}
