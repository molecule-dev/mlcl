import { useState } from 'react'

import { getClassMap } from '@molecule/app-ui'

type Tool = '360' | 'pan' | 'zoom' | 'ar' | 'grid'

function ViewerToolbar() {
  const cm = getClassMap()
  const [activeTool, setActiveTool] = useState<Tool>('360')
  const [isFullscreen, setIsFullscreen] = useState(false)

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen()
      setIsFullscreen(true)
    } else {
      document.exitFullscreen()
      setIsFullscreen(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.position('absolute'),
        cm.offset('bottom', 4),
        cm.when({ from: 'md' }).offset('bottom', 8),
        cm.offset('left', '1/2'),
        cm.translateX('-1/2'),
        cm.zIndex(30),
        cm.maxW('[calc(100vw-1.5rem)]'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 2 }),
          cm.sp('px', 3),
          cm.sp('py', 2),
          cm.roundedFull,
          cm.overflow('auto', 'x'),
          cm.maxW('full'),
          cm.bgColor('surface-container-highest', 60),
          cm.backdropBlur('xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 15),
          cm.shadow({ x: 0, y: 8, blur: 32, color: { rgb: [0, 0, 0], alpha: 0.5 } }),
        )}
      >
        <button
          aria-pressed={activeTool === '360'}
          onClick={() => setActiveTool('360')}
          className={[
            cm.sp('p', 2.5),
            cm.cornerRadius('full'),
            cm.transition('all'),
            activeTool === '360'
              ? cm.cn(cm.textColor('primary'), cm.bgColor('primary', 10))
              : cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('white', 5),
                ),
          ].join(' ')}
        >
          <span className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}>360</span>
        </button>
        <button
          aria-pressed={activeTool === 'pan'}
          onClick={() => setActiveTool('pan')}
          className={[
            cm.sp('p', 2.5),
            cm.cornerRadius('full'),
            cm.transition('all'),
            activeTool === 'pan'
              ? cm.cn(cm.textColor('primary'), cm.bgColor('primary', 10))
              : cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('white', 5),
                ),
          ].join(' ')}
        >
          <span className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}>pan_tool</span>
        </button>
        <button
          aria-pressed={activeTool === 'zoom'}
          onClick={() => setActiveTool('zoom')}
          className={[
            cm.sp('p', 2.5),
            cm.cornerRadius('full'),
            cm.transition('all'),
            activeTool === 'zoom'
              ? cm.cn(cm.textColor('primary'), cm.bgColor('primary', 10))
              : cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('white', 5),
                ),
          ].join(' ')}
        >
          <span className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}>zoom_in</span>
        </button>
        <div
          className={cm.cn(
            cm.h(6),
            cm.sp('mx', 1),
            cm.w({ px: 1 }),
            cm.bgColor('outline-variant', 30),
          )}
        ></div>
        <button
          aria-pressed={activeTool === 'ar'}
          onClick={() => setActiveTool('ar')}
          className={[
            cm.sp('p', 2.5),
            cm.cornerRadius('full'),
            cm.transition('all'),
            activeTool === 'ar'
              ? cm.cn(cm.textColor('primary'), cm.bgColor('primary', 10))
              : cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('white', 5),
                ),
          ].join(' ')}
        >
          <span className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}>view_in_ar</span>
        </button>
        <button
          aria-pressed={activeTool === 'grid'}
          onClick={() => setActiveTool('grid')}
          className={[
            cm.sp('p', 2.5),
            cm.cornerRadius('full'),
            cm.transition('all'),
            activeTool === 'grid'
              ? cm.cn(cm.textColor('primary'), cm.bgColor('primary', 10))
              : cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('white', 5),
                ),
          ].join(' ')}
        >
          <span className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}>grid_on</span>
        </button>
        <div
          className={cm.cn(
            cm.h(6),
            cm.sp('mx', 1),
            cm.w({ px: 1 }),
            cm.bgColor('outline-variant', 30),
          )}
        ></div>
        <button
          onClick={toggleFullscreen}
          className={cm.cn(
            cm.roundedFull,
            cm.sp('p', 2.5),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('on-surface'),
            cm.when({ on: 'hover' }).bgColor('surface', 5),
            cm.transition('all'),
          )}
        >
          <span className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}>
            {isFullscreen ? 'fullscreen_exit' : 'fullscreen'}
          </span>
        </button>
      </div>
    </div>
  )
}

export default ViewerToolbar
export { ViewerToolbar }
