import { useRef, useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function EmbedPreviewPanel() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [isPlaying, setIsPlaying] = useState(false)
  const [isRotating, setIsRotating] = useState(false)
  const [zoomLevel, setZoomLevel] = useState(1)
  const containerRef = useRef<HTMLDivElement>(null)

  const handleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen()
    } else {
      document.exitFullscreen()
    }
  }

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.w('full'),
        cm.when({ from: 'lg' }).w('3/5'),
      )}
    >
      <div
        ref={containerRef}
        className={cm.cn(
          cm.flex({ direction: 'col' }),
          cm.flex1,
          cm.bgColor('surface-container-low'),
          cm.cornerRadius('xl'),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.shadow({ x: 0, y: 0, blur: 32, color: { rgb: [124, 58, 237], alpha: 0.05 } }),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 10),
          'group',
          cm.minH({ px: 400 }),
        )}
      >
        {/* Overlay HUD */}
        <div
          className={cm.cn(
            cm.flex({ gap: 2 }),
            cm.position('absolute'),
            cm.offset('top', 4),
            cm.offset('left', 4),
            cm.zIndex(10),
          )}
        >
          <div
            className={cm.cn(
              cm.sp('py', 1),
              cm.bgColor('surface', 40),
              cm.backdropBlur({ px: 20 }),
              cm.cornerRadius('default'),
              cm.sp('px', 2.5),
              cm.textColor('on-surface'),
              cm.fontFamily('mono'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 5),
            )}
          >
            {t('embedPreviewPanel.fps', { count: 60 }, { defaultValue: 'FPS: {{count}}' })}
          </div>
          <div
            className={cm.cn(
              cm.sp('py', 1),
              cm.bgColor('surface', 40),
              cm.backdropBlur({ px: 20 }),
              cm.cornerRadius('default'),
              cm.sp('px', 2.5),
              cm.textColor('on-surface'),
              cm.fontFamily('mono'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 5),
            )}
          >
            {t(
              'embedPreviewPanel.triangles',
              { count: '142k' },
              { defaultValue: 'Tris: {{count}}' },
            )}
          </div>
        </div>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', 4),
            cm.offset('right', 4),
            cm.zIndex(10),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 1 }),
              cm.sp('py', 1),
              cm.bgColor('surface', 40),
              cm.backdropBlur({ px: 20 }),
              cm.cornerRadius('default'),
              cm.sp('px', 2.5),
              cm.textColor('primary'),
              cm.fontFamily('mono'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.borderWidth(),
              cm.borderColor('primary', undefined, 20),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
              data-icon="visibility"
            >
              visibility
            </span>
            {t('embedPreviewPanel.livePreview', {}, { defaultValue: 'Live Preview' })}
          </div>
        </div>
        {/* 3D Placeholder Image */}
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.inset(0),
            cm.gradientDirection('br'),
            cm.gradientFrom('surface-container'),
            cm.gradientTo('surface-container-lowest'),
          )}
        >
          <img
            alt={t('embedPreviewPanel.modelAlt', {}, { defaultValue: '3D Abstract Model Preview' })}
            className={cm.cn(
              cm.w('full'),
              cm.h('full'),
              cm.objectFit('cover'),
              cm.opacity(80),
              cm.mixBlend('screen'),
            )}
            data-alt="Abstract 3D rendering of smooth organic metallic shapes on a dark dramatic background with purple and blue rim lighting"
            src="https://picsum.photos/seed/EmbedPreviewPanel-1/1200/800"
            style={{
              transform: `scale(${zoomLevel})`,
              transition: 'transform 0.3s ease',
              transformOrigin: 'center',
            }}
          />
        </div>
        {/* Mock Controls Bottom */}
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('bottom', 4),
            cm.offset('left', '1/2'),
            cm.translateX('-1/2'),
            cm.zIndex(10),
            cm.opacity(0),
            cm.when({ group: 'hover' }).opacity(100),
            cm.transition('opacity'),
            cm.duration(300),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 4 }),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.bgColor('surface', 60),
              cm.backdropBlur({ px: 20 }),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 10),
            )}
          >
            <button
              className={cm.cn(
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
              onClick={() => setIsPlaying((p) => !p)}
            >
              <span
                className="material-symbols-outlined"
                data-icon={isPlaying ? 'pause' : 'play_arrow'}
              >
                {isPlaying ? 'pause' : 'play_arrow'}
              </span>
            </button>
            <div className={cm.cn(cm.w('[1px]'), cm.h(4), cm.bgColor('surface', 20))}></div>
            <button
              className={[
                isRotating ? cm.textColor('primary') : cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              ].join(' ')}
              onClick={() => setIsRotating((r) => !r)}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))} data-icon="360">
                360
              </span>
            </button>
            <button
              className={cm.cn(
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
              onClick={() => setZoomLevel((z) => (z >= 2 ? 1 : z + 0.5))}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
                data-icon="zoom_in"
              >
                zoom_in
              </span>
            </button>
            <button
              className={cm.cn(
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
              onClick={handleFullscreen}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
                data-icon="fullscreen"
              >
                fullscreen
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default EmbedPreviewPanel
export { EmbedPreviewPanel }
