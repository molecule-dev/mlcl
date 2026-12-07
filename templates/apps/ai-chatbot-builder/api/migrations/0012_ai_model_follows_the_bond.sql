-- A bot's "model" used to default to one vendor's model id. The chat provider
-- is a one-line swap now, so the stored value is only an engine tier
-- (standard, advanced, fast). Which model a tier means is configured per
-- project (AI_MODEL_STANDARD, AI_MODEL_ADVANCED, AI_MODEL_FAST), and a tier
-- with no model configured runs on the bonded provider's default model.
--
-- Bots still carrying the old vendor default move to the standard tier.
ALTER TABLE public.bots ALTER COLUMN model SET DEFAULT 'standard';

UPDATE public.bots SET model = 'standard' WHERE model NOT IN ('standard', 'advanced', 'fast');
