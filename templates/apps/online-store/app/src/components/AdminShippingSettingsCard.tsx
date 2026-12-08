import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface ShippingSettings {
  freeShippingThreshold: number
  standardRate: number
  expressRate: number
  estimatedDelivery: string
}
function AdminShippingSettingsCard({
  shipping,
  onChange,
}: {
  shipping: ShippingSettings
  onChange: (s: ShippingSettings) => void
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
        <span className={cm.cn(cm.iconGlyphFont, cm.textColor('success'))}>local_shipping</span>
        <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
          {t('adminShippingSettingsCard.title', {}, { defaultValue: 'Shipping Settings' })}
        </h2>
      </div>
      <div className={cm.grid({ cols: 2, gap: 'md' })}>
        <div className={cm.cn(cm.columnSpan(2))}>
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
            {t(
              'adminShippingSettingsCard.freeShippingThreshold',
              {},
              { defaultValue: 'Free Shipping Threshold' },
            )}
          </label>
          <div className={cm.cn(cm.position('relative'))}>
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.position('absolute'),
                cm.offset('left', 3),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.textColor('foreground-tertiary'),
              )}
            >
              {t('common.currencySymbol', {}, { defaultValue: '$' })}
            </span>
            <input
              className={cm.cn(
                cm.w('full'),
                cm.sp('p', 3),
                cm.sp('pl', 8),
                cm.textSize('sm'),
                cm.bgColor('surface-secondary'),
                cm.borderStyle('none'),
                cm.cornerRadius('lg'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('green-500'),
                cm.tabularNumbers,
              )}
              data-mol-id="input-shipping-threshold"
              type="text"
              value={shipping.freeShippingThreshold}
              onChange={(e) =>
                onChange({ ...shipping, freeShippingThreshold: parseFloat(e.target.value) || 0 })
              }
            />
          </div>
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
            {t('adminShippingSettingsCard.standardRate', {}, { defaultValue: 'Standard Rate' })}
          </label>
          <div className={cm.cn(cm.position('relative'))}>
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.position('absolute'),
                cm.offset('left', 3),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.textColor('foreground-tertiary'),
              )}
            >
              {t('common.currencySymbol', {}, { defaultValue: '$' })}
            </span>
            <input
              className={cm.cn(
                cm.w('full'),
                cm.sp('p', 3),
                cm.sp('pl', 8),
                cm.textSize('sm'),
                cm.bgColor('surface-secondary'),
                cm.borderStyle('none'),
                cm.cornerRadius('lg'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('green-500'),
                cm.tabularNumbers,
              )}
              data-mol-id="input-standard-rate"
              type="text"
              value={shipping.standardRate}
              onChange={(e) =>
                onChange({ ...shipping, standardRate: parseFloat(e.target.value) || 0 })
              }
            />
          </div>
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
            {t('adminShippingSettingsCard.expressRate', {}, { defaultValue: 'Express Rate' })}
          </label>
          <div className={cm.cn(cm.position('relative'))}>
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.position('absolute'),
                cm.offset('left', 3),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.textColor('foreground-tertiary'),
              )}
            >
              {t('common.currencySymbol', {}, { defaultValue: '$' })}
            </span>
            <input
              className={cm.cn(
                cm.w('full'),
                cm.sp('p', 3),
                cm.sp('pl', 8),
                cm.textSize('sm'),
                cm.bgColor('surface-secondary'),
                cm.borderStyle('none'),
                cm.cornerRadius('lg'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('green-500'),
                cm.tabularNumbers,
              )}
              data-mol-id="input-express-rate"
              type="text"
              value={shipping.expressRate}
              onChange={(e) =>
                onChange({ ...shipping, expressRate: parseFloat(e.target.value) || 0 })
              }
            />
          </div>
        </div>
        <div className={cm.cn(cm.columnSpan(2))}>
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
            {t(
              'adminShippingSettingsCard.estimatedDelivery',
              {},
              { defaultValue: 'Estimated Delivery' },
            )}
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
            data-mol-id="input-delivery-time"
            type="text"
            value={shipping.estimatedDelivery}
            onChange={(e) => onChange({ ...shipping, estimatedDelivery: e.target.value })}
          />
        </div>
      </div>
    </section>
  )
}

export default AdminShippingSettingsCard
export { AdminShippingSettingsCard }
