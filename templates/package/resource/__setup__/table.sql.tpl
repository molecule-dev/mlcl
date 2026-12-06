CREATE TABLE IF NOT EXISTS "{{TABLE_NAME}}" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "userId" UUID NOT NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
  -- TODO: Add columns, and declare each one in src/validation.ts
);

-- Every handler filters by the owner, so keep that lookup indexed.
CREATE INDEX IF NOT EXISTS "idx_{{TABLE_NAME}}_user_created" ON "{{TABLE_NAME}}" ("userId", "createdAt" DESC);
