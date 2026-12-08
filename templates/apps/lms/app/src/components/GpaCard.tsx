import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export default function GpaCard({ gpa }: { gpa?: string | null }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.sp('p', 6),
        cm.when({ from: 'md' }).columnSpan(1),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 10),
        cm.position('relative'),
        cm.overflow('hidden'),
        'group',
      )}
    >
      <div
        className={cm.cn(
          cm.roundedFull,
          cm.w(24),
          cm.h(24),
          cm.position('absolute'),
          cm.offset('right', -4),
          cm.offset('top', -4),
          cm.bgColor('primary', 5),
          cm.blur('2xl'),
          cm.when({ group: 'hover' }).scale(125),
          cm.transition('transform'),
          cm.duration(700),
        )}
      ></div>
      <h3
        className={cm.cn(
          cm.sp('mb', 6),
          cm.textColor('on-surface-variant'),
          cm.fontFamily('label'),
          cm.textSize({ px: 10 }),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
        )}
      >
        {t('gpaCard.title', {}, { defaultValue: 'CUMULATIVE GPA' })}
      </h3>
      <div className={cm.cn(cm.w(40), cm.h(40), cm.position('relative'))}>
        {/* Progress Ring */}
        <svg className={cm.cn(cm.w('full'), cm.h('full'), '', cm.rotate(-90))}>
          <circle
            className={cm.cn(cm.textColor('foreground-tertiary'))}
            cx="80"
            cy="80"
            fill="transparent"
            r="70"
            stroke="currentColor"
            strokeWidth="8"
          ></circle>
          <circle
            className={cm.cn(cm.textColor('primary-container'))}
            cx="80"
            cy="80"
            fill="transparent"
            r="70"
            stroke="currentColor"
            strokeDasharray="440"
            strokeDashoffset={gpa ? Math.round(440 * (1 - Number(gpa) / 4)) : 440}
            strokeLinecap="round"
            strokeWidth="12"
          ></circle>
        </svg>
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
            cm.position('absolute'),
            cm.inset(0),
          )}
        >
          <span
            className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.fontFamily('headline'))}
          >
            {gpa ?? t('gpaCard.placeholder', {}, { defaultValue: '—' })}
          </span>
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('foreground-tertiary'),
            )}
          >
            {t('gpaCard.scale', { max: '4.0' }, { defaultValue: '/ {{max}}' })}
          </span>
        </div>
      </div>
    </div>
  )
}
export { GpaCard }
