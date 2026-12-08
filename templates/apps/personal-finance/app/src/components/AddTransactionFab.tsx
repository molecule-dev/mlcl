import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type AddTransactionFabProps = {
  onClick?: () => void
}

function AddTransactionFab({ onClick }: AddTransactionFabProps = {}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const className = cm.cn(
    cm.flex({ align: 'center', justify: 'center' }),
    cm.w(14),
    cm.h(14),
    cm.roundedFull,
    cm.cursorPointer,
    cm.bgColor('primary'),
    cm.textColor('white'),
    cm.shadow('2xl'),
    cm.shadowColor('primary', 40),
    cm.when({ on: 'hover' }).scale(110),
    cm.transition('transform'),
    'group',
  )
  const label = (
    <span
      className={cm.cn(
        cm.sp('mr', 4),
        cm.sp('px', 3),
        cm.fontWeight('bold'),
        cm.position('absolute'),
        cm.offset('right', 'full'),
        cm.sp('py', 1.5),
        cm.bgColor('inverse-surface'),
        cm.textColor('inverse-on-surface'),
        cm.textSize({ px: 10 }),
        cm.textTransform('uppercase'),
        cm.letterSpacing('widest'),
        cm.cornerRadius('md'),
        cm.opacity(0),
        cm.when({ group: 'hover' }).opacity(100),
        cm.transition('opacity'),
        cm.whiteSpace('nowrap'),
        cm.pointerEvents('none'),
      )}
    >
      {t('addTransactionFab.tooltip', {}, { defaultValue: 'Quick Add' })}
    </span>
  )
  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', gap: 'md' }),
        cm.position('fixed'),
        cm.offset('bottom', 10),
        cm.offset('right', 10),
      )}
    >
      {onClick ? (
        <button type="button" className={className} onClick={onClick}>
          <span className={cm.cn('material-symbols-outlined')} data-weight="fill">
            add
          </span>
          {label}
        </button>
      ) : (
        <Link to="/transactions/new" className={className}>
          <span className={cm.cn('material-symbols-outlined')} data-weight="fill">
            add
          </span>
          {label}
        </Link>
      )}
    </div>
  )
}

export default AddTransactionFab
export { AddTransactionFab }
