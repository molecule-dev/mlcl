import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Sharing-visibility pill — Public / Restricted / Private / Draft.
 * Translated from the editorial pill treatment used across crm /
 * helpdesk-ticketing — uppercase 10px font-black tracking-widest.
 */
export type DocumentVisibility = 'draft' | 'private' | 'restricted' | 'public'

const VISIBILITY_CLASS: Record<DocumentVisibility, string> = {
  get draft() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container-high'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
  get private() {
    return getClassMap().cn(
      getClassMap().bgColor('on-surface-variant', 15),
      getClassMap().textColor('on-surface-variant'),
    )
  },
  get restricted() {
    return getClassMap().cn(
      getClassMap().bgColor('warning', 15),
      getClassMap().textColor('warning'),
    )
  },
  get public() {
    return getClassMap().cn(getClassMap().bgColor('info', 15), getClassMap().textColor('info'))
  },
}

const DEFAULT_LABEL: Record<DocumentVisibility, string> = {
  draft: 'Draft',
  private: 'Private',
  restricted: 'Restricted',
  public: 'Public',
}

const VISIBILITY_ICON: Record<DocumentVisibility, string> = {
  draft: 'edit_note',
  private: 'lock',
  restricted: 'shield_person',
  public: 'public',
}

export interface DocumentVisibilityPillProps {
  visibility: DocumentVisibility
  size?: 'sm' | 'md'
  withIcon?: boolean
}

export function DocumentVisibilityPill({
  visibility,
  size = 'sm',
  withIcon = true,
}: DocumentVisibilityPillProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const label = t(
    `documentVisibilityPill.${visibility}`,
    {},
    { defaultValue: DEFAULT_LABEL[visibility] },
  )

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
        VISIBILITY_CLASS[visibility],
      )}
    >
      {withIcon ? (
        <span
          className={cm.cn('material-symbols-outlined')}
          aria-hidden="true"
          style={{ fontSize: size === 'md' ? '0.95rem' : '0.85rem' }}
        >
          {VISIBILITY_ICON[visibility]}
        </span>
      ) : null}
      {label}
    </span>
  )
}
