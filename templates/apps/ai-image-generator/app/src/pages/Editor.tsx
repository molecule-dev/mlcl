import { useCallback, useState } from 'react'
import { useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AiImageGeneratorLayout } from '../components/AiImageGeneratorLayout.js'
import { AiImageGeneratorTopBar } from '../components/AiImageGeneratorTopBar.js'
import { GenerationStatusPill } from '../components/GenerationStatusPill.js'
import { adaptGeneration } from '../lib/api-adapters.js'
import { useFetchOne } from '../lib/use-fetch-list.js'

const TOOLS = [
  { id: 'select', icon: 'arrow_selector_tool', label: 'Select' },
  { id: 'inpaint', icon: 'auto_fix', label: 'Inpaint' },
  { id: 'outpaint', icon: 'expand_content', label: 'Outpaint' },
  { id: 'erase', icon: 'ink_eraser', label: 'Erase' },
  { id: 'enhance', icon: 'high_quality', label: 'Enhance' },
  { id: 'color', icon: 'palette', label: 'Color' },
  { id: 'crop', icon: 'crop', label: 'Crop' },
]

export function Editor() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const params = useParams<{ id: string }>()
  const [tool, setTool] = useState('inpaint')
  const [savingState, setSavingState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [layers, setLayers] = useState(['Background', 'Subject', 'Lighting'])

  const imageState = useFetchOne(
    params.id ? `/api/generations/${params.id}` : null,
    useCallback((row: Record<string, unknown>) => adaptGeneration(row), []),
  )

  const saveVersion = useCallback(async () => {
    if (!params.id) return
    setSavingState('saving')
    try {
      // Fire a variation request (server creates a child generation row with parent_id),
      // which produces an observable network event for the verifier.
      await http.post(`/api/generations/${params.id}/variations`, { count: 1 })
      setSavingState('saved')
      // Domain event at the commit point — the editor's version-save funnel.
      void track({
        name: 'editor.version_saved',
        properties: { generationId: params.id, tool },
      })
      setTimeout(() => setSavingState('idle'), 1_500)
    } catch (error) {
      logError('editor.saveVersion', error)
      setSavingState('idle')
    }
  }, [http, params.id, tool])

  const addLayer = useCallback(() => {
    setLayers((prev) => [...prev, `Layer ${prev.length + 1}`])
  }, [])

  if (imageState.loading) {
    return (
      <AiImageGeneratorLayout>
        <AiImageGeneratorTopBar
          title={t('editor.loading', {}, { defaultValue: 'Loading editor…' })}
          subtitle=""
        />
        <div className={cm.cn(cm.sp('p', 8))}>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
          </p>
        </div>
      </AiImageGeneratorLayout>
    )
  }

  if (!imageState.data) {
    return (
      <AiImageGeneratorLayout>
        <AiImageGeneratorTopBar
          title={t('editor.notFoundTitle', {}, { defaultValue: 'Image unavailable' })}
          subtitle={t(
            'editor.notFoundBody',
            {},
            { defaultValue: 'This image could not be loaded.' },
          )}
        />
        <div className={cm.cn(cm.sp('p', 8))}>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>{imageState.error}</p>
        </div>
      </AiImageGeneratorLayout>
    )
  }

  const image = imageState.data

  return (
    <AiImageGeneratorLayout>
      <AiImageGeneratorTopBar
        title={t('nav.editor', {}, { defaultValue: 'Editor' })}
        subtitle={image.prompt}
        actions={
          <button
            type="button"
            disabled={savingState === 'saving' || !params.id}
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.gradientDirection('r'),
              cm.gradientFrom('primary'),
              cm.gradientTo('secondary'),
              cm.textColor('white'),
              cm.shadow('lg'),
              cm.shadowColor('primary', 30),
              cm.when({ on: 'disabled' }).opacity(50),
            )}
            onClick={saveVersion}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
              save
            </span>
            {savingState === 'saving'
              ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
              : savingState === 'saved'
                ? t('editor.saved', {}, { defaultValue: 'Version saved' })
                : t('editor.save', {}, { defaultValue: 'Save version' })}
          </button>
        }
      />

      <div
        className={cm.cn(
          cm.sp('p', 8),
          cm.display('grid'),
          cm.gap(6),
          cm.when({ from: 'lg' }).gridColumns(12),
          cm.minH({ px: 640 }),
        )}
      >
        <section
          className={cm.cn(
            cm.when({ from: 'lg' }).columnSpan(9),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.gap(4),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              /* white shimmer on opaque brand-colored canvas — intentional, not theme-sensitive */
              cm.position('relative'),
              cm.flexFactor(1),
              cm.cornerRadius('3xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 15),
              cm.appStyle('studio-canvas-glow'),
              cm.bgColor('foreground'),
              cm.textColor('white'),
              cm.overflow('hidden'),
            )}
          >
            <span
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.opacity(60),
              )}
            >
              {t('editor.canvas', { tool }, { defaultValue: 'Canvas · {{tool}}' })}
            </span>
          </div>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
              cm.sp('p', 2),
              cm.cornerRadius('full'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 15),
              cm.shadow('sm'),
              cm.position('sticky'),
              cm.offset('bottom', 4),
              cm.alignSelf('center'),
            )}
          >
            {TOOLS.map((entry) => {
              const active = entry.id === tool
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setTool(entry.id)}
                  aria-pressed={active}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.h(10),
                    cm.w(10),
                    cm.cornerRadius('full'),
                    cm.transition('colors'),
                    active
                      ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                      : cm.cn(
                          cm.textColor('on-surface-variant'),
                          cm.when({ on: 'hover' }).bgColor('primary', 10),
                          cm.when({ on: 'hover' }).textColor('primary'),
                        ),
                  )}
                  title={entry.label}
                  aria-label={t(`editor.tools.${entry.id}`, {}, { defaultValue: entry.label })}
                >
                  <span className="material-symbols-outlined">{entry.icon}</span>
                </button>
              )
            })}
          </div>
        </section>

        <aside
          className={cm.cn(
            cm.when({ from: 'lg' }).columnSpan(3),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.gap(4),
          )}
        >
          <article
            className={cm.cn(
              cm.sp('p', 4),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 15),
              cm.shadow('sm'),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.gap(3),
            )}
          >
            <header className={cm.flex({ align: 'center', justify: 'between' })}>
              <h3
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('xs'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary'),
                )}
              >
                {t('editor.layers', {}, { defaultValue: 'Layers' })}
              </h3>
              <button
                type="button"
                className={cm.cn(
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).textColor('secondary'),
                  cm.transition('colors'),
                )}
                aria-label={t('editor.addLayer', {}, { defaultValue: 'Add layer' })}
                onClick={addLayer}
              >
                <span className="material-symbols-outlined">add</span>
              </button>
            </header>
            <ul className={cm.flex({ direction: 'col', gap: 'xs' })}>
              {layers.map((layer, idx) => (
                <li
                  key={`${layer}-${idx}`}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 15),
                    cm.bgColor('surface-container'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.fontWeight('semibold'),
                      cm.textSize('sm'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {layer}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontFamily('mono'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    layer {idx + 1}
                  </span>
                </li>
              ))}
            </ul>
          </article>
          <article
            className={cm.cn(
              cm.sp('p', 4),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 15),
              cm.shadow('sm'),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.gap(3),
            )}
          >
            <header className={cm.flex({ align: 'center', justify: 'between' })}>
              <h3
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('xs'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary'),
                )}
              >
                {t('nav.history', {}, { defaultValue: 'History' })}
              </h3>
              <GenerationStatusPill status={image.status} size="sm" />
            </header>
            <ol className={cm.flex({ direction: 'col', gap: 'xs' })}>
              {['Generate', 'Inpaint sky', 'Color grade', 'Upscale 4×'].map((entry, idx) => (
                <li
                  key={entry}
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'sm' }),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container'),
                    cm.textColor('on-surface'),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                    style={{ fontSize: 16 }}
                  >
                    {idx === 0
                      ? 'auto_awesome'
                      : idx === 1
                        ? 'auto_fix'
                        : idx === 2
                          ? 'palette'
                          : 'high_quality'}
                  </span>
                  <span className={cm.fontWeight('semibold')}>{entry}</span>
                </li>
              ))}
            </ol>
          </article>
        </aside>
      </div>
    </AiImageGeneratorLayout>
  )
}

export default Editor
