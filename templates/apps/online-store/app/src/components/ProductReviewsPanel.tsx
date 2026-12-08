import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface ProductReviewDisplay {
  id: string
  title: string
  body?: string
  comment?: string
  text?: string
  rating: number
  author?: string
  customer_name?: string
  reviewer?: string
  verified?: boolean
  verified_purchase?: boolean
}

function ProductReviewsPanel({
  reviews = [],
  aggregate = { averageRating: 0, totalReviews: 0 },
}: {
  reviews?: ProductReviewDisplay[]
  aggregate?: { averageRating: number; totalReviews: number }
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.sp('p', 8),
        cm.bgColor('surface-secondary'),
        cm.cornerRadius('xl'),
        cm.h('fit'),
      )}
      id="reviews"
    >
      <h3
        className={cm.cn(
          cm.textSize('xl'),
          cm.fontWeight('bold'),
          cm.sp('mb', 6),
          cm.textColor('foreground'),
        )}
      >
        {t('productReviewsPanel.heading', {}, { defaultValue: 'Customer Reviews' })}
      </h3>
      {aggregate.totalReviews > 0 && (
        <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }), cm.sp('mb', 8))}>
          <span
            className={cm.cn(
              cm.textSize('5xl'),
              cm.fontWeight('black'),
              cm.textColor('foreground'),
            )}
          >
            {aggregate.averageRating.toFixed(1)}
          </span>
          <div>
            <div className={cm.cn(cm.flex(), cm.sp('mb', 1), cm.textColor('warning'))}>
              <span
                className={cm.cn('material-symbols-outlined')}
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                star
              </span>
              <span
                className={cm.cn('material-symbols-outlined')}
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                star
              </span>
              <span
                className={cm.cn('material-symbols-outlined')}
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                star
              </span>
              <span
                className={cm.cn('material-symbols-outlined')}
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                star
              </span>
              <span
                className={cm.cn('material-symbols-outlined')}
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                star
              </span>
            </div>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('medium'),
                cm.textColor('foreground-secondary'),
              )}
            >
              {t(
                'productReviewsPanel.basedOnReviews',
                { count: aggregate.totalReviews.toLocaleString() },
                { defaultValue: 'Based on {{count}} reviews' },
              )}
            </p>
          </div>
        </div>
      )}
      {aggregate.totalReviews > 0 && (
        <div className={cm.cn(cm.stack(3), cm.sp('mb', 8))}>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 4 }),
              cm.textSize('xs'),
              cm.fontWeight('medium'),
            )}
          >
            <span className={cm.w(2)}>5</span>
            <div
              className={cm.cn(
                cm.flex1,
                cm.h(2),
                cm.roundedFull,
                cm.bgColor('border'),
                cm.overflow('hidden'),
              )}
            >
              <div
                className={cm.cn(cm.h('full'), cm.bgColor('green-600'), cm.w({ percent: 85 }))}
              ></div>
            </div>
            <span className={cm.cn(cm.w(10), cm.textRight)}>
              {t(
                'productReviewsPanel.ratingPercent',
                { value: 85 },
                { defaultValue: '{{value}}%' },
              )}
            </span>
          </div>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 4 }),
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.textColor('foreground-tertiary'),
            )}
          >
            <span className={cm.w(2)}>4</span>
            <div
              className={cm.cn(
                cm.flex1,
                cm.h(2),
                cm.roundedFull,
                cm.bgColor('border'),
                cm.overflow('hidden'),
              )}
            >
              <div
                className={cm.cn(cm.h('full'), cm.bgColor('green-600'), cm.w({ percent: 10 }))}
              ></div>
            </div>
            <span className={cm.cn(cm.w(10), cm.textRight)}>
              {t(
                'productReviewsPanel.ratingPercent',
                { value: 10 },
                { defaultValue: '{{value}}%' },
              )}
            </span>
          </div>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 4 }),
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.textColor('foreground-tertiary'),
            )}
          >
            <span className={cm.w(2)}>3</span>
            <div
              className={cm.cn(
                cm.flex1,
                cm.h(2),
                cm.roundedFull,
                cm.bgColor('border'),
                cm.overflow('hidden'),
              )}
            >
              <div
                className={cm.cn(cm.h('full'), cm.bgColor('green-600'), cm.w({ percent: 3 }))}
              ></div>
            </div>
            <span className={cm.cn(cm.w(10), cm.textRight)}>
              {t('productReviewsPanel.ratingPercent', { value: 3 }, { defaultValue: '{{value}}%' })}
            </span>
          </div>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 4 }),
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.textColor('foreground-tertiary'),
            )}
          >
            <span className={cm.w(2)}>2</span>
            <div
              className={cm.cn(
                cm.flex1,
                cm.h(2),
                cm.roundedFull,
                cm.bgColor('border'),
                cm.overflow('hidden'),
              )}
            >
              <div
                className={cm.cn(cm.h('full'), cm.bgColor('green-600'), cm.w({ percent: 1 }))}
              ></div>
            </div>
            <span className={cm.cn(cm.w(10), cm.textRight)}>
              {t('productReviewsPanel.ratingPercent', { value: 1 }, { defaultValue: '{{value}}%' })}
            </span>
          </div>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 4 }),
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.textColor('foreground-tertiary'),
            )}
          >
            <span className={cm.w(2)}>1</span>
            <div
              className={cm.cn(
                cm.flex1,
                cm.h(2),
                cm.roundedFull,
                cm.bgColor('border'),
                cm.overflow('hidden'),
              )}
            >
              <div
                className={cm.cn(cm.h('full'), cm.bgColor('green-600'), cm.w({ percent: 1 }))}
              ></div>
            </div>
            <span className={cm.cn(cm.w(10), cm.textRight)}>
              {t('productReviewsPanel.ratingPercent', { value: 1 }, { defaultValue: '{{value}}%' })}
            </span>
          </div>
        </div>
      )}
      {reviews.length === 0 && (
        <p
          className={cm.cn(cm.textSize('sm'), cm.textColor('foreground-secondary'))}
          data-mol-id="reviews-empty"
        >
          {t('product.noReviews', {}, { defaultValue: 'No reviews yet. Be the first to review!' })}
        </p>
      )}
      <div className={cm.stack(6)}>
        {reviews.slice(0, 3).map((review) => (
          <div
            key={review.id}
            className={cm.cn(
              cm.sp('pt', 6),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('border'),
            )}
          >
            <div className={cm.cn(cm.flex({ justify: 'between', align: 'start' }), cm.sp('mb', 2))}>
              <h4 className={cm.cn(cm.fontWeight('bold'), cm.textSize('sm'))}>{review.title}</h4>
              {(review.verified || review.verified_purchase) && (
                <span
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.sp('px', 2),
                    cm.textSize({ px: 10 }),
                    cm.textColor('success'),
                    cm.bgColor('success-light'),
                    cm.sp('py', 0.5),
                    cm.cornerRadius('default'),
                  )}
                >
                  {t('common.verifiedPurchase', {}, { defaultValue: 'Verified Purchase' })}
                </span>
              )}
            </div>
            <div
              className={cm.cn(
                cm.flex(),
                cm.sp('mb', 2),
                cm.textColor('warning'),
                cm.scale(75),
                cm.transformOrigin('left'),
              )}
            >
              {Array.from({ length: 5 }).map((_, i) => (
                <span
                  key={i}
                  className={cm.cn('material-symbols-outlined')}
                  style={{
                    fontVariationSettings: i < (review.rating ?? 5) ? "'FILL' 1" : "'FILL' 0",
                  }}
                >
                  star
                </span>
              ))}
            </div>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.textColor('foreground-secondary'),
                cm.lineHeight('relaxed'),
                cm.italic,
              )}
            >
              {t(
                'productReviewsPanel.reviewBody',
                { text: review.body ?? review.comment ?? review.text },
                { defaultValue: '"{{text}}"' },
              )}
            </p>
            <p
              className={cm.cn(
                cm.sp('mt', 2),
                cm.textSize({ px: 10 }),
                cm.textColor('foreground-tertiary'),
              )}
            >
              {t(
                'productReviewsPanel.attribution',
                {
                  author:
                    review.author ??
                    review.customer_name ??
                    review.reviewer ??
                    t('common.anonymous', {}, { defaultValue: 'Anonymous' }),
                },
                { defaultValue: '— {{author}}' },
              )}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}
export default ProductReviewsPanel
export { ProductReviewsPanel }
