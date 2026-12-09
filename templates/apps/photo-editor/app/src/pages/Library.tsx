import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { PhotoEditorLayout } from '../components/PhotoEditorLayout.js'
import { PhotoTile } from '../components/PhotoTile.js'
import {
  albumToSampleAlbum,
  type ApiAlbum,
  type ApiImage,
  imageToSamplePhoto,
} from '../lib/image-adapter.js'

const FILTERS = [
  { id: 'all', icon: 'grid_view', labelKey: 'library.filter.all', defaultLabel: 'All photos' },
  { id: 'edited', icon: 'edit', labelKey: 'library.filter.edited', defaultLabel: 'Edited' },
  { id: 'recent', icon: 'schedule', labelKey: 'library.filter.recent', defaultLabel: 'Recent' },
  { id: 'starred', icon: 'star', labelKey: 'library.filter.starred', defaultLabel: 'Starred' },
] as const

type FilterId = (typeof FILTERS)[number]['id']

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000

const ALBUM_GRADIENTS = [
  'linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)',
  'linear-gradient(135deg, #06b6d4 0%, #3b82f6 100%)',
  'linear-gradient(135deg, #0ea5e9 0%, #6366f1 100%)',
  'linear-gradient(135deg, #1e1e36 0%, #312e81 100%)',
  'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)',
  'linear-gradient(135deg, #1e293b 0%, #0c4a6e 100%)',
  'linear-gradient(135deg, #c2410c 0%, #7c2d12 100%)',
]

export function Library() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [filter, setFilter] = useState<FilterId>('all')
  const [images, setImages] = useState<ApiImage[]>([])
  const [albums, setAlbums] = useState<ApiAlbum[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [showNewImage, setShowNewImage] = useState(false)

  // Escape closes the new-image modal (keyboard equivalent of the
  // pointer-only backdrop click).
  useEffect(() => {
    if (!showNewImage) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowNewImage(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [showNewImage])
  const [newName, setNewName] = useState('')
  const [newUrl, setNewUrl] = useState('')
  const [newSubmitting, setNewSubmitting] = useState(false)
  const [newError, setNewError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.all([http.get<ApiImage[]>('/images'), http.get<ApiAlbum[]>('/albums')])
      .then(([imgRes, albRes]) => {
        if (cancelled) return
        setImages(Array.isArray(imgRes.data) ? imgRes.data : [])
        setAlbums(Array.isArray(albRes.data) ? albRes.data : [])
        setLoadError(null)
      })
      .catch((err: Error) => {
        if (cancelled) return
        setLoadError(err.message ?? 'Could not load library.')
      })
      .finally(() => {
        if (cancelled) return
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http])

  const samplePhotos = useMemo(() => images.map(imageToSamplePhoto), [images])
  const sampleAlbums = useMemo(
    () => albums.map((alb) => albumToSampleAlbum(alb, images)),
    [albums, images],
  )

  const filteredPhotos = useMemo(() => {
    return samplePhotos.filter((p) => {
      if (filter === 'edited') return Boolean(p.edited_at)
      if (filter === 'recent') {
        return Date.now() - new Date(p.uploaded_at).getTime() <= SEVEN_DAYS_MS
      }
      if (filter === 'starred') {
        return p.tags.includes('starred')
      }
      return true
    })
  }, [samplePhotos, filter])

  const totalSizeMb = useMemo(
    () => (samplePhotos.reduce((acc, p) => acc + p.size_bytes, 0) / 1_000_000).toFixed(0),
    [samplePhotos],
  )

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newUrl.trim() || !newName.trim()) return
    setNewSubmitting(true)
    setNewError(null)
    try {
      const res = await http.post<ApiImage>('/images', {
        name: newName.trim(),
        original_url: newUrl.trim(),
      })
      const created = res.data
      setImages((prev) => [created, ...prev])
      setShowNewImage(false)
      setNewName('')
      setNewUrl('')
      track({ name: 'photo.uploaded', properties: { image_id: created.id } })
      navigate(`/editor?photo=${created.id}`)
    } catch (err) {
      setNewError(err instanceof Error ? err.message : 'Could not create image.')
    } finally {
      setNewSubmitting(false)
    }
  }

  return (
    <PhotoEditorLayout
      title={t('nav.library', {}, { defaultValue: 'Library' })}
      breadcrumb={t('library.breadcrumb', {}, { defaultValue: '// library › all photos' })}
      toolbar={
        <button
          type="button"
          onClick={() => setShowNewImage(true)}
          data-mol-id="library-new-edit"
          className={cm.cn(
            cm.fontWeight('semibold'),
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.textSize('xs'),
            cm.cornerRadius('md'),
            cm.gradientDirection('r'),
            cm.gradientFrom({ var: '--photo-accent' }),
            cm.gradientTo({ var: '--photo-danger' }),
            cm.textColor('white'),
            cm.when({ on: 'hover' }).opacity(90),
            cm.transition('opacity'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.fontFamily('mono'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
            add_a_photo
          </span>
          <span>{t('library.newEdit', {}, { defaultValue: 'New edit' })}</span>
        </button>
      }
    >
      {/* Hero KPI strip — gradient band with library stats */}
      <section
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.borderWidth(),
          cm.borderColor({ var: '--photo-border' }),
          cm.sp('mb', 8),
        )}
        style={{
          background:
            'linear-gradient(135deg, var(--photo-surface-elevated) 0%, var(--color-secondary-container) 50%, var(--color-tertiary-container) 130%)',
        }}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -20),
            cm.offset('bottom', -20),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor({ var: '--photo-accent' }, 30),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('left', -10),
            cm.offset('top', -10),
            cm.w(48),
            cm.h(48),
            cm.cornerRadius('full'),
            cm.bgColor({ var: '--photo-danger' }, 20),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(12),
            cm.gap(6),
            cm.sp('p', 8),
            cm.when({ from: 'lg' }).sp('p', 10),
            cm.alignItems('center'),
          )}
        >
          <div className={cm.cn(cm.when({ from: 'md' }).columnSpan(7))}>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontFamily('mono'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 70),
              )}
            >
              {t('nav.yourLibrary', {}, { defaultValue: 'Your library' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tighter'),
                cm.lineHeight({ ratio: 1.02 }),
                cm.textColor('white'),
                cm.sp('mt', 2),
              )}
              data-mol-id="library-hero-headline"
              data-photo-count={samplePhotos.length}
            >
              {samplePhotos.length === 0
                ? t('library.hero.headlineEmpty', {}, { defaultValue: 'Open your darkroom' })
                : t(
                    'library.hero.headline',
                    { count: samplePhotos.length },
                    { defaultValue: '{{count}} frames in flight' },
                  )}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.textColor('white', 85),
                cm.sp('mt', 3),
                cm.maxW('md'),
              )}
            >
              {samplePhotos.length === 0
                ? t(
                    'library.hero.bodyEmpty',
                    { appName: APP_NAME },
                    {
                      defaultValue:
                        'Upload your first frame to start editing — drop in a public image URL and {{appName}} opens it in the editor.',
                    },
                  )
                : t(
                    'library.hero.body',
                    {},
                    {
                      defaultValue:
                        'Pick a frame to open in the Editor, or scroll to the bottom and start a new edit from scratch.',
                    },
                  )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.when({ from: 'md' }).columnSpan(5),
              cm.display('grid'),
              cm.gridColumns(3),
              cm.gap(3),
            )}
          >
            <Stat
              value={String(samplePhotos.length)}
              labelKey="library.hero.statPhotos"
              defaultLabel="Photos"
              accent="#a78bfa"
            />
            <Stat
              value={String(sampleAlbums.length)}
              labelKey="library.hero.statAlbums"
              defaultLabel="Albums"
              accent="#f472b6"
            />
            <Stat
              value={`${totalSizeMb}MB`}
              labelKey="library.hero.statSize"
              defaultLabel="Total size"
              accent="#22d3ee"
            />
          </div>
        </div>
      </section>

      {loadError && (
        <div
          className={cm.cn(
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.sp('p', 4),
            cm.sp('mb', 6),
            cm.textSize('sm'),
          )}
          style={{
            borderColor: 'var(--color-error-container)',
            backgroundColor: 'color-mix(in srgb, var(--mol-color-error) 15%, transparent)',
            color: 'var(--mol-color-error)',
          }}
          data-mol-id="library-load-error"
        >
          {loadError}
        </div>
      )}

      {/* Filter chip row */}
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
          cm.sp('mb', 5),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.flexWrap('wrap'))}>
          {FILTERS.map((f) => {
            const active = filter === f.id
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                data-mol-id={`library-filter-${f.id}`}
                data-active={active ? 'true' : 'false'}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.cornerRadius('full'),
                  cm.textSize({ px: 11 }),
                  cm.fontFamily('mono'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.borderWidth(),
                  cm.transition('colors'),
                  active
                    ? cm.cn(
                        cm.bgColor({ var: '--photo-accent' }, 20),
                        cm.textColor({ var: '--photo-panel-text-highlight' }),
                        cm.borderColor({ var: '--photo-accent' }, undefined, 60),
                      )
                    : cm.cn(
                        cm.bgColor('transparent'),
                        cm.textColor({ var: '--photo-text-muted' }),
                        cm.borderColor({ var: '--photo-border' }),
                        cm.when({ on: 'hover' }).textColor({ var: '--photo-text' }),
                        cm
                          .when({ on: 'hover' })
                          .borderColor({ var: '--photo-accent' }, undefined, 40),
                      ),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                  aria-hidden="true"
                >
                  {f.icon}
                </span>
                {t(f.labelKey, {}, { defaultValue: f.defaultLabel })}
              </button>
            )
          })}
        </div>
        <span
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize({ px: 11 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor({ var: '--photo-text-muted' }),
          )}
        >
          {t(
            'library.count',
            { count: filteredPhotos.length },
            { defaultValue: '{{count}} matching' },
          )}
        </span>
      </div>

      {loading ? (
        <div
          className={cm.cn(
            cm.sp('py', 16),
            cm.textCenter,
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor({ var: '--photo-border' }),
            cm.bgColor({ var: '--photo-panel-bg' }),
            cm.textSize('sm'),
            cm.textColor({ var: '--photo-text-muted' }),
            cm.italic,
          )}
          data-mol-id="library-loading"
        >
          {t('library.loading', {}, { defaultValue: 'Loading library…' })}
        </div>
      ) : filteredPhotos.length === 0 ? (
        <div
          className={cm.cn(
            cm.sp('py', 16),
            cm.textCenter,
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor({ var: '--photo-border' }),
            cm.bgColor({ var: '--photo-panel-bg' }),
          )}
          data-mol-id="library-empty"
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize({ px: 48 }),
              cm.textColor({ var: '--photo-text-muted' }),
            )}
            aria-hidden="true"
          >
            photo_library
          </span>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.italic,
              cm.textColor({ var: '--photo-text-muted' }),
              cm.sp('mt', 3),
            )}
          >
            {samplePhotos.length === 0
              ? t(
                  'library.emptyAll',
                  {},
                  { defaultValue: 'Your library is empty. Add your first frame to start editing.' },
                )
              : t('library.empty', {}, { defaultValue: 'No frames in this filter yet.' })}
          </p>
          {samplePhotos.length === 0 && (
            <button
              type="button"
              onClick={() => setShowNewImage(true)}
              data-mol-id="library-empty-cta"
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('mx', 'auto'),
                cm.sp('mt', 4),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('md'),
                cm.textSize('sm'),
                cm.gradientDirection('r'),
                cm.gradientFrom({ var: '--photo-accent' }),
                cm.gradientTo({ var: '--photo-danger' }),
                cm.textColor('white'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.fontFamily('mono'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden="true">
                add_a_photo
              </span>
              {t('library.empty.cta', {}, { defaultValue: 'Add your first frame' })}
            </button>
          )}
        </div>
      ) : (
        <ul
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(2),
            cm.when({ from: 'md' }).gridColumns(3),
            cm.when({ from: 'lg' }).gridColumns(4),
            cm.gap(3),
            cm.gridAutoTracks({ px: 180 }),
          )}
        >
          {filteredPhotos.map((photo) => (
            <PhotoTile key={photo.id} photo={photo} />
          ))}
        </ul>
      )}

      {/* Album rail */}
      <section className={cm.cn(cm.sp('mt', 12))}>
        <div className={cm.cn(cm.flex({ align: 'end', justify: 'between' }), cm.sp('mb', 5))}>
          <div>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontFamily('mono'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor({ var: '--photo-panel-text-accent' }),
              )}
            >
              {t('library.albums.eyebrow', {}, { defaultValue: '// curated stacks' })}
            </p>
            <h3
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor({ var: '--photo-text' }),
                cm.sp('mt', 1),
              )}
            >
              {t('library.albums.title', {}, { defaultValue: 'Albums you\u2019re building' })}
            </h3>
          </div>
        </div>
        {sampleAlbums.length === 0 ? (
          <div
            className={cm.cn(
              cm.sp('py', 8),
              cm.textCenter,
              cm.cornerRadius('2xl'),
              cm.borderWidth(),
              cm.borderColor({ var: '--photo-border' }),
              cm.bgColor({ var: '--photo-surface' }),
              cm.textSize('sm'),
              cm.italic,
              cm.textColor({ var: '--photo-text-muted' }),
            )}
            data-mol-id="library-albums-empty"
          >
            {t(
              'library.albums.empty',
              {},
              { defaultValue: 'No albums yet — group related frames once you have a few.' },
            )}
          </div>
        ) : (
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(4),
              cm.gap(4),
            )}
          >
            {sampleAlbums.map((album) => (
              <Link
                key={album.id}
                to={`/album/${album.id}`}
                data-mol-id={`library-album-${album.id}`}
                className={cm.cn(
                  'group',
                  cm.display('block'),
                  cm.bgColor({ var: '--photo-surface' }),
                  cm.borderWidth(),
                  cm.borderColor({ var: '--photo-border' }),
                  cm.cornerRadius('2xl'),
                  cm.overflow('hidden'),
                  cm.when({ on: 'hover' }).borderColor({ var: '--photo-accent' }, undefined, 50),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.when({ on: 'hover' }).shadow('lg'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.position('relative'),
                    cm.aspectRatio([16, 10]),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                  )}
                  style={{
                    background: ALBUM_GRADIENTS[album.cover_index % ALBUM_GRADIENTS.length],
                  }}
                >
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.inset(0),
                      cm.appStyle('photo-dot-grid-18'),
                      cm.opacity(50),
                    )}
                    aria-hidden="true"
                  />
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize({ px: 56 }),
                      cm.textColor('white', 85),
                      cm.when({ group: 'hover' }).scale(105),
                      cm.transition('transform'),
                    )}
                  >
                    photo_album
                  </span>
                  <span
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('top', 2),
                      cm.offset('right', 2),
                      cm.sp('px', 2),
                      cm.sp('py', 0.5),
                      cm.textSize({ px: 9 }),
                      cm.fontFamily('mono'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.cornerRadius('default'),
                      cm.bgColor('foreground', 55),
                      cm.backdropBlur(),
                      cm.textColor('white'),
                    )}
                  >
                    {album.photo_count}{' '}
                    {t('library.albums.framesUnit', {}, { defaultValue: 'frames' })}
                  </span>
                </div>
                <div className={cm.cn(cm.sp('p', 4))}>
                  <h4
                    className={cm.cn(
                      cm.textSize('base'),
                      cm.fontWeight('bold'),
                      cm.letterSpacing('tight'),
                      cm.textColor({ var: '--photo-text' }),
                      cm.lineClamp(1),
                      cm
                        .when({ group: 'hover' })
                        .textColor({ var: '--photo-panel-text-highlight' }),
                      cm.transition('colors'),
                    )}
                  >
                    {album.title}
                  </h4>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {showNewImage && (
        <div
          role="dialog"
          aria-modal="true"
          data-mol-id="library-new-modal"
          className={cm.cn(
            cm.position('fixed'),
            cm.inset(0),
            cm.zIndex(50),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.sp('p', 4),
          )}
        >
          <div
            aria-hidden="true"
            onClick={() => setShowNewImage(false)}
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.bgColor('foreground', 70),
              cm.backdropBlur('sm'),
            )}
          />
          <form
            onSubmit={handleCreate}
            className={cm.cn(
              cm.position('relative'),
              cm.w('full'),
              cm.maxW('md'),
              cm.cornerRadius('2xl'),
              cm.borderWidth(),
              cm.borderColor({ var: '--photo-border' }),
              cm.bgColor({ var: '--photo-surface' }),
              cm.sp('p', 6),
              cm.spaceBetween(4, 'vertical'),
            )}
            data-mol-id="library-new-form"
          >
            <div>
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontFamily('mono'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor({ var: '--photo-panel-text-accent' }),
                )}
              >
                {t('library.new.eyebrow', {}, { defaultValue: '// add a frame' })}
              </p>
              <h3
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                  cm.textColor({ var: '--photo-text' }),
                  cm.sp('mt', 1),
                )}
              >
                {t('library.new.title', {}, { defaultValue: 'Open a new image' })}
              </h3>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textColor({ var: '--photo-text-muted' }),
                  cm.sp('mt', 2),
                  cm.lineHeight('relaxed'),
                )}
              >
                {t(
                  'library.new.body',
                  { appName: APP_NAME },
                  {
                    defaultValue:
                      'Paste a public image URL — {{appName}} registers it in your library and opens it in the editor.',
                  },
                )}
              </p>
            </div>
            <div className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
              <label className={cm.cn(cm.display('block'))}>
                <span
                  className={cm.cn(
                    cm.display('block'),
                    cm.textSize({ px: 11 }),
                    cm.fontFamily('mono'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor({ var: '--photo-text-muted' }),
                    cm.sp('mb', 1),
                  )}
                >
                  {t('library.new.name', {}, { defaultValue: 'Frame name' })}
                </span>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  required
                  data-mol-id="library-new-name"
                  className={cm.cn(
                    cm.w('full'),
                    cm.bgColor({ var: '--photo-canvas-bg' }),
                    cm.borderWidth(),
                    cm.borderColor({ var: '--photo-border' }),
                    cm.cornerRadius('md'),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.textColor({ var: '--photo-text' }),
                    cm.when({ on: 'focus' }).borderColor({ var: '--photo-accent' }),
                    cm.when({ on: 'focus' }).outline('none'),
                  )}
                  placeholder={t(
                    'library.new.namePlaceholder',
                    {},
                    { defaultValue: 'Velvet Dusk over Reykjavík' },
                  )}
                />
              </label>
              <label className={cm.cn(cm.display('block'))}>
                <span
                  className={cm.cn(
                    cm.display('block'),
                    cm.textSize({ px: 11 }),
                    cm.fontFamily('mono'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor({ var: '--photo-text-muted' }),
                    cm.sp('mb', 1),
                  )}
                >
                  {t('library.new.url', {}, { defaultValue: 'Image URL' })}
                </span>
                <input
                  type="url"
                  value={newUrl}
                  onChange={(e) => setNewUrl(e.target.value)}
                  required
                  data-mol-id="library-new-url"
                  className={cm.cn(
                    cm.w('full'),
                    cm.bgColor({ var: '--photo-canvas-bg' }),
                    cm.borderWidth(),
                    cm.borderColor({ var: '--photo-border' }),
                    cm.cornerRadius('md'),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.textColor({ var: '--photo-text' }),
                    cm.when({ on: 'focus' }).borderColor({ var: '--photo-accent' }),
                    cm.when({ on: 'focus' }).outline('none'),
                  )}
                  placeholder={t(
                    'library.new.urlPlaceholder',
                    {},
                    { defaultValue: 'https://images.unsplash.com/photo-...' },
                  )}
                />
              </label>
            </div>
            {newError && (
              <p
                className={cm.cn(cm.textSize('xs'), cm.textColor({ var: '--mol-color-error' }))}
                data-mol-id="library-new-error"
              >
                {newError}
              </p>
            )}
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('end'),
                cm.gap(2),
                cm.sp('pt', 2),
              )}
            >
              <button
                type="button"
                onClick={() => setShowNewImage(false)}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('md'),
                  cm.textSize('xs'),
                  cm.fontFamily('mono'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor({ var: '--photo-text-muted' }),
                  cm.when({ on: 'hover' }).textColor({ var: '--photo-text' }),
                  cm.transition('colors'),
                )}
              >
                {t('common.cancel', {}, { defaultValue: 'Cancel' })}
              </button>
              <button
                type="submit"
                disabled={newSubmitting || !newName.trim() || !newUrl.trim()}
                data-mol-id="library-new-submit"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('md'),
                  cm.textSize('xs'),
                  cm.fontFamily('mono'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.fontWeight('bold'),
                  cm.textColor('white'),
                  cm.gradientDirection('r'),
                  cm.gradientFrom({ var: '--photo-accent' }),
                  cm.gradientTo({ var: '--photo-danger' }),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                  cm.when({ on: 'disabled' }).opacity(60),
                )}
              >
                {newSubmitting
                  ? t('library.new.submitting', {}, { defaultValue: 'Opening…' })
                  : t('library.new.submit', {}, { defaultValue: 'Open in editor' })}
              </button>
            </div>
          </form>
        </div>
      )}
    </PhotoEditorLayout>
  )
}

interface StatProps {
  value: string
  labelKey: string
  defaultLabel: string
  accent: string
}

function Stat({ value, labelKey, defaultLabel, accent }: StatProps) {
  const { t } = useTranslation()
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.cornerRadius('xl'),
        cm.bgColor('surface', 5),
        cm.backdropBlur(),
        cm.borderWidth(),
        cm.borderColor('surface', undefined, 10),
        cm.sp('p', 3),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('transform'),
      )}
    >
      <p
        className={cm.cn(
          cm.textSize('2xl'),
          cm.fontWeight('extrabold'),
          cm.tabularNumbers,
          cm.letterSpacing('tight'),
        )}
        style={{ color: accent }}
      >
        {value}
      </p>
      <p
        className={cm.cn(
          cm.textSize({ px: 10 }),
          cm.fontFamily('mono'),
          cm.fontWeight('bold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('white', 70),
          cm.sp('mt', 1),
        )}
      >
        {t(labelKey, {}, { defaultValue: defaultLabel })}
      </p>
    </div>
  )
}

export default Library
