import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type ProjectStatus =
  'draft' | 'in_progress' | 'in_review' | 'approved' | 'archived' | 'pending'

interface ProjectStatusPillProps {
  status: ProjectStatus
}

const TONE: Record<ProjectStatus, string> = {
  get draft() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container-high'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
  get in_progress() {
    return getClassMap().cn(
      getClassMap().bgColor('primary-fixed', 50),
      getClassMap().textColor('on-primary-fixed'),
    )
  },
  get in_review() {
    return getClassMap().cn(
      getClassMap().bgColor('tertiary-container', 15),
      getClassMap().textColor('tertiary'),
    )
  },
  get approved() {
    return getClassMap().cn(
      getClassMap().bgColor('success-light'),
      getClassMap().textColor('success'),
    )
  },
  get archived() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-variant'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
  get pending() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-light'),
      getClassMap().textColor('warning'),
    )
  },
}

const DEFAULTS: Record<ProjectStatus, string> = {
  draft: 'Draft',
  in_progress: 'In progress',
  in_review: 'In review',
  approved: 'Approved',
  archived: 'Archived',
  pending: 'Pending',
}

/**
 * Uppercase 10px bold pill — the canonical "status badge" treatment
 * lifted from polished-app catalog §1 (KPI cards). Color tokens
 * intentionally stay inside the indigo + tertiary palette so the pill
 * doesn't fight Rendition's brand.
 */
export function ProjectStatusPill({ status }: ProjectStatusPillProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <span
      className={cm.cn(
        cm.fontWeight('bold'),
        cm.display('inline-flex'),
        cm.alignItems('center'),
        cm.sp('px', 2),
        cm.sp('py', 1),
        cm.cornerRadius('default'),
        cm.textSize({ px: 10 }),
        cm.textTransform('uppercase'),
        cm.letterSpacing('widest'),
        TONE[status],
      )}
    >
      {t(`projectStatusPill.${status}`, {}, { defaultValue: DEFAULTS[status] })}
    </span>
  )
}
