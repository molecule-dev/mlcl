import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface FeatureCardProps {
  icon?: string
  title?: string
  description?: string
}

function FeatureCard({
  icon = 'view_in_ar',
  title: titleProp,
  description: descProp,
}: FeatureCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const title = titleProp ?? t('featureCard.title', {}, { defaultValue: 'Immersive viewer' })
  const description =
    descProp ??
    t(
      'featureCard.description',
      {},
      {
        defaultValue:
          'Lightning-fast WebGL rendering that handles complex millions of polygons with buttery smooth 60fps performance.',
      },
    )
  return (
    <div
      className={cm.cn(
        cm.sp('p', 8),
        cm.bgColor('surface-container-low'),
        'ghost-border',
        cm.cornerRadius('xl'),
        cm.when({ on: 'hover' }).bgColor('surface-container'),
        cm.transition('colors'),
        cm.duration(300),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.w(12),
          cm.h(12),
          cm.sp('mb', 6),
          cm.textPrimary,
          cm.bgColor('primary-fixed'),
          cm.cornerRadius('xl'),
        )}
      >
        <span className="material-symbols-outlined" data-weight="fill">
          {icon}
        </span>
      </div>
      <h3
        className={cm.cn(
          cm.textSize('lg'),
          cm.fontWeight('bold'),
          cm.sp('mb', 2),
          cm.textColor('on-surface'),
        )}
      >
        {title}
      </h3>
      <p
        className={cm.cn(
          cm.textSize('sm'),
          cm.textColor('on-surface-variant'),
          cm.lineHeight('relaxed'),
        )}
      >
        {description}
      </p>
    </div>
  )
}

export default FeatureCard
export { FeatureCard }
