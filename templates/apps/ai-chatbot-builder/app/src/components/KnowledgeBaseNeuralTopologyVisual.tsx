import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function KnowledgeBaseNeuralTopologyVisual() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.position('relative'),
        'group',
        cm.cornerRadius('2xl'),
        cm.overflow('hidden'),
        cm.aspectRatio('video'),
        cm.shadow('xl'),
      )}
    >
      <img
        alt={t(
          'knowledgeBaseNeuralTopologyVisual.imageAlt',
          {},
          { defaultValue: 'Digital abstract' },
        )}
        className={cm.cn(
          cm.w('full'),
          cm.h('full'),
          cm.objectFit('cover'),
          cm.transition('transform'),
          cm.duration(700),
          cm.when({ group: 'hover' }).scale(105),
        )}
        data-alt="Abstract digital visualization of flowing blue and purple data streams and glowing neural network connections in dark space"
        src="https://picsum.photos/seed/KnowledgeBaseNeuralTopologyVisual-1/1200/800"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.inset(0),
          cm.gradientDirection('t'),
          cm.gradientFrom('on-background', 80),
          cm.gradientTo('transparent'),
          cm.flex({ direction: 'col', justify: 'end' }),
          cm.sp('p', 6),
        )}
      >
        <p
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.textColor('primary-fixed'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.2 }),
            cm.fontWeight('bold'),
            cm.sp('mb', 1),
          )}
        >
          {t(
            'knowledgeBaseNeuralTopologyVisual.categoryLabel',
            {},
            { defaultValue: 'Neural Topology' },
          )}
        </p>
        <p className={cm.cn(cm.textColor('white'), cm.textSize('sm'), cm.fontWeight('medium'))}>
          {t(
            'knowledgeBaseNeuralTopologyVisual.description',
            {},
            { defaultValue: 'Visualization of current knowledge cluster relationships.' },
          )}
        </p>
      </div>
    </div>
  )
}

export default KnowledgeBaseNeuralTopologyVisual
export { KnowledgeBaseNeuralTopologyVisual }
