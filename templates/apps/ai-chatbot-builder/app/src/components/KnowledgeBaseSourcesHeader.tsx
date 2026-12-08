import { useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function KnowledgeBaseSourcesHeader() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [view, setView] = useState<'grid' | 'list'>('grid')

  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'between' }),
        cm.sp('px', 2),
        cm.sp('mb', 4),
      )}
    >
      <h3
        className={cm.cn(
          cm.textSize('sm'),
          cm.fontWeight('bold'),
          cm.textColor('outline'),
          cm.textTransform('uppercase'),
          cm.letterSpacing({ em: 0.15 }),
        )}
      >
        {t('knowledgeBaseSourcesHeader.title', {}, { defaultValue: 'Recent Sources' })}
      </h3>
      <div className={cm.flex({ gap: 'sm' })}>
        <button
          aria-label={t('knowledgeBaseSourcesHeader.gridView', {}, { defaultValue: 'Grid view' })}
          aria-pressed={view === 'grid'}
          className={
            view === 'grid'
              ? cm.cn(
                  cm.sp('p', 1.5),
                  cm.cornerRadius('default'),
                  cm.bgColor('surface-container-high'),
                  cm.textColor('primary'),
                )
              : cm.cn(
                  cm.sp('p', 1.5),
                  cm.cornerRadius('default'),
                  cm.textColor('outline'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                )
          }
          onClick={() => setView('grid')}
        >
          <span
            className={cm.cn('material-symbols-outlined', cm.textSize('sm'))}
            data-icon="grid_view"
          >
            grid_view
          </span>
        </button>
        <button
          aria-label={t('knowledgeBaseSourcesHeader.listView', {}, { defaultValue: 'List view' })}
          aria-pressed={view === 'list'}
          className={
            view === 'list'
              ? cm.cn(
                  cm.sp('p', 1.5),
                  cm.cornerRadius('default'),
                  cm.bgColor('surface-container-high'),
                  cm.textColor('primary'),
                )
              : cm.cn(
                  cm.sp('p', 1.5),
                  cm.cornerRadius('default'),
                  cm.textColor('outline'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                )
          }
          onClick={() => setView('list')}
        >
          <span className={cm.cn('material-symbols-outlined', cm.textSize('sm'))} data-icon="list">
            list
          </span>
        </button>
      </div>
    </div>
  )
}

export default KnowledgeBaseSourcesHeader
export { KnowledgeBaseSourcesHeader }
