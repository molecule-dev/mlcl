import { useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
function HeroViewport() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [activeTool, setActiveTool] = useState<'rotate' | 'pan' | 'zoom' | 'layers'>('rotate')
  const [activePin, setActivePin] = useState<number | null>(null)
  return (
    <div
      className={cm.cn(
        cm.w('full'),
        cm.when({ from: 'lg' }).w('7/12'),
        cm.position('relative'),
        cm.aspectRatio([4, 3]),
        cm.cornerRadius('2xl'),
        cm.overflow('hidden'),
        'shadow-ambient group',
      )}
    >
      {/* Viewport Background */}
      <div className={cm.cn(cm.position('absolute'), cm.inset(0), cm.bgColor('on-background'))}>
        <img
          alt={t('heroViewport.modelViewerAlt', {}, { defaultValue: '3D Model Viewer' })}
          className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'), cm.opacity(80))}
          data-alt="High quality 3D rendering of a modern geometric object with soft cinematic lighting against a dark deep blue background"
          src="https://picsum.photos/seed/HeroViewport-1/1200/800"
        />
      </div>
      {/* HUD Corner */}
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', 4),
          cm.offset('left', 4),
          cm.fontFamily('mono'),
          cm.textSize({ px: 10 }),
          cm.textColor('on-surface-variant', 70),
          cm.letterSpacing('widest'),
          cm.lineHeight('relaxed'),
        )}
      >
        {t('heroViewport.cameraMode', { mode: 'PERSPECTIVE' }, { defaultValue: 'CAM: {{mode}}' })}
        <br />
        {t('heroViewport.fieldOfView', { degrees: '45°' }, { defaultValue: 'FOV: {{degrees}}' })}
        <br />
        {t(
          'heroViewport.resolution',
          { resolution: '4K UHD' },
          { defaultValue: 'RES: {{resolution}}' },
        )}
      </div>
      {/* Annotation Pins */}
      <button
        type="button"
        aria-pressed={activePin === 1}
        aria-label={t(
          'heroViewport.pinLabel',
          { number: 1 },
          { defaultValue: 'Annotation pin {{number}}' },
        )}
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.position('absolute'),
          cm.offset('top', { percent: 30 }),
          cm.offset('left', { percent: 45 }),
          cm.sp('p', 1.5),
          cm.sp('m', -1.5),
        )}
        onClick={() => setActivePin(activePin === 1 ? null : 1)}
      >
        <div
          className={[
            cm.w(6),
            cm.h(6),
            activePin === 1 ? cm.cn(cm.bgColor('primary'), cm.scale(110)) : cm.bgColor('tertiary'),
            cm.cornerRadius('full'),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.textColor('on-tertiary'),
            cm.textSize('xs'),
            cm.shadow('lg'),
            cm.zIndex(10),
            cm.cursor('pointer'),
            cm.when({ on: 'hover' }).scale(110),
            cm.transition('transform'),
          ].join(' ')}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>add</span>
        </div>
        <div
          className={cm.cn(
            cm.w(10),
            cm.h(10),
            cm.roundedFull,
            cm.position('absolute'),
            cm.borderWidth(2),
            cm.borderColor('tertiary', undefined, 40),
            cm.animation('ping'),
          )}
        ></div>
      </button>
      <button
        type="button"
        aria-pressed={activePin === 2}
        aria-label={t(
          'heroViewport.pinLabel',
          { number: 2 },
          { defaultValue: 'Annotation pin {{number}}' },
        )}
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.position('absolute'),
          cm.offset('top', { percent: 60 }),
          cm.offset('right', { percent: 30 }),
          cm.sp('p', 1.5),
          cm.sp('m', -1.5),
        )}
        onClick={() => setActivePin(activePin === 2 ? null : 2)}
      >
        <div
          className={[
            cm.w(6),
            cm.h(6),
            activePin === 2 ? cm.cn(cm.bgColor('primary'), cm.scale(110)) : cm.bgColor('tertiary'),
            cm.cornerRadius('full'),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.textColor('on-tertiary'),
            cm.textSize('xs'),
            cm.shadow('lg'),
            cm.zIndex(10),
            cm.cursor('pointer'),
            cm.when({ on: 'hover' }).scale(110),
            cm.transition('transform'),
          ].join(' ')}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>add</span>
        </div>
      </button>
      {/* Floating Inspector Panel */}
      <div
        className={cm.cn(
          cm.sp('p', 4),
          cm.w(64),
          cm.position('absolute'),
          cm.offset('bottom', 6),
          cm.offset('right', 6),
          'glass-panel ghost-border',
          cm.cornerRadius('xl'),
          'shadow-ambient',
          cm.translateY(2),
          cm.when({ group: 'hover' }).translateY(0),
          cm.opacity(0),
          cm.when({ group: 'hover' }).opacity(100),
          cm.transition('all'),
          cm.duration(300),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 3))}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface'),
            )}
          >
            {t('heroViewport.materialProps', {}, { defaultValue: 'Material Props' })}
          </span>
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize({ px: 16 }),
              cm.textColor('on-surface-variant'),
            )}
          >
            tune
          </span>
        </div>
        <div className={cm.stack(3)}>
          <div className={cm.flex({ align: 'center', justify: 'between' })}>
            <span
              className={cm.cn(
                cm.fontWeight('medium'),
                cm.textSize({ px: 11 }),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('heroViewport.roughness', {}, { defaultValue: 'Roughness' })}
            </span>
            <span
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontFamily('mono'),
                cm.textColor('primary'),
              )}
            >
              0.15
            </span>
          </div>
          <div
            className={cm.cn(
              cm.w('full'),
              cm.h(1),
              cm.roundedFull,
              cm.bgColor('surface-container-highest'),
              cm.overflow('hidden'),
            )}
          >
            <div
              className={cm.cn(
                cm.h('full'),
                cm.roundedFull,
                cm.w({ percent: 15 }),
                cm.bgColor('primary'),
              )}
            ></div>
          </div>
          <div className={cm.flex({ align: 'center', justify: 'between' })}>
            <span
              className={cm.cn(
                cm.fontWeight('medium'),
                cm.textSize({ px: 11 }),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('heroViewport.metalness', {}, { defaultValue: 'Metalness' })}
            </span>
            <span
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontFamily('mono'),
                cm.textColor('primary'),
              )}
            >
              0.85
            </span>
          </div>
          <div
            className={cm.cn(
              cm.w('full'),
              cm.h(1),
              cm.roundedFull,
              cm.bgColor('surface-container-highest'),
              cm.overflow('hidden'),
            )}
          >
            <div
              className={cm.cn(
                cm.h('full'),
                cm.roundedFull,
                cm.w({ percent: 85 }),
                cm.bgColor('primary'),
              )}
            ></div>
          </div>
        </div>
      </div>
      {/* Viewport Controller */}
      <div
        className={cm.cn(
          cm.roundedFull,
          cm.sp('px', 6),
          cm.sp('py', 3),
          cm.flex({ gap: 6 }),
          cm.position('absolute'),
          cm.offset('bottom', 6),
          cm.offset('left', '1/2'),
          cm.translateX('-1/2'),
          'glass-panel ghost-border shadow-ambient',
        )}
      >
        <button
          type="button"
          aria-label={t('heroViewport.rotateTool', {}, { defaultValue: 'Rotate view' })}
          aria-pressed={activeTool === 'rotate'}
          className={
            activeTool === 'rotate'
              ? cm.cn(
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).textColor('primary-container'),
                  cm.transition('colors'),
                  cm.sp('p', 1.5),
                  cm.cornerRadius('md'),
                )
              : cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                  cm.sp('p', 1.5),
                  cm.cornerRadius('md'),
                )
          }
          onClick={() => setActiveTool('rotate')}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>360</span>
        </button>
        <button
          type="button"
          aria-label={t('heroViewport.panTool', {}, { defaultValue: 'Pan view' })}
          aria-pressed={activeTool === 'pan'}
          className={
            activeTool === 'pan'
              ? cm.cn(
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).textColor('primary-container'),
                  cm.transition('colors'),
                  cm.sp('p', 1.5),
                  cm.cornerRadius('md'),
                )
              : cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                  cm.sp('p', 1.5),
                  cm.cornerRadius('md'),
                )
          }
          onClick={() => setActiveTool('pan')}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>pan_tool</span>
        </button>
        <button
          type="button"
          aria-label={t('heroViewport.zoomTool', {}, { defaultValue: 'Zoom view' })}
          aria-pressed={activeTool === 'zoom'}
          className={
            activeTool === 'zoom'
              ? cm.cn(
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).textColor('primary-container'),
                  cm.transition('colors'),
                  cm.sp('p', 1.5),
                  cm.cornerRadius('md'),
                )
              : cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                  cm.sp('p', 1.5),
                  cm.cornerRadius('md'),
                )
          }
          onClick={() => setActiveTool('zoom')}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>zoom_in</span>
        </button>
        <button
          type="button"
          aria-label={t('heroViewport.layersTool', {}, { defaultValue: 'Toggle layers' })}
          aria-pressed={activeTool === 'layers'}
          className={
            activeTool === 'layers'
              ? cm.cn(
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).textColor('primary-container'),
                  cm.transition('colors'),
                  cm.sp('p', 1.5),
                  cm.cornerRadius('md'),
                )
              : cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                  cm.sp('p', 1.5),
                  cm.cornerRadius('md'),
                )
          }
          onClick={() => setActiveTool('layers')}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>layers</span>
        </button>
      </div>
    </div>
  )
}

export default HeroViewport
export { HeroViewport }
