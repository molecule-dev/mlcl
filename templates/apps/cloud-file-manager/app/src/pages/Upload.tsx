import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { NimbusFilesLayout } from '../components/NimbusFilesLayout.js'
import type { NimbusFileKind } from '../components/NimbusFileTypeIcon.js'
import { NimbusFileTypeIcon } from '../components/NimbusFileTypeIcon.js'

interface QueueEntry {
  id: string
  name: string
  size: number
  mime: string
  kind: NimbusFileKind
  blob?: File
  status: 'queued' | 'uploading' | 'done' | 'error'
  progress: number
  detail: string
  fileId?: string
}

function kindFromMime(mime: string): NimbusFileKind {
  if (!mime) return 'document'
  if (mime.startsWith('image/')) return 'image'
  if (mime.startsWith('video/')) return 'video'
  if (mime.startsWith('audio/')) return 'audio'
  if (
    mime === 'application/zip' ||
    mime === 'application/x-tar' ||
    mime === 'application/gzip' ||
    mime === 'application/x-rar-compressed' ||
    mime === 'application/x-7z-compressed'
  ) {
    return 'archive'
  }
  if (mime.includes('spreadsheet') || mime.includes('excel') || mime === 'text/csv')
    return 'spreadsheet'
  if (mime.includes('presentation') || mime.includes('powerpoint')) return 'presentation'
  if (
    mime === 'application/json' ||
    mime === 'application/xml' ||
    mime === 'application/javascript' ||
    mime.startsWith('text/markdown')
  ) {
    return 'code'
  }
  return 'document'
}

function formatSize(bytes: number): string {
  if (!bytes || bytes === 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB']
  let v = bytes / 1024
  let i = 0
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i += 1
  }
  return `${v.toFixed(v >= 100 || i === 0 ? 0 : 1)} ${units[i]}`
}

const STATUS_BADGE: Record<QueueEntry['status'], string> = {
  get uploading() {
    return getClassMap().cn(
      getClassMap().bgColor('primary-container', 15),
      getClassMap().textColor('primary'),
    )
  },
  get queued() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container-high'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
  get done() {
    return getClassMap().cn(
      getClassMap().bgColor('success-light'),
      getClassMap().textColor('success'),
    )
  },
  get error() {
    return getClassMap().cn(
      getClassMap().bgColor('error-container', 30),
      getClassMap().textColor('error'),
    )
  },
}

const STATUS_BAR: Record<QueueEntry['status'], string> = {
  get uploading() {
    return getClassMap().bgColor('primary')
  },
  get queued() {
    return getClassMap().bgColor('surface-container-high')
  },
  get done() {
    return getClassMap().bgColor('success')
  },
  get error() {
    return getClassMap().bgColor('error')
  },
}

export function Upload() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()

  const [queue, setQueue] = useState<QueueEntry[]>([])
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const folderInputRef = useRef<HTMLInputElement | null>(null)

  const STATUS_COPY: Record<QueueEntry['status'], { key: string; defaultValue: string }> = {
    uploading: { key: 'upload.status.uploading', defaultValue: 'Uploading' },
    queued: { key: 'upload.status.queued', defaultValue: 'Queued' },
    done: { key: 'upload.status.done', defaultValue: 'Synced' },
    error: { key: 'upload.status.error', defaultValue: 'Failed' },
  }

  function setEntry(id: string, patch: Partial<QueueEntry>) {
    setQueue((q) => q.map((e) => (e.id === id ? { ...e, ...patch } : e)))
  }

  async function uploadOne(entry: QueueEntry) {
    setEntry(entry.id, {
      status: 'uploading',
      progress: 10,
      detail: t('upload.progress.uploading', {}, { defaultValue: 'Uploading bytes…' }),
    })
    try {
      let fileId: string | undefined

      if (entry.blob) {
        // Real byte upload to S3 via the backend uploads bond, as a
        // multipart/form-data body in the `file` field.
        //
        // The upload endpoint creates the file metadata row itself, bound to
        // the server-minted storage key — the client never supplies a storage
        // key (doing so would be a cross-tenant IDOR). So a byte upload is a
        // single round-trip; we do NOT also POST to /api/files.
        const form = new FormData()
        form.append('file', entry.blob, entry.name)
        const upRes = await fetch('/api/uploads', {
          method: 'POST',
          body: form,
          credentials: 'include',
        })
        if (!upRes.ok) {
          const errBody = await upRes.json().catch(() => ({}))
          const msg =
            (errBody as { error?: string }).error ??
            t('upload.progress.uploadFailed', {}, { defaultValue: 'Upload failed.' })
          throw new Error(msg)
        }
        const upJson = (await upRes.json()) as { id: string }
        fileId = upJson.id
      } else {
        // Metadata-only entry (no bytes) — the storage key is minted
        // server-side; the client never sends one.
        const res = await http.post<{ id: string }>('/api/files', {
          name: entry.name,
          mime_type: entry.mime || '',
          size: entry.size,
        })
        fileId = res.data?.id
      }

      setEntry(entry.id, {
        status: 'done',
        progress: 100,
        detail: t('upload.progress.done', {}, { defaultValue: 'Synced just now' }),
        fileId,
      })
      void track({
        name: 'file.uploaded',
        properties: { file_id: fileId, size: entry.size, mime: entry.mime },
      })
    } catch (e: unknown) {
      const message =
        e instanceof Error
          ? e.message
          : t('upload.progress.error', {}, { defaultValue: 'Upload failed.' })
      setEntry(entry.id, { status: 'error', progress: 0, detail: message })
    }
  }

  async function processFiles(files: FileList | File[]) {
    const arr = Array.from(files)
    if (arr.length === 0) return
    const newEntries: QueueEntry[] = arr.map((f) => ({
      id: crypto.randomUUID(),
      name: f.name,
      size: f.size,
      mime: f.type || '',
      blob: f,
      kind: kindFromMime(f.type || ''),
      status: 'queued',
      progress: 0,
      detail: t('status.queued', {}, { defaultValue: 'Queued' }),
    }))
    setQueue((q) => [...newEntries, ...q])
    for (const entry of newEntries) {
      await uploadOne(entry)
    }
  }

  function clearDone() {
    setQueue((q) => q.filter((e) => e.status !== 'done'))
  }

  function retryEntry(id: string) {
    const entry = queue.find((e) => e.id === id)
    if (!entry) return
    void uploadOne({ ...entry, status: 'queued', progress: 0 })
  }

  const totalUploaded = queue.filter((q) => q.status === 'done').length

  return (
    <NimbusFilesLayout
      breadcrumbs={[
        {
          to: '/files',
          label: t('upload.crumbs.home', { appName: APP_NAME }, { defaultValue: '{{appName}}' }),
        },
        { label: t('common.upload', {}, { defaultValue: 'Upload' }) },
      ]}
    >
      <div
        className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }))}
        data-mol-id={`upload-queue-${queue.length}`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className={cm.display('hidden')}
          onChange={(e) => {
            if (e.target.files) void processFiles(e.target.files)
            e.target.value = ''
          }}
          data-mol-id="upload-file-input"
        />
        <input
          ref={folderInputRef}
          type="file"
          // @ts-expect-error — webkitdirectory is non-standard but supported
          webkitdirectory="true"
          directory="true"
          multiple
          className={cm.display('hidden')}
          onChange={(e) => {
            if (e.target.files) void processFiles(e.target.files)
            e.target.value = ''
          }}
          data-mol-id="upload-folder-input"
        />

        <section
          onDragOver={(e) => {
            e.preventDefault()
            setIsDragging(true)
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setIsDragging(false)
            if (e.dataTransfer.files.length > 0) void processFiles(e.dataTransfer.files)
          }}
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', justify: 'center', gap: 'md' }),
            cm.sp('p', 12),
            cm.cornerRadius('2xl'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary-container', 15),
            cm.gradientTo('tertiary-container', 15),
            cm.borderWidth(2),
            cm.borderStyle('dashed'),
            cm.textAlign('center'),
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.transition('colors'),
            isDragging
              ? cm.cn(cm.borderColor('primary'), cm.bgColor('primary-container', 30))
              : cm.borderColor('primary', undefined, 40),
          )}
          data-mol-id="upload-dropzone"
        >
          <span
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(20),
              cm.h(20),
              cm.roundedFull,
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('tertiary-container'),
              cm.textColor('on-primary'),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize('4xl'))}
              style={{ fontVariationSettings: "'FILL' 1" }}
              aria-hidden="true"
            >
              cloud_upload
            </span>
          </span>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('upload.dropzone.title', {}, { defaultValue: 'Drop files anywhere on this page' })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('base'),
              cm.maxW('lg'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'upload.dropzone.body',
              {},
              {
                defaultValue:
                  "Folders are welcome too. We'll keep their structure intact, deduplicate on the way in, and notify your team when each one finishes.",
              },
            )}
          </p>
          <div
            className={cm.cn(
              cm.flex({ wrap: 'wrap', gap: 'sm', justify: 'center' }),
              cm.sp('mt', 2),
            )}
          >
            <button
              onClick={() => fileInputRef.current?.click()}
              type="button"
              data-mol-id="upload-choose-files"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.sp('px', 5),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.cornerRadius('xl'),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('tertiary-container'),
                cm.textColor('on-primary'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}>upload_file</span>
              {t('upload.actions.chooseFiles', {}, { defaultValue: 'Choose files' })}
            </button>
            <button
              onClick={() => folderInputRef.current?.click()}
              type="button"
              data-mol-id="upload-choose-folder"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.sp('px', 5),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
                cm.transition('colors'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}>
                drive_folder_upload
              </span>
              {t('upload.actions.chooseFolder', {}, { defaultValue: 'Choose folder' })}
            </button>
            <button
              onClick={() => navigate('/files')}
              type="button"
              data-mol-id="upload-back"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.sp('px', 5),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
                cm.transition('colors'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}>arrow_back</span>
              {t('upload.actions.back', {}, { defaultValue: 'Back to files' })}
            </button>
          </div>
        </section>

        <section
          className={cm.cn(
            cm.flex({ direction: 'col' }),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 15),
            cm.overflow('hidden'),
          )}
        >
          <header
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between' }),
              cm.sp('px', 6),
              cm.sp('py', 4),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant', undefined, 15),
            )}
          >
            <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
              <h2
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                )}
              >
                {t('upload.queue.title', {}, { defaultValue: 'Active uploads' })}
              </h2>
              <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {queue.length === 0
                  ? t('upload.queue.idle', {}, { defaultValue: 'No active uploads.' })
                  : t(
                      'upload.queue.subtitle',
                      { done: totalUploaded, total: queue.length },
                      { defaultValue: '{{done}} of {{total}} synced' },
                    )}
              </span>
            </div>
            {totalUploaded > 0 && (
              <button
                onClick={clearDone}
                type="button"
                data-mol-id="upload-clear-done"
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                )}
              >
                {t('upload.queue.clearDone', {}, { defaultValue: 'Clear synced' })}
              </button>
            )}
          </header>
          {queue.length === 0 ? (
            <p
              className={cm.cn(
                cm.sp('p', 8),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.textAlign('center'),
              )}
            >
              {t(
                'upload.queue.emptyHint',
                {},
                {
                  defaultValue:
                    'Drop files into the area above or use the Choose buttons to start.',
                },
              )}
            </p>
          ) : (
            <ul
              className={cm.cn(
                cm.flex({ direction: 'col' }),
                cm.divider('y'),
                cm.dividerColor('outline-variant', 15),
              )}
            >
              {queue.map((u) => {
                const statusCopy = STATUS_COPY[u.status]
                return (
                  <li
                    key={u.id}
                    data-mol-id={`upload-row-${u.id}`}
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'md' }),
                      cm.sp('px', 6),
                      cm.sp('py', 4),
                    )}
                  >
                    <NimbusFileTypeIcon kind={u.kind} size="sm" />
                    <div
                      className={cm.cn(
                        cm.flex({ direction: 'col', gap: 'xs' }),
                        cm.flexGrow(),
                        cm.minW(0),
                      )}
                    >
                      <div
                        className={cm.cn(
                          cm.flex({ align: 'baseline', justify: 'between', gap: 'sm' }),
                        )}
                      >
                        <span
                          className={cm.cn(
                            cm.textSize('sm'),
                            cm.fontWeight('semibold'),
                            cm.textTruncate,
                            cm.textColor('on-surface'),
                          )}
                        >
                          {u.name}
                        </span>
                        <span
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.textColor('on-surface-variant'),
                            cm.tabularNumbers,
                            cm.flexShrink(0),
                          )}
                        >
                          {formatSize(u.size)}
                        </span>
                      </div>
                      <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                        <div
                          className={cm.cn(
                            cm.h(1.5),
                            cm.flexGrow(),
                            cm.cornerRadius('full'),
                            cm.overflow('hidden'),
                            cm.bgColor('surface-container-high'),
                          )}
                        >
                          <div
                            className={cm.cn(
                              cm.h('full'),
                              cm.cornerRadius('full'),
                              cm.transition('all'),
                              STATUS_BAR[u.status],
                            )}
                            style={{ width: `${u.progress}%` }}
                            aria-hidden="true"
                          />
                        </div>
                        <span
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.sp('px', 2),
                            cm.sp('py', 1),
                            cm.roundedFull,
                            cm.fontWeight('semibold'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                            cm.flexShrink(0),
                            STATUS_BADGE[u.status],
                          )}
                        >
                          {t(statusCopy.key, {}, { defaultValue: statusCopy.defaultValue })}
                        </span>
                      </div>
                      <span
                        className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                      >
                        {u.detail}
                      </span>
                    </div>
                    {u.status === 'error' && (
                      <button
                        type="button"
                        onClick={() => retryEntry(u.id)}
                        data-mol-id={`upload-retry-${u.id}`}
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.sp('py', 2),
                          cm.textSize('xs'),
                          cm.fontWeight('semibold'),
                          cm.cornerRadius('lg'),
                          cm.bgColor('primary-container', 15),
                          cm.textColor('primary'),
                          cm.when({ on: 'hover' }).bgColor('primary-container', 25),
                          cm.transition('colors'),
                        )}
                      >
                        {t('upload.actions.retry', {}, { defaultValue: 'Retry' })}
                      </button>
                    )}
                    {u.status === 'done' && u.fileId && (
                      <button
                        type="button"
                        onClick={() => navigate(`/files/${u.fileId}`)}
                        data-mol-id={`upload-view-${u.id}`}
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.sp('py', 2),
                          cm.textSize('xs'),
                          cm.fontWeight('semibold'),
                          cm.cornerRadius('lg'),
                          cm.bgColor('primary-container', 15),
                          cm.textColor('primary'),
                          cm.when({ on: 'hover' }).bgColor('primary-container', 25),
                          cm.transition('colors'),
                        )}
                      >
                        {t('upload.actions.view', {}, { defaultValue: 'View' })}
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>
    </NimbusFilesLayout>
  )
}

export default Upload
