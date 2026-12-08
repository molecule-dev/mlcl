import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Switch } from '@molecule/app-ui-react'
interface TaxSettings {
  automaticTax: boolean
  taxRate: number
  taxRegion: string
}
function AdminTaxSettingsCard({
  tax,
  onChange,
}: {
  tax: TaxSettings
  onChange: (t: TaxSettings) => void
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <section
      className={cm.cn(
        cm.sp('p', 6),
        cm.stack(6),
        cm.bgColor('surface'),
        cm.cornerRadius('xl'),
        cm.shadow('sm'),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }), cm.sp('mb', 2))}>
        <span className={cm.cn(cm.iconGlyphFont, cm.textColor('success'))}>
          account_balance_wallet
        </span>
        <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
          {t('adminTaxSettingsCard.title', {}, { defaultValue: 'Tax Settings' })}
        </h2>
      </div>
      <div className={cm.stack(4)}>
        <div className={cm.flex({ align: 'center', justify: 'between' })}>
          <div className={cm.flex({ direction: 'col' })}>
            <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'))}>
              {t(
                'adminTaxSettingsCard.automaticTaxLabel',
                {},
                { defaultValue: 'Automatic Tax Calculation' },
              )}
            </span>
            <span className={cm.cn(cm.textSize('xs'), cm.textColor('foreground-secondary'))}>
              {t(
                'adminTaxSettingsCard.automaticTaxDescription',
                {},
                { defaultValue: 'Calculate taxes based on region' },
              )}
            </span>
          </div>
          <Switch
            checked={tax.automaticTax}
            onChange={(e) =>
              onChange({ ...tax, automaticTax: (e.target as HTMLInputElement).checked })
            }
            size="md"
            color="success"
            data-mol-id="toggle-auto-tax"
            aria-label={t(
              'adminTaxSettingsCard.automaticTaxLabel',
              {},
              { defaultValue: 'Automatic Tax Calculation' },
            )}
          />
        </div>
        <div className={cm.grid({ cols: 2, gap: 'md' })}>
          <div>
            <label
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.display('block'),
                cm.textColor('foreground-secondary'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.sp('mb', 1.5),
              )}
            >
              {t('adminTaxSettingsCard.taxRateLabel', {}, { defaultValue: 'Tax Rate (%)' })}
            </label>
            <input
              className={cm.cn(
                cm.w('full'),
                cm.sp('p', 3),
                cm.textSize('sm'),
                cm.bgColor('surface-secondary'),
                cm.borderStyle('none'),
                cm.cornerRadius('lg'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('green-500'),
                cm.tabularNumbers,
              )}
              data-mol-id="input-tax-rate"
              type="text"
              value={tax.taxRate}
              onChange={(e) => onChange({ ...tax, taxRate: parseFloat(e.target.value) || 0 })}
            />
          </div>
          <div>
            <label
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.display('block'),
                cm.textColor('foreground-secondary'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.sp('mb', 1.5),
              )}
            >
              {t('adminTaxSettingsCard.taxRegionLabel', {}, { defaultValue: 'Tax Region' })}
            </label>
            <input
              className={cm.cn(
                cm.w('full'),
                cm.sp('p', 3),
                cm.textSize('sm'),
                cm.bgColor('surface-secondary'),
                cm.borderStyle('none'),
                cm.cornerRadius('lg'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('green-500'),
              )}
              data-mol-id="input-tax-region"
              type="text"
              value={tax.taxRegion}
              onChange={(e) => onChange({ ...tax, taxRegion: e.target.value })}
            />
          </div>
        </div>
      </div>
    </section>
  )
}

export default AdminTaxSettingsCard
export { AdminTaxSettingsCard }
