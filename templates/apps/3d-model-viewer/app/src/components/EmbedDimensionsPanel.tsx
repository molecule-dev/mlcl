import { useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface EmbedDimensionsPanelProps {
  width: number
  height: number
  setWidth: (n: number) => void
  setHeight: (n: number) => void
}

function EmbedDimensionsPanel({ width, height, setWidth, setHeight }: EmbedDimensionsPanelProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [activeSize, setActiveSize] = useState<'sm' | 'md' | 'lg' | 'custom'>('md')

  const presets = {
    sm: { width: 320, height: 240 },
    md: { width: 640, height: 480 },
    lg: { width: 1280, height: 720 },
  } as const

  function handlePreset(key: 'sm' | 'md' | 'lg' | 'custom') {
    setActiveSize(key)
    if (key !== 'custom') {
      setWidth(presets[key].width)
      setHeight(presets[key].height)
    }
  }

  const activeBtn = cm.cn(
    cm.sp('px', 4),
    cm.sp('py', 2),
    cm.textSize('sm'),
    cm.cornerRadius('lg'),
    cm.bgColor('primary-container', 20),
    cm.borderWidth(),
    cm.borderColor('primary', undefined, 50),
    cm.textColor('primary'),
    cm.transition('all'),
    cm.fontFamily('mono'),
  )
  const inactiveBtn = cm.cn(
    cm.sp('px', 4),
    cm.sp('py', 2),
    cm.textSize('sm'),
    cm.cornerRadius('lg'),
    cm.bgColor('surface-container-lowest'),
    cm.borderWidth(),
    cm.borderColor('outline-variant', undefined, 15),
    cm.textColor('on-surface-variant'),
    cm.when({ on: 'hover' }).textColor('on-surface'),
    cm.when({ on: 'hover' }).borderColor('primary', undefined, 50),
    cm.transition('all'),
    cm.fontFamily('mono'),
  )

  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.bgColor('surface-container-high'),
        cm.cornerRadius('xl'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 10),
        cm.position('relative'),
      )}
    >
      <div
        className={cm.cn(
          cm.w(1),
          cm.h('full'),
          cm.position('absolute'),
          cm.offset('top', 0),
          cm.offset('left', 0),
          cm.bgColor('primary-container'),
          cm.cornerRadius('xl', 'left'),
          cm.opacity(50),
        )}
      ></div>
      <h3
        className={cm.cn(
          cm.flex({ align: 'center', gap: 2 }),
          cm.textSize('base'),
          cm.fontWeight('medium'),
          cm.sp('mb', 4),
        )}
      >
        <span
          className={cm.cn(cm.textPrimary, cm.iconGlyphFont, cm.textSize({ px: 20 }))}
          data-icon="aspect_ratio"
        >
          aspect_ratio
        </span>
        {t('embedDimensionsPanel.title', {}, { defaultValue: 'Dimensions' })}
      </h3>
      <div className={cm.cn(cm.flex({ wrap: 'wrap', gap: 2 }), cm.sp('mb', 5))}>
        <button
          data-mol-id="embed-preset-sm"
          className={activeSize === 'sm' ? activeBtn : inactiveBtn}
          onClick={() => handlePreset('sm')}
        >
          {t('embedDimensionsPanel.presetSmall', {}, { defaultValue: 'Sm' })}
        </button>
        <button
          data-mol-id="embed-preset-md"
          className={activeSize === 'md' ? activeBtn : inactiveBtn}
          onClick={() => handlePreset('md')}
        >
          {t('embedDimensionsPanel.presetMedium', {}, { defaultValue: 'Md' })}
        </button>
        <button
          data-mol-id="embed-preset-lg"
          className={activeSize === 'lg' ? activeBtn : inactiveBtn}
          onClick={() => handlePreset('lg')}
        >
          {t('embedDimensionsPanel.presetLarge', {}, { defaultValue: 'Lg' })}
        </button>
        <button
          data-mol-id="embed-preset-custom"
          className={activeSize === 'custom' ? activeBtn : inactiveBtn}
          onClick={() => handlePreset('custom')}
        >
          {t('embedDimensionsPanel.presetCustom', {}, { defaultValue: 'Custom' })}
        </button>
      </div>
      <div className={cm.grid({ cols: 2, gap: 4 })}>
        <div>
          <label
            className={cm.cn(
              cm.sp('mb', 1),
              cm.display('block'),
              cm.textSize({ px: 11 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.textColor('on-surface-variant'),
              cm.fontFamily('mono'),
            )}
          >
            {t('embedDimensionsPanel.widthLabel', {}, { defaultValue: 'Width (px)' })}
          </label>
          <input
            data-mol-id="embed-width"
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('px', 3),
              cm.w('full'),
              cm.bgColor('surface-container-lowest'),
              cm.borderStyle('none'),
              cm.cornerRadius('lg'),
              cm.fontFamily('mono'),
              cm.textColor('on-surface'),
              cm.sp('py', 2.5),
              cm.when({ on: 'focus' }).ring(1),
              cm.when({ on: 'focus' }).ringColor('primary', 50),
              cm.when({ on: 'focus' }).shadow({
                inset: true,
                x: 0,
                y: 0,
                blur: 8,
                color: { rgb: [124, 58, 237], alpha: 0.2 },
              }),
            )}
            type="number"
            value={width}
            onChange={(e) => {
              setWidth(Number(e.target.value))
              setActiveSize('custom')
            }}
          />
        </div>
        <div>
          <label
            className={cm.cn(
              cm.sp('mb', 1),
              cm.display('block'),
              cm.textSize({ px: 11 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.textColor('on-surface-variant'),
              cm.fontFamily('mono'),
            )}
          >
            {t('embedDimensionsPanel.heightLabel', {}, { defaultValue: 'Height (px)' })}
          </label>
          <input
            data-mol-id="embed-height"
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('px', 3),
              cm.w('full'),
              cm.bgColor('surface-container-lowest'),
              cm.borderStyle('none'),
              cm.cornerRadius('lg'),
              cm.fontFamily('mono'),
              cm.textColor('on-surface'),
              cm.sp('py', 2.5),
              cm.when({ on: 'focus' }).ring(1),
              cm.when({ on: 'focus' }).ringColor('primary', 50),
              cm.when({ on: 'focus' }).shadow({
                inset: true,
                x: 0,
                y: 0,
                blur: 8,
                color: { rgb: [124, 58, 237], alpha: 0.2 },
              }),
            )}
            type="number"
            value={height}
            onChange={(e) => {
              setHeight(Number(e.target.value))
              setActiveSize('custom')
            }}
          />
        </div>
      </div>
    </div>
  )
}

export default EmbedDimensionsPanel
export { EmbedDimensionsPanel }
