import React from 'react'

import { getClassMap } from '@molecule/app-ui'

interface FloatingActionButtonProps {
  onClick?: () => void
}

function FloatingActionButton({ onClick }: FloatingActionButtonProps) {
  const cm = getClassMap()
  return (
    <button
      onClick={onClick}
      aria-label="Create new channel"
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'center' }),
        cm.w(14),
        cm.h(14),
        cm.roundedFull,
        cm.position('fixed'),
        cm.offset('bottom', 8),
        cm.offset('right', 8),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientTo('primary-container'),
        cm.textColor('on-primary'),
        cm.shadow('2xl'),
        cm.when({ on: 'hover' }).scale(110),
        cm.when({ on: 'active' }).scale(95),
        cm.transition('all'),
        cm.zIndex(50),
        // Below 768px the FAB hovers over the quick-action cards / "View All"
        // link it duplicates (create-channel is the top quick action there),
        // so it stays desktop-only.
        cm.display('hidden'),
        cm.when({ from: 'md' }).display('flex'),
      )}
    >
      <span
        className={cm.cn(cm.textSize('2xl'), 'material-symbols-outlined')}
        style={{ fontVariationSettings: "'FILL' 1" }}
      >
        add
      </span>
    </button>
  )
}

export default FloatingActionButton
export { FloatingActionButton }
