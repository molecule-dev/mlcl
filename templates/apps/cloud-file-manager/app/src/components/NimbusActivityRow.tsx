import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import type { NimbusFileKind } from './NimbusFileTypeIcon.js'
import { NimbusFileTypeIcon } from './NimbusFileTypeIcon.js'

export type NimbusActivityKind = 'edit' | 'share' | 'comment' | 'upload' | 'restore' | 'delete'

const ACTIVITY_GLYPHS: Record<NimbusActivityKind, string> = {
  edit: 'edit',
  share: 'share',
  comment: 'mode_comment',
  upload: 'upload',
  restore: 'restore',
  delete: 'delete',
}

const ACTIVITY_TONES: Record<NimbusActivityKind, string> = {
  get edit() {
    return getClassMap().cn(
      getClassMap().textColor('primary'),
      getClassMap().bgColor('primary-container', 15),
    )
  },
  get share() {
    return getClassMap().cn(
      getClassMap().textColor('secondary'),
      getClassMap().bgColor('secondary-container', 20),
    )
  },
  get comment() {
    return getClassMap().cn(
      getClassMap().textColor('tertiary'),
      getClassMap().bgColor('tertiary-container', 10),
    )
  },
  get upload() {
    return getClassMap().cn(
      getClassMap().textColor('success'),
      getClassMap().bgColor('success-light'),
    )
  },
  get restore() {
    return getClassMap().cn(
      getClassMap().textColor('tertiary'),
      getClassMap().bgColor('tertiary-container', 10),
    )
  },
  get delete() {
    return getClassMap().cn(
      getClassMap().textColor('error'),
      getClassMap().bgColor('error-container'),
    )
  },
}

/**
 * Recent activity feed row — actor + action + file (icon + name) + timestamp.
 *
 * Translated from crm/ActivityFeed and personal-finance/ActivityRow — same
 * editorial timeline pattern, restyled for the cloud-file-manager domain.
 */
export interface NimbusActivityRowProps {
  id: string
  activity: NimbusActivityKind
  actorName: string
  actorInitials: string
  /** Localized verb phrase between actor and file — e.g. "edited", "shared". */
  actionLabel: string
  fileId: string
  fileName: string
  fileKind: NimbusFileKind
  /** Pre-formatted relative time — e.g. `2h ago`. */
  timestamp: string
}

export function NimbusActivityRow({
  id,
  activity,
  actorName,
  actorInitials,
  actionLabel,
  fileId,
  fileName,
  fileKind,
  timestamp,
}: NimbusActivityRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <li
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'md' }),
        cm.sp('p', 4),
        cm.cornerRadius('xl'),
        cm.bgColor('surface-container-lowest'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 15),
        cm.when({ on: 'hover' }).borderColor('primary-container'),
        cm.when({ on: 'hover' }).shadow('sm'),
        cm.transition('all'),
      )}
      data-mol-id={`activity-row-${id}`}
    >
      <div className={cm.cn(cm.position('relative'), cm.flexShrink(0))}>
        <span
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(10),
            cm.h(10),
            cm.roundedFull,
            cm.fontWeight('bold'),
            cm.textSize('xs'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('tertiary-container'),
            cm.textColor('on-primary'),
          )}
          aria-hidden="true"
        >
          {actorInitials}
        </span>
        <span
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(5),
            cm.h(5),
            cm.roundedFull,
            cm.position('absolute'),
            cm.offset('right', -1),
            cm.offset('bottom', -1),
            cm.ring(2),
            cm.ringColor('surface'),
            ACTIVITY_TONES[activity],
          )}
          aria-hidden="true"
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>
            {ACTIVITY_GLYPHS[activity]}
          </span>
        </span>
      </div>
      <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), cm.flexGrow(), cm.minW(0))}>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface'))}>
          <span className={cm.cn(cm.fontWeight('semibold'))}>{actorName}</span>{' '}
          <span className={cm.textColor('on-surface-variant')}>{actionLabel}</span>{' '}
          <Link
            to={`/files/${fileId}`}
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {fileName}
          </Link>
        </p>
        <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
          {t('nimbusActivityRow.timestamp', { time: timestamp }, { defaultValue: '{{time}}' })}
        </span>
      </div>
      <NimbusFileTypeIcon kind={fileKind} size="sm" />
    </li>
  )
}
