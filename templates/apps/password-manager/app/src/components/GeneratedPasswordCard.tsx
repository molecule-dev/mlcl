import { useState } from 'react'

import { copyTextWithFallback } from '@molecule/app-clipboard'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { PasswordStrengthMeter } from './PasswordStrengthMeter.js'

interface GeneratedPasswordCardProps {
  /** The generated password to display in the mono band. */
  password: string
  /** 4-segment strength rating. */
  strength: 1 | 2 | 3 | 4
  /** Bits of entropy text (e.g. "176 bits · 1.2 trillion years to crack"). */
  entropyLabel?: string
  /** Trigger regenerate. */
  onRegenerate?: () => void
  /** Trigger "use in new login" navigation. */
  onUseInLogin?: () => void
}

/**
 * Hero output card on the Generator page — large mono password display
 * over a soft inset, strength meter with entropy footer, primary
 * regenerate / outline copy / soft "use in new login" button row, all
 * sitting on a subtle indigo glow gradient.
 *
 * Translated from podcast's HeroPlayerCard + ai-chatbot-builder's
 * generated-output card, recoloured for Sigil's crystalline indigo.
 */
export function GeneratedPasswordCard({
  password,
  strength,
  entropyLabel,
  onRegenerate,
  onUseInLogin,
}: GeneratedPasswordCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    if (await copyTextWithFallback(password)) {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    }
  }

  return (
    <section
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.sp('p', 8),
        cm.bgColor('surface'),
        cm.cornerRadius({ rem: 1.5 }),
        cm.shadow('lg'),
        cm.shadowColor('primary-light', 40),
        cm.borderWidth(),
        cm.borderColor('surface', undefined, 60),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
      aria-label={t('generatedPasswordCard.aria', {}, { defaultValue: 'Generated password' })}
    >
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.inset(0),
          cm.gradientDirection('b'),
          cm.gradientFrom('primary-light', 30),
          cm.gradientTo('transparent'),
          cm.pointerEvents('none'),
        )}
      />

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.w('full'),
          cm.maxW('2xl'),
          cm.flex({ direction: 'col', gap: 'lg', align: 'center' }),
        )}
      >
        <div
          className={cm.cn(
            cm.sp('p', 6),
            cm.w('full'),
            cm.textCenter,
            cm.bgColor('surface-container-low'),
            cm.borderWidth(),
            cm.borderColor('primary-light', undefined, 40),
            cm.cornerRadius('xl'),
            cm.userSelect('all'),
            cm.cursor('text'),
          )}
        >
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.fontFamily('mono'),
              cm.textSize('lg'),
              cm.when({ from: 'sm' }).textSize('2xl'),
              cm.when({ from: 'md' }).textSize({ px: 32 }),
              cm.letterSpacing({ em: 0.08 }),
              cm.textColor('primary'),
              cm.wordBreak('all'),
            )}
          >
            {password}
          </span>
        </div>

        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', gap: 'xs' }),
            cm.w('full'),
            cm.maxW('sm'),
          )}
        >
          <PasswordStrengthMeter segments={strength} width="full" />
          {entropyLabel && (
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {entropyLabel}
            </p>
          )}
        </div>

        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
            cm.flexWrap('wrap'),
          )}
        >
          <button
            type="button"
            onClick={onRegenerate}
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 6),
              cm.sp('py', 2),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.bgColor('primary'),
              cm.when({ on: 'hover' }).bgColor('primary-hover'),
              cm.textColor('white'),
              cm.cornerRadius('lg'),
              cm.shadow('sm'),
              cm.transition('colors'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
              refresh
            </span>
            {t('generatedPasswordCard.regenerate', {}, { defaultValue: 'Regenerate' })}
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 6),
              cm.sp('py', 2),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('primary-light', undefined, 60),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.textColor('on-surface'),
              cm.cornerRadius('lg'),
              cm.shadow('sm'),
              cm.transition('colors'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
              {copied ? 'check' : 'content_copy'}
            </span>
            {copied
              ? t('common.copied', {}, { defaultValue: 'Copied' })
              : t('common.copy', {}, { defaultValue: 'Copy' })}
          </button>
          <button
            type="button"
            onClick={onUseInLogin}
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 6),
              cm.sp('py', 2),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.bgColor('primary-light'),
              cm.when({ on: 'hover' }).bgColor('primary-light', 80),
              cm.textColor('primary'),
              cm.cornerRadius('lg'),
              cm.transition('colors'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
              login
            </span>
            {t('generatedPasswordCard.useInLogin', {}, { defaultValue: 'Use in new login' })}
          </button>
        </div>
      </div>
    </section>
  )
}

export default GeneratedPasswordCard
