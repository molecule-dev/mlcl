import type { ReactNode } from 'react'

import { getClassMap } from '@molecule/app-ui'

interface KbdBadgeProps {
  children: ReactNode
  /** Subtle key-cap depth (extra shadow line). Default true. */
  depth?: boolean
  className?: string
}

/**
 * Mini keyboard-shortcut badge. Pasted next to actions to advertise the
 * shortcut. Uses monospace + 1px bottom-shadow to evoke a key-cap feel.
 */
export function KbdBadge({ children, depth = true, className }: KbdBadgeProps) {
  const cm = getClassMap()
  return (
    <kbd
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'center' }),
        cm.sp('px', 2),
        cm.sp('py', 1),
        cm.textSize('xs'),
        cm.fontWeight('medium'),
        cm.display('inline-flex'),
        cm.fontFamily('mono'),
        cm.lineHeight('none'),
        cm.cornerRadius('md'),
        cm.borderWidth(),
        cm.borderColor('outline-variant'),
        cm.bgColor('surface-container'),
        cm.textColor('on-surface-variant'),
        cm.minW({ px: 20 }),
        className,
      )}
      style={depth ? { boxShadow: '0 1px 0 0 rgba(0, 0, 0, 0.08)' } : undefined}
    >
      {children}
    </kbd>
  )
}

export default KbdBadge
