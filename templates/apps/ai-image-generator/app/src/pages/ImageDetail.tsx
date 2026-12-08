import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AiImageGeneratorLayout } from '../components/AiImageGeneratorLayout.js'
import { AiImageGeneratorTopBar } from '../components/AiImageGeneratorTopBar.js'
import { GenerationCard } from '../components/GenerationCard.js'
import { GenerationStatusPill } from '../components/GenerationStatusPill.js'
import { adaptGeneration } from '../lib/api-adapters.js'
import { useFetchList, useFetchOne } from '../lib/use-fetch-list.js'

const ACTIONS: { id: string; icon: string; label: string }[] = [
  { id: 'download', icon: 'download', label: 'Download' },
  { id: 'upscale', icon: 'high_quality', label: 'Upscale 4×' },
  { id: 'edit', icon: 'edit', label: 'Open editor' },
  { id: 'variations', icon: 'auto_awesome_motion', label: 'Variations' },
  { id: 'share', icon: 'share', label: 'Share' },
]

export function ImageDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const params = useParams<{ id: string }>()
  const [pendingAction, setPendingAction] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  const imageState = useFetchOne(
    params.id ? `/api/generations/${params.id}` : null,
    useCallback((row: Record<string, unknown>) => adaptGeneration(row), []),
  )

  const variationsState = useFetchList(
    params.id ? `/api/generations?parent_id=${params.id}&limit=4` : '/api/generations?limit=4',
    useCallback((row: Record<string, unknown>) => adaptGeneration(row), []),
  )

  const runAction = useCallback(
    async (id: string) => {
      if (!params.id) return
      setPendingAction(id)
      setFeedback(null)
      try {
        switch (id) {
          case 'download': {
            const url = imageState.data?.thumbnailUrl
            if (!url) {
              setFeedback(
                t(
                  'imageDetail.downloadUnavailable',
                  {},
                  { defaultValue: 'No image available to download yet.' },
                ),
              )
              break
            }
            const blob = await fetch(url).then((r) => r.blob())
            const objectUrl = URL.createObjectURL(blob)
            const anchor = document.createElement('a')
            anchor.href = objectUrl
            anchor.download = `${params.id}.png`
            document.body.appendChild(anchor)
            anchor.click()
            anchor.remove()
            setTimeout(() => URL.revokeObjectURL(objectUrl), 1_000)
            setFeedback(t('imageDetail.downloadStarted', {}, { defaultValue: 'Download started.' }))
            void track({
              name: 'image.downloaded',
              properties: { generationId: params.id, model: imageState.data?.model },
            })
            break
          }
          case 'upscale':
            await http.post(`/api/generations/${params.id}/variations`, { count: 1 })
            setFeedback(t('imageDetail.upscaleQueued', {}, { defaultValue: 'Upscale queued' }))
            void track({
              name: 'image.upscaled',
              properties: { generationId: params.id },
            })
            break
          case 'variations':
            await http.post(`/api/generations/${params.id}/variations`, { count: 4 })
            setFeedback(
              t('imageDetail.variationsQueued', {}, { defaultValue: 'Variations queued' }),
            )
            void track({
              name: 'image.variations_requested',
              properties: { generationId: params.id },
            })
            await variationsState.refetch()
            break
          case 'share':
            await http.put(`/api/gallery/${params.id}/visibility`, {})
            setFeedback(
              t('imageDetail.visibilityToggled', {}, { defaultValue: 'Visibility updated' }),
            )
            void track({
              name: 'image.visibility_toggled',
              properties: { generationId: params.id },
            })
            await imageState.refetch()
            break
          // 'edit' is handled by the Link in topbar; no in-place handler needed.
          default:
            break
        }
      } catch (error) {
        logError('imageDetail.runAction', error)
        setFeedback(t('imageDetail.actionFailed', {}, { defaultValue: 'Action failed.' }))
      } finally {
        setPendingAction(null)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- imageState.data?.thumbnailUrl kept to re-bind when the URL is available for download
    [http, params.id, t, variationsState, imageState, imageState.data?.thumbnailUrl],
  )

  if (imageState.loading) {
    return (
      <AiImageGeneratorLayout>
        <AiImageGeneratorTopBar
          title={t('imageDetail.loading', {}, { defaultValue: 'Loading image…' })}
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
          title={t('imageDetail.notFoundTitle', {}, { defaultValue: 'Image unavailable' })}
          subtitle={t(
            'imageDetail.notFoundBody',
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
  const variations = variationsState.data ?? []

  return (
    <AiImageGeneratorLayout>
      <AiImageGeneratorTopBar
        title={t('imageDetail.title', {}, { defaultValue: 'Image' })}
        subtitle={image.prompt}
        actions={
          <Link
            to={`/editor/${image.id}`}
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
            )}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
              brush
            </span>
            {t('imageDetail.openEditor', {}, { defaultValue: 'Open in editor' })}
          </Link>
        }
      />

      <div
        className={cm.cn(
          cm.sp('p', 8),
          cm.display('grid'),
          cm.gap(6),
          cm.when({ from: 'lg' }).gridColumns(12),
        )}
      >
        <section
          className={cm.cn(
            cm.when({ from: 'lg' }).columnSpan(8),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.gap(6),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.aspectRatio('video'),
              cm.cornerRadius('3xl'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary', 30),
              cm.gradientVia('fuchsia-500', 30),
              cm.gradientTo('secondary', 30),
              cm.position('relative'),
              cm.overflow('hidden'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 15),
              cm.shadow('xl'),
              cm.shadowColor('primary', 10),
            )}
          >
            {image.thumbnailUrl ? (
              <img
                src={image.thumbnailUrl}
                alt={image.prompt}
                className={cm.cn(
                  cm.position('absolute'),
                  cm.inset(0),
                  cm.h('full'),
                  cm.w('full'),
                  cm.objectFit('cover'),
                )}
              />
            ) : (
              <span
                className={cm.cn(
                  cm.textColor('white'),
                  cm.textSize('sm'),
                  cm.fontFamily('mono'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.opacity(80),
                )}
              >
                {image.prompt}
              </span>
            )}
          </div>
          {feedback && (
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('p', 3),
                cm.cornerRadius('xl'),
                cm.bgColor('primary-container', 30),
                cm.textColor('primary'),
              )}
              role="status"
            >
              {feedback}
            </p>
          )}
          <nav
            className={cm.cn(cm.flex({ gap: 'sm' }), cm.flexWrap('wrap'))}
            aria-label={t('imageDetail.actions', {}, { defaultValue: 'Image actions' })}
          >
            {ACTIONS.map((action) =>
              action.id === 'edit' ? (
                <Link
                  key={action.id}
                  to={`/editor/${image.id}`}
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.fontWeight('bold'),
                    cm.textSize('sm'),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container'),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'hover' }).bgColor('primary', 10),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                    {action.icon}
                  </span>
                  {t(`imageDetail.actions.${action.id}`, {}, { defaultValue: action.label })}
                </Link>
              ) : (
                <button
                  key={action.id}
                  type="button"
                  disabled={pendingAction === action.id || !params.id}
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.fontWeight('bold'),
                    cm.textSize('sm'),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container'),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'hover' }).bgColor('primary', 10),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                    cm.when({ on: 'disabled' }).opacity(50),
                  )}
                  onClick={() => runAction(action.id)}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                    {action.icon}
                  </span>
                  {pendingAction === action.id
                    ? t('imageDetail.acting', {}, { defaultValue: 'Working…' })
                    : t(`imageDetail.actions.${action.id}`, {}, { defaultValue: action.label })}
                </button>
              ),
            )}
          </nav>
          <article className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xl'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('imageDetail.variations', {}, { defaultValue: 'Variations' })}
            </h2>
            {variations.length === 0 ? (
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'imageDetail.noVariations',
                  {},
                  { defaultValue: 'No variations yet — request one above.' },
                )}
              </p>
            ) : (
              <div
                className={cm.cn(
                  cm.display('grid'),
                  cm.gridColumns(2),
                  cm.gap(4),
                  cm.when({ from: 'md' }).gridColumns(4),
                )}
              >
                {variations.map((variation) => (
                  <GenerationCard
                    key={variation.id}
                    generation={variation}
                    aspectClass={cm.aspectRatio('square')}
                  />
                ))}
              </div>
            )}
          </article>
        </section>

        <aside
          className={cm.cn(
            cm.when({ from: 'lg' }).columnSpan(4),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.gap(6),
          )}
        >
          <article
            className={cm.cn(
              cm.sp('p', 6),
              cm.cornerRadius('3xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 15),
              cm.shadow('sm'),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.gap(4),
            )}
          >
            <header className={cm.flex({ align: 'center', justify: 'between' })}>
              <h3
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary'),
                )}
              >
                {t('imageDetail.metadata', {}, { defaultValue: 'Metadata' })}
              </h3>
              <GenerationStatusPill status={image.status} />
            </header>
            <dl
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(2),
                cm.rowGap(3),
                cm.textSize('sm'),
                cm.fontFamily('mono'),
                cm.textColor('on-surface'),
              )}
            >
              <dt
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textSize('xs'),
                )}
              >
                {t('form.model', {}, { defaultValue: 'Model' })}
              </dt>
              <dd className={cm.cn(cm.textAlign('right'))}>{image.model}</dd>
              <dt
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textSize('xs'),
                )}
              >
                {t('imageDetail.fields.seed', {}, { defaultValue: 'Seed' })}
              </dt>
              <dd className={cm.cn(cm.textAlign('right'))}>{image.seed}</dd>
              <dt
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textSize('xs'),
                )}
              >
                {t('imageDetail.fields.aspect', {}, { defaultValue: 'Aspect' })}
              </dt>
              <dd className={cm.cn(cm.textAlign('right'))}>{image.aspectRatio}</dd>
              <dt
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textSize('xs'),
                )}
              >
                {t('imageDetail.fields.created', {}, { defaultValue: 'Created' })}
              </dt>
              <dd className={cm.cn(cm.textAlign('right'))}>{image.createdAt}</dd>
            </dl>
            <p
              className={cm.cn(
                cm.sp('p', 3),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container'),
                cm.textSize('sm'),
                cm.textColor('on-surface'),
                cm.lineHeight('relaxed'),
              )}
            >
              {image.prompt}
            </p>
          </article>
          <article
            className={cm.cn(
              cm.sp('p', 6),
              cm.cornerRadius('3xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 15),
              cm.shadow('sm'),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.gap(3),
            )}
          >
            <h3
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('imageDetail.tipsTitle', {}, { defaultValue: 'Refine the dream' })}
            </h3>
            <ul
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'xs' }),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <li className={cm.cn(cm.display('flex'), cm.alignItems('start'), cm.gap(2))}>
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                  style={{ fontSize: 18 }}
                >
                  tips_and_updates
                </span>
                {t(
                  'imageDetail.tips.lockSeed',
                  {},
                  {
                    defaultValue:
                      'Lock the seed to iterate on lighting without losing composition.',
                  },
                )}
              </li>
              <li className={cm.cn(cm.display('flex'), cm.alignItems('start'), cm.gap(2))}>
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                  style={{ fontSize: 18 }}
                >
                  tips_and_updates
                </span>
                {t(
                  'imageDetail.tips.upscale',
                  {},
                  { defaultValue: 'Run upscale 4× before exporting for print-ready quality.' },
                )}
              </li>
            </ul>
          </article>
        </aside>
      </div>
    </AiImageGeneratorLayout>
  )
}

export default ImageDetail
