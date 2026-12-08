import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function KnowledgeRecentArticlesHeader({
  activeFilter,
  onFilterChange,
}: {
  activeFilter: 'all' | 'updated'
  onFilterChange: (f: 'all' | 'updated') => void
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(cm.flex({ align: 'end', justify: 'between' }))}
      data-mol-id="recent-header"
    >
      <h3
        className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.textColor('on-surface'))}
        data-mol-id="recent-title"
      >
        {t('knowledgeRecentArticlesHeader.title', {}, { defaultValue: 'Recent Articles' })}
      </h3>
      <div className={cm.flex({ gap: 2 })} data-mol-id="recent-filters">
        <button
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.fontWeight('medium'),
            cm.textSize('sm'),
            cm.cornerRadius('lg'),
            activeFilter === 'all'
              ? cm.cn(cm.bgColor('surface-container-high'), cm.textColor('on-surface'))
              : cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                ),
          )}
          data-mol-id="filter-all"
          onClick={() => onFilterChange('all')}
        >
          {t('status.all', {}, { defaultValue: 'All' })}
        </button>
        <button
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.fontWeight('medium'),
            cm.textSize('sm'),
            cm.cornerRadius('lg'),
            activeFilter === 'updated'
              ? cm.cn(cm.bgColor('surface-container-high'), cm.textColor('on-surface'))
              : cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                ),
          )}
          data-mol-id="filter-updated"
          onClick={() => onFilterChange('updated')}
        >
          {t(
            'knowledgeRecentArticlesHeader.updatedFilter',
            {},
            { defaultValue: 'Recently Updated' },
          )}
        </button>
      </div>
    </div>
  )
}

export default KnowledgeRecentArticlesHeader
export { KnowledgeRecentArticlesHeader }
