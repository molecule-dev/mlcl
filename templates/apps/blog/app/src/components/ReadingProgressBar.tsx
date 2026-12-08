import { useEffect, useState } from 'react'

import { getClassMap } from '@molecule/app-ui'

export default function ReadingProgressBar() {
  const cm = getClassMap()
  const [progress, setProgress] = useState(0)
  useEffect(() => {
    const update = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight
      setProgress(
        scrollable > 0 ? Math.min(100, Math.max(0, (window.scrollY / scrollable) * 100)) : 0,
      )
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])
  return (
    <div
      className={cm.cn(
        cm.w('full'),
        cm.h({ px: 3 }),
        cm.position('fixed'),
        cm.offset('top', 0),
        cm.offset('left', 0),
        cm.bgColor('surface-container'),
        cm.zIndex(60),
      )}
    >
      <div
        className={cm.cn(cm.h('full'), cm.bgColor('primary-container'), 'progress-bar-shadow')}
        style={{ width: `${progress}%` }}
      ></div>
    </div>
  )
}
export { ReadingProgressBar }
