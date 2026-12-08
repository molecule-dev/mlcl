import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Article status pill — Published / Draft / Archived / Restricted /
 * Bookmarked. Each tone matches the semantic token defined in
 * app/DESIGN.md (published teal, draft slate, archived muted, restricted
 * red, bookmarked amber, recent violet).
 *
 * Translated from document-collaboration/DocumentVisibilityPill.tsx and
 * the generic editorial pill treatment used across crm /
 * helpdesk-ticketing — uppercase 10px font-black tracking-widest.
 */
export type CairnArticleStatus =
  'published' | 'draft' | 'archived' | 'restricted' | 'bookmarked' | 'recent'

const STATUS_CLASS: Record<CairnArticleStatus, string> = {
  get published() {
    return getClassMap().cn(
      getClassMap().bgColor('primary', 15),
      getClassMap().textColor('primary'),
    )
  },
  get draft() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container-high'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
  get archived() {
    return getClassMap().cn(
      getClassMap().bgColor('on-surface-variant', 15),
      getClassMap().textColor('on-surface-variant'),
    )
  },
  get restricted() {
    return getClassMap().cn(getClassMap().bgColor('error', 15), getClassMap().textColor('error'))
  },
  get bookmarked() {
    return getClassMap().cn(
      getClassMap().bgColor('secondary', 15),
      getClassMap().textColor('secondary'),
    )
  },
  get recent() {
    return getClassMap().cn(getClassMap().bgColor('info', 15), getClassMap().textColor('info'))
  },
}

const STATUS_ICON: Record<CairnArticleStatus, string> = {
  published: 'task_alt',
  draft: 'edit_note',
  archived: 'inventory_2',
  restricted: 'shield_person',
  bookmarked: 'bookmark',
  recent: 'auto_awesome',
}

const DEFAULT_LABEL: Record<CairnArticleStatus, string> = {
  published: 'Published',
  draft: 'Draft',
  archived: 'Archived',
  restricted: 'Restricted',
  bookmarked: 'Bookmarked',
  recent: 'Just updated',
}

export interface CairnArticleStatusPillProps {
  status: CairnArticleStatus
  size?: 'sm' | 'md'
  withIcon?: boolean
}

export function CairnArticleStatusPill({
  status,
  size = 'sm',
  withIcon = true,
}: CairnArticleStatusPillProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const label = t(`cairnArticleStatusPill.${status}`, {}, { defaultValue: DEFAULT_LABEL[status] })

  return (
    <span
      className={cm.cn(
        cm.fontWeight('extrabold'),
        size === 'md'
          ? cm.cn(cm.sp('px', 3), cm.sp('py', 1), cm.textSize('xs'), cm.gap(1.5))
          : cm.cn(cm.sp('px', 2.5), cm.sp('py', 0.5), cm.textSize({ px: 10 }), cm.gap(1)),
        cm.display('inline-flex'),
        cm.alignItems('center'),
        cm.cornerRadius('full'),
        cm.textTransform('uppercase'),
        cm.letterSpacing('widest'),
        cm.fontWeight('black'),
        STATUS_CLASS[status],
      )}
    >
      {withIcon ? (
        <span
          className={cm.cn('material-symbols-outlined')}
          aria-hidden="true"
          style={{ fontSize: size === 'md' ? '0.95rem' : '0.85rem' }}
        >
          {STATUS_ICON[status]}
        </span>
      ) : null}
      {label}
    </span>
  )
}
