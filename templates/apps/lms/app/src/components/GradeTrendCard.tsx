import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function GradeTrendCard({ barData = [] }: { barData?: number[] }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.sp('p', 6),
        cm.when({ from: 'md' }).columnSpan(2),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 10),
        'group',
      )}
    >
      <div className={cm.cn(cm.flex({ justify: 'between', align: 'start' }), cm.sp('mb', 4))}>
        <div>
          <h3
            className={cm.cn(
              cm.fontFamily('label'),
              cm.textColor('on-surface-variant'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            {t('gradeTrendCard.sectionLabel', {}, { defaultValue: 'PERFORMANCE TREND' })}
          </h3>
          <p
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('bold'),
              cm.sp('mt', 1),
              cm.fontFamily('headline'),
            )}
          >
            {t('gradeTrendCard.title', {}, { defaultValue: 'Consistency Analysis' })}
          </p>
        </div>
      </div>
      <div
        className={cm.cn(
          cm.flex1,
          cm.flex({ align: 'end', justify: 'between' }),
          cm.sp('pb', 2),
          cm.gap(2),
          cm.minH({ px: 160 }),
        )}
      >
        {barData.length === 0 ? (
          <div
            className={cm.cn(
              cm.w('full'),
              cm.flex({ align: 'center', justify: 'center' }),
              cm.h(24),
              cm.cornerRadius('xl'),
              cm.bgColor('primary', 5),
              cm.textColor('on-surface-variant'),
              cm.textSize('xs'),
            )}
            data-mol-id="grade-trend-empty"
          >
            {t(
              'gradeTrendCard.empty',
              {},
              { defaultValue: 'Submit assignments to see your performance trend.' },
            )}
          </div>
        ) : (
          <div
            className={cm.cn(
              cm.w('full'),
              cm.h(24),
              cm.flex({ align: 'end' }),
              cm.sp('px', 2),
              cm.bgColor('primary', 5),
              cm.cornerRadius('xl'),
              cm.position('relative'),
              cm.overflow('hidden'),
              cm.gap(1.5),
            )}
          >
            {barData.map((pct, i, arr) => (
              <div
                key={i}
                className={cm.cn(
                  cm.flexFactor(1),
                  cm.cornerRadius('sm', 'top'),
                  cm.transition('all'),
                  cm.duration(500),
                  i === arr.length - 1
                    ? cm.bgColor('primary-container')
                    : cm.bgColor('primary', 50),
                )}
                style={{ height: `${pct}%` }}
              />
            ))}
          </div>
        )}
      </div>
      {barData.length > 0 ? (
        <div
          className={cm.cn(
            cm.flex({ justify: 'between' }),
            cm.sp('mt', 4),
            cm.fontWeight('bold'),
            cm.sp('px', 2),
            cm.textSize({ px: 10 }),
            cm.textColor('on-surface-variant'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
          )}
        >
          <span>
            {t(
              'gradeTrendCard.assignmentLabel',
              { number: 1 },
              { defaultValue: 'Assignment {{number}}' },
            )}
          </span>
          <span>
            {t(
              'gradeTrendCard.assignmentLabel',
              { number: barData.length },
              { defaultValue: 'Assignment {{number}}' },
            )}
          </span>
        </div>
      ) : null}
    </div>
  )
}

export default GradeTrendCard
export { GradeTrendCard }
