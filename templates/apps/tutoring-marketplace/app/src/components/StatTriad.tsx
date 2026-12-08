import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Triad of summary KPI cards — icon chip, uppercase 10px label, big
 * extrabold value, optional trend caption. Hover lifts the card.
 *
 * Translated from personal-finance DashboardAccountOverview / lms KpiCard.
 */

export type StatTriadItem = {
  key: string
  icon: string
  label: string
  value: string
  trend?: string
  tone?: 'primary' | 'success' | 'warning' | 'verified'
}

const toneClasses: Record<NonNullable<StatTriadItem['tone']>, string> = {
  get primary() {
    return getClassMap().cn(
      getClassMap().bgColor('primary-container'),
      getClassMap().textColor('on-primary-container'),
    )
  },
  get success() {
    return getClassMap().cn(
      getClassMap().bgColor('success-light'),
      getClassMap().textColor('success'),
    )
  },
  get warning() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-light'),
      getClassMap().textColor('warning'),
    )
  },
  get verified() {
    return getClassMap().cn(
      getClassMap().bgColor('teal-100'),
      getClassMap().textColor('teal-800'),
      getClassMap().when({ dark: true }).bgColor('teal-900', 30),
      getClassMap().when({ dark: true }).textColor('teal-200'),
    )
  },
}

export type StatTriadProps = {
  items: StatTriadItem[]
}

export function StatTriad({ items }: StatTriadProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.grid({ cols: 1, gap: 'lg' }),
        cm.when({ from: 'sm' }).gridColumns(2),
        cm.when({ from: 'lg' }).gridColumns(3),
      )}
    >
      {items.map((item) => (
        <div
          key={item.key}
          className={cm.cn(
            cm.sp('p', 6),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 10),
            cm.shadow('sm'),
            cm.transition('all'),
            cm.when({ on: 'hover' }).translateY(-0.5),
            cm.when({ on: 'hover' }).shadow('md'),
            cm.accentCard({ tone: 'primary' }),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 4))}>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.w(10),
                cm.h(10),
                cm.cornerRadius('xl'),
                toneClasses[item.tone ?? 'primary'],
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>{item.icon}</span>
            </div>
            {item.trend && (
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface-variant'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
                style={{ fontSize: '0.625rem' }}
              >
                {item.trend}
              </span>
            )}
          </div>
          <p
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.accentCardLabel({ tone: 'primary' }),
            )}
            style={{ fontSize: '0.625rem' }}
          >
            {t(`statTriad.label.${item.key}`, {}, { defaultValue: item.label })}
          </p>
          <p
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('bold'),
              cm.sp('mt', 1),
              cm.fontFamily('display'),
              cm.letterSpacing('tight'),
              cm.tabularNumbers,
            )}
          >
            {item.value}
          </p>
        </div>
      ))}
    </div>
  )
}

export default StatTriad
