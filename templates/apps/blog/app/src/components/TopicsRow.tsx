import { useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
function TopicsRow() {
  const { t } = useTranslation()
  const [activeTopic, setActiveTopic] = useState<string | null>(null)
  const cm = getClassMap()
  return (
    <>
      {/* Topics Row */}
      <section
        className={cm.cn(
          cm.sp('py', 12),
          cm.borderWidth(undefined, 'y'),
          cm.borderColor('outline-variant', undefined, 10),
        )}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.flex({ gap: 'sm' }),
            cm.overflow('auto', 'x'),
            cm.hideScrollbar,
            cm.whiteSpace('nowrap'),
          )}
        >
          <button
            type="button"
            aria-pressed={activeTopic === 'programming'}
            className={cm.cn(
              `${activeTopic === 'programming' ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'), cm.borderColor('primary')) : cm.cn(cm.bgColor('surface-container-low'), cm.textColor('on-surface-variant'), cm.borderColor('outline-variant', undefined, 20), cm.when({ on: 'hover' }).bgColor('surface-container-high'))}`,
              cm.sp('px', 5),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.cursorPointer,
              cm.sp('py', 2.5),
              cm.transition('colors'),
              cm.borderWidth(),
            )}
            onClick={() => setActiveTopic(activeTopic === 'programming' ? null : 'programming')}
          >
            {t('topicsRow.programming', {}, { defaultValue: 'Programming' })}
          </button>
          <button
            type="button"
            aria-pressed={activeTopic === 'dataScience'}
            className={cm.cn(
              `${activeTopic === 'dataScience' ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'), cm.borderColor('primary')) : cm.cn(cm.bgColor('surface-container-low'), cm.textColor('on-surface-variant'), cm.borderColor('outline-variant', undefined, 20), cm.when({ on: 'hover' }).bgColor('surface-container-high'))}`,
              cm.sp('px', 5),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.cursorPointer,
              cm.sp('py', 2.5),
              cm.transition('colors'),
              cm.borderWidth(),
            )}
            onClick={() => setActiveTopic(activeTopic === 'dataScience' ? null : 'dataScience')}
          >
            {t('topicsRow.dataScience', {}, { defaultValue: 'Data Science' })}
          </button>
          <button
            type="button"
            aria-pressed={activeTopic === 'technology'}
            className={cm.cn(
              `${activeTopic === 'technology' ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'), cm.borderColor('primary')) : cm.cn(cm.bgColor('surface-container-low'), cm.textColor('on-surface-variant'), cm.borderColor('outline-variant', undefined, 20), cm.when({ on: 'hover' }).bgColor('surface-container-high'))}`,
              cm.sp('px', 5),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.cursorPointer,
              cm.sp('py', 2.5),
              cm.transition('colors'),
              cm.borderWidth(),
            )}
            onClick={() => setActiveTopic(activeTopic === 'technology' ? null : 'technology')}
          >
            {t('topicsRow.technology', {}, { defaultValue: 'Technology' })}
          </button>
          <button
            type="button"
            aria-pressed={activeTopic === 'selfImprovement'}
            className={cm.cn(
              `${activeTopic === 'selfImprovement' ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'), cm.borderColor('primary')) : cm.cn(cm.bgColor('surface-container-low'), cm.textColor('on-surface-variant'), cm.borderColor('outline-variant', undefined, 20), cm.when({ on: 'hover' }).bgColor('surface-container-high'))}`,
              cm.sp('px', 5),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.cursorPointer,
              cm.sp('py', 2.5),
              cm.transition('colors'),
              cm.borderWidth(),
            )}
            onClick={() =>
              setActiveTopic(activeTopic === 'selfImprovement' ? null : 'selfImprovement')
            }
          >
            {t('topicsRow.selfImprovement', {}, { defaultValue: 'Self Improvement' })}
          </button>
          <button
            type="button"
            aria-pressed={activeTopic === 'writing'}
            className={cm.cn(
              `${activeTopic === 'writing' ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'), cm.borderColor('primary')) : cm.cn(cm.bgColor('surface-container-low'), cm.textColor('on-surface-variant'), cm.borderColor('outline-variant', undefined, 20), cm.when({ on: 'hover' }).bgColor('surface-container-high'))}`,
              cm.sp('px', 5),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.cursorPointer,
              cm.sp('py', 2.5),
              cm.transition('colors'),
              cm.borderWidth(),
            )}
            onClick={() => setActiveTopic(activeTopic === 'writing' ? null : 'writing')}
          >
            {t('topicsRow.writing', {}, { defaultValue: 'Writing' })}
          </button>
          <button
            type="button"
            aria-pressed={activeTopic === 'relationships'}
            className={cm.cn(
              `${activeTopic === 'relationships' ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'), cm.borderColor('primary')) : cm.cn(cm.bgColor('surface-container-low'), cm.textColor('on-surface-variant'), cm.borderColor('outline-variant', undefined, 20), cm.when({ on: 'hover' }).bgColor('surface-container-high'))}`,
              cm.sp('px', 5),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.cursorPointer,
              cm.sp('py', 2.5),
              cm.transition('colors'),
              cm.borderWidth(),
            )}
            onClick={() => setActiveTopic(activeTopic === 'relationships' ? null : 'relationships')}
          >
            {t('topicsRow.relationships', {}, { defaultValue: 'Relationships' })}
          </button>
          <button
            type="button"
            aria-pressed={activeTopic === 'machineLearning'}
            className={cm.cn(
              `${activeTopic === 'machineLearning' ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'), cm.borderColor('primary')) : cm.cn(cm.bgColor('surface-container-low'), cm.textColor('on-surface-variant'), cm.borderColor('outline-variant', undefined, 20), cm.when({ on: 'hover' }).bgColor('surface-container-high'))}`,
              cm.sp('px', 5),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.cursorPointer,
              cm.sp('py', 2.5),
              cm.transition('colors'),
              cm.borderWidth(),
            )}
            onClick={() =>
              setActiveTopic(activeTopic === 'machineLearning' ? null : 'machineLearning')
            }
          >
            {t('topicsRow.machineLearning', {}, { defaultValue: 'Machine Learning' })}
          </button>
          <button
            type="button"
            aria-pressed={activeTopic === 'visualArts'}
            className={cm.cn(
              `${activeTopic === 'visualArts' ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'), cm.borderColor('primary')) : cm.cn(cm.bgColor('surface-container-low'), cm.textColor('on-surface-variant'), cm.borderColor('outline-variant', undefined, 20), cm.when({ on: 'hover' }).bgColor('surface-container-high'))}`,
              cm.sp('px', 5),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.cursorPointer,
              cm.sp('py', 2.5),
              cm.transition('colors'),
              cm.borderWidth(),
            )}
            onClick={() => setActiveTopic(activeTopic === 'visualArts' ? null : 'visualArts')}
          >
            {t('topicsRow.visualArts', {}, { defaultValue: 'Visual Arts' })}
          </button>
          <button
            type="button"
            aria-pressed={activeTopic === 'curation'}
            className={cm.cn(
              `${activeTopic === 'curation' ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'), cm.borderColor('primary')) : cm.cn(cm.bgColor('surface-container-low'), cm.textColor('on-surface-variant'), cm.borderColor('outline-variant', undefined, 20), cm.when({ on: 'hover' }).bgColor('surface-container-high'))}`,
              cm.sp('px', 5),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.cursorPointer,
              cm.sp('py', 2.5),
              cm.transition('colors'),
              cm.borderWidth(),
            )}
            onClick={() => setActiveTopic(activeTopic === 'curation' ? null : 'curation')}
          >
            {t('topicsRow.curation', {}, { defaultValue: 'Curation' })}
          </button>
        </div>
      </section>
    </>
  )
}

export default TopicsRow
export { TopicsRow }
