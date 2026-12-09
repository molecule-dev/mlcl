import React from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function AnnotationPin2() {
  const cm = getClassMap()
  const { t } = useTranslation()
  // A real button (mirrors AnnotationPin3): hover-only pins are unreachable
  // on touch screens — tap/click toggles the selected ring.
  const [selected, setSelected] = React.useState(false)
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={t(
        'annotationPin2.pinLabel',
        { number: 2 },
        { defaultValue: 'Annotation pin {{number}}' },
      )}
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center' }),
        cm.position('absolute'),
        cm.offset('top', { percent: 50 }),
        cm.offset('left', { percent: 55 }),
        'group',
      )}
      onClick={() => setSelected((s) => !s)}
    >
      <div
        className={cm.cn(
          cm.w(7),
          cm.h(7),
          cm.roundedFull,
          cm.flex({ align: 'center', justify: 'center' }),
          cm.textSize('xs'),
          cm.fontWeight('bold'),
          cm.bgColor('tertiary'),
          cm.borderWidth(2),
          cm.textColor('on-tertiary'),
          cm.fontFamily('label'),
          cm.shadow({ x: 0, y: 0, blur: 15, color: { rgb: [245, 158, 11], alpha: 0.5 } }),
          cm.zIndex(10),
          cm.when({ group: 'hover' }).scale(110),
          cm.transition('transform'),
          selected
            ? cm.cn(cm.borderColor('tertiary'), cm.ring(2), cm.ringColor('tertiary', 60))
            : cm.borderColor('surface'),
        )}
      >
        {t('annotationPin2.pinNumber', { number: 2 }, { defaultValue: '{{number}}' })}
      </div>
      <div
        className={cm.cn(
          cm.w(16),
          cm.h({ px: 1 }),
          cm.borderWidth(undefined, 'top'),
          cm.borderStyle('dashed'),
          cm.borderColor('tertiary', undefined, 50),
          cm.sp('ml', -14),
          cm.sp('mt', 3.5),
          cm.zIndex(0),
          cm.position('absolute'),
        )}
      ></div>
    </button>
  )
}

export default AnnotationPin2
export { AnnotationPin2 }
