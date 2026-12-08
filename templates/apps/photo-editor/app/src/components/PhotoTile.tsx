import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import type { SamplePhoto } from '../lib/sample-photos.js'

interface PhotoTileProps {
  photo: SamplePhoto
  /** Optional id of a photo currently focused. Adds a primary ring. */
  activeId?: string
  /** Override the default `/editor?photo=:id` link target. */
  href?: string
  /** Use button + onSelect for inline lightbox flows instead of a Link. */
  onSelect?: (photoId: string) => void
}

const COVER_GRADIENTS = [
  'linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)',
  'linear-gradient(135deg, #06b6d4 0%, #3b82f6 100%)',
  'linear-gradient(135deg, #0ea5e9 0%, #6366f1 100%)',
  'linear-gradient(135deg, #1e1e36 0%, #312e81 100%)',
  'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)',
  'linear-gradient(135deg, #1e293b 0%, #0c4a6e 100%)',
  'linear-gradient(135deg, #c2410c 0%, #7c2d12 100%)',
]

const ASPECT_CLASSES: Record<SamplePhoto['aspect'], string> = {
  get tall() {
    return getClassMap().cn(getClassMap().rowSpan(2), getClassMap().aspectRatio([3, 4]))
  },
  get wide() {
    return getClassMap().cn(getClassMap().columnSpan(2), getClassMap().aspectRatio([16, 10]))
  },
  get square() {
    return getClassMap().aspectRatio('square')
  },
}

function fmtBytes(bytes: number): string {
  const mb = bytes / 1_000_000
  if (mb >= 10) return `${mb.toFixed(0)}MB`
  if (mb >= 1) return `${mb.toFixed(1)}MB`
  return `${(bytes / 1_000).toFixed(0)}KB`
}

/**
 * Editorial masonry photo tile — variable-height card with gradient
 * placeholder, hover overlay revealing title + dimensions + size, and
 * an optional active ring. Uses a button when `onSelect` is provided
 * (lightbox flows) or a Link otherwise (Editor entry).
 *
 * Translated from photo-sharing's PhotoMasonry.tsx tile shape, recoloured
 * for Lustra's violet/magenta gradient palette and given monospace
 * dimension/size readouts that match DESIGN.md "Canvas Overlay Controls".
 */
export function PhotoTile({ photo, activeId, href, onSelect }: PhotoTileProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const gradient = COVER_GRADIENTS[photo.cover_index % COVER_GRADIENTS.length]
  const aspectClass = ASPECT_CLASSES[photo.aspect]
  const isActive = activeId === photo.id

  const tile = (
    <div
      className={cm.cn(
        cm.position('relative'),
        cm.w('full'),
        cm.h('full'),
        cm.overflow('hidden'),
        cm.cornerRadius('md'),
        'group',
        cm.transition('shadow'),
        cm.duration(300),
        isActive
          ? cm.cn(
              cm.ring(2),
              cm.ringColor({ var: '--photo-accent' }),
              cm.ringOffset(2),
              cm.ringOffsetColor({ var: '--photo-canvas-bg' }),
              cm.shadow('lg'),
            )
          : cm.when({ on: 'hover' }).shadow('lg'),
      )}
      style={{ background: gradient }}
    >
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.inset(0),
          cm.appStyle('photo-dot-grid-16'),
          cm.opacity(60),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.inset(0),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.justifyContent('center'),
          cm.pointerEvents('none'),
        )}
        aria-hidden="true"
      >
        <span
          className={cm.cn(
            cm.iconGlyphFont,
            cm.textSize({ px: 64 }),
            cm.textColor('white', 35),
            cm.when({ group: 'hover' }).scale(105),
            cm.transition('transform'),
            cm.duration(300),
          )}
        >
          image
        </span>
      </div>
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.inset(0, 'x'),
          cm.offset('bottom', 0),
          cm.h('2/3'),
          cm.gradientDirection('t'),
          cm.gradientFrom('black', 80),
          cm.gradientVia('black', 20),
          cm.gradientTo('transparent'),
          // Touch has no hover — keep the metadata visible below md.
          cm.opacity(100),
          cm.when({ from: 'md' }).opacity(0),
          cm.when({ from: 'md', group: 'hover' }).opacity(100),
          cm.transition('opacity'),
          cm.duration(300),
        )}
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.inset(0, 'x'),
          cm.offset('bottom', 0),
          cm.sp('p', 3),
          cm.opacity(100),
          cm.when({ from: 'md' }).opacity(0),
          cm.when({ from: 'md', group: 'hover' }).opacity(100),
          cm.transition('opacity'),
          cm.duration(300),
        )}
      >
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.textColor('white'),
            cm.lineClamp(1),
            cm.letterSpacing('tight'),
          )}
        >
          {photo.title}
        </p>
        <div
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.textSize({ px: 10 }),
            cm.textColor('white', 85),
            cm.fontFamily('mono'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.sp('mt', 0.5),
          )}
        >
          <span>
            {photo.dimensions.width}×{photo.dimensions.height}
          </span>
          <span aria-hidden="true">·</span>
          <span>{fmtBytes(photo.size_bytes)}</span>
        </div>
      </div>
      {photo.edited_at && (
        <span
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', 2),
            cm.offset('left', 2),
            cm.sp('px', 2),
            cm.sp('py', 0.5),
            cm.textSize({ px: 9 }),
            cm.fontFamily('mono'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('white'),
            cm.bgColor('foreground', 55),
            cm.backdropBlur(),
            cm.cornerRadius('default'),
          )}
        >
          {t('photoTile.edited', {}, { defaultValue: 'Edited' })}
        </span>
      )}
    </div>
  )

  return (
    <li className={cm.cn(aspectClass, cm.minH(0))}>
      {onSelect ? (
        <button
          type="button"
          onClick={() => onSelect(photo.id)}
          aria-label={t(
            'photoTile.openAria',
            { title: photo.title },
            { defaultValue: 'Open {{title}}' },
          )}
          className={cm.cn(cm.display('block'), cm.w('full'), cm.h('full'), cm.textAlign('left'))}
        >
          {tile}
        </button>
      ) : (
        <Link
          to={href ?? `/editor?photo=${photo.id}`}
          aria-label={t(
            'photoTile.openAria',
            { title: photo.title },
            { defaultValue: 'Open {{title}}' },
          )}
          className={cm.cn(cm.display('block'), cm.w('full'), cm.h('full'))}
        >
          {tile}
        </Link>
      )}
    </li>
  )
}

export default PhotoTile
