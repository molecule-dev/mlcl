import { useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface ModelCardData {
  id?: string
  name?: string
  format?: string
  polygon_count?: number
  thumbnail_url?: string
  updated_at?: string
}

export default function ModelCard({ model }: { model?: ModelCardData }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const fmt = (model?.format ?? 'GLB').toUpperCase()
  const polyCount =
    model?.polygon_count != null ? Number(model.polygon_count).toLocaleString() : '—'
  const polys = t('modelCard.polyCount', { count: polyCount }, { defaultValue: '{{count}} polys' })
  const img = model?.thumbnail_url ?? 'https://picsum.photos/seed/ModelCard-1/1200/800'
  const modelName =
    model?.name || t('modelViewerNavBar.unnamedModel', {}, { defaultValue: 'Untitled model' })
  const editedAt = model?.updated_at
    ? t(
        'modelCard.editedOn',
        { date: new Date(model.updated_at).toLocaleDateString() },
        { defaultValue: 'Edited {{date}}' },
      )
    : t('modelLibraryCard.notUpdatedYet', {}, { defaultValue: 'Not updated yet' })
  return (
    <div
      aria-disabled={!model?.id}
      role="button"
      tabIndex={0}
      aria-label={modelName}
      className={cm.cn(
        cm.cursorPointer,
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.overflow('hidden'),
        cm.shadow({ x: 0, y: 12, blur: 40, color: { rgb: [15, 15, 35], alpha: 0.06 } }),
        cm.minW({ px: 320 }),
        cm.snapAlign('start'),
        'group',
        cm.transition('transform'),
        cm.duration(200),
        cm.when({ on: 'hover' }).translateY(-1),
      )}
      onClick={() => model?.id && navigate(`/models/${model.id}`)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          if (model?.id) navigate(`/models/${model.id}`)
        }
      }}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.aspectRatio([16, 10]),
          cm.bgColor('on-background'),
          cm.position('relative'),
          cm.overflow('hidden'),
        )}
      >
        {/* Format Badge */}
        <div
          className={cm.cn(
            cm.sp('px', 2),
            cm.sp('py', 1),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.position('absolute'),
            cm.offset('top', 3),
            cm.offset('right', 3),
            cm.bgColor('surface-container-lowest', 80),
            cm.backdropBlur('md'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 20),
            cm.cornerRadius('default'),
            cm.textColor('on-surface'),
            cm.zIndex(10),
          )}
        >
          {fmt}
        </div>
        {/* Polycount Badge */}
        <div
          className={cm.cn(
            cm.roundedFull,
            cm.sp('py', 1),
            cm.position('absolute'),
            cm.offset('bottom', 3),
            cm.offset('left', 3),
            cm.bgColor('secondary-container', 90),
            cm.backdropBlur('sm'),
            cm.textColor('on-secondary-container'),
            cm.fontFamily('mono'),
            cm.textSize({ px: 11 }),
            cm.sp('px', 2.5),
            cm.zIndex(10),
          )}
        >
          {polys}
        </div>
        <img
          className={cm.cn(
            cm.w('full'),
            cm.h('full'),
            cm.objectFit('cover'),
            cm.opacity(80),
            cm.when({ group: 'hover' }).opacity(100),
            cm.when({ group: 'hover' }).scale(105),
            cm.transition('all'),
            cm.duration(500),
          )}
          alt={modelName}
          data-alt="abstract 3d geometric shapes floating in dark studio lighting"
          src={img}
        />
      </div>
      <div className={cm.sp('p', 4)}>
        <h4 className={cm.cn(cm.fontWeight('medium'), cm.textColor('on-surface'), cm.textTruncate)}>
          {modelName}
        </h4>
        <p className={cm.cn(cm.textSize('xs'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}>
          {editedAt}
        </p>
      </div>
    </div>
  )
}
export { ModelCard }
