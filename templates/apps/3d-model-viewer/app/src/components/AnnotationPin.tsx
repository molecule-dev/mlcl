import React from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function AnnotationPin() {
  const cm = getClassMap()
  const { t } = useTranslation()
  // A real button (mirrors AnnotationPin3): hover-only tooltips are
  // unreachable on touch screens — tap/click toggles the note instead.
  const [selected, setSelected] = React.useState(false)
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={t(
        'annotationPin.pinLabel',
        { number: 1 },
        { defaultValue: 'Annotation pin {{number}}' },
      )}
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center' }),
        cm.cursorPointer,
        cm.position('absolute'),
        cm.offset('top', { percent: 30 }),
        cm.offset('left', { percent: 45 }),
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
        {t('annotationPin.pinNumber', { number: 1 }, { defaultValue: '{{number}}' })}
      </div>
      <div
        className={cm.cn(
          cm.h(16),
          cm.w({ px: 1 }),
          cm.borderWidth(undefined, 'left'),
          cm.borderStyle('dashed'),
          cm.borderColor('tertiary', undefined, 50),
          cm.sp('mt', -2),
          cm.zIndex(0),
        )}
      ></div>
      <div
        className={cm.cn(
          cm.sp('p', 3),
          selected
            ? cm.opacity(100)
            : cm.cn(cm.opacity(0), cm.when({ group: 'hover' }).opacity(100)),
          cm.position('absolute'),
          cm.offset('top', 8),
          cm.offset('left', 4),
          cm.bgColor('surface-container-highest', 90),
          cm.backdropBlur('md'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 15),
          cm.cornerRadius('lg'),
          cm.shadow('2xl'),
          cm.shadowColor('black', 40),
          cm.minW({ px: 150 }),
          cm.transition('all'),
          cm.duration(200),
          cm.pointerEvents('none'),
          cm.zIndex(20),
        )}
      >
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.sp('mb', 1),
            cm.fontFamily('label'),
            cm.textColor('tertiary'),
            cm.display('block'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wider'),
          )}
        >
          {t('annotationPin.regionLabel', {}, { defaultValue: 'Horn Base' })}
        </span>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.textColor('on-surface-variant'),
            cm.fontFamily('body'),
          )}
        >
          {t(
            'annotationPin.stressPointNote',
            { level: 3 },
            { defaultValue: 'Subdivision level {{level}} stress points detected.' },
          )}
        </p>
      </div>
    </button>
  )
}

export default AnnotationPin
export { AnnotationPin }
