---
name: image-gallery-lightbox
intent: |
  - "Photo gallery with a lightbox"
  - "Click a thumbnail to see the full-size image"
  - "Zoomable full-screen image viewer"
  - "Responsive grid of photos"
  - "Swipe through album photos"
keywords:
  [
    gallery,
    photo gallery,
    image gallery,
    lightbox,
    photoswipe,
    thumbnails,
    zoom,
    full screen,
    album,
    photos,
    images,
    portfolio,
    swipe,
  ]
---

# Photo grid + zoomable lightbox (PhotoSwipe)

**When to copy this example:** the user wants a grid of photos (an album,
portfolio, product shots, a listing's pictures) that opens a full-screen
viewer with zoom, swipe and keyboard navigation.

**No API keys.** Unlike most `@molecule` UI cores, the
`@molecule/app-gallery-photoswipe` provider RENDERS the lightbox: `open(index)`
starts a real PhotoSwipe viewer with arrows, swipe, pinch/double-tap zoom,
a counter and Escape to close. Your code renders only the thumbnail grid.

## What you'll install

```bash
npx mlcl add @molecule/app-gallery @molecule/app-gallery-photoswipe --inject
```

Run this from the project root. The API side only uses `@molecule/api-database`
and `@molecule/api-i18n`, which every scaffold already has. The handler reads
your existing `albums` (`id`, `title`, `owner_id`, `visibility`) and `photos`
(`id`, `album_id`, `url`, `thumbnail_url`, `width`, `height`, `alt_text`,
`caption`, `position`) tables and ships no migration. Store each photo's pixel
size when it is uploaded: `getMetadata()` from `@molecule/api-image` returns
`{ width, height }`. Upload the files with the `uploads/file-attachments`
example so they are served from your own origin.

## Files in this example

| Path                              | What it does                                                                                                                                                                                                                                                                |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/components/PhotoGallery.tsx` | Reusable grid. Builds the lightbox in an effect with `requireProvider().createGallery({ items, zoomable, showCounter })`, renders square lazy-loaded thumbnails (`thumbnail` when set) with alt text, opens `open(index)` on click, and closes an open lightbox on unmount. |
| `app/pages/AlbumPage.tsx`         | Concrete usage: reads `:albumId` with `useParams`, loads `GET /api/albums/:albumId/photos`, drops items without real dimensions, and shows loading, not-found and error states.                                                                                             |
| `app/locales/en/gallery.ts`       | English copy for the `gallery.*` keys.                                                                                                                                                                                                                                      |
| `api/handlers/albums.ts`          | `GET /:albumId/photos`: returns 404 for a missing album and also for a private album the viewer does not own. Maps rows to `GalleryItem` (`src`, `thumbnail`, `width`, `height`, `alt`, `caption`) and skips rows without dimensions.                                       |

Mount the handler in `api/src/App/router.ts`: `router.use('/albums', albumsHandler)`,
and the page on an app route such as `/albums/:albumId`.

## Bond wiring (app entry, e.g. `app/src/main.tsx`, ONCE)

`--inject` wires the provider. **Add the stylesheet import yourself.** The
provider does not import it:

```typescript
import 'photoswipe/style.css' // without it the lightbox opens unstyled / invisible

import { setProvider } from '@molecule/app-gallery'
import { provider } from '@molecule/app-gallery-photoswipe'

setProvider(provider) // requireProvider() throws until this has run
```

## Anti-patterns

- Do not invent `@molecule/app-lightbox` or `@molecule/app-photoswipe`, and do
  not install `react-photoswipe-gallery` or `yet-another-react-lightbox`, or
  call `new PhotoSwipe()` in a component. The real packages are
  `@molecule/app-gallery` (core) + `@molecule/app-gallery-photoswipe`
  (provider, which depends on `photoswipe` and drives it for you).
- Do not forget `import 'photoswipe/style.css'` in the app entry. Without it
  `open()` "works" (the index changes) but nothing visible appears.
- Do not send `width: 0` / `height: 0`, or guessed sizes. PhotoSwipe lays out
  and zooms from the real pixel dimensions, so a wrong size gives a squashed
  or blank slide. Record them at upload time and skip rows that have none.
- Do not load full-size images in the grid. Use `thumbnail` for the grid
  with `loading="lazy"`, and let the lightbox fetch `src` when it opens.
- Do not decide a private album's visibility in the client, or answer 403
  for it. Check ownership in the API and return the same 404 as a missing
  album.
- Do not call `createGallery()` during render or on the server. PhotoSwipe
  needs the DOM, so build it in an effect. A new `items` array on every render
  rebuilds it, so keep the array in state or `useMemo`.

## Verify

Open `/albums/<id>` for a public album → thumbnails load lazily in a
responsive grid (fewer columns on a phone). Click the third photo → the
lightbox opens on that photo with a "3 / N" counter. Arrow keys and swipe move
between photos, double-click or pinch zooms, and Escape closes and returns
focus to the thumbnail. A private album opened by another user, or an unknown
id, shows "This album does not exist or is private." (the API answered 404).
