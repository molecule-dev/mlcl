import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Tiny pill badge denoting a document's lifecycle state. Three variants —
 * draft (slate), published (emerald), ai-assisted (Plume purple) — driven
 * by `status`. Always renders the 10px-uppercase-extrabold treatment from
 * the visual richness checklist.
 *
 * Translated from personal-finance/crm status-pill recipe.
 */
export type DocumentStatus = 'draft' | 'published' | 'ai-assisted' | 'archived'

export interface DocumentStatusPillProps {
  status: DocumentStatus
  /** Optional Material Symbols icon glyph rendered before the label. */
  icon?: string
}

const STATUS_TO_KEY: Record<
  DocumentStatus,
  { key: string; defaultValue: string; classes: string; icon: string }
> = {
  draft: {
    key: 'documentStatusPill.draft',
    defaultValue: 'Draft',
    get classes() {
      return getClassMap().cn(
        getClassMap().bgColor('surface-container'),
        getClassMap().textColor('on-surface-variant'),
      )
    },
    icon: 'edit_note',
  },
  published: {
    key: 'documentStatusPill.published',
    defaultValue: 'Published',
    get classes() {
      return getClassMap().cn(
        getClassMap().bgColor('success-container'),
        getClassMap().textColor('on-success-container'),
      )
    },
    icon: 'check_circle',
  },
  'ai-assisted': {
    key: 'documentStatusPill.aiAssisted',
    defaultValue: 'AI Assisted',
    get classes() {
      return getClassMap().cn(
        getClassMap().bgColor('primary-container'),
        getClassMap().textColor('on-primary-container'),
      )
    },
    icon: 'auto_awesome',
  },
  archived: {
    key: 'documentStatusPill.archived',
    defaultValue: 'Archived',
    get classes() {
      return getClassMap().cn(
        getClassMap().bgColor('surface-container-high'),
        getClassMap().textColor('on-surface-variant'),
      )
    },
    icon: 'inventory_2',
  },
}

export function DocumentStatusPill({ status, icon }: DocumentStatusPillProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const meta = STATUS_TO_KEY[status]
  return (
    <span
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'xs' }),
        cm.sp('px', 3),
        cm.sp('py', 1),
        cm.roundedFull,
        cm.fontWeight('bold'),
        cm.textSize({ px: 10 }),
        cm.textTransform('uppercase'),
        cm.letterSpacing('widest'),
        meta.classes,
      )}
    >
      <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))} aria-hidden="true">
        {icon ?? meta.icon}
      </span>
      {t(meta.key, {}, { defaultValue: meta.defaultValue })}
    </span>
  )
}

export default DocumentStatusPill
