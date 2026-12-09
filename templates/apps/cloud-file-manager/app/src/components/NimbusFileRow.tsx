import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import type { NimbusFileKind } from './NimbusFileTypeIcon.js'
import { NimbusFileTypeIcon } from './NimbusFileTypeIcon.js'

/**
 * Editorial table row for the list-view file browser.
 *
 * Translated from personal-finance's AccountRecentTransactions row pattern —
 * 4-column grid (name / modified / size / shared) with hover background and
 * uppercase-tracked metadata, but tuned for cloud-file-manager DESIGN.md
 * `### File Row (List View)` measurements.
 */
export interface NimbusFileRowProps {
  id: string
  kind: NimbusFileKind
  name: string
  modifiedLabel: string
  sizeLabel: string
  sharedWith?: string | null
  starred?: boolean
}

export function NimbusFileRow({
  id,
  kind,
  name,
  modifiedLabel,
  sizeLabel,
  sharedWith,
  starred,
}: NimbusFileRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <Link
      to={`/files/${id}`}
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'md' }),
        cm.sp('px', 4),
        cm.sp('py', 3),
        'group',
        cm.when({ on: 'hover' }).bgColor('surface-container-low'),
        cm.transition('colors'),
        cm.textColor('on-surface'),
      )}
      data-mol-id={`file-row-${id}`}
    >
      <NimbusFileTypeIcon kind={kind} size="sm" />
      <div className={cm.cn(cm.flex({ direction: 'col' }), cm.flexGrow(), cm.minW(0))}>
        <span
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('medium'),
            cm.textTruncate,
            cm.textColor('on-surface'),
          )}
        >
          {name}
        </span>
      </div>
      {starred && (
        <span
          className={cm.cn(
            cm.iconGlyphFont,
            cm.textSize('base'),
            cm.textColor('warning'),
            cm.flexShrink(0),
          )}
          style={{ fontVariationSettings: "'FILL' 1" }}
          aria-label={t('status.starred', {}, { defaultValue: 'Starred' })}
        >
          star
        </span>
      )}
      <span
        className={cm.cn(
          cm.textSize('xs'),
          cm.w(40),
          cm.flexShrink(0),
          cm.display('hidden'),
          cm.when({ from: 'md' }).display('inline'),
          cm.textColor('on-surface-variant'),
          cm.tabularNumbers,
        )}
      >
        {modifiedLabel}
      </span>
      <span
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('medium'),
          cm.w(24),
          cm.flexShrink(0),
          cm.display('hidden'),
          cm.when({ from: 'md' }).display('inline'),
          cm.textColor('on-surface'),
          cm.tabularNumbers,
          cm.textAlign('right'),
        )}
      >
        {sizeLabel}
      </span>
      <span
        className={cm.cn(
          cm.textSize('xs'),
          cm.w(20),
          cm.flexShrink(0),
          cm.display('hidden'),
          cm.when({ from: 'md' }).display('inline'),
          cm.textColor('on-surface-variant'),
          cm.textTruncate,
        )}
      >
        {sharedWith ?? '—'}
      </span>
    </Link>
  )
}
