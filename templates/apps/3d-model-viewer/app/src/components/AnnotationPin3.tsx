import React from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function AnnotationPin3() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [selected, setSelected] = React.useState(false)
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={t(
        'annotationPin3.pinLabel',
        { number: 3 },
        { defaultValue: 'Annotation pin {{number}}' },
      )}
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center' }),
        cm.cursorPointer,
        cm.position('absolute'),
        cm.offset('top', { percent: 65 }),
        cm.offset('left', { percent: 40 }),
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
        3
      </div>
      <div
        className={cm.cn(
          cm.h(12),
          cm.w({ px: 1 }),
          cm.borderWidth(undefined, 'left'),
          cm.borderStyle('dashed'),
          cm.borderColor('tertiary', undefined, 50),
          cm.sp('mb', 7),
          cm.zIndex(0),
          cm.position('absolute'),
          cm.offset('bottom', 0),
        )}
      ></div>
    </button>
  )
}

export default AnnotationPin3
export { AnnotationPin3 }
