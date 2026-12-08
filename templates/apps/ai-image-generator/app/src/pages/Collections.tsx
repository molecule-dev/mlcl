import { useCallback, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AiImageGeneratorLayout } from '../components/AiImageGeneratorLayout.js'
import { AiImageGeneratorTopBar } from '../components/AiImageGeneratorTopBar.js'
import { adaptCollection } from '../lib/api-adapters.js'
import { useFetchList } from '../lib/use-fetch-list.js'

export function Collections() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [creating, setCreating] = useState(false)

  const collectionsState = useFetchList(
    '/api/collections',
    useCallback((row: Record<string, unknown>) => adaptCollection(row), []),
  )

  const create = useCallback(async () => {
    setCreating(true)
    try {
      const stamp = new Date().toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
      await http.post('/api/collections', {
        name: t('collections.untitled', { stamp }, { defaultValue: 'Untitled · {{stamp}}' }),
        description: '',
      })
      void track({ name: 'collection.created' })
      await collectionsState.refetch()
    } catch (error) {
      logError('collections.create', error)
    } finally {
      setCreating(false)
    }
  }, [http, t, collectionsState])

  const collections = collectionsState.data ?? []

  return (
    <AiImageGeneratorLayout>
      <AiImageGeneratorTopBar
        title={t('collections.title', {}, { defaultValue: 'Collections' })}
        subtitle={t(
          'collections.subtitle',
          {},
          { defaultValue: 'Mood-boards, briefs and ongoing series' },
        )}
        actions={
          <button
            type="button"
            disabled={creating}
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
            onClick={create}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
              add
            </span>
            {creating
              ? t('common.creatingEllipsis', {}, { defaultValue: 'Creating…' })
              : t('collections.create', {}, { defaultValue: 'New collection' })}
          </button>
        }
      />

      <div className={cm.cn(cm.sp('p', 8))}>
        {collectionsState.loading ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('collections.loading', {}, { defaultValue: 'Loading collections…' })}
          </p>
        ) : collectionsState.error ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>
            {collectionsState.error}
          </p>
        ) : collections.length === 0 ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'collections.empty',
              {},
              { defaultValue: 'No collections yet. Create one to start curating your work.' },
            )}
          </p>
        ) : (
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gap(6),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(3),
            )}
          >
            {collections.map((collection) => (
              <Link
                key={collection.id}
                to={`/collections/${collection.id}`}
                className={cm.cn(
                  cm.flex({ direction: 'col' }),
                  'group',
                  cm.cornerRadius('3xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 15),
                  cm.shadow('sm'),
                  cm.overflow('hidden'),
                  cm.when({ on: 'hover' }).shadow('xl'),
                  cm.when({ on: 'hover' }).shadowColor('primary', 10),
                  cm.transition('all'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.position('relative'),
                    cm.h(44),
                    cm.textColor('white'),
                    collection.coverGradient,
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize('6xl'), cm.dropShadow('lg'))}
                  >
                    {collection.glyph}
                  </span>
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.inset(0),
                      cm.gradientDirection('t'),
                      cm.gradientFrom('black', 30),
                      cm.gradientTo('transparent'),
                    )}
                  />
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.fontWeight('bold'),
                      cm.textSize('xs'),
                      cm.position('absolute'),
                      cm.offset('top', 3),
                      cm.offset('right', 3),
                      cm.sp('px', 2),
                      cm.sp('py', 0.5),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface', 95),
                      cm.textColor('primary'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: 14 }}>
                      photo_library
                    </span>
                    {t(
                      'collections.imageCount',
                      { count: collection.imageCount },
                      { defaultValue: '{{count}} images' },
                    )}
                  </span>
                </div>
                <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), cm.sp('p', 5))}>
                  <h2
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('lg'),
                      cm.letterSpacing('tight'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {collection.name}
                  </h2>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('relaxed'),
                      cm.lineClamp(2),
                    )}
                  >
                    {collection.description ||
                      t(
                        'collections.noDescription',
                        {},
                        { defaultValue: 'No description yet — open to add one.' },
                      )}
                  </p>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontFamily('mono'),
                      cm.textColor('on-surface-variant'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.sp('mt', 2),
                    )}
                  >
                    {collection.updatedAt}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </AiImageGeneratorLayout>
  )
}

export default Collections
