import { useState } from 'react'

import { copyTextWithFallback } from '@molecule/app-clipboard'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { EnvironmentBadge, type EnvTone } from './EnvironmentBadge.js'

/**
 * SDK key display — code-block surface with a partially masked key,
 * env-tinted badge label, reveal toggle, and copy-to-clipboard
 * button. Used on the Environments page and on the FlagDetail
 * `/integrate` panel.
 *
 * Translated from database-admin's connection-string row + the
 * DESIGN.md "SDK Key Display" spec (mono sm font, env label above,
 * 8px radius, ghost copy button).
 */

interface SDKKeyDisplayProps {
  envName: string
  envTone: EnvTone
  /** Full SDK key (only the last 8 chars are visible by default). */
  sdkKey: string
}

function maskKey(value: string): string {
  if (value.length <= 12) return value
  return '•'.repeat(value.length - 8) + value.slice(-8)
}

export function SDKKeyDisplay({ envName, envTone, sdkKey }: SDKKeyDisplayProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [revealed, setRevealed] = useState(false)
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    if (await copyTextWithFallback(sdkKey)) {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    }
  }

  return (
    <div className={cm.cn(cm.spaceBetween(2, 'vertical'))} data-mol-id={`sdk-key-${envTone}`}>
      <div className={cm.flex({ align: 'center', gap: 'sm' })}>
        <EnvironmentBadge tone={envTone} label={envName} />
        <span
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize({ px: 10 }),
            cm.textColor('on-surface-variant'),
            cm.letterSpacing('widest'),
            cm.textTransform('uppercase'),
          )}
        >
          {t('sdkKeyDisplay.label', {}, { defaultValue: 'SDK key' })}
        </span>
      </div>
      <div
        className={cm.cn(
          cm.display('flex'),
          cm.alignItems('center'),
          cm.gap(2),
          cm.cornerRadius('lg'),
          cm.sp('px', 3),
          cm.sp('py', 2.5),
        )}
        style={{
          backgroundColor: 'var(--color-code-block)',
          border: '1px solid rgba(30, 41, 59, 0.8)',
        }}
      >
        <span
          className={cm.cn(
            cm.iconGlyphFont,
            cm.textSize('base'),
            cm.textColor('on-surface-variant'),
          )}
          aria-hidden="true"
        >
          key
        </span>
        <code
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize('sm'),
            cm.flexFactor(1),
            cm.minW(0),
            cm.textTruncate,
          )}
          style={{ color: 'var(--color-text-code)', letterSpacing: '0.025em' }}
        >
          {revealed ? sdkKey : maskKey(sdkKey)}
        </code>
        <button
          type="button"
          onClick={() => setRevealed((v) => !v)}
          className={cm.cn(
            cm.display('inline-flex'),
            cm.minH({ px: 28 }),
            cm.minW({ px: 28 }),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.cornerRadius('md'),
            cm.sp('p', 2),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('on-surface'),
            cm.transition('colors'),
          )}
          aria-label={
            revealed
              ? t('sdkKeyDisplay.hide', {}, { defaultValue: 'Hide key' })
              : t('sdkKeyDisplay.reveal', {}, { defaultValue: 'Reveal key' })
          }
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
            {revealed ? 'visibility_off' : 'visibility'}
          </span>
        </button>
        <button
          type="button"
          onClick={handleCopy}
          className={cm.cn(
            cm.display('inline-flex'),
            cm.minH({ px: 28 }),
            cm.alignItems('center'),
            cm.gap(1),
            cm.cornerRadius('md'),
            cm.sp('px', 2.5),
            cm.sp('py', 1.5),
            cm.textSize('xs'),
            cm.fontFamily('mono'),
            cm.fontWeight('semibold'),
            cm.transition('colors'),
          )}
          style={{
            backgroundColor: copied ? 'var(--color-env-filter-active-bg)' : 'rgba(30, 41, 59, 0.8)',
            color: copied ? 'var(--color-emerald-chip-text)' : 'var(--color-on-surface-variant)',
          }}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
            {copied ? 'check' : 'content_copy'}
          </span>
          {copied
            ? t('common.copied', {}, { defaultValue: 'Copied' })
            : t('common.copy', {}, { defaultValue: 'Copy' })}
        </button>
      </div>
    </div>
  )
}
