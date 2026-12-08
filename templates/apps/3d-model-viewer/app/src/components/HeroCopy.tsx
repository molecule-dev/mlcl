import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
interface HeroCopyProps {
  modelCount?: number | null
}
function HeroCopy({ modelCount }: HeroCopyProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.w('full'),
        cm.flex({ direction: 'col', gap: 8 }),
        cm.when({ from: 'lg' }).w('5/12'),
      )}
    >
      <h1
        className={cm.cn(
          cm.textSize('5xl'),
          cm.when({ from: 'md' }).textSize({ rem: 3.5 }),
          cm.lineHeight('tight'),
          cm.fontFamily('headline'),
          cm.fontWeight('extrabold'),
          cm.letterSpacing({ em: -0.02 }),
          cm.textColor('on-surface'),
        )}
      >
        {t('heroCopy.headline', {}, { defaultValue: 'Every surface tells a story' })}
      </h1>
      <p
        className={cm.cn(
          cm.textSize('lg'),
          cm.textColor('on-surface-variant'),
          cm.fontFamily('body'),
        )}
      >
        {t(
          'heroCopy.description',
          {},
          {
            defaultValue:
              'The premium 3D model viewer designed for creators. Annotate, embed, and showcase your work with uncompromising visual fidelity.',
          },
        )}
      </p>
      <div className={cm.cn(cm.flex({ wrap: 'wrap', gap: 4 }), cm.sp('mt', 2))}>
        <Link
          className={cm.cn(
            'primary-gradient',
            cm.textColor('on-primary'),
            cm.sp('px', 8),
            cm.sp('py', 3),
            cm.cornerRadius('xl'),
            cm.textSize('base'),
            cm.fontWeight('semibold'),
            'shadow-ambient',
            cm.when({ on: 'hover' }).shadow('lg'),
            '',
            cm.when({ on: 'hover' }).scale({ ratio: 0.98 }),
            cm.transition('all'),
          )}
          to="/signup"
        >
          {t('heroCopy.getStarted', {}, { defaultValue: 'Get Started' })}
        </Link>
        <Link
          className={cm.cn(
            cm.flex({ align: 'center', gap: 2 }),
            cm.sp('px', 8),
            cm.sp('py', 3),
            cm.textSize('base'),
            cm.fontWeight('medium'),
            'ghost-border',
            cm.bgColor('surface-container-low'),
            cm.textColor('on-surface'),
            cm.when({ on: 'hover' }).bgColor('surface-container'),
            cm.cornerRadius('xl'),
            cm.transition('all'),
          )}
          to="/models"
        >
          <span className="material-symbols-outlined" data-icon="play_circle">
            play_circle
          </span>
          {t('heroCopy.watchDemo', {}, { defaultValue: 'Watch Demo' })}
        </Link>
      </div>
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 4 }),
          cm.sp('mt', 4),
          cm.textSize('sm'),
          cm.textColor('on-surface-variant'),
        )}
      >
        <span className={cm.cn(cm.flex(), cm.spaceBetween(-2, 'horizontal'))}>
          <img
            alt=""
            className={cm.cn(
              cm.w(8),
              cm.h(8),
              cm.roundedFull,
              cm.borderWidth(2),
              cm.borderColor('surface'),
              cm.objectFit('cover'),
            )}
            data-alt="Close up portrait of a young woman with natural makeup looking at camera"
            src="https://picsum.photos/seed/HeroCopy-1/1200/800"
          />
          <img
            alt=""
            className={cm.cn(
              cm.w(8),
              cm.h(8),
              cm.roundedFull,
              cm.borderWidth(2),
              cm.borderColor('surface'),
              cm.objectFit('cover'),
            )}
            data-alt="Close up portrait of a young man with a slight smile looking at camera"
            src="https://picsum.photos/seed/HeroCopy-2/1200/800"
          />
          <img
            alt=""
            className={cm.cn(
              cm.w(8),
              cm.h(8),
              cm.roundedFull,
              cm.borderWidth(2),
              cm.borderColor('surface'),
              cm.objectFit('cover'),
            )}
            data-alt="Close up portrait of a smiling woman looking at camera"
            src="https://picsum.photos/seed/HeroCopy-3/1200/800"
          />
        </span>
        <span>
          {t(
            'heroCopy.joinCreators',
            { count: modelCount != null ? modelCount.toLocaleString() : '10,000' },
            { defaultValue: 'Join {{count}}+ creators' },
          )}
        </span>
      </div>
    </div>
  )
}

export default HeroCopy
export { HeroCopy }
