import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { fmtCompact } from '../lib/money.js'

interface PayrollKpiTriadProps {
  activeEmployees: number
  annualPayroll: number
  ytdTaxesWithheld: number
  /** ISO 8601 date for the next pay-run pay-date. */
  nextPayDate: string | null
}

/**
 * Triad/quad of KPI cards — uppercase 10px tracking-widest label,
 * extrabold value, semantic-tinted icon chip, hover lift. Each card has
 * a colored top border accent.
 *
 * Translated from crm/KpiCard.tsx + banking-dashboard/AccountsTriad.tsx.
 */
export function PayrollKpiTriad({
  activeEmployees,
  annualPayroll,
  ytdTaxesWithheld,
  nextPayDate,
}: PayrollKpiTriadProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const cards = [
    {
      key: 'employees',
      defaultLabel: 'Active employees',
      icon: 'group',
      tint: cm.cn(cm.textColor('primary'), cm.bgColor('primary', 10)),
      accentBorder: cm.borderColor('primary', 'top'),
      value: activeEmployees.toLocaleString(),
      sub: t('payrollKpiTriad.employeesSub', {}, { defaultValue: 'On the next pay run' }),
    },
    {
      key: 'annualPayroll',
      defaultLabel: 'Annual payroll',
      icon: 'payments',
      tint: cm.cn(cm.textColor('secondary'), cm.bgColor('secondary', 10)),
      accentBorder: cm.borderColor('secondary', 'top'),
      value: fmtCompact(annualPayroll),
      sub: t('payrollKpiTriad.annualSub', {}, { defaultValue: 'Gross, current FY' }),
    },
    {
      key: 'taxes',
      defaultLabel: 'YTD taxes withheld',
      icon: 'account_balance',
      tint: cm.cn(cm.textColor('tertiary'), cm.bgColor('tertiary', 10)),
      accentBorder: cm.borderColor('tertiary', 'top'),
      value: fmtCompact(ytdTaxesWithheld),
      sub: t('payrollKpiTriad.taxesSub', {}, { defaultValue: 'Federal, state, FICA' }),
    },
    {
      key: 'nextPay',
      defaultLabel: 'Next pay date',
      icon: 'event_available',
      tint: cm.cn(cm.textColor('info'), cm.bgColor('info', 10)),
      accentBorder: cm.borderColor('info', 'top'),
      value: nextPayDate
        ? new Date(nextPayDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
        : t('payrollKpiTriad.nextPayNone', {}, { defaultValue: '—' }),
      sub: t('payrollKpiTriad.nextPaySub', {}, { defaultValue: 'Biweekly cycle' }),
    },
  ] as const

  return (
    <section
      className={cm.cn(
        cm.grid({ gap: 'lg' }),
        cm.gridColumns(1),
        cm.when({ from: 'sm' }).gridColumns(2),
        cm.when({ from: 'lg' }).gridColumns(4),
      )}
    >
      {cards.map((card) => (
        <div
          key={card.key}
          className={cm.cn(
            cm.sp('p', 6),
            cm.flex({ direction: 'col', justify: 'between' }),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(4, 'top'),
            cm.shadow('sm'),
            cm.when({ on: 'hover' }).translateY(-0.5),
            cm.when({ on: 'hover' }).shadow('lg'),
            cm.transition('all'),
            card.accentBorder,
          )}
        >
          <div className={cm.flex({ justify: 'between', align: 'start' })}>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(`payrollKpiTriad.${card.key}`, {}, { defaultValue: card.defaultLabel })}
            </span>
            <span
              className={cm.cn(
                cm.sp('p', 2),
                cm.roundedFull,
                cm.flex({ align: 'center', justify: 'center' }),
                card.tint,
              )}
              aria-hidden="true"
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>{card.icon}</span>
            </span>
          </div>
          <div className={cm.cn(cm.sp('mt', 4))}>
            <p
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.tabularNumbers,
                cm.textColor('on-surface'),
                cm.letterSpacing('tight'),
              )}
            >
              {card.value}
            </p>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mt', 1),
                cm.textColor('on-surface-variant'),
              )}
            >
              {card.sub}
            </p>
          </div>
        </div>
      ))}
    </section>
  )
}
