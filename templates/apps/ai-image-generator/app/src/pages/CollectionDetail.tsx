import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AiImageGeneratorLayout } from '../components/AiImageGeneratorLayout.js'
import { AiImageGeneratorTopBar } from '../components/AiImageGeneratorTopBar.js'
import { GenerationCard } from '../components/GenerationCard.js'
import { adaptCollection, adaptGeneration } from '../lib/api-adapters.js'
import { useFetchList, useFetchOne } from '../lib/use-fetch-list.js'

export function CollectionDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const params = useParams<{ id: string }>()

  const collectionState = useFetchOne(
    params.id ? `/api/collections/${params.id}` : null,
    useCallback((row: Record<string, unknown>) => adaptCollection(row), []),
  )

  const generationsState = useFetchList(
    '/api/generations?limit=24',
    useCallback((row: Record<string, unknown>) => adaptGeneration(row), []),
  )

  const [shareState, setShareState] = useState<'idle' | 'pending' | 'shared'>('idle')
  const [editName, setEditName] = useState<string | null>(null)

  const share = useCallback(async () => {
    if (!params.id) return
    setShareState('pending')
    try {
      await http.post(`/api/collections/${params.id}/share`, {})
      setShareState('shared')
      void track({
        name: 'collection.shared',
        properties: { collectionId: params.id },
      })
      await collectionState.refetch()
    } catch (error) {
      logError('collection.share', error)
      setShareState('idle')
    }
  }, [http, params.id, collectionState])

  const startEdit = useCallback(() => {
    setEditName(collectionState.data?.name ?? '')
  }, [collectionState.data])

  const saveEdit = useCallback(async () => {
    if (!params.id || editName === null) return
    try {
      await http.put(`/api/collections/${params.id}`, { name: editName })
      setEditName(null)
      void track({
        name: 'collection.renamed',
        properties: { collectionId: params.id },
      })
      await collectionState.refetch()
    } catch (error) {
      logError('collection.saveEdit', error)
      setEditName(null)
    }
  }, [http, params.id, editName, collectionState])

  if (collectionState.loading) {
    return (
      <AiImageGeneratorLayout>
        <AiImageGeneratorTopBar
          title={t('collectionDetail.loading', {}, { defaultValue: 'Loading collection…' })}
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

  if (collectionState.error || !collectionState.data) {
    return (
      <AiImageGeneratorLayout>
        <AiImageGeneratorTopBar
          title={t(
            'collectionDetail.notFoundTitle',
            {},
            { defaultValue: 'Collection unavailable' },
          )}
          subtitle={t(
            'collectionDetail.notFoundBody',
            {},
            { defaultValue: 'This collection has been removed or is private.' },
          )}
        />
        <div className={cm.cn(cm.sp('p', 8))}>
          <Link
            to="/collections"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textColor('secondary'),
              cm.transition('colors'),
            )}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 16 }}>
              arrow_back
            </span>
            {t('collectionDetail.backCta', {}, { defaultValue: 'Back to collections' })}
          </Link>
        </div>
      </AiImageGeneratorLayout>
    )
  }

  const collection = collectionState.data
  const generations = generationsState.data ?? []

  return (
    <AiImageGeneratorLayout>
      <AiImageGeneratorTopBar
        title={collection.name}
        subtitle={collection.description}
        actions={
          <div className={cm.flex({ align: 'center', gap: 'xs' })}>
            <button
              type="button"
              disabled={shareState === 'pending' || !params.id}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 3),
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
              onClick={share}
            >
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                share
              </span>
              {shareState === 'shared'
                ? t('collectionDetail.shared', {}, { defaultValue: 'Visibility toggled' })
                : t('common.share', {}, { defaultValue: 'Share' })}
            </button>
            <button
              type="button"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 3),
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
              onClick={startEdit}
            >
              <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                edit
              </span>
              {t('common.edit', {}, { defaultValue: 'Edit' })}
            </button>
          </div>
        }
      />

      <div className={cm.cn(cm.sp('p', 8), cm.flex({ direction: 'col', gap: 'lg' }))}>
        {editName !== null && (
          <form
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('p', 4),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 15),
            )}
            onSubmit={(e) => {
              e.preventDefault()
              saveEdit().catch(() => {})
            }}
          >
            <label className={cm.srOnly} htmlFor="collection-edit-name">
              {t('collectionDetail.editName', {}, { defaultValue: 'Collection name' })}
            </label>
            <input
              id="collection-edit-name"
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.flexFactor(1),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 15),
                cm.bgColor('surface-container-lowest'),
                cm.textColor('on-surface'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 30),
                cm.when({ on: 'focus' }).outline('none'),
              )}
            />
            <button
              type="submit"
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('xl'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
              )}
            >
              {t('common.save', {}, { defaultValue: 'Save' })}
            </button>
            <button
              type="button"
              onClick={() => setEditName(null)}
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('common.cancel', {}, { defaultValue: 'Cancel' })}
            </button>
          </form>
        )}

        <section
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
            cm.sp('p', 6),
            cm.cornerRadius('3xl'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary', 10),
            cm.gradientVia('surface-container-lowest'),
            cm.gradientTo('secondary', 10),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 15),
          )}
        >
          <div className={cm.flex({ direction: 'col', gap: 'xs' })}>
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {collection.updatedAt}
            </span>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.maxW('xl'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'collectionDetail.coverNote',
                { count: collection.imageCount },
                { defaultValue: 'Curated mood-board with {{count}} images.' },
              )}
            </p>
          </div>
          <Link
            to="/generate"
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
              auto_awesome
            </span>
            {t('collectionDetail.addImage', {}, { defaultValue: 'Conjure for collection' })}
          </Link>
        </section>

        {generationsState.loading ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('collectionDetail.loadingImages', {}, { defaultValue: 'Loading images…' })}
          </p>
        ) : generations.length === 0 ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'collectionDetail.empty',
              {},
              { defaultValue: 'No images in this collection yet — generate something to add.' },
            )}
          </p>
        ) : (
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(2),
              cm.gap(4),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.when({ from: 'xl' }).gridColumns(4),
            )}
          >
            {generations.map((generation) => (
              <GenerationCard key={generation.id} generation={generation} />
            ))}
          </div>
        )}
      </div>
    </AiImageGeneratorLayout>
  )
}

export default CollectionDetail
