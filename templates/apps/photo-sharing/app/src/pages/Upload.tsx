/** Loaded form fields use the bonded form controller: edit setters mark dirty; fill setters preserve edits. */
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useForm, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import {
  type Album,
  ApiError,
  createPhoto,
  listAlbums,
  type Photo,
  uploadPhoto,
  type UploadResult,
} from '../lib/api.js'

interface QueuedFile {
  id: string
  name: string
  size: number
  status: 'queued' | 'uploading' | 'persisting' | 'done' | 'error'
  progress: number
  message: string
  upload?: UploadResult
  photo?: Photo
  errorDetail?: string
}

const ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,image/heif,image/tiff,image/avif'

function fmtSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${bytes} B`
}

export function Upload() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const initialAlbumId = searchParams.get('album_id') ?? ''
  const inputRef = useRef<HTMLInputElement>(null)
  const [queue, setQueue] = useState<QueuedFile[]>([])
  const [visibility, setVisibility] = useState<'public' | 'unlisted' | 'private'>('public')
  const [titlePrefix, setTitlePrefix] = useState('')
  const [tagsInput, setTagsInput] = useState('')
  const [globalError, setGlobalError] = useState<string | null>(null)
  const [albums, setAlbums] = useState<Album[]>([])
  const [albumId, setAlbumId, fillAlbumId] = useForm({
    defaultValues: { albumId: initialAlbumId as string },
    resetOptions: { keepDirtyValues: true },
  }).asState('albumId')
  const [albumsLoading, setAlbumsLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setAlbumsLoading(true)
    listAlbums({ owner: 'me' })
      .then((data) => {
        if (cancelled) return
        setAlbums(data)
        setAlbumsLoading(false)
        // If the URL pre-selected an album, keep it only if it belongs to the user.
        if (initialAlbumId && !data.some((a) => a.id === initialAlbumId)) {
          fillAlbumId('')
        }
      })
      .catch(() => {
        if (cancelled) return
        setAlbumsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [initialAlbumId, fillAlbumId])

  const updateQueueItem = useCallback((id: string, patch: Partial<QueuedFile>) => {
    setQueue((q) => q.map((f) => (f.id === id ? { ...f, ...patch } : f)))
  }, [])

  const processFiles = useCallback(
    async (files: File[]) => {
      setGlobalError(null)
      const tags = tagsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      const newQueue: QueuedFile[] = files.map((file, i) => ({
        id: `${Date.now()}-${i}-${file.name}`,
        name: file.name,
        size: file.size,
        status: 'queued',
        progress: 0,
        message: t('status.queued', {}, { defaultValue: 'Queued' }),
      }))
      setQueue((q) => [...q, ...newQueue])

      for (let i = 0; i < newQueue.length; i++) {
        const item = newQueue[i]
        const file = files[i]
        updateQueueItem(item.id, {
          status: 'uploading',
          progress: 25,
          message: t('upload.uploading', {}, { defaultValue: 'Uploading to storage…' }),
        })
        try {
          const upload = await uploadPhoto(file)
          updateQueueItem(item.id, {
            status: 'persisting',
            progress: 75,
            upload,
            message: t('upload.persisting', {}, { defaultValue: 'Creating photo record…' }),
          })
          const baseTitle = titlePrefix.trim() || file.name.replace(/\.[^.]+$/, '')
          const photo = await createPhoto({
            title: files.length > 1 ? `${baseTitle} ${i + 1}` : baseTitle,
            original_url: upload.url,
            large_url: upload.url,
            thumbnail_url: upload.url,
            width: upload.width ?? undefined,
            height: upload.height ?? undefined,
            tags,
            visibility,
            album_id: albumId || null,
          })
          updateQueueItem(item.id, {
            status: 'done',
            progress: 100,
            photo,
            message: t('upload.done', {}, { defaultValue: 'Uploaded' }),
          })
          void track({
            name: 'photo.uploaded',
            properties: {
              photo_id: photo.id,
              album_id: photo.album_id,
              visibility: photo.visibility,
            },
          })
        } catch (err) {
          const detail =
            err instanceof ApiError
              ? `${err.status}: ${err.message}`
              : err instanceof Error
                ? err.message
                : String(err)
          updateQueueItem(item.id, {
            status: 'error',
            progress: 100,
            message: t('status.failed', {}, { defaultValue: 'Failed' }),
            errorDetail: detail,
          })
        }
      }
    },
    [titlePrefix, tagsInput, visibility, albumId, t, updateQueueItem],
  )

  const onFilesPicked = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const list = event.target.files
      if (!list || list.length === 0) return
      const files: File[] = []
      for (const f of Array.from(list)) {
        if (f.size > 25 * 1024 * 1024) {
          setGlobalError(
            t(
              'upload.fileTooLarge',
              { name: f.name },
              { defaultValue: '{{name}} is larger than 25MB and was skipped.' },
            ),
          )
          continue
        }
        files.push(f)
      }
      if (files.length === 0) return
      processFiles(files)
      event.target.value = ''
    },
    [processFiles, t],
  )

  const onDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault()
      const list = Array.from(e.dataTransfer?.files ?? [])
      const images = list.filter((f) => f.type.startsWith('image/'))
      if (images.length === 0) return
      processFiles(images)
    },
    [processFiles],
  )

  const allDone =
    queue.length > 0 && queue.every((f) => f.status === 'done' || f.status === 'error')
  const successCount = queue.filter((f) => f.status === 'done').length

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('5xl'),
        cm.mxAuto,
        cm.spaceBetween(10, 'vertical'),
      )}
    >
      <header className={cm.spaceBetween(2, 'vertical')}>
        <p
          className={cm.cn(
            cm.textSize({ px: 11 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('upload.eyebrow', {}, { defaultValue: 'Upload' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.lineHeight({ ratio: 1.05 }),
            cm.when({ from: 'md' }).textSize('5xl'),
          )}
          style={{ fontFamily: 'Playfair Display, Georgia, serif' }}
        >
          {t('upload.heading', {}, { defaultValue: 'Bring your work in' })}
        </h1>
        <p
          className={cm.cn(cm.textSize('base'), cm.textColor('on-surface-variant'), cm.maxW('xl'))}
        >
          {t(
            'upload.subheading',
            {},
            {
              defaultValue:
                'Pick or drop images here. We extract dimensions and store the original — your title, tags, and visibility are applied to each upload.',
            },
          )}
        </p>
      </header>

      <section className={cm.cn(cm.grid({ cols: 12, gap: 'md' }))}>
        <div
          className={cm.cn(
            cm.columnSpan(12),
            cm.when({ from: 'md' }).columnSpan(6),
            cm.spaceBetween(4, 'vertical'),
          )}
        >
          <label className={cm.display('block')}>
            <span
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.display('block'),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 1),
              )}
            >
              {t('upload.titleLabel', {}, { defaultValue: 'Title (or prefix)' })}
            </span>
            <input
              type="text"
              value={titlePrefix}
              onChange={(e) => setTitlePrefix(e.target.value)}
              placeholder={t(
                'upload.titlePlaceholder',
                {},
                { defaultValue: 'e.g. Reykjavík blue hour' },
              )}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.w('full'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.cornerRadius('md'),
                cm.bgColor('surface'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).ring(1),
                cm.when({ on: 'focus' }).ringColor('primary', 30),
                cm.outline('none'),
                cm.transition('colors'),
              )}
              data-testid="upload-title"
            />
          </label>
          <label className={cm.display('block')}>
            <span
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.display('block'),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 1),
              )}
            >
              {t('upload.tagsLabel', {}, { defaultValue: 'Tags (comma separated)' })}
            </span>
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder={t(
                'upload.tagsPlaceholder',
                {},
                { defaultValue: 'landscape, twilight, iceland' },
              )}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.w('full'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.cornerRadius('md'),
                cm.bgColor('surface'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).ring(1),
                cm.when({ on: 'focus' }).ringColor('primary', 30),
                cm.outline('none'),
                cm.transition('colors'),
              )}
              data-testid="upload-tags"
            />
          </label>
        </div>
        <div
          className={cm.cn(
            cm.columnSpan(12),
            cm.when({ from: 'md' }).columnSpan(6),
            cm.spaceBetween(4, 'vertical'),
          )}
        >
          <div className={cm.spaceBetween(2, 'vertical')}>
            <span
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.display('block'),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 1),
              )}
            >
              {t('upload.visibilityLabel', {}, { defaultValue: 'Visibility' })}
            </span>
            <div
              className={cm.cn(cm.flex({ gap: 'sm', wrap: 'wrap' }))}
              role="radiogroup"
              aria-label={t('upload.visibilityLabel', {}, { defaultValue: 'Visibility' })}
            >
              {(['public', 'unlisted', 'private'] as const).map((v) => {
                const isActive = visibility === v
                return (
                  <button
                    key={v}
                    type="button"
                    role="radio"
                    aria-checked={isActive}
                    onClick={() => setVisibility(v)}
                    data-testid={`upload-visibility-${v}`}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 2),
                      cm.cornerRadius('full'),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.transition('colors'),
                      isActive
                        ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'), cm.shadow())
                        : cm.cn(
                            cm.bgColor('surface-container-lowest'),
                            cm.textColor('on-surface-variant'),
                            cm.when({ on: 'hover' }).bgColor('surface-container'),
                            cm.when({ on: 'hover' }).textColor('on-surface'),
                          ),
                    )}
                  >
                    {t(`upload.visibility.${v}`, {}, { defaultValue: v })}
                  </button>
                )
              })}
            </div>
          </div>
          <label className={cm.display('block')}>
            <span
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.display('block'),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 1),
              )}
            >
              {t('upload.albumLabel', {}, { defaultValue: 'Add to album (optional)' })}
            </span>
            <select
              value={albumId}
              onChange={(e) => setAlbumId(e.target.value)}
              data-testid="upload-album-select"
              disabled={albumsLoading}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.w('full'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.cornerRadius('md'),
                cm.bgColor('surface'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).ring(1),
                cm.when({ on: 'focus' }).ringColor('primary', 30),
                cm.outline('none'),
                cm.transition('colors'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
            >
              <option value="">
                {albumsLoading
                  ? t('upload.albumLoading', {}, { defaultValue: 'Loading albums…' })
                  : t('upload.albumNone', {}, { defaultValue: 'No album (uploads stand alone)' })}
              </option>
              {albums.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title}
                </option>
              ))}
            </select>
            {albumId && (
              <p
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.textColor('on-surface-variant'),
                  cm.sp('mt', 1),
                )}
                data-testid="upload-album-selected"
              >
                {t(
                  'upload.albumSelected',
                  { title: albums.find((a) => a.id === albumId)?.title ?? albumId },
                  { defaultValue: 'New uploads will be added to "{{title}}".' },
                )}
              </p>
            )}
          </label>
        </div>
      </section>

      <section
        className={cm.cn(
          cm.position('relative'),
          cm.cornerRadius({ rem: 1.75 }),
          cm.borderWidth(2),
          cm.borderStyle('dashed'),
          cm.borderColor('primary', undefined, 40),
          cm.bgColor('primary', 5),
          cm.sp('p', 12),
          cm.textAlign('center'),
          cm.when({ on: 'hover' }).borderColor('primary'),
          cm.when({ on: 'hover' }).bgColor('primary', 10),
          cm.transition('colors'),
        )}
        aria-label={t('upload.dropzoneLabel', {}, { defaultValue: 'Drop photos to upload' })}
        onDrop={onDrop}
        onDragOver={(e) => e.preventDefault()}
        data-testid="upload-dropzone"
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -12),
            cm.offset('top', -12),
            cm.w(40),
            cm.h(40),
            cm.cornerRadius('full'),
            cm.bgColor('primary', 20),
            cm.blur('3xl'),
            cm.pointerEvents('none'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.mxAuto,
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(20),
            cm.h(20),
            cm.cornerRadius('full'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.shadow('xl'),
          )}
          aria-hidden="true"
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 48 }))}>cloud_upload</span>
        </div>
        <h2
          className={cm.cn(
            cm.textSize('2xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.sp('mt', 6),
          )}
          style={{ fontFamily: 'Playfair Display, Georgia, serif' }}
        >
          {t('upload.dropzoneHeading', {}, { defaultValue: 'Drop photos here' })}
        </h2>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mt', 2))}>
          {t('upload.dropzoneHint', {}, { defaultValue: 'or browse to select files' })}
        </p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPT}
          onChange={onFilesPicked}
          className={cm.srOnly}
          data-testid="upload-input"
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('mt', 6),
            cm.sp('py', 3),
            cm.cornerRadius('full'),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.when({ on: 'hover' }).bgColor('primary', 90),
            cm.transition('colors'),
            cm.shadow(),
          )}
          data-testid="upload-browse"
        >
          {t('upload.browseCta', {}, { defaultValue: 'Choose files' })}
        </button>
        <p
          className={cm.cn(
            cm.textSize({ px: 11 }),
            cm.fontFamily('mono'),
            cm.textColor('on-surface-variant'),
            cm.sp('mt', 6),
            cm.maxW('md'),
            cm.sp('mx', 'auto'),
          )}
        >
          {t(
            'upload.formats',
            {},
            { defaultValue: 'JPEG · PNG · WebP · HEIC · TIFF · AVIF. Up to 25 MB / file.' },
          )}
        </p>
      </section>

      {globalError && (
        <p
          className={cm.cn(
            cm.cornerRadius('md'),
            cm.bgColor('error', 10),
            cm.textColor('error'),
            cm.textSize('sm'),
            cm.sp('px', 4),
            cm.sp('py', 2),
          )}
          role="alert"
          data-testid="upload-error"
        >
          {globalError}
        </p>
      )}

      {queue.length > 0 && (
        <section className={cm.spaceBetween(4, 'vertical')} data-testid="upload-queue">
          <header className={cm.cn(cm.flex({ align: 'baseline', justify: 'between' }))}>
            <div>
              <p
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('upload.queueEyebrow', {}, { defaultValue: 'In flight' })}
              </p>
              <h2
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.sp('mt', 1),
                )}
                style={{ fontFamily: 'Playfair Display, Georgia, serif' }}
              >
                {t('upload.queueHeading', {}, { defaultValue: 'Upload queue' })}
              </h2>
            </div>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontFamily('mono'),
                cm.tabularNumbers,
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'upload.queueCount',
                { done: successCount, total: queue.length },
                { defaultValue: '{{done}} of {{total}} complete' },
              )}
            </span>
          </header>
          <ul
            className={cm.cn(
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
              cm.divider('y'),
              cm.dividerColor('outline-variant', 40),
              cm.overflow('hidden'),
            )}
          >
            {queue.map((file) => (
              <li
                key={file.id}
                className={cm.cn(cm.sp('px', 5), cm.sp('py', 4))}
                data-testid={`upload-row-${file.status}`}
              >
                <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(10),
                      cm.h(10),
                      cm.cornerRadius('lg'),
                      cm.bgColor('primary', 10),
                      cm.textColor('primary'),
                      cm.flexShrink(0),
                    )}
                    aria-hidden="true"
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 22 }))}>image</span>
                  </span>
                  <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
                    <div
                      className={cm.cn(
                        cm.flex({ align: 'baseline', justify: 'between', gap: 'sm' }),
                      )}
                    >
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('bold'),
                          cm.fontFamily('mono'),
                          cm.textColor('on-surface'),
                          cm.textTruncate,
                        )}
                      >
                        {file.name}
                      </p>
                      <p
                        className={cm.cn(
                          cm.textSize({ px: 11 }),
                          cm.fontFamily('mono'),
                          cm.textColor('on-surface-variant'),
                          cm.tabularNumbers,
                          cm.flexShrink(0),
                        )}
                      >
                        {fmtSize(file.size)}
                      </p>
                    </div>
                    <p
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor('on-surface-variant'),
                        cm.sp('mt', 0.5),
                      )}
                    >
                      {file.errorDetail ? `${file.message} — ${file.errorDetail}` : file.message}
                    </p>
                    <div
                      className={cm.cn(
                        cm.sp('mt', 2),
                        cm.h(1),
                        cm.cornerRadius('full'),
                        cm.bgColor('surface-container'),
                        cm.overflow('hidden'),
                      )}
                    >
                      <div
                        className={cm.cn(
                          cm.h('full'),
                          cm.cornerRadius('full'),
                          cm.transition('all'),
                          file.status === 'error' ? cm.bgColor('error') : cm.bgColor('primary'),
                        )}
                        style={{ width: `${file.progress}%` }}
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                  <span
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.cornerRadius('full'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.flexShrink(0),
                      file.status === 'done'
                        ? cm.cn(cm.bgColor('success', 15), cm.textColor('success-text'))
                        : file.status === 'error'
                          ? cm.cn(cm.bgColor('error', 10), cm.textColor('error'))
                          : cm.cn(cm.bgColor('primary', 15), cm.textColor('primary')),
                    )}
                  >
                    {t(`upload.status.${file.status}`, {}, { defaultValue: file.status })}
                  </span>
                </div>
              </li>
            ))}
          </ul>

          {allDone && successCount > 0 && (
            <div className={cm.cn(cm.flex({ gap: 'sm', wrap: 'wrap' }))}>
              {albumId ? (
                <button
                  type="button"
                  onClick={() => navigate(`/albums/${albumId}`)}
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2.5),
                    cm.cornerRadius('full'),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.when({ on: 'hover' }).bgColor('primary', 90),
                    cm.transition('colors'),
                    cm.shadow(),
                  )}
                  data-testid="upload-go-album"
                >
                  {t('upload.viewInAlbum', {}, { defaultValue: 'View in album' })}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate('/my-photos')}
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2.5),
                    cm.cornerRadius('full'),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.when({ on: 'hover' }).bgColor('primary', 90),
                    cm.transition('colors'),
                    cm.shadow(),
                  )}
                  data-testid="upload-go-myphotos"
                >
                  {t('upload.viewInPortfolio', {}, { defaultValue: 'View in My Photos' })}
                </button>
              )}
              <button
                type="button"
                onClick={() => setQueue([])}
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.cornerRadius('full'),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('surface-container'),
                  cm.transition('colors'),
                )}
                data-testid="upload-reset"
              >
                {t('upload.uploadMore', {}, { defaultValue: 'Upload more' })}
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
