import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface OrderItem {
  id: string
  name: string
  quantity: number
  price: number
  thumbnail?: string
  variant?: string
}

function OrderItemsCard({ items }: { items: OrderItem[] }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const formatPrice = (amount: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(
      (amount || 0) / 100,
    )
  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.stack(6),
        cm.bgColor('surface'),
        cm.cornerRadius('xl'),
        cm.shadow('sm'),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }), cm.sp('mb', 2))}>
        <span className={cm.cn(cm.iconGlyphFont, cm.textColor('success'))}>shopping_bag</span>
        <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
          {t(
            'orderItemsCard.title',
            { count: items.length },
            { defaultValue: 'Items ({{count}})' },
          )}
        </h2>
      </div>
      <div className={cm.cn(cm.divider('y'), cm.dividerColor('border'))}>
        {items.map((item) => (
          <div key={item.id} className={cm.cn(cm.flex({ align: 'center', gap: 6 }), cm.sp('p', 6))}>
            <div
              className={cm.cn(
                cm.w(24),
                cm.h(24),
                cm.shrink0,
                cm.cornerRadius('lg'),
                cm.bgColor('surface-secondary'),
                cm.overflow('hidden'),
                cm.borderWidth(),
                cm.borderColor('border'),
              )}
            >
              {item.thumbnail ? (
                <img
                  alt={item.name}
                  className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
                  src={item.thumbnail}
                />
              ) : (
                <div
                  className={cm.cn(cm.w('full'), cm.h('full'), cm.bgColor('surface-secondary'))}
                />
              )}
            </div>
            <div className={cm.cn(cm.flexGrow())}>
              <h3 className={cm.cn(cm.fontWeight('bold'), cm.textSize('base'), cm.sp('mb', 1))}>
                {item.name}
              </h3>
              {item.variant && (
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.sp('mb', 2),
                    cm.textColor('foreground-secondary'),
                  )}
                >
                  {item.variant}
                </p>
              )}
              <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}>
                {t(
                  'orderItemsCard.quantity',
                  { count: item.quantity },
                  { defaultValue: 'Qty: {{count}}' },
                )}
              </p>
            </div>
            <div className={cm.textRight}>
              <p className={cm.cn(cm.fontWeight('bold'), cm.tabularNumbers)}>
                {formatPrice(item.price)}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default OrderItemsCard
export { OrderItemsCard }
