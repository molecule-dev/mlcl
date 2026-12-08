import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export default function DashboardHeroHeader() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'end', justify: 'between', wrap: 'wrap' }),
        cm.columnGap(6),
        cm.rowGap(4),
      )}
    >
      <div>
        <h2
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.textColor('on-surface'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('dashboardHeroHeader.title', {}, { defaultValue: 'Support Dashboard' })}
        </h2>
        <p
          className={cm.cn(
            cm.sp('mt', 1),
            cm.fontWeight('medium'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t(
            'dashboardHeroHeader.subtitle',
            {},
            { defaultValue: 'Overview of your active workspace performance' },
          )}
        </p>
      </div>
      <div
        className={cm.cn(
          cm.flex({ align: 'center', wrap: 'wrap' }),
          cm.gap(2),
          cm.textSize('sm'),
          cm.fontWeight('medium'),
          cm.textColor('on-surface-variant'),
        )}
      >
        <span
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.roundedFull,
            cm.bgColor('surface-container-high'),
          )}
        >
          {t(
            'dashboardHeroHeader.timeRange',
            { hours: 24 },
            { defaultValue: 'Last {{hours}} hours' },
          )}
        </span>
        <span
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.roundedFull,
            cm.bgColor('surface-container'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 20),
          )}
        >
          {t(
            'dashboardHeroHeader.autoRefresh',
            { status: t('common.on', {}, { defaultValue: 'On' }) },
            { defaultValue: 'Auto-refresh: {{status}}' },
          )}
        </span>
      </div>
    </div>
  )
}
export { DashboardHeroHeader }
