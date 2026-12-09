/**
 * Coupon code block — coupon-strip background, dashed border, monospace
 * tabular code with 2px tracking, inline copy button. The signature
 * UI element of the Snagr brand (per DESIGN.md "Coupon Code Block").
 *
 * Pattern source: bespoke. The dashed-border + monospace-code combo is
 * the brand's defining motif and doesn't have a direct sibling — closest
 * predecessor is helpdesk-ticketing's TicketIdPill (mono code in a chip),
 * adapted here with the scissor/coupon styling.
 */
import { useState } from 'react'

import { copyTextWithFallback } from '@molecule/app-clipboard'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface CouponCodeBlockProps {
  code: string
  /** Optional caption above the code (e.g. "Show in store"). */
  caption?: string
  /** Optional QR placeholder beneath the code. */
  showQr?: boolean
  /** Optional click handler — defaults to copying the code via the Clipboard API. */
  onCopy?: (code: string) => void | Promise<void>
}

export function CouponCodeBlock({ code, caption, showQr = false, onCopy }: CouponCodeBlockProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  const [copyFailed, setCopyFailed] = useState(false)

  async function copy() {
    setCopyFailed(false)
    let ok: boolean
    if (onCopy) {
      await onCopy(code)
      ok = true
    } else {
      // The bonded clipboard provider handles the Clipboard API and the
      // legacy execCommand fallback itself, and resolves `false` instead of
      // throwing when nothing copied.
      ok = await copyTextWithFallback(code)
    }
    if (ok) {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } else {
      setCopyFailed(true)
      window.setTimeout(() => setCopyFailed(false), 2500)
    }
  }

  return (
    <div
      data-mol-id="coupon-code-block"
      className={cm.cn(
        cm.sp('p', 5),
        cm.position('relative'),
        cm.cornerRadius('xl'),
        cm.borderWidth(2),
        cm.borderStyle('dashed'),
        cm.borderColor('outline-variant'),
        cm.bgColor('surface-container-low'),
      )}
    >
      <span
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('left', -2),
          cm.offset('top', '1/2'),
          cm.translateY('-1/2'),
          cm.h(4),
          cm.w(4),
          cm.cornerRadius('full'),
          cm.bgColor('surface'),
        )}
      />
      <span
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -2),
          cm.offset('top', '1/2'),
          cm.translateY('-1/2'),
          cm.h(4),
          cm.w(4),
          cm.cornerRadius('full'),
          cm.bgColor('surface'),
        )}
      />

      {caption && (
        <p
          className={cm.cn(
            cm.textCenter,
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {caption}
        </p>
      )}

      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
          cm.sp('mt', caption ? 3 : 0),
        )}
      >
        <code
          className={cm.cn(
            cm.flexFactor(1),
            cm.fontFamily('mono'),
            cm.tabularNumbers,
            cm.fontWeight('bold'),
            cm.textSize('2xl'),
            cm.letterSpacing({ em: 0.2 }),
            cm.textColor('on-surface'),
          )}
        >
          {code}
        </code>
        <button
          type="button"
          onClick={copy}
          aria-label={t('couponCodeBlock.copyAria', {}, { defaultValue: 'Copy redemption code' })}
          aria-live="polite"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.cornerRadius('full'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wider'),
            cm.transition('all'),
            cm.when({ on: 'hover' }).opacity(90),
            cm.when({ on: 'active' }).scale(95),
            copied && cm.cn(cm.ring(2), cm.ringColor('primary', 40)),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            {copied ? 'check' : copyFailed ? 'error' : 'content_copy'}
          </span>
          {copied
            ? t('common.copied', {}, { defaultValue: 'Copied' })
            : copyFailed
              ? t('couponCodeBlock.copyFailed', {}, { defaultValue: 'Copy failed' })
              : t('common.copy', {}, { defaultValue: 'Copy' })}
        </button>
      </div>

      {showQr && (
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', gap: 'sm' }),
            cm.sp('mt', 5),
          )}
        >
          <div
            aria-hidden="true"
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.h(32),
              cm.w(32),
              cm.cornerRadius('md'),
              cm.bgColor('surface-container-highest'),
            )}
          >
            <span
              aria-hidden="true"
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize('6xl'),
                cm.textColor('on-surface-variant'),
              )}
            >
              qr_code_2
            </span>
          </div>
          <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {t(
              'couponCodeBlock.qrHint',
              {},
              { defaultValue: 'Show this QR to the cashier to redeem' },
            )}
          </p>
        </div>
      )}
    </div>
  )
}
