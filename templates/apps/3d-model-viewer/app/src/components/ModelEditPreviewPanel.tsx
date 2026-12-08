import { useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export function ModelEditPreviewPanel() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [isPlaying, setIsPlaying] = useState(false)
  const [isRotating, setIsRotating] = useState(false)
  return (
    <div
      className={cm.cn(
        cm.w('full'),
        cm.flex({ direction: 'col' }),
        cm.when({ from: 'lg' }).w({ px: 360 }),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        'ambient-shadow ghost-border',
        cm.overflow('hidden'),
        cm.position('relative'),
      )}
    >
      <div
        className={cm.cn(
          cm.textPrimary,
          cm.sp('px', 2),
          cm.sp('py', 1),
          cm.fontWeight('bold'),
          cm.position('absolute'),
          cm.offset('top', 4),
          cm.offset('right', 4),
          cm.zIndex(10),
          cm.bgColor('primary', 10),
          cm.cornerRadius('md'),
          cm.textSize({ rem: 0.6875 }),
          cm.letterSpacing('wider'),
          'mono',
          cm.textTransform('uppercase'),
        )}
      >
        {t('modelEditPreviewPanel.fileType', {}, { defaultValue: '.GLB' })}
      </div>
      <div
        className={cm.cn(
          cm.h(64),
          cm.flex({ align: 'center', justify: 'center' }),
          cm.bgColor('on-background'),
          cm.position('relative'),
          'group',
        )}
      >
        <img
          alt={t('modelEditPreviewPanel.previewAlt', {}, { defaultValue: '3D Helmet Model' })}
          className={cm.cn(
            cm.w('full'),
            cm.h('full'),
            cm.objectFit('cover'),
            cm.opacity(80),
            cm.mixBlend('screen'),
          )}
          data-alt="high-tech motorcycle helmet 3d model render against dark studio background with rim lighting"
          src="https://picsum.photos/seed/ModelEditPreviewPanel-1/1200/800"
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.inset(0),
            cm.gradientDirection('t'),
            cm.gradientFrom('on-background', 80),
            cm.gradientTo('transparent'),
          )}
        ></div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 2 }),
            cm.position('absolute'),
            cm.offset('bottom', 4),
            cm.offset('left', 4),
          )}
        >
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.iconGlyphFont,
              cm.textColor('tertiary-fixed-dim'),
            )}
            data-icon="interests"
          >
            interests
          </span>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              'mono',
              cm.textColor('on-tertiary'),
              cm.letterSpacing('tight'),
              cm.tabularNumbers,
            )}
          >
            {t(
              'modelEditPreviewPanel.triangleCount',
              { count: '14.2k' },
              { defaultValue: '{{count}} tris' },
            )}
          </span>
        </div>
      </div>
      <div
        className={cm.cn(
          cm.sp('p', 4),
          cm.flex({ justify: 'center' }),
          cm.bgColor('surface-container-low'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 10),
        )}
      >
        <div
          className={cm.cn(
            cm.roundedFull,
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.flex({ gap: 4 }),
            'glass-panel ambient-shadow',
            cm.borderWidth(),
            cm.borderColor('surface', undefined, 20),
          )}
        >
          <button
            className={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
            onClick={() => setIsPlaying((p) => !p)}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
              data-icon={isPlaying ? 'pause' : 'play_arrow'}
            >
              {isPlaying ? 'pause' : 'play_arrow'}
            </span>
          </button>
          <button
            className={[
              isRotating ? cm.textColor('primary') : cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            ].join(' ')}
            onClick={() => setIsRotating((r) => !r)}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))} data-icon="360">
              360
            </span>
          </button>
        </div>
      </div>
    </div>
  )
}
export default ModelEditPreviewPanel
