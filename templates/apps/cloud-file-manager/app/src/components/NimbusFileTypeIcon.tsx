import { getClassMap } from '@molecule/app-ui'

/**
 * Material Symbols icon + brand-coloured tile for a file type. Mapping of
 * file kinds → glyphs/colours mirrors DESIGN.md `### File Type Icons`.
 *
 * Used by NimbusFileGridCard, NimbusFileRow, NimbusActivityRow and
 * search/file-detail surfaces. Consolidating the lookup here keeps every
 * surface consistent and avoids duplicating Tailwind colour literals.
 */
export type NimbusFileKind =
  | 'folder'
  | 'document'
  | 'spreadsheet'
  | 'presentation'
  | 'image'
  | 'video'
  | 'audio'
  | 'archive'
  | 'code'
  | 'generic'

interface KindStyle {
  glyph: string
  /** Foreground colour of the glyph + tint of the tile background. */
  color: string
  tile: string
}

const KIND_STYLES: Record<NimbusFileKind, KindStyle> = {
  folder: {
    glyph: 'folder',
    get color() {
      return getClassMap().textColor('primary')
    },
    get tile() {
      return getClassMap().bgColor('primary-container', 10)
    },
  },
  document: {
    glyph: 'description',
    get color() {
      return getClassMap().textColor('primary')
    },
    get tile() {
      return getClassMap().bgColor('primary-container', 10)
    },
  },
  spreadsheet: {
    glyph: 'table_chart',
    get color() {
      return getClassMap().textColor('success')
    },
    get tile() {
      return getClassMap().bgColor('success-light')
    },
  },
  presentation: {
    glyph: 'co_present',
    get color() {
      return getClassMap().textColor('warning')
    },
    get tile() {
      return getClassMap().bgColor('warning-light')
    },
  },
  image: {
    glyph: 'image',
    get color() {
      return getClassMap().textColor('tertiary')
    },
    get tile() {
      return getClassMap().bgColor('tertiary-container', 10)
    },
  },
  video: {
    glyph: 'movie',
    get color() {
      return getClassMap().textColor('error')
    },
    get tile() {
      return getClassMap().bgColor('error-light')
    },
  },
  audio: {
    glyph: 'graphic_eq',
    get color() {
      return getClassMap().textColor('error')
    },
    get tile() {
      return getClassMap().bgColor('error-light')
    },
  },
  archive: {
    glyph: 'folder_zip',
    get color() {
      return getClassMap().textColor('foreground-secondary')
    },
    get tile() {
      return getClassMap().bgColor('border')
    },
  },
  code: {
    glyph: 'code',
    get color() {
      return getClassMap().textColor('tertiary')
    },
    get tile() {
      return getClassMap().bgColor('tertiary-container', 10)
    },
  },
  generic: {
    glyph: 'insert_drive_file',
    get color() {
      return getClassMap().textColor('on-surface-variant')
    },
    get tile() {
      return getClassMap().bgColor('surface-container-high')
    },
  },
}

export interface NimbusFileTypeIconProps {
  kind: NimbusFileKind
  /** Render size — `sm` for list rows, `md` for grid cards, `lg` for detail headers. */
  size?: 'sm' | 'md' | 'lg'
  /** When true, shows just the glyph (no tile background). */
  bare?: boolean
}

export function NimbusFileTypeIcon({ kind, size = 'md', bare = false }: NimbusFileTypeIconProps) {
  const cm = getClassMap()
  const style = KIND_STYLES[kind] ?? KIND_STYLES.generic

  const tileSize =
    size === 'lg'
      ? cm.cn(cm.w(16), cm.h(16), cm.textSize('3xl'))
      : size === 'sm'
        ? cm.cn(cm.w(8), cm.h(8), cm.textSize('base'))
        : cm.cn(cm.w(10), cm.h(10), cm.textSize('xl'))

  if (bare) {
    return (
      <span
        className={cm.cn(
          'material-symbols-outlined',
          tileSize
            .split(' ')
            .filter((c) => c.startsWith('text-'))
            .join(' '),
          style.color,
        )}
        style={{ fontVariationSettings: "'FILL' 1" }}
        aria-hidden="true"
      >
        {style.glyph}
      </span>
    )
  }

  return (
    <span
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'center' }),
        cm.roundedFull,
        cm.cornerRadius('xl'),
        tileSize,
        style.tile,
        style.color,
      )}
      aria-hidden="true"
    >
      <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>
        {style.glyph}
      </span>
    </span>
  )
}
