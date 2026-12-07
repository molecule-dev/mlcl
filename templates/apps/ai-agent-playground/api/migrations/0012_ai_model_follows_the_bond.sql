-- A new agent used to default to the second, optional vendor, which a project
-- may have no key for. The default is now the provider every project has a
-- key for; an agent may still name either vendor.
--
-- An empty model means "that provider's default model".
ALTER TABLE public.agents ALTER COLUMN provider SET DEFAULT 'openai';

ALTER TABLE public.agents ALTER COLUMN model SET DEFAULT '';
