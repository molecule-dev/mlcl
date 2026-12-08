import { useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
// Switch: shared accessible toggle — role="switch", aria-checked, 40x40 touch
// hit-area, size/color variants (replaces the hand-rolled track+thumb pair).
import { Switch } from '@molecule/app-ui-react'

function InspectorPanel({ modelName, modelId }: { modelName?: string; modelId?: string } = {}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [activeTab, setActiveTab] = useState<'inspector' | 'hierarchy' | 'materials'>('inspector')
  const [transformOpen, setTransformOpen] = useState(true)
  const [materialOpen, setMaterialOpen] = useState(false)
  const [renderingOpen, setRenderingOpen] = useState(true)
  const [castShadows, setCastShadows] = useState(true)
  const [receiveShadows, setReceiveShadows] = useState(true)
  return (
    <aside
      className={cm.cn(
        // Desktop pro tool — hidden below md so a 320px panel never covers a
        // phone-width viewport.
        cm.display('hidden'),
        cm.when({ from: 'md' }).display('flex'),
        cm.flexDirection('col'),
        cm.position('fixed'),
        cm.offset('right', 0),
        cm.offset('top', { px: 48 }),
        cm.h('[calc(100vh-48px)]'),
        cm.w(80),
        cm.bgColor('surface-container-high', 90),
        cm.backdropBlur('2xl'),
        cm.borderWidth(undefined, 'left'),
        cm.borderColor('outline-variant', undefined, 15),
        cm.zIndex(40),
        cm.shadow({ x: -8, y: 0, blur: 32, color: { rgb: [0, 0, 0], alpha: 0.3 } }),
      )}
    >
      {/* Context Tabs */}
      <div
        className={cm.cn(
          cm.flex({}),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 15),
          cm.overflow('auto', 'x'),
          'no-scrollbar',
        )}
      >
        <button
          role="tab"
          aria-selected={activeTab === 'inspector'}
          onClick={() => setActiveTab('inspector')}
          className={[
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.textSize('xs'),
            cm.fontFamily('label'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.whiteSpace('nowrap'),
            cm.transition('colors'),
            activeTab === 'inspector'
              ? cm.cn(
                  cm.textColor('primary'),
                  cm.borderWidth(2, 'bottom'),
                  cm.borderColor('primary'),
                  cm.bgColor('primary', 5),
                )
              : cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('white', 5),
                ),
          ].join(' ')}
        >
          {t('inspectorPanel.tabInspector', {}, { defaultValue: 'Inspector' })}
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'hierarchy'}
          onClick={() => setActiveTab('hierarchy')}
          className={[
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.textSize('xs'),
            cm.fontFamily('label'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.whiteSpace('nowrap'),
            cm.transition('colors'),
            activeTab === 'hierarchy'
              ? cm.cn(
                  cm.textColor('primary'),
                  cm.borderWidth(2, 'bottom'),
                  cm.borderColor('primary'),
                  cm.bgColor('primary', 5),
                )
              : cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('white', 5),
                ),
          ].join(' ')}
        >
          {t('inspectorPanel.tabHierarchy', {}, { defaultValue: 'Hierarchy' })}
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'materials'}
          onClick={() => setActiveTab('materials')}
          className={[
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.textSize('xs'),
            cm.fontFamily('label'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.whiteSpace('nowrap'),
            cm.transition('colors'),
            activeTab === 'materials'
              ? cm.cn(
                  cm.textColor('primary'),
                  cm.borderWidth(2, 'bottom'),
                  cm.borderColor('primary'),
                  cm.bgColor('primary', 5),
                )
              : cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('white', 5),
                ),
          ].join(' ')}
        >
          {t('inspectorPanel.tabMaterials', {}, { defaultValue: 'Materials' })}
        </button>
      </div>
      {/* Header Info */}
      <div
        className={cm.cn(
          cm.sp('p', 5),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 15),
          cm.bgColor('surface-container-highest', 30),
        )}
      >
        <div className={cm.cn(cm.flex({ justify: 'between', align: 'start' }), cm.sp('mb', 1))}>
          <h2
            className={cm.cn(
              cm.textSize('base'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface'),
            )}
          >
            {modelName ?? 'Dragon-Head_Mesh'}
          </h2>
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textColor('on-surface-variant'),
              cm.textSize({ px: 18 }),
            )}
          >
            info
          </span>
        </div>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.textColor('on-surface-variant'),
            cm.fontFamily('label'),
          )}
        >
          {t(
            'inspectorPanel.objectId',
            { id: modelId ?? '#8A4B-992C' },
            { defaultValue: 'ID: {{id}}' },
          )}
        </p>
      </div>
      {/* Scrollable Properties */}
      <div
        className={cm.cn(
          cm.flex1,
          cm.sp('p', 4),
          cm.overflow('auto', 'y'),
          cm.spaceBetween(4, 'vertical'),
          'custom-scrollbar',
        )}
      >
        {/* Transform Section */}
        <div
          className={cm.cn(
            cm.cornerRadius('lg'),
            cm.bgColor('surface-container', 50),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 10),
            cm.overflow('hidden'),
          )}
        >
          <button
            type="button"
            aria-expanded={transformOpen}
            onClick={() => setTransformOpen((o) => !o)}
            className={cm.cn(
              cm.sp('px', 4),
              cm.flex({ justify: 'between', align: 'center' }),
              cm.w('full'),
              cm.cursorPointer,
              cm.sp('py', 2.5),
              cm.bgColor('surface-container'),
              cm.when({ on: 'hover' }).bgColor('surface-bright', 30),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant', undefined, 10),
            )}
          >
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('on-surface'),
              )}
            >
              {t('inspectorPanel.transformSection', {}, { defaultValue: 'Transform' })}
            </span>
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize({ px: 16 }),
                cm.textColor('on-surface-variant'),
              )}
            >
              {transformOpen ? 'expand_less' : 'expand_more'}
            </span>
          </button>
          <div
            className={
              transformOpen
                ? cm.cn(cm.sp('p', 3), cm.spaceBetween(2, 'vertical'))
                : cm.display('hidden')
            }
          >
            {/* Position */}
            <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), 'group')}>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                  cm.w('1/3'),
                )}
              >
                {t('inspectorPanel.position', {}, { defaultValue: 'Position' })}
              </span>
              <div className={cm.cn(cm.flex({ gap: 1 }), cm.w('2/3'))}>
                <div
                  className={cm.cn(
                    cm.flex1,
                    cm.flex({ align: 'center', gap: 1 }),
                    cm.sp('px', 2),
                    cm.sp('py', 1),
                    cm.bgColor('surface-container-lowest'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 20),
                    cm.cornerRadius('default'),
                    cm.when({ group: 'focus-within' }).borderColor('primary', undefined, 50),
                    cm.transition('colors'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textSize({ px: 9 }),
                      cm.textColor('error'),
                      cm.fontFamily('label'),
                    )}
                  >
                    X
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontFamily('label'),
                      cm.tabularNumbers,
                      cm.textColor('on-surface'),
                    )}
                  >
                    0.00
                  </span>
                </div>
                <div
                  className={cm.cn(
                    cm.flex1,
                    cm.flex({ align: 'center', gap: 1 }),
                    cm.sp('px', 2),
                    cm.sp('py', 1),
                    cm.bgColor('surface-container-lowest'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 20),
                    cm.cornerRadius('default'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textSize({ px: 9 }),
                      cm.textColor('primary'),
                      cm.fontFamily('label'),
                    )}
                  >
                    Y
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontFamily('label'),
                      cm.tabularNumbers,
                      cm.textColor('on-surface'),
                    )}
                  >
                    12.4
                  </span>
                </div>
                <div
                  className={cm.cn(
                    cm.flex1,
                    cm.flex({ align: 'center', gap: 1 }),
                    cm.sp('px', 2),
                    cm.sp('py', 1),
                    cm.bgColor('surface-container-lowest'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 20),
                    cm.cornerRadius('default'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textSize({ px: 9 }),
                      cm.textColor('tertiary'),
                      cm.fontFamily('label'),
                    )}
                  >
                    Z
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontFamily('label'),
                      cm.tabularNumbers,
                      cm.textColor('on-surface'),
                    )}
                  >
                    -4.2
                  </span>
                </div>
              </div>
            </div>
            {/* Rotation */}
            <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), 'group')}>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                  cm.w('1/3'),
                )}
              >
                {t('inspectorPanel.rotation', {}, { defaultValue: 'Rotation' })}
              </span>
              <div className={cm.cn(cm.flex({ gap: 1 }), cm.w('2/3'))}>
                <div
                  className={cm.cn(
                    cm.flex1,
                    cm.flex({ align: 'center', gap: 1 }),
                    cm.sp('px', 2),
                    cm.sp('py', 1),
                    cm.bgColor('surface-container-lowest'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 20),
                    cm.cornerRadius('default'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textCenter,
                      cm.fontFamily('label'),
                      cm.tabularNumbers,
                      cm.textColor('on-surface'),
                      cm.w('full'),
                    )}
                  >
                    90.0
                  </span>
                </div>
                <div
                  className={cm.cn(
                    cm.flex1,
                    cm.flex({ align: 'center', gap: 1 }),
                    cm.sp('px', 2),
                    cm.sp('py', 1),
                    cm.bgColor('surface-container-lowest'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 20),
                    cm.cornerRadius('default'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textCenter,
                      cm.fontFamily('label'),
                      cm.tabularNumbers,
                      cm.textColor('on-surface'),
                      cm.w('full'),
                    )}
                  >
                    0.0
                  </span>
                </div>
                <div
                  className={cm.cn(
                    cm.flex1,
                    cm.flex({ align: 'center', gap: 1 }),
                    cm.sp('px', 2),
                    cm.sp('py', 1),
                    cm.bgColor('surface-container-lowest'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 20),
                    cm.cornerRadius('default'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textCenter,
                      cm.fontFamily('label'),
                      cm.tabularNumbers,
                      cm.textColor('on-surface'),
                      cm.w('full'),
                    )}
                  >
                    0.0
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
        {/* Material Section */}
        <div
          className={cm.cn(
            cm.cornerRadius('lg'),
            cm.bgColor('surface-container', 50),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 10),
            cm.overflow('hidden'),
          )}
        >
          <button
            type="button"
            aria-expanded={materialOpen}
            onClick={() => setMaterialOpen((o) => !o)}
            className={cm.cn(
              cm.sp('px', 4),
              cm.flex({ justify: 'between', align: 'center' }),
              cm.w('full'),
              cm.cursorPointer,
              cm.sp('py', 2.5),
              cm.bgColor('surface-container'),
              cm.when({ on: 'hover' }).bgColor('surface-bright', 30),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant', undefined, 10),
            )}
          >
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('on-surface'),
              )}
            >
              {t('inspectorPanel.materialSection', {}, { defaultValue: 'Material' })}
            </span>
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize({ px: 16 }),
                cm.textColor('on-surface-variant'),
              )}
            >
              {materialOpen ? 'expand_less' : 'expand_more'}
            </span>
          </button>
          <div
            className={
              materialOpen
                ? cm.cn(cm.sp('p', 3), cm.spaceBetween(3, 'vertical'))
                : cm.display('hidden')
            }
          >
            {/* Intentionally hidden to show collapsed state, but code structured for it */}
          </div>
        </div>
        {/* Rendering Section */}
        <div
          className={cm.cn(
            cm.cornerRadius('lg'),
            cm.bgColor('surface-container', 50),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 10),
            cm.overflow('hidden'),
          )}
        >
          <button
            type="button"
            aria-expanded={renderingOpen}
            onClick={() => setRenderingOpen((o) => !o)}
            className={cm.cn(
              cm.sp('px', 4),
              cm.flex({ justify: 'between', align: 'center' }),
              cm.w('full'),
              cm.cursorPointer,
              cm.sp('py', 2.5),
              cm.bgColor('surface-container'),
              cm.when({ on: 'hover' }).bgColor('surface-bright', 30),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant', undefined, 10),
            )}
          >
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('on-surface'),
              )}
            >
              {t('inspectorPanel.renderingSection', {}, { defaultValue: 'Rendering' })}
            </span>
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize({ px: 16 }),
                cm.textColor('on-surface-variant'),
              )}
            >
              {renderingOpen ? 'expand_less' : 'expand_more'}
            </span>
          </button>
          <div
            className={
              renderingOpen
                ? cm.cn(cm.sp('p', 3), cm.spaceBetween(3, 'vertical'))
                : cm.display('hidden')
            }
          >
            <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.h(8))}>
              <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t('inspectorPanel.castShadows', {}, { defaultValue: 'Cast Shadows' })}
              </span>
              <Switch
                checked={castShadows}
                size="sm"
                aria-label={t('inspectorPanel.castShadows', {}, { defaultValue: 'Cast Shadows' })}
                data-mol-id="inspector-cast-shadows"
                onChange={(e) => setCastShadows((e.target as HTMLInputElement).checked)}
              />
            </div>
            <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.h(8))}>
              <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t('inspectorPanel.receiveShadows', {}, { defaultValue: 'Receive Shadows' })}
              </span>
              <Switch
                checked={receiveShadows}
                size="sm"
                aria-label={t(
                  'inspectorPanel.receiveShadows',
                  {},
                  { defaultValue: 'Receive Shadows' },
                )}
                data-mol-id="inspector-receive-shadows"
                onChange={(e) => setReceiveShadows((e.target as HTMLInputElement).checked)}
              />
            </div>
          </div>
        </div>
      </div>
      <div
        className={cm.cn(
          cm.sp('p', 4),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 15),
          cm.bgColor('surface-container-highest'),
        )}
      />
    </aside>
  )
}

export default InspectorPanel
export { InspectorPanel }
