import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
function GoalsEmptyStateCta({ onAddGoal }: { onAddGoal?: () => void }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <section
      className={cm.cn(
        cm.sp('p', 12),
        cm.textCenter,
        cm.bgColor('surface-container-low'),
        cm.cornerRadius('3xl'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
      data-mol-id="empty-state-cta"
    >
      <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
        <div
          className={cm.cn(
            cm.w(20),
            cm.h(20),
            cm.roundedFull,
            cm.flex({ align: 'center', justify: 'center' }),
            cm.mxAuto,
            cm.sp('mb', 6),
            cm.bgColor('surface'),
            cm.shadow('sm'),
          )}
        >
          <span
            className={cm.cn(cm.textSize('4xl'), cm.iconGlyphFont, cm.textColor('success'))}
            data-icon="target"
          >
            ads_click
          </span>
        </div>
        <h3
          className={cm.cn(
            cm.textSize('2xl'),
            cm.fontWeight('bold'),
            cm.sp('mb', 3),
            cm.textColor('on-surface'),
          )}
        >
          {t('goalsEmptyStateCta.heading', {}, { defaultValue: 'Set your first financial goal' })}
        </h3>
        <p
          className={cm.cn(
            cm.maxW('sm'),
            cm.mxAuto,
            cm.sp('mb', 8),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t(
            'goalsEmptyStateCta.description',
            {},
            {
              defaultValue:
                "Whether it's a dream home, a peaceful retirement, or a new venture, start planning your future today.",
            },
          )}
        </p>
        <button
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.sp('px', 8),
            cm.sp('py', 3),
            cm.bgColor('surface'),
            cm.textColor('success'),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('emerald-100'),
            cm.when({ on: 'hover' }).bgColor('success-light'),
            cm.transition('colors'),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
          )}
          onClick={onAddGoal}
        >
          <span className={cm.cn('material-symbols-outlined')} data-icon="rocket_launch">
            rocket_launch
          </span>

          {t('goalsEmptyStateCta.cta', {}, { defaultValue: 'Get Started Now' })}
        </button>
      </div>
      {/* Abstract background graphic */}
      <div
        className={cm.cn(
          cm.w(80),
          cm.h(80),
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('bottom', -20),
          cm.offset('right', -20),
          cm.bgColor('success-light', 30),
          cm.blur('3xl'),
        )}
      ></div>
      <div
        className={cm.cn(
          cm.w(60),
          cm.h(60),
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('top', -20),
          cm.offset('left', -20),
          cm.bgColor('secondary-fixed', 20),
          cm.blur('3xl'),
        )}
      ></div>
    </section>
  )
}

export default GoalsEmptyStateCta
export { GoalsEmptyStateCta }
