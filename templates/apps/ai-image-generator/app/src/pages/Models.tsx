import { useCallback, useState } from 'react'

import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AiImageGeneratorLayout } from '../components/AiImageGeneratorLayout.js'
import { AiImageGeneratorTopBar } from '../components/AiImageGeneratorTopBar.js'
import { GenerationCard } from '../components/GenerationCard.js'
import { adaptGeneration, adaptModel } from '../lib/api-adapters.js'
import { useFetchList } from '../lib/use-fetch-list.js'

export function Models() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [pendingId, setPendingId] = useState<string | null>(null)

  const modelsState = useFetchList(
    '/api/models',
    useCallback((row: Record<string, unknown>) => adaptModel(row), []),
  )
  const generationsState = useFetchList(
    '/api/generations?limit=12',
    useCallback((row: Record<string, unknown>) => adaptGeneration(row), []),
  )

  const activate = useCallback(
    async (id: string) => {
      setPendingId(id)
      try {
        await http.post(`/api/models/${id}/activate`, {})
        await modelsState.refetch()
      } catch (error) {
        logError('models.activate', error)
      } finally {
        setPendingId(null)
      }
    },
    [http, modelsState],
  )

  const models = modelsState.data ?? []
  const samples = (generationsState.data ?? []).slice(0, 3)

  return (
    <AiImageGeneratorLayout>
      <AiImageGeneratorTopBar
        title={t('nav.models', {}, { defaultValue: 'Models' })}
        subtitle={t(
          'models.subtitle',
          {},
          { defaultValue: 'Diffusion engines and fine-tunes available to your account' },
        )}
      />

      <div className={cm.cn(cm.sp('p', 8), cm.flex({ direction: 'col', gap: 'lg' }))}>
        {modelsState.loading ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('models.loading', {}, { defaultValue: 'Loading models…' })}
          </p>
        ) : models.length === 0 ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('models.empty', {}, { defaultValue: 'No models available.' })}
          </p>
        ) : (
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gap(4),
              cm.when({ from: 'md' }).gridColumns(2),
              cm.when({ from: 'xl' }).gridColumns(3),
            )}
          >
            {models.map((model) => {
              const isActive = model.active === true
              return (
                <article
                  key={model.id}
                  className={cm.cn(
                    cm.flex({ direction: 'col', gap: 'sm' }),
                    cm.sp('p', 6),
                    cm.cornerRadius('3xl'),
                    cm.bgColor('surface-container-lowest'),
                    cm.borderWidth(),
                    cm.shadow('sm'),
                    cm.transition('all'),
                    isActive
                      ? cm.cn(cm.borderColor('primary'), cm.ring(2), cm.ringColor('primary', 30))
                      : cm.borderColor('outline-variant', undefined, 15),
                  )}
                >
                  <header className={cm.flex({ align: 'center', justify: 'between' })}>
                    <span
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.textSize('xs'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('primary'),
                      )}
                    >
                      {model.vendor}
                    </span>
                    {isActive && (
                      <span
                        className={cm.cn(
                          cm.fontWeight('bold'),
                          cm.textSize('xs'),
                          cm.sp('px', 2),
                          cm.cornerRadius('full'),
                          cm.bgColor('primary'),
                          cm.textColor('on-primary'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                        )}
                      >
                        {t('status.active', {}, { defaultValue: 'Active' })}
                      </span>
                    )}
                  </header>
                  <h2
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('xl'),
                      cm.letterSpacing('tight'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {model.name}
                  </h2>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {model.description}
                  </p>
                  {samples.length > 0 && (
                    <div
                      className={cm.cn(
                        cm.display('grid'),
                        cm.gridColumns(3),
                        cm.gap(2),
                        cm.sp('pt', 2),
                      )}
                    >
                      {samples.map((generation) => (
                        <GenerationCard
                          key={`${model.id}-${generation.id}`}
                          generation={generation}
                          aspectClass={cm.aspectRatio('square')}
                        />
                      ))}
                    </div>
                  )}
                  <div className={cm.flex({ align: 'center', justify: 'between', gap: 'sm' })}>
                    <div className={cm.cn(cm.flex({ gap: 'xs' }), cm.flexWrap('wrap'))}>
                      {model.capabilities.map((cap) => (
                        <span
                          key={cap}
                          className={cm.cn(
                            cm.fontWeight('semibold'),
                            cm.textSize('xs'),
                            cm.sp('px', 2),
                            cm.cornerRadius('full'),
                            cm.bgColor('primary-container', 30),
                            cm.textColor('primary'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                          )}
                        >
                          {cap}
                        </span>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => activate(model.id)}
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.textSize('xs'),
                        cm.sp('px', 3),
                        cm.sp('py', 1),
                        cm.cornerRadius('full'),
                        cm.transition('colors'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        isActive
                          ? cm.cn(
                              cm.bgColor('surface-container'),
                              cm.textColor('on-surface-variant'),
                              cm.cursor('default'),
                            )
                          : cm.cn(
                              cm.bgColor('primary'),
                              cm.textColor('on-primary'),
                              cm.when({ on: 'hover' }).bgColor('primary-dim'),
                            ),
                      )}
                      disabled={isActive || pendingId === model.id}
                    >
                      {pendingId === model.id
                        ? t('models.activating', {}, { defaultValue: 'Activating…' })
                        : isActive
                          ? t('models.activeCta', {}, { defaultValue: 'In use' })
                          : t('models.activate', {}, { defaultValue: 'Activate' })}
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </div>
    </AiImageGeneratorLayout>
  )
}

export default Models
