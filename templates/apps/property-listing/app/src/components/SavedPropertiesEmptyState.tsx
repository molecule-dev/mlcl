import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function SavedPropertiesEmptyState() {
  const { t } = useTranslation()
  const cm = getClassMap()

  return (
    <section
      className={cm.cn(
        cm.textCenter,
        cm.sp('py', 24),
        cm.bgColor('surface-container-low'),
        cm.cornerRadius({ rem: 2 }),
      )}
      data-mol-id="empty-state-01"
    >
      <div className={cm.cn(cm.maxW('md'), cm.mxAuto, cm.sp('px', 6))}>
        <div
          className={cm.cn(
            cm.w(24),
            cm.h(24),
            cm.roundedFull,
            cm.flex({ align: 'center', justify: 'center' }),
            cm.mxAuto,
            cm.sp('mb', 8),
            cm.surface,
            cm.shadow('sm'),
          )}
        >
          <span
            className={cm.cn(cm.textSize('5xl'), cm.iconGlyphFont, cm.textColor('outline-variant'))}
          >
            favorite
          </span>
        </div>
        <h2
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('bold'),
            cm.sp('mb', 4),
            cm.fontFamily('headline'),
            cm.textColor('on-surface'),
          )}
        >
          {t('saved.emptyTitle', {}, { defaultValue: 'Start saving properties' })}
        </h2>
        <p
          className={cm.cn(
            cm.sp('mb', 10),
            cm.textColor('on-surface-variant'),
            cm.lineHeight('relaxed'),
          )}
        >
          {t(
            'saved.emptyDescription',
            {},
            {
              defaultValue:
                'Keep track of the homes you love. Click the heart icon on any listing to save it here for later.',
            },
          )}
        </p>
        <Link
          to="/"
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.sp('px', 10),
            cm.sp('py', 4),
            cm.fontWeight('bold'),
            cm.textSize('lg'),
            cm.roundedFull,
            cm.display('inline-flex'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-container'),
            cm.textColor('on-primary'),
            cm.transition('all'),
            cm.duration(200),
            cm.when({ on: 'hover' }).opacity(90),
            cm.when({ on: 'active' }).scale(95),
            cm.shadow('lg'),
            cm.shadowColor('primary', 10),
          )}
          style={{ textDecoration: 'none' }}
        >
          {t('saved.browseListings', {}, { defaultValue: 'Browse Properties' })}
        </Link>
      </div>
    </section>
  )
}

export { SavedPropertiesEmptyState }
export default SavedPropertiesEmptyState
