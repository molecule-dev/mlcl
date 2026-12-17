---
name: ai-image-generation
intent: |
  - "Generate images with AI"
  - "Text to image"
  - "Let users create pictures from a prompt"
  - "DALL-E / gpt-image image generator"
  - "AI art gallery"
keywords: [ai, image, image-generation, text-to-image, dall-e, gpt-image, openai, stability, gallery, prompt, art]
---

# AI image generation (prompt → stored image → gallery)

**When to copy this example:** the user wants people to type a prompt and get
an AI-generated picture: an image generator page, "illustrate this post", an
avatar maker, product mockups. The server calls the bonded
`@molecule/api-ai-image-generation` provider, stores every result in the
uploads bond, and the gallery renders it from the app's own origin. For text
answers from an LLM use `integrations/ai-text-generation/` instead.

## What you'll install

```bash
npx mlcl add @molecule/api-ai-image-generation-openai --inject
npx mlcl add @molecule/api-uploads-filesystem --inject
npx mlcl add @molecule/api-rate-limit-memory --inject
```

Run these from the project root. Each one installs the package with its core
(`@molecule/api-ai-image-generation`, `@molecule/api-uploads`,
`@molecule/api-rate-limit`) and writes the bond call into `api/src/bonds/`.
Skip any line your app already has. In production use
`@molecule/api-uploads-s3` instead of `-filesystem` (same code, private bucket)
and `@molecule/api-rate-limit-redis` when you run more than one API replica.

The handler calls `requireProvider().generate()` from
`@molecule/api-ai-image-generation`, `consume()` and `refund()` from
`@molecule/api-rate-limit`, and `getProvider()` / `sendUpload()` from
`@molecule/api-uploads`. To use another vendor, change only the bond file:
`npx mlcl add @molecule/api-ai-image-generation-stability --inject` (then adjust
the size/quality schema, see Anti-patterns).

## Files in this example

| Path                                      | What it does                                                                                                                                                                                                                                                       |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `api/bonds/ai-image-generation-openai.ts` | `setupAiImageGenerationOpenai()`: `setProvider(createProvider({ defaultQuality }))` from the core. Defaults quality to `low` outside production (about 15x cheaper per image). Replace the file `mlcl add` generated with this one.                              |
| `api/lib/store-image.ts`                  | `storeGeneratedImage(image)`: turns a `GeneratedImage` (`data`, `base64` or a short-lived `url`) into bytes, checks they really are PNG/JPEG/WebP, and stores them through the uploads bond. Returns the file id.                                                  |
| `api/handlers/images.ts`                  | `POST /images { prompt, size, quality?, n }` (auth, 20 images/hour per user, stores each image, refunds the quota on failure), `GET /images` (caller's gallery), `GET /images/:id/file` (owner-checked image stream), `DELETE /images/:id`. Mount at `/images`. |
| `app/pages/ImageGeneratorPage.tsx`        | Prompt box, shape / quality / count pickers, Generate button with a loading state, server error messages (rate limit, refused prompt), and a gallery grid with Download and Delete.                                                                                |

Mount the router in `api/src/handlers/index.ts` (served under `/api`):

```ts
import images from './images.js'

router.use('/images', images)
```

Route the page in the app (for example `/images`) and link it from your nav.

## Database migration

`handlers/images.ts` stores one row per image in a `generated_images` table.
It is not a pre-built resource, so add this migration as
`api/migrations/<timestamp>_generated_images.sql` and run `npm run db:setup` in
`api/`. The store supplies `id`.

```sql
CREATE TABLE generated_images (
  id             UUID        PRIMARY KEY NOT NULL,
  user_id        UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  file_id        TEXT        NOT NULL,
  mime_type      TEXT        NOT NULL,
  prompt         TEXT        NOT NULL,
  revised_prompt TEXT,
  size           TEXT        NOT NULL,
  quality        TEXT,
  model          TEXT        NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL
);
CREATE INDEX generated_images_user_created ON generated_images (user_id, created_at DESC);
```

## Required env

```
OPENAI_API_KEY=sk-proj-...        # server-side only, read by @molecule/api-ai-image-generation-openai
# OPENAI_IMAGE_QUALITY=medium      # optional: overrides the bond's default quality
# FILE_UPLOAD_PATH=./uploads       # optional: where @molecule/api-uploads-filesystem stores files
```

## Anti-patterns

- Do not render the provider's result directly (`<img src={images[0].url}>` or
  a `data:image/png;base64,...` string saved in a row). Provider URLs expire
  within hours, and base64 in the database bloats every query. Store the bytes
  with the uploads bond and serve them from `GET /api/images/:id/file`, as this
  example does.
- Do not leave generation unthrottled or anonymous. Every image is billed:
  require auth and charge the quota with `consume(key, n, { windowMs, max })`
  before calling `generate()`. The rate-limit provider must be wired
  (`@molecule/api-rate-limit-memory`), or `consume()` throws.
- Do not import the `openai` SDK or invent `@molecule/api-dalle` /
  `@molecule/api-openai-images`. The core is `@molecule/api-ai-image-generation`
  and the bonds are `@molecule/api-ai-image-generation-openai` (also `-stability`,
  `-minimax`, `-molecule`). The OpenAI bond has no `provider` export: wire it
  with `setProvider(createProvider())` from the core, never with
  `bond('ai-image-generation', ...)`.
- Do not assume every parameter is portable. `size: '1024x1024'` and
  `quality` are the OpenAI dialect (`ImageGenerateParams`); a Stability bond
  reads `width` / `height` / `steps` (`GenerateImageParams`) and silently
  ignores the rest. gpt-image-1 takes `low | medium | high | auto`; DALL-E 3
  takes `standard | hd`. Change the schema together with the bond.
- Do not expose `GET /file/:fileId` by storage id. Look the row up by its own
  id and check `row.user_id` against the session, or any signed-in user can
  read anyone's images (IDOR).
- Do not call optional methods unconditionally. Only `generate()` is
  required; check `if (provider.edit)` before offering edit or upscale.

## Verify

Sign in, enter "a red bicycle leaning on a blue door", pick Landscape, click
**Generate** → the button shows "Generating…" → a landscape image of a red
bicycle appears in the gallery. Reload the page: the image still loads, from
`/api/images/<id>/file`. Two different prompts give two different images.
Generate past 20 images in an hour → the form shows the hourly-limit message
(HTTP 429). A second user gets 404 for the first user's image URL.
