import React from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function AnnotationPin4() {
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
        'annotationPin4.pinLabel',
        { number: 4 },
        { defaultValue: 'Annotation pin {{number}}' },
      )}
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center' }),
        cm.cursorPointer,
        cm.position('absolute'),
        cm.offset('top', { percent: 40 }),
        cm.offset('left', { percent: 35 }),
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
        {t('annotationPin4.pinNumber', { number: 4 }, { defaultValue: '{{number}}' })}
      </div>
    </button>
  )
}

export default AnnotationPin4
export { AnnotationPin4 }
