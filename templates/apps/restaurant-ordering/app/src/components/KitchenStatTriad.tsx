import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface KitchenStat {
  /** Stable key used for i18n + React keys (e.g. 'orders', 'avgTicket'). */
  key: string
  /** Display label (will be looked up via t('kitchenStatTriad.<key>') with this as default). */
  label: string
  /** Pre-formatted display value (e.g. '$1,240.50', '42'). */
  value: string
  /** Optional secondary line below the value (e.g. '+12% vs yesterday'). */
  delta?: string
  /** Direction of trend chip — controls icon and color. */
  deltaDirection?: 'up' | 'down' | 'neutral'
  /** Material symbol to show in the icon chip. */
  icon: string
  /** Tailwind class for the icon tint (e.g. 'text-primary', 'text-success'). */
  tint: string
}

interface KitchenStatTriadProps {
  stats: ReadonlyArray<KitchenStat>
}

/**
 * Three-up KPI section — surface-container-lowest cards with icon chip in
 * white-shadow square, uppercase 10px label, 3xl extrabold value, and an
 * optional delta chip.
 *
 * Translated from banking-dashboard's AccountsTriad (which in turn was
 * translated from personal-finance's DashboardAccountOverview pattern).
 */
export function KitchenStatTriad({ stats }: KitchenStatTriadProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  if (stats.length === 0) return null

  const colsClass =
    stats.length === 4
      ? cm.cn(
          cm.gridColumns(1),
          cm.when({ from: 'sm' }).gridColumns(2),
          cm.when({ from: 'lg' }).gridColumns(4),
        )
      : cm.cn(cm.gridColumns(1), cm.when({ from: 'md' }).gridColumns(3))

  return (
    <section className={cm.cn(cm.grid({ gap: 'lg' }), colsClass)}>
      {stats.map((s) => (
        <div
          key={s.key}
          className={cm.cn(
            cm.sp('p', 6),
            cm.display('block'),
            cm.bgColor('surface-container-low'),
            cm.cornerRadius('2xl'),
            cm.when({ on: 'hover' }).bgColor('surface-container-lowest'),
            cm.when({ on: 'hover' }).translateY(-0.5),
            cm.transition('all'),
            'group',
          )}
        >
          <div className={cm.cn(cm.flex({ justify: 'between', align: 'start' }), cm.sp('mb', 6))}>
            <div
              className={cm.cn(
                cm.sp('p', 3),
                s.tint,
                cm.bgColor('surface'),
                cm.cornerRadius('xl'),
                cm.shadow('sm'),
                cm.when({ group: 'hover' }).scale(110),
                cm.transition('transform'),
              )}
            >
              <span className={cm.cn('material-symbols-outlined')} aria-hidden="true">
                {s.icon}
              </span>
            </div>
            {s.delta && (
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.sp('px', 2),
                  cm.sp('py', 1),
                  cm.roundedFull,
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  s.deltaDirection === 'down'
                    ? cm.cn(cm.bgColor('error-container'), cm.textColor('on-error-container'))
                    : s.deltaDirection === 'neutral'
                      ? cm.cn(cm.bgColor('surface-container'), cm.textColor('on-surface-variant'))
                      : cm.cn(
                          cm.bgColor('success-container'),
                          cm.textColor('on-success-container'),
                        ),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xs'))} aria-hidden="true">
                  {s.deltaDirection === 'down'
                    ? 'trending_down'
                    : s.deltaDirection === 'neutral'
                      ? 'trending_flat'
                      : 'trending_up'}
                </span>
                {s.delta}
              </span>
            )}
          </div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.sp('mb', 1),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(`kitchenStatTriad.${s.key}`, {}, { defaultValue: s.label })}
          </p>
          <p
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.tabularNumbers,
              cm.fontFamily('display'),
            )}
          >
            {s.value}
          </p>
        </div>
      ))}
    </section>
  )
}
