import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import type { NimbusFileKind } from './NimbusFileTypeIcon.js'
import { NimbusFileTypeIcon } from './NimbusFileTypeIcon.js'

/**
 * Bespoke file card for grid view — 4:3 thumbnail flush to the top, brand
 * tile for the file kind, name + metadata, and a hover-revealed action
 * cluster (checkbox + triple-dot menu) per DESIGN.md `### File Card`.
 *
 * Translated from online-store's CategoryProductCard editorial treatment +
 * personal-finance's hover-lift transitions — adapted for the cloud-file
 * domain.
 */
export interface NimbusFileGridCardProps {
  id: string
  kind: NimbusFileKind
  name: string
  /** Pre-formatted metadata line — e.g. `12.4 MB · Edited 2h ago` or `12 items`. */
  meta: string
  /** When supplied, renders an `<img>` thumbnail; otherwise the brand tile fills the area. */
  thumbnailUrl?: string
  /** When true, render a star glyph on the thumbnail. */
  starred?: boolean
  /** When true, render a small share badge on the thumbnail. */
  shared?: boolean
}

export function NimbusFileGridCard({
  id,
  kind,
  name,
  meta,
  thumbnailUrl,
  starred,
  shared,
}: NimbusFileGridCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <Link
      to={`/files/${id}`}
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        'group',
        cm.cornerRadius('xl'),
        cm.bgColor('surface-container-lowest'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 15),
        cm.overflow('hidden'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.when({ on: 'hover' }).shadow('lg'),
        cm.transition('all'),
        cm.position('relative'),
      )}
      data-mol-id={`file-card-${id}`}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.aspectRatio([4, 3]),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary-container', 20),
          cm.gradientTo('tertiary-container', 20),
          cm.position('relative'),
          cm.overflow('hidden'),
        )}
      >
        {thumbnailUrl ? (
          <img
            src={thumbnailUrl}
            alt=""
            className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
          />
        ) : (
          <NimbusFileTypeIcon kind={kind} size="lg" />
        )}
        {(starred || shared) && (
          <div
            className={cm.cn(
              cm.flex({ gap: 'xs' }),
              cm.sp('p', 2),
              cm.position('absolute'),
              cm.offset('top', 0),
              cm.offset('right', 0),
            )}
          >
            {starred && (
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.w(6),
                  cm.h(6),
                  cm.roundedFull,
                  cm.bgColor('surface', 90),
                  cm.backdropBlur('md'),
                  cm.textColor('warning'),
                )}
                aria-label={t('status.starred', {}, { defaultValue: 'Starred' })}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  star
                </span>
              </span>
            )}
            {shared && (
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.w(6),
                  cm.h(6),
                  cm.roundedFull,
                  cm.bgColor('surface', 90),
                  cm.backdropBlur('md'),
                  cm.textColor('secondary'),
                )}
                aria-label={t('status.shared', {}, { defaultValue: 'Shared' })}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  group
                </span>
              </span>
            )}
          </div>
        )}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
          }}
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(8),
            cm.h(8),
            cm.roundedFull,
            cm.position('absolute'),
            cm.offset('bottom', 2),
            cm.offset('right', 2),
            cm.bgColor('surface', 90),
            cm.backdropBlur('md'),
            cm.textColor('on-surface'),
            cm.opacity(0),
            cm.when({ group: 'hover' }).opacity(100),
            cm.transition('opacity'),
            cm.when({ on: 'hover' }).bgColor('surface'),
          )}
          aria-label={t(
            'nimbusFileGridCard.moreActions',
            { name },
            { defaultValue: 'More actions for {{name}}' },
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}>more_vert</span>
        </button>
      </div>
      <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), cm.sp('p', 3))}>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.textTruncate,
            cm.textColor('on-surface'),
          )}
        >
          {name}
        </p>
        <p
          className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'), cm.textTruncate)}
        >
          {meta}
        </p>
      </div>
    </Link>
  )
}
