import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface Props {
  location?: string
}

function LocationInsightCard({ location }: Props) {
  const cm = getClassMap()
  const { t } = useTranslation()
  if (!location) return null
  const displayLocation = location

  function handleMapClick() {
    const query = encodeURIComponent(displayLocation)
    window.open(
      `https://www.google.com/maps/search/?api=1&query=${query}`,
      '_blank',
      'noopener,noreferrer',
    )
  }

  return (
    <div
      className={cm.cn(
        cm.h(48),
        cm.position('relative'),
        cm.cornerRadius('2xl'),
        cm.overflow('hidden'),
        cm.when({ on: 'hover' }).shadow('2xl'),
        cm.when({ on: 'hover' }).shadowColor('on-surface', 5),
        cm.transition('all'),
        'group',
      )}
    >
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.w('full'),
          cm.h('full'),
          cm.flex({ align: 'center', justify: 'center' }),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientTo('primary-container'),
          cm.transition('transform'),
          cm.duration(700),
          cm.when({ group: 'hover' }).scale(110),
        )}
      >
        <span
          className={cm.cn(cm.iconGlyphFont, cm.textColor('white', 30))}
          style={{ fontSize: '5rem' }}
        >
          map
        </span>
      </div>
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.inset(0),
          cm.gradientDirection('t'),
          cm.gradientFrom('slate-900', 60),
          cm.gradientTo('transparent'),
        )}
      ></div>
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('bottom', 6),
          cm.offset('left', 6),
          cm.textColor('white'),
        )}
      >
        <div
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.opacity(80),
          )}
        >
          {t('locationInsightCard.merchantLocation', {}, { defaultValue: 'Merchant Location' })}
        </div>
        <div className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.fontFamily('headline'))}>
          {displayLocation}
        </div>
      </div>
      <div
        className={cm.cn(cm.position('absolute'), cm.offset('bottom', 6), cm.offset('right', 6))}
      >
        <button
          type="button"
          aria-label={t('locationInsightCard.openMap', {}, { defaultValue: 'Open map' })}
          className={cm.cn(
            cm.w(10),
            cm.h(10),
            cm.roundedFull,
            cm.flex({ align: 'center', justify: 'center' }),
            cm.cursorPointer,
            cm.bgColor('surface', 20),
            cm.backdropBlur('md'),
            cm.textColor('white'),
            cm.when({ on: 'hover' }).bgColor('surface'),
            cm.when({ on: 'hover' }).textColor('primary'),
            cm.transition('all'),
          )}
          onClick={handleMapClick}
        >
          <span className={cm.cn('material-symbols-outlined')} data-icon="map">
            map
          </span>
        </button>
      </div>
    </div>
  )
}

export default LocationInsightCard
export { LocationInsightCard }
