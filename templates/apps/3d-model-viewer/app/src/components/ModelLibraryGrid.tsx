import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import ModelLibraryCard from './ModelLibraryCard.js'

interface ModelItem {
  id: string | number
  name: string
  format: string
  fileSize?: string
  triCount?: string
  updatedAt?: string
  thumbnailUrl?: string
}

interface GridProps {
  models: ModelItem[]
  loading: boolean
  error: string | null
  /** Called after a card's delete action succeeds so the list can drop the row. */
  onDeleted?: (id: string | number) => void
}

function ModelLibraryGrid({ models, loading, error, onDeleted }: GridProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  if (loading) {
    return (
      <div
        className={cm.cn(
          cm.grid({ cols: 1, gap: 6 }),
          cm.when({ from: 'md' }).gridColumns(2),
          cm.when({ from: 'lg' }).gridColumns(3),
          cm.when({ from: 'xl' }).gridColumns(4),
        )}
        data-mol-id="model-library-loading"
      >
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            aria-hidden="true"
            className={cm.cn(cm.flex({ direction: 'col', gap: 3 }), cm.animation('pulse'))}
          >
            <div
              className={cm.cn(
                cm.w('full'),
                cm.aspectRatio([16, 10]),
                cm.bgColor('surface-container'),
                cm.cornerRadius('xl'),
              )}
            />
            <div
              className={cm.cn(
                cm.h(4),
                cm.w('3/4'),
                cm.bgColor('surface-container'),
                cm.cornerRadius('default'),
              )}
            />
            <div
              className={cm.cn(
                cm.h(3),
                cm.w('1/2'),
                cm.bgColor('surface-container'),
                cm.cornerRadius('default'),
              )}
            />
          </div>
        ))}
      </div>
    )
  }

  if (error) {
    return (
      <div
        role="alert"
        data-mol-id="model-library-error"
        className={cm.cn(cm.textSize('sm'), cm.sp('py', 8), cm.textCenter, cm.textColor('error'))}
      >
        {error}
      </div>
    )
  }

  if (models.length === 0) {
    return (
      <div
        data-mol-id="model-library-empty"
        className={cm.cn(cm.textCenter, cm.sp('py', 16), cm.stack(3))}
      >
        <h3
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('semibold'),
            cm.textColor('on-surface'),
          )}
        >
          {t('modelLibraryGrid.emptyHeading', {}, { defaultValue: 'No models yet' })}
        </h3>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'modelLibraryGrid.emptyBody',
            {},
            { defaultValue: 'Upload your first 3D model to start building your library.' },
          )}
        </p>
        <div>
          <Link
            to="/upload"
            data-mol-id="model-library-upload-cta"
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center', gap: 2 }),
              cm.sp('px', 5),
              cm.sp('py', 2.5),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.display('inline-flex'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.cornerRadius('lg'),
              cm.when({ on: 'hover' }).opacity(90),
              cm.transition('opacity'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>cloud_upload</span>
            {t('modelLibraryGrid.uploadCta', {}, { defaultValue: 'Upload a model' })}
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div
      className={cm.cn(
        cm.grid({ cols: 1, gap: 6 }),
        cm.when({ from: 'md' }).gridColumns(2),
        cm.when({ from: 'lg' }).gridColumns(3),
        cm.when({ from: 'xl' }).gridColumns(4),
      )}
      data-mol-id="model-library-grid"
    >
      {/* The card is NOT wrapped in a Link — it contains its own links and a
      delete menu, and nesting those inside an anchor made every menu click
      navigate away (and produced invalid nested <a> markup). */}
      {models.map((model) => (
        <div
          key={model.id}
          className={cm.display('contents')}
          data-mol-id={`model-card-${model.id}`}
        >
          <ModelLibraryCard model={model} onDeleted={onDeleted} />
        </div>
      ))}
    </div>
  )
}

export default ModelLibraryGrid
export { ModelLibraryGrid }
