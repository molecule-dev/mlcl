import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function KnowledgeBaseStatsBar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div className={cm.cn(cm.grid({ cols: 1, gap: 'lg' }), cm.when({ from: 'md' }).gridColumns(3))}>
      <div
        className={cm.cn(
          cm.flex({ align: 'center' }),
          cm.sp('p', 6),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.gap(5),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(12),
            cm.h(12),
            cm.textPrimary,
            cm.cornerRadius('xl'),
            cm.bgColor('surface-container-low'),
          )}
        >
          <span className={cm.cn('material-symbols-outlined')} data-icon="description">
            description
          </span>
        </div>
        <div>
          <p
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.sp('mb', 1),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.textColor('outline'),
            )}
          >
            {t('knowledgeBaseStatsBar.totalDocuments', {}, { defaultValue: 'Total Documents' })}
          </p>
          <p
            className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.textColor('on-surface'))}
          >
            3
          </p>
        </div>
      </div>
      <div
        className={cm.cn(
          cm.flex({ align: 'center' }),
          cm.sp('p', 6),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.gap(5),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(12),
            cm.h(12),
            cm.textPrimary,
            cm.cornerRadius('xl'),
            cm.bgColor('surface-container-low'),
          )}
        >
          <span className={cm.cn('material-symbols-outlined')} data-icon="auto_stories">
            auto_stories
          </span>
        </div>
        <div>
          <p
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.sp('mb', 1),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.textColor('outline'),
            )}
          >
            {t('knowledgeBaseStatsBar.totalPages', {}, { defaultValue: 'Total Pages' })}
          </p>
          <p
            className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.textColor('on-surface'))}
          >
            85
          </p>
        </div>
      </div>
      <div
        className={cm.cn(
          cm.flex({ align: 'center' }),
          cm.sp('p', 6),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.gap(5),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(12),
            cm.h(12),
            cm.textPrimary,
            cm.cornerRadius('xl'),
            cm.bgColor('surface-container-low'),
          )}
        >
          <span className={cm.cn('material-symbols-outlined')} data-icon="update">
            update
          </span>
        </div>
        <div>
          <p
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.sp('mb', 1),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.textColor('outline'),
            )}
          >
            {t('knowledgeBaseStatsBar.lastTrained', {}, { defaultValue: 'Last Trained' })}
          </p>
          <p
            className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.textColor('on-surface'))}
          >
            {t('knowledgeBaseStatsBar.hoursAgo', { hours: 2 }, { defaultValue: '{{hours}}h ago' })}
          </p>
        </div>
      </div>
    </div>
  )
}

export default KnowledgeBaseStatsBar
export { KnowledgeBaseStatsBar }
