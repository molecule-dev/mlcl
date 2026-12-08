import { useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function DashboardPageHeader() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [activeRange, setActiveRange] = useState<'realtime' | 'last24h'>('realtime')

  return (
    <section className={cm.cn(cm.flex({ justify: 'between', align: 'end' }))}>
      <div className={cm.stack(2)}>
        <h1
          className={cm.cn(
            cm.textSize('2xl'),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('dashboardPageHeader.title', {}, { defaultValue: 'Architect Overview' })}
        </h1>
        <p className={cm.cn(cm.textColor('on-surface-variant'))}>
          {t(
            'dashboardPageHeader.subtitle',
            {},
            { defaultValue: 'Monitoring your neural agents across all active platforms.' },
          )}
        </p>
      </div>
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.sp('p', 1),
          cm.bgColor('surface-container-low'),
          cm.cornerRadius('lg'),
        )}
      >
        <button
          className={
            activeRange === 'realtime'
              ? cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.bgColor('surface'),
                  cm.shadow('sm'),
                  cm.cornerRadius('md'),
                )
              : cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface-variant'),
                )
          }
          aria-pressed={activeRange === 'realtime'}
          onClick={() => setActiveRange('realtime')}
        >
          {t('dashboardPageHeader.rangeRealtime', {}, { defaultValue: 'Real-time' })}
        </button>
        <button
          className={
            activeRange === 'last24h'
              ? cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.bgColor('surface'),
                  cm.shadow('sm'),
                  cm.cornerRadius('md'),
                )
              : cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface-variant'),
                )
          }
          aria-pressed={activeRange === 'last24h'}
          onClick={() => setActiveRange('last24h')}
        >
          {t('dashboardPageHeader.rangeLast24h', {}, { defaultValue: 'Last 24h' })}
        </button>
      </div>
    </section>
  )
}

export default DashboardPageHeader
export { DashboardPageHeader }
