-- An agent's model used to default to one vendor's model id. The chat provider
-- is a one-line swap now: an empty model means "the bonded provider's default
-- model", whichever provider is bonded.
--
-- Agents still carrying the old vendor default are moved to it.
ALTER TABLE public.agents ALTER COLUMN model SET DEFAULT '';

UPDATE public.agents SET model = '' WHERE model LIKE 'claude-%';
