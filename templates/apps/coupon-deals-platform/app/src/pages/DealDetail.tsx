import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import type { TranslateFunction } from '@molecule/app-i18n'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { CouponCodeBlock } from '../components/CouponCodeBlock.js'
import { unwrapSingle } from '../lib/unwrap.js'

interface DealDetailData {
  id: string
  title: string
  merchant: string
  merchant_id: string
  category: string
  description: string
  fine_print: string[]
  discount_pct: number
  original_price_cents: number
  deal_price_cents: number
  expires_at: string
  hot: boolean
  saved_count: number
  redemption_code: string
  qr_url: string
  redeemed: boolean
  saved: boolean
}

const CATEGORY_GLYPH: Record<string, string> = {
  Restaurants: 'restaurant',
  Beauty: 'spa',
  Fitness: 'fitness_center',
  Activities: 'hiking',
  Online: 'shopping_bag',
  Services: 'home_repair_service',
}

function fmtUsd(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function expiryInfo(
  iso: string,
  t: TranslateFunction,
): { label: string; tone: 'urgent' | 'warning' | 'normal' } {
  const ms = new Date(iso).getTime() - Date.now()
  if (ms < 0) return { label: t('expiry.expired', {}, { defaultValue: 'Expired' }), tone: 'normal' }
  const h = Math.floor(ms / (1000 * 60 * 60))
  if (h < 24)
    return {
      label: t('expiry.hoursLeft', { hours: h }, { defaultValue: '{{hours}}h left' }),
      tone: 'urgent',
    }
  const d = Math.floor(h / 24)
  if (d < 3)
    return {
      label: t(
        'expiry.daysHoursLeft',
        { days: d, hours: h - d * 24 },
        { defaultValue: '{{days}}d {{hours}}h left' },
      ),
      tone: 'warning',
    }
  return {
    label: t('expiry.daysLeft', { days: d }, { defaultValue: '{{days}}d left' }),
    tone: 'normal',
  }
}

export function DealDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()
  const [deal, setDeal] = useState<DealDetailData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [savingCoupon, setSavingCoupon] = useState(false)
  const [saveMessage, setSaveMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    http
      .get(`/deals/${id}`)
      .then((res) => {
        if (cancelled) return
        const data = unwrapSingle<DealDetailData>(res)
        setDeal(data)
        if (data) {
          void track({
            name: 'deal.viewed',
            properties: {
              deal_id: data.id,
              merchant_id: data.merchant_id,
              category: data.category,
            },
          })
        }
      })
      .catch(() => {
        if (!cancelled)
          setError(t('dealDetail.loadError', {}, { defaultValue: 'Failed to load deal.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, id, t])

  async function handleSaveCoupon() {
    if (!deal || savingCoupon) return
    setSavingCoupon(true)
    setSaveMessage(null)
    try {
      const res = await http.post<{ redemptions?: { id?: string }[]; total_amount?: number }>(
        '/redemptions',
        { deal_id: deal.id, quantity: 1 },
      )
      const body = res?.data ?? res
      const redemption = Array.isArray(body?.redemptions) ? body.redemptions[0] : undefined
      setDeal((current) => (current ? { ...current, saved: true } : current))
      void track({
        name: 'coupon.saved',
        properties: {
          deal_id: deal.id,
          merchant_id: deal.merchant_id,
          redemption_id: redemption?.id,
        },
      })
      setSaveMessage(
        t('dealDetail.saveSuccess', {}, { defaultValue: 'Coupon saved to your account.' }),
      )
    } catch (e) {
      setSaveMessage(
        e instanceof Error
          ? e.message
          : t('dealDetail.saveError', {}, { defaultValue: 'Could not save coupon.' }),
      )
    } finally {
      setSavingCoupon(false)
    }
  }

  if (loading)
    return (
      <div className={cm.cn(cm.sp('p', 8), cm.textColor('on-surface-variant'))}>
        {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
      </div>
    )
  if (error || !deal)
    return (
      <div
        className={cm.cn(cm.sp('p', 8), cm.flex({ direction: 'col', align: 'center', gap: 'md' }))}
      >
        <p role="alert" className={cm.cn(cm.textColor('error'))}>
          {error ??
            t('dealDetail.unavailable', {}, { defaultValue: 'This deal is no longer available.' })}
        </p>
        <Link
          to="/deals"
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.cornerRadius('full'),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
            cm.textColor('on-surface'),
            cm.when({ on: 'hover' }).bgColor('surface-container'),
            cm.transition('colors'),
          )}
        >
          {t('dealDetail.browseAll', {}, { defaultValue: 'Browse all deals' })}
        </Link>
      </div>
    )

  const expiry = expiryInfo(deal.expires_at, t)
  const glyph = CATEGORY_GLYPH[deal.category] ?? 'local_offer'

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.spaceBetween(6, 'vertical'))}>
      <Link
        to="/deals"
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'xs' }),
          cm.sp('py', 1),
          cm.textSize('sm'),
          cm.fontWeight('semibold'),
          cm.textColor('on-surface-variant'),
          cm.when({ on: 'hover' }).textColor('primary'),
          cm.transition('colors'),
          cm.w('fit'),
        )}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
          arrow_back
        </span>
        {t('dealDetail.back', {}, { defaultValue: 'All deals' })}
      </Link>

      <div
        className={cm.cn(
          cm.grid({ gap: 'lg' }),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(12),
        )}
      >
        <article
          className={cm.cn(cm.when({ from: 'lg' }).columnSpan(7), cm.spaceBetween(6, 'vertical'))}
        >
          <section
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.position('relative'),
              cm.h(72),
              cm.overflow('hidden'),
              cm.cornerRadius({ rem: 2 }),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary-container', 40),
              cm.gradientTo('secondary-container', 30),
            )}
          >
            <span
              aria-hidden="true"
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize({ rem: 10 }),
                cm.textColor('primary', 70),
              )}
              style={{ fontVariationSettings: "'FILL' 1, 'wght' 200" }}
            >
              {glyph}
            </span>
            <div
              className={cm.cn(
                cm.flex({ gap: 'xs' }),
                cm.position('absolute'),
                cm.offset('top', 5),
                cm.offset('left', 5),
              )}
            >
              <span
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.cornerRadius('full'),
                  cm.bgColor('secondary'),
                  cm.textColor('on-secondary'),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                {t(
                  'dealDetail.savingsBadge',
                  { pct: deal.discount_pct },
                  { defaultValue: '{{pct}}% off' },
                )}
              </span>
              {deal.hot && (
                <span
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    'urgent-pulse',
                  )}
                >
                  {t('dealDetail.hotBadge', {}, { defaultValue: '🔥 Hot' })}
                </span>
              )}
            </div>
          </section>

          <header className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
            <p
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              <Link
                to={`/merchants/${deal.merchant_id}`}
                className={cm.cn(
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.sp('py', 2),
                )}
              >
                {deal.merchant}
              </Link>
              <span aria-hidden="true">·</span>
              <span className={cm.cn(cm.textColor('on-surface-variant'))}>{deal.category}</span>
            </p>
            <h1
              className={cm.cn(
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {deal.title}
            </h1>
            <div className={cm.cn(cm.flex({ align: 'baseline', gap: 'md' }))}>
              <span
                className={cm.cn(
                  cm.textSize('5xl'),
                  cm.fontWeight('extrabold'),
                  cm.tabularNumbers,
                  cm.letterSpacing('tight'),
                  cm.textColor('primary'),
                )}
              >
                {fmtUsd(deal.deal_price_cents)}
              </span>
              {deal.original_price_cents > deal.deal_price_cents && (
                <span
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.tabularNumbers,
                    cm.textDecoration('line-through'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {fmtUsd(deal.original_price_cents)}
                </span>
              )}
            </div>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.cornerRadius('xl'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.w('fit'),
                expiry.tone === 'urgent'
                  ? cm.cn(cm.bgColor('primary', 15), cm.textColor('primary'))
                  : expiry.tone === 'warning'
                    ? cm.cn(cm.bgColor('tertiary', 15), cm.textColor('tertiary'))
                    : cm.cn(cm.bgColor('surface-container'), cm.textColor('on-surface-variant')),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                schedule
              </span>
              {expiry.label}
              <span
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.fontWeight('medium'),
                  cm.textTransform('normal'),
                  cm.sp('ml', 1),
                  cm.letterSpacing('normal'),
                )}
              >
                · {fmtDate(deal.expires_at)}
              </span>
            </div>
          </header>

          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.shadow('sm'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
              cm.spaceBetween(3, 'vertical'),
            )}
          >
            <h2
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('dealDetail.aboutHeading', {}, { defaultValue: 'About this deal' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.lineHeight('relaxed'),
              )}
            >
              {deal.description}
            </p>
          </section>

          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.shadow('sm'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
            )}
          >
            <h3
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.sp('mb', 3),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('dealDetail.finePrintHeading', {}, { defaultValue: 'Fine print' })}
            </h3>
            <ul
              className={cm.cn(
                cm.spaceBetween(2, 'vertical'),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {deal.fine_print.map((line, i) => (
                <li key={i} className={cm.cn(cm.flex({ align: 'start', gap: 'xs' }))}>
                  <span
                    aria-hidden="true"
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize('base'),
                      cm.textColor('on-surface-variant', 60),
                      cm.flexShrink(0),
                      cm.sp('pt', 0.5),
                    )}
                  >
                    chevron_right
                  </span>
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </section>
        </article>

        <aside
          className={cm.cn(
            cm.when({ from: 'lg' }).columnSpan(5),
            cm.spaceBetween(4, 'vertical'),
            cm.when({ from: 'lg' }).position('sticky'),
            cm.when({ from: 'lg' }).offset('top', 24),
            cm.alignSelf('start'),
          )}
        >
          <div
            className={cm.cn(
              cm.sp('p', 6),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.shadow('sm'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
              cm.spaceBetween(5, 'vertical'),
            )}
          >
            <header className={cm.cn(cm.textCenter)}>
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary'),
                )}
              >
                {t('dealDetail.redemptionEyebrow', {}, { defaultValue: 'Redeem in store' })}
              </p>
              <h2
                className={cm.cn(
                  cm.sp('mt', 1),
                  cm.textSize('xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('dealDetail.redemptionHeading', {}, { defaultValue: 'Your coupon code' })}
              </h2>
            </header>

            <CouponCodeBlock
              code={deal.redemption_code}
              caption={t('dealDetail.codeCaption', {}, { defaultValue: 'Show at the counter' })}
              showQr
            />

            {deal.saved ? (
              <Link
                to="/my-coupons"
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs', justify: 'center' }),
                  cm.sp('px', 5),
                  cm.sp('py', 3),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.w('full'),
                  cm.cornerRadius('full'),
                  cm.borderWidth(2),
                  cm.borderColor('primary'),
                  cm.bgColor('primary', 10),
                  cm.textColor('primary'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  bookmark_added
                </span>
                {t('dealDetail.savedCta', {}, { defaultValue: 'Saved — view in My Coupons' })}
              </Link>
            ) : (
              <button
                type="button"
                onClick={handleSaveCoupon}
                disabled={savingCoupon}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs', justify: 'center' }),
                  cm.sp('px', 5),
                  cm.sp('py', 3),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.w('full'),
                  cm.cornerRadius('full'),
                  cm.borderWidth(2),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.when({ on: 'hover' }).borderColor('primary'),
                  cm.when({ on: 'hover' }).bgColor('primary', 5),
                  cm.textColor('on-surface'),
                  cm.transition('colors'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  bookmark
                </span>
                {savingCoupon
                  ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                  : t('dealDetail.saveCta', {}, { defaultValue: 'Save coupon' })}
              </button>
            )}

            {saveMessage ? (
              <p
                role="status"
                className={cm.cn(
                  cm.textCenter,
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {saveMessage}
              </p>
            ) : null}

            <p
              className={cm.cn(
                cm.textCenter,
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'dealDetail.peopleSaved',
                { count: deal.saved_count },
                { defaultValue: '{{count}} people saved this deal' },
              )}
            </p>
          </div>

          <Link
            to={`/merchants/${deal.merchant_id}`}
            className={cm.cn(
              cm.sp('p', 5),
              cm.flex({ align: 'center', gap: 'md' }),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.shadow('sm'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
              cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
              cm.transition('colors'),
            )}
          >
            <span
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.h(12),
                cm.w(12),
                cm.cornerRadius('full'),
                cm.bgColor('primary', 15),
                cm.textColor('primary'),
              )}
              aria-hidden="true"
            >
              <span aria-hidden="true" className={cm.cn('material-symbols-outlined')}>
                storefront
              </span>
            </span>
            <div className={cm.cn(cm.flex({ direction: 'col' }), cm.flexFactor(1), cm.minW(0))}>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('dealDetail.merchantEyebrow', {}, { defaultValue: 'Merchant' })}
              </p>
              <p
                className={cm.cn(cm.textSize('base'), cm.fontWeight('extrabold'), cm.textTruncate)}
              >
                {deal.merchant}
              </p>
            </div>
            <span
              aria-hidden="true"
              className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}
            >
              chevron_right
            </span>
          </Link>
        </aside>
      </div>
    </div>
  )
}
