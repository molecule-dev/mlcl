import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AlbumCardGrid } from '../components/AlbumCardGrid.js'
import { type Album, ApiError, createAlbum, listAlbums } from '../lib/api.js'

export function Albums() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [albums, setAlbums] = useState<Album[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [showNew, setShowNew] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newDescription, setNewDescription] = useState('')
  const [newVisibility, setNewVisibility] = useState<'public' | 'unlisted' | 'private'>('public')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  const refresh = async () => {
    try {
      const data = await listAlbums({ owner: 'me' })
      setAlbums(data)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  useEffect(() => {
    refresh()
  }, [])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim()) return
    setCreating(true)
    setCreateError(null)
    try {
      const album = await createAlbum({
        title: newTitle.trim(),
        description: newDescription.trim() || undefined,
        visibility: newVisibility,
      })
      void track({
        name: 'album.created',
        properties: { album_id: album.id, visibility: album.visibility },
      })
      setShowNew(false)
      setNewTitle('')
      setNewDescription('')
      setNewVisibility('public')
      await refresh()
    } catch (err) {
      const detail =
        err instanceof ApiError
          ? `${err.status}: ${err.message}`
          : err instanceof Error
            ? err.message
            : String(err)
      setCreateError(detail)
    } finally {
      setCreating(false)
    }
  }

  const totalPhotos = (albums ?? []).reduce((sum, a) => sum + (a.photo_count ?? 0), 0)

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('7xl'),
        cm.mxAuto,
        cm.spaceBetween(10, 'vertical'),
      )}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'baseline', justify: 'between', wrap: 'wrap', gap: 'md' }),
        )}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('albums.eyebrow', {}, { defaultValue: 'Sequenced & curated' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.lineHeight({ ratio: 1.05 }),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.sp('mt', 1),
            )}
            style={{ fontFamily: 'Playfair Display, Georgia, serif' }}
          >
            {t('albums.heading', {}, { defaultValue: 'Albums' })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('base'),
              cm.textColor('on-surface-variant'),
              cm.maxW('xl'),
              cm.sp('mt', 2),
            )}
          >
            {t(
              'albums.subheading',
              {},
              {
                defaultValue:
                  'Photographer-curated runs of work — projects, expeditions, and themes.',
              },
            )}
          </p>
        </div>
        <div className={cm.cn(cm.flex({ gap: 'sm' }))}>
          <button
            type="button"
            onClick={() => setShowNew(true)}
            data-testid="albums-new-btn"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.cornerRadius('full'),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).bgColor('primary', 90),
              cm.transition('colors'),
              cm.shadow(),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              add
            </span>
            {t('albums.newAlbum', {}, { defaultValue: 'New album' })}
          </button>
          <Link
            to="/upload"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.cornerRadius('full'),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.textColor('on-surface'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              cm.transition('colors'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              cloud_upload
            </span>
            {t('common.upload', {}, { defaultValue: 'Upload' })}
          </Link>
        </div>
      </header>

      {/* Stacks below sm: the 10px tracking-widest stat labels clip inside
          3-across cards at 390px. */}
      <section
        className={cm.cn(
          cm.grid({ gap: 'md' }),
          cm.gridColumns(1),
          cm.when({ from: 'sm' }).gridColumns(3),
        )}
      >
        <Stat
          label={t('albums.statAlbums', {}, { defaultValue: 'Albums' })}
          value={(albums?.length ?? 0).toString()}
        />
        <Stat
          label={t('albums.statPhotos', {}, { defaultValue: 'Photographs' })}
          value={totalPhotos.toLocaleString()}
        />
        <Stat
          label={t('albums.statPublic', {}, { defaultValue: 'Public' })}
          value={(albums ?? []).filter((a) => a.visibility === 'public').length.toString()}
        />
      </section>

      {error && (
        <p
          className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}
          role="alert"
          data-testid="albums-error"
        >
          {error}
        </p>
      )}

      {albums === null ? (
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
            cm.italic,
            cm.sp('py', 12),
            cm.textAlign('center'),
          )}
          data-testid="albums-loading"
        >
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : (
        <AlbumCardGrid
          albums={albums}
          emptyMessage={t(
            'albums.empty',
            {},
            { defaultValue: 'No albums yet — start a new one to begin curating.' },
          )}
        />
      )}

      {showNew && (
        <div
          className={cm.cn(
            cm.position('fixed'),
            cm.inset(0),
            cm.zIndex(50),
            cm.bgColor('foreground', 50),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.sp('p', 4),
          )}
          role="dialog"
          aria-modal="true"
          aria-labelledby="albums-new-title"
          data-testid="albums-new-dialog"
        >
          <form
            onSubmit={submit}
            className={cm.cn(
              cm.sp('p', 6),
              cm.bgColor('surface'),
              cm.cornerRadius('2xl'),
              cm.shadow('2xl'),
              cm.w('full'),
              cm.maxW('lg'),
              cm.spaceBetween(4, 'vertical'),
            )}
          >
            <div>
              <h2
                id="albums-new-title"
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                )}
                style={{ fontFamily: 'Playfair Display, Georgia, serif' }}
              >
                {t('albums.newDialog.heading', {}, { defaultValue: 'Start a new album' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.sp('mt', 1),
                )}
              >
                {t(
                  'albums.newDialog.subheading',
                  {},
                  {
                    defaultValue:
                      'Give your album a title and visibility — you can add photos to it from any photo detail page.',
                  },
                )}
              </p>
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
                {t('form.title', {}, { defaultValue: 'Title' })}
              </span>
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                required
                data-testid="albums-new-title-input"
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.w('full'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.cornerRadius('md'),
                  cm.bgColor('surface-container-lowest'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.when({ on: 'focus' }).ring(1),
                  cm.when({ on: 'focus' }).ringColor('primary', 30),
                  cm.outline('none'),
                  cm.transition('colors'),
                )}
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
                {t('form.descriptionOptional', {}, { defaultValue: 'Description (optional)' })}
              </span>
              <textarea
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                rows={3}
                data-testid="albums-new-description-input"
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.w('full'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.cornerRadius('md'),
                  cm.bgColor('surface-container-lowest'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.when({ on: 'focus' }).ring(1),
                  cm.when({ on: 'focus' }).ringColor('primary', 30),
                  cm.outline('none'),
                  cm.transition('colors'),
                  cm.resize('none'),
                )}
              />
            </label>
            <div>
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
                {t('albums.newDialog.visibilityLabel', {}, { defaultValue: 'Visibility' })}
              </span>
              <div
                className={cm.cn(cm.flex({ gap: 'sm', wrap: 'wrap' }))}
                role="radiogroup"
                aria-label={t(
                  'albums.newDialog.visibilityLabel',
                  {},
                  { defaultValue: 'Visibility' },
                )}
              >
                {(['public', 'unlisted', 'private'] as const).map((v) => {
                  const isActive = newVisibility === v
                  return (
                    <button
                      key={v}
                      type="button"
                      role="radio"
                      aria-checked={isActive}
                      onClick={() => setNewVisibility(v)}
                      data-testid={`albums-new-visibility-${v}`}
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
                      {t(`albums.visibility.${v}`, {}, { defaultValue: v })}
                    </button>
                  )
                })}
              </div>
            </div>
            {createError && (
              <p
                className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}
                role="alert"
                data-testid="albums-new-error"
              >
                {createError}
              </p>
            )}
            <div className={cm.cn(cm.flex({ justify: 'end', gap: 'sm' }))}>
              <button
                type="button"
                onClick={() => {
                  setShowNew(false)
                  setCreateError(null)
                }}
                disabled={creating}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('full'),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('surface-container'),
                  cm.transition('colors'),
                )}
              >
                {t('common.cancel', {}, { defaultValue: 'Cancel' })}
              </button>
              <button
                type="submit"
                disabled={creating || !newTitle.trim()}
                data-testid="albums-new-submit"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.cornerRadius('full'),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).bgColor('primary', 90),
                  cm.transition('colors'),
                  cm.when({ on: 'disabled' }).opacity(50),
                  cm.when({ on: 'disabled' }).cursor('not-allowed'),
                )}
              >
                {creating
                  ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                  : t('albums.newDialog.submit', {}, { defaultValue: 'Create album' })}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.sp('p', 5),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('transform'),
        cm.accentCard({ tone: 'primary' }),
      )}
    >
      <p className={cm.accentCardLabel({ tone: 'primary' })}>{label}</p>
      <p
        className={cm.cn(
          cm.textSize('3xl'),
          cm.fontWeight('extrabold'),
          cm.letterSpacing('tight'),
          cm.tabularNumbers,
          cm.sp('mt', 1),
        )}
        style={{ fontFamily: 'Playfair Display, Georgia, serif' }}
      >
        {value}
      </p>
    </div>
  )
}
