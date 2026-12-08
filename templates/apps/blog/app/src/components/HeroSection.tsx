import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
function HeroSection() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <section
      className={cm.cn(
        cm.sp('px', 6),
        cm.sp('py', 24),
        cm.when({ from: 'md' }).sp('py', 36),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('outline-variant', undefined, 10),
      )}
    >
      <div className={cm.cn(cm.maxW('7xl'), cm.mxAuto, cm.textCenter)}>
        <h1
          className={cm.cn(
            cm.sp('mb', 8),
            cm.fontFamily('headline'),
            cm.textSize('6xl'),
            cm.when({ from: 'md' }).textSize('8xl'),
            cm.when({ from: 'lg' }).textSize('9xl'),
            cm.letterSpacing('tight'),
            cm.lineHeight({ ratio: 0.9 }),
            cm.textColor('on-surface'),
          )}
        >
          {t('heroSection.headline', {}, { defaultValue: 'Human stories & ideas.' })}
        </h1>
        <p
          className={cm.cn(
            cm.textSize('xl'),
            cm.maxW('2xl'),
            cm.mxAuto,
            cm.sp('mb', 10),
            cm.fontFamily('body'),
            cm.when({ from: 'md' }).textSize('2xl'),
            cm.textColor('on-surface-variant'),
            cm.italic,
          )}
        >
          {t(
            'heroSection.subtitle',
            {},
            { defaultValue: 'A place to read, write, and deepen your understanding' },
          )}
        </p>
        <Link to="/signup" className={cm.fvd454b8c2}>
          {t('heroSection.cta', {}, { defaultValue: 'Start reading' })}
        </Link>
      </div>
    </section>
  )
}

export default HeroSection
export { HeroSection }
