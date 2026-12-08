import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function KnowledgeBaseModelInsightPanel() {
  const { t } = useTranslation()
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.gradientDirection('br'),
        cm.gradientFrom('tertiary-container', 10),
        cm.gradientTo('transparent'),
        cm.cornerRadius({ rem: 2 }),
        cm.borderWidth(),
        cm.borderColor('tertiary-container', undefined, 20),
        cm.shadow('sm'),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'center' }), cm.sp('mb', 4), cm.gap(3))}>
        <div
          className={cm.cn(
            cm.w(8),
            cm.h(8),
            cm.flex({ align: 'center', justify: 'center' }),
            cm.cornerRadius('lg'),
            cm.bgColor('tertiary-container'),
            cm.textColor('on-tertiary-container'),
          )}
        >
          <span
            className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}
            data-icon="psychology"
          >
            psychology
          </span>
        </div>
        <h4
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('tertiary'),
          )}
        >
          {t('knowledgeBaseModelInsightPanel.title', {}, { defaultValue: 'Model Insight' })}
        </h4>
      </div>
      <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface'), cm.lineHeight('relaxed'))}>
        {t(
          'knowledgeBaseModelInsightPanel.insight',
          { category: 'API Reference', percentage: 14 },
          {
            defaultValue:
              'Adding more {{category}} material could increase response accuracy by up to {{percentage}}% for technical queries.',
          },
        )}
      </p>
    </div>
  )
}

export default KnowledgeBaseModelInsightPanel
export { KnowledgeBaseModelInsightPanel }
