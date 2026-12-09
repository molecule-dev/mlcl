import React, { memo, useState } from 'react'

import { getClassMap } from '@molecule/app-ui'

export interface ReactionButtonProps {
  emoji: string
  count: number
  onClick?: () => void
}

function ReactionButtonImpl({ emoji, count, onClick }: ReactionButtonProps) {
  const cm = getClassMap()
  const [hasReacted, setHasReacted] = useState(false)
  const [displayCount, setDisplayCount] = useState(count)

  const handleClick = () => {
    const next = !hasReacted
    setHasReacted(next)
    setDisplayCount((c) => (next ? c + 1 : c - 1))
    onClick?.()
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className={cm.cn(
        cm.flex({ align: 'center', gap: 3 }),
        cm.sp('px', 3),
        'group/reaction',
        cm.cornerRadius('lg'),
        cm.borderWidth(),
        cm.borderColor('transparent'),
        cm.bgColor('surface-container-low'),
        cm.sp('py', 1.5),
        cm.transition('colors'),
        cm.when({ on: 'hover' }).borderColor('primary-container', undefined, 20),
        cm.when({ on: 'hover' }).bgColor('primary-container', 10),
      )}
    >
      <span>{emoji}</span>
      <span
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('bold'),
          cm.textColor('on-surface-variant'),
          cm.when({ group: 'hover', name: 'reaction' }).textColor('primary'),
        )}
      >
        {displayCount}
      </span>
    </button>
  )
}

const ReactionButton = memo(ReactionButtonImpl)
export default ReactionButton
