import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import type { ViewMode } from '../pages/ModelEdit.js'

interface RenderSettingsProps {
  viewMode: ViewMode
  setViewMode: (v: ViewMode) => void
  polycount: number
  setPolycount: (v: number) => void
  cameraPos: { x: string; y: string; z: string }
  setCameraPos: (v: { x: string; y: string; z: string }) => void
}

const VIEW_MODES: Array<{ mode: ViewMode; icon: string; iconKey: string }> = [
  { mode: 'Solid', icon: 'square', iconKey: 'cube' },
  { mode: 'Wireframe', icon: 'grid_4x4', iconKey: 'grid_4x4' },
  { mode: 'Textured', icon: 'texture', iconKey: 'texture' },
  { mode: 'Matcap', icon: 'tonality', iconKey: 'tonality' },
]

function ModelEditRenderSettingsCard({
  viewMode,
  setViewMode,
  polycount,
  setPolycount,
  cameraPos,
  setCameraPos,
}: RenderSettingsProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.shadow({ x: 0, y: 12, blur: 40, color: { rgb: [15, 15, 35], alpha: 0.06 } }),
        'ghost-border',
        cm.when({ from: 'lg' }).sp('p', 8),
      )}
    >
      <h2
        className={cm.cn(
          cm.fontWeight('bold'),
          cm.sp('mb', 6),
          cm.textSize({ rem: 1.375 }),
          cm.textColor('on-surface'),
        )}
      >
        {t('modelEditRenderSettings.title', {}, { defaultValue: 'Render Settings' })}
      </h2>
      <div className={cm.cn(cm.grid({ cols: 1, gap: 8 }), cm.when({ from: 'lg' }).gridColumns(3))}>
        <div className={cm.columnSpan(1)}>
          <label
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.sp('mb', 3),
              cm.display('block'),
              cm.textSize({ rem: 0.6875 }),
              cm.letterSpacing({ em: 0.05 }),
              cm.textTransform('uppercase'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'modelEditRenderSettings.defaultViewMode',
              {},
              { defaultValue: 'Default View Mode' },
            )}
          </label>
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 2 }),
              cm.sp('p', 2),
              cm.bgColor('surface-container'),
              cm.cornerRadius('xl'),
            )}
          >
            {VIEW_MODES.map(({ mode, icon, iconKey }) => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={
                  viewMode === mode
                    ? cm.cn(
                        cm.flex({ align: 'center', justify: 'between' }),
                        cm.sp('px', 4),
                        cm.sp('py', 2),
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.textPrimary,
                        cm.bgColor('surface-container-highest'),
                        cm.cornerRadius('lg'),
                        cm.shadow('sm'),
                      )
                    : cm.cn(
                        cm.flex({ align: 'center', justify: 'between' }),
                        cm.sp('px', 4),
                        cm.sp('py', 2),
                        cm.textSize('sm'),
                        cm.fontWeight('medium'),
                        cm.cornerRadius('lg'),
                        cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                        cm.transition('colors'),
                      )
                }
              >
                {mode}
                <span
                  className={[
                    cm.iconGlyphFont,
                    cm.textSize({ px: 20 }),
                    viewMode === mode ? cm.textColor('primary') : cm.textColor('outline'),
                  ].join(' ')}
                  data-icon={iconKey}
                >
                  {icon}
                </span>
              </button>
            ))}
          </div>
        </div>
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 8 }),
            cm.columnSpan(1),
            cm.when({ from: 'lg' }).columnSpan(2),
          )}
        >
          <div>
            <div
              className={cm.cn(cm.flex({ justify: 'between', align: 'center' }), cm.sp('mb', 2))}
            >
              <label
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.display('block'),
                  cm.textSize({ rem: 0.6875 }),
                  cm.letterSpacing({ em: 0.05 }),
                  cm.textTransform('uppercase'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'modelEditRenderSettings.polycountTarget',
                  {},
                  { defaultValue: 'Polycount Target' },
                )}
              </label>
              <div className={cm.flex({ align: 'center', gap: 2 })}>
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textColor('error'),
                    cm.textSize({ px: 16 }),
                  )}
                  data-icon="warning"
                >
                  warning
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    'mono',
                    cm.textColor('error'),
                    cm.tabularNumbers,
                  )}
                >
                  {polycount.toLocaleString()}
                </span>
              </div>
            </div>
            <input
              className={cm.cn(
                cm.cursorPointer,
                cm.h(2),
                cm.w('full'),
                cm.bgColor('surface-container-high'),
                cm.cornerRadius('lg'),
                cm.appearance,
                cm.accentColor('primary'),
              )}
              max={100000}
              min={1000}
              type="range"
              value={polycount}
              onChange={(e) => setPolycount(Number(e.target.value))}
            />
            <div
              className={cm.cn(
                cm.flex({ justify: 'between' }),
                cm.sp('mt', 2),
                cm.textSize('xs'),
                cm.textColor('outline'),
                'mono',
              )}
            >
              <span>{t('modelEditRenderSettings.polycountMin', {}, { defaultValue: '1k' })}</span>
              <span>
                {t(
                  'modelEditRenderSettings.polycountWarningLimit',
                  {},
                  { defaultValue: '50k (Warning limit)' },
                )}
              </span>
              <span>{t('modelEditRenderSettings.polycountMax', {}, { defaultValue: '100k' })}</span>
            </div>
          </div>
          <div>
            <label
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.sp('mb', 3),
                cm.display('block'),
                cm.textSize({ rem: 0.6875 }),
                cm.letterSpacing({ em: 0.05 }),
                cm.textTransform('uppercase'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'modelEditRenderSettings.cameraOriginPosition',
                {},
                { defaultValue: 'Camera Origin Position' },
              )}
            </label>
            <div className={cm.grid({ cols: 3, gap: 4 })}>
              <div className={cm.position('relative')}>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.position('absolute'),
                    cm.offset('left', 3),
                    cm.offset('top', '1/2'),
                    cm.translateY('-1/2'),
                    cm.textColor('outline'),
                  )}
                >
                  {t(
                    'modelEditRenderSettings.axisLabel',
                    { axis: 'X' },
                    { defaultValue: '{{axis}}' },
                  )}
                </span>
                <input
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.sp('py', 2),
                    cm.sp('pl', 8),
                    cm.sp('pr', 4),
                    cm.textRight,
                    cm.w('full'),
                    cm.bgColor('surface-container-low'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 20),
                    cm.cornerRadius('xl'),
                    'mono',
                    cm.tabularNumbers,
                    cm.when({ on: 'focus' }).outline('none'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary'),
                    cm.when({ on: 'focus' }).borderColor('transparent'),
                  )}
                  type="text"
                  value={cameraPos.x}
                  onChange={(e) => setCameraPos({ ...cameraPos, x: e.target.value })}
                />
              </div>
              <div className={cm.position('relative')}>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.position('absolute'),
                    cm.offset('left', 3),
                    cm.offset('top', '1/2'),
                    cm.translateY('-1/2'),
                    cm.textColor('outline'),
                  )}
                >
                  {t(
                    'modelEditRenderSettings.axisLabel',
                    { axis: 'Y' },
                    { defaultValue: '{{axis}}' },
                  )}
                </span>
                <input
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.sp('py', 2),
                    cm.sp('pl', 8),
                    cm.sp('pr', 4),
                    cm.textRight,
                    cm.w('full'),
                    cm.bgColor('surface-container-low'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 20),
                    cm.cornerRadius('xl'),
                    'mono',
                    cm.tabularNumbers,
                    cm.when({ on: 'focus' }).outline('none'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary'),
                    cm.when({ on: 'focus' }).borderColor('transparent'),
                  )}
                  type="text"
                  value={cameraPos.y}
                  onChange={(e) => setCameraPos({ ...cameraPos, y: e.target.value })}
                />
              </div>
              <div className={cm.position('relative')}>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.position('absolute'),
                    cm.offset('left', 3),
                    cm.offset('top', '1/2'),
                    cm.translateY('-1/2'),
                    cm.textColor('outline'),
                  )}
                >
                  {t(
                    'modelEditRenderSettings.axisLabel',
                    { axis: 'Z' },
                    { defaultValue: '{{axis}}' },
                  )}
                </span>
                <input
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.sp('py', 2),
                    cm.sp('pl', 8),
                    cm.sp('pr', 4),
                    cm.textRight,
                    cm.w('full'),
                    cm.bgColor('surface-container-low'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 20),
                    cm.cornerRadius('xl'),
                    'mono',
                    cm.tabularNumbers,
                    cm.when({ on: 'focus' }).outline('none'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary'),
                    cm.when({ on: 'focus' }).borderColor('transparent'),
                  )}
                  type="text"
                  value={cameraPos.z}
                  onChange={(e) => setCameraPos({ ...cameraPos, z: e.target.value })}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ModelEditRenderSettingsCard
export { ModelEditRenderSettingsCard }
