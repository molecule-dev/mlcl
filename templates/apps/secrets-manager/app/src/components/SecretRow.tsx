import { useState } from 'react'

import { track } from '@molecule/app-analytics'
import { copyTextWithFallback } from '@molecule/app-clipboard'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { SecretStatusPill, type SecretStatusTone } from './SecretStatusPill.js'

/**
 * Editorial secrets row — 52px monospace row with status dot, key name,
 * masked value with reveal-on-hold, status pill, last-rotated stamp,
 * and a hover-revealed copy button.
 *
 * Translated from database-admin's QueryHistory row (mono uppercase
 * tracking-widest action verb + tabular-nums timestamp + ghost row
 * actions) into Arcanum's secret idiom: the value is masked by
 * default and reveals while the eye button is held down (per
 * DESIGN.md "Hide first, reveal on intent"), then snaps back to dots
 * on release. Used inside `VaultDetail` and `Rotations`.
 */

export interface SecretRowData {
  id: string
  /** Mono key name (e.g. `STRIPE_SECRET_KEY`). */
  key: string
  /** Optional namespace path (e.g. `acme/prod/payments`). */
  path?: string
  /**
   * Sensitive value — never logged; rendered only while held. When absent
   * (list views don't ship plaintext), the row renders a static masked
   * display and disables the reveal/copy controls.
   */
  value?: string | null
  /** Status drives the leading dot + pill. */
  status: SecretStatusTone
  /** Friendly last-rotated timestamp (e.g. `3 days ago`). */
  lastRotated?: string
  /** Optional environment tag (DEV / STAGING / PROD). */
  environment?: 'production' | 'staging' | 'dev'
}

interface SecretRowProps {
  secret: SecretRowData
  /** Override the label rendered on the status pill. */
  statusLabel?: string
  /** Click handler when the row chrome is selected (opens detail). */
  onOpen?: () => void
}

const STATUS_COLOR: Record<SecretStatusTone, string> = {
  active: 'var(--color-secret-active)',
  expiring: 'var(--color-secret-expiring)',
  expired: 'var(--color-secret-expired)',
  revoked: 'var(--color-secret-revoked)',
  inherited: 'var(--color-secret-inherited)',
  masked: 'var(--color-secret-masked)',
  dev: 'var(--color-sky)',
  staging: 'var(--color-violet)',
  production: 'var(--color-red)',
  pending: 'var(--color-secret-masked)',
}

export function SecretRow({ secret, statusLabel, onOpen }: SecretRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [revealed, setRevealed] = useState(false)
  const [copied, setCopied] = useState(false)

  const dotColor = STATUS_COLOR[secret.status]
  const hasValue = typeof secret.value === 'string' && secret.value.length > 0
  const valueLength = hasValue ? (secret.value as string).length : 16
  const masked = '•'.repeat(Math.min(20, Math.max(8, valueLength)))

  async function handleCopy(event: React.MouseEvent) {
    event.stopPropagation()
    if (!hasValue) return
    if (await copyTextWithFallback(secret.value as string)) {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
      // Metadata only — never the secret value in telemetry.
      void track({ name: 'secret.copied', properties: { secret_id: secret.id } })
    }
  }

  function revealStart() {
    if (!hasValue || revealed) return
    setRevealed(true)
    void track({ name: 'secret.revealed', properties: { secret_id: secret.id } })
  }

  return (
    <div
      data-mol-id={`secret-row-${secret.id}`}
      role={onOpen ? 'button' : undefined}
      tabIndex={onOpen ? 0 : undefined}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (onOpen && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault()
          onOpen()
        }
      }}
      className={cm.cn(
        'group',
        cm.display('flex'),
        cm.h({ px: 52 }),
        cm.alignItems('center'),
        cm.gap(3),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('border', undefined, 60),
        cm.sp('px', 4),
        cm.transition('colors'),
        cm.when({ on: 'hover' }).bgColor('surface-secondary'),
        onOpen ? cm.cursor('pointer') : '',
      )}
    >
      <span
        aria-hidden="true"
        className={cm.cn(
          cm.display('inline-block'),
          cm.h(2),
          cm.w(2),
          cm.flexShrink(0),
          cm.cornerRadius('full'),
        )}
        style={{
          backgroundColor: dotColor,
          boxShadow: `0 0 6px color-mix(in srgb, ${dotColor} 40%, transparent)`,
        }}
      />

      <div
        className={cm.cn(
          cm.display('flex'),
          cm.minW(0),
          cm.flexFactor(1),
          cm.alignItems('center'),
          cm.gap(3),
        )}
      >
        <span
          className={cm.cn(
            cm.textTruncate,
            cm.fontFamily('mono'),
            cm.textSize('sm'),
            cm.fontWeight('medium'),
            'text-text',
          )}
        >
          {secret.key}
        </span>
        {secret.path ? (
          <span
            className={cm.cn(
              cm.display('hidden'),
              cm.textTruncate,
              cm.fontFamily('mono'),
              cm.textSize({ px: 11 }),
              'text-muted',
              cm.when({ from: 'md' }).display('inline'),
            )}
            title={secret.path}
          >
            {secret.path}
          </span>
        ) : null}
      </div>

      <div className={cm.cn(cm.display('flex'), cm.minW(0), cm.alignItems('center'), cm.gap(2))}>
        <code
          className={cm.cn(
            // min-w-0 + overflow-hidden: the masked bullet run is unbreakable,
            // so without these the code cannot shrink and pushes the status
            // pill past the card edge on narrow viewports.
            cm.display('inline-flex'),
            cm.h(7),
            cm.minW(0),
            cm.alignItems('center'),
            cm.overflow('hidden'),
            cm.whiteSpace('nowrap'),
            cm.cornerRadius('default'),
            cm.borderWidth(),
            cm.borderColor('border', undefined, 60),
            cm.sp('px', 2),
            cm.fontFamily('mono'),
            cm.textSize({ px: 12 }),
            revealed && hasValue
              ? cm.cn(cm.bgColor('primary', 10), cm.textColor('primary'))
              : cm.cn(cm.bgColor('background'), 'text-secret-masked'),
          )}
          style={{ letterSpacing: revealed && hasValue ? 'normal' : '0.15em' }}
          data-mol-id={`secret-row-value-${secret.id}`}
        >
          {revealed && hasValue ? (secret.value as string) : masked}
        </code>
        <button
          type="button"
          aria-label={
            revealed
              ? t('secretRow.hide', {}, { defaultValue: 'Hide value' })
              : t('secretRow.reveal', {}, { defaultValue: 'Hold to reveal value' })
          }
          disabled={!hasValue || revealed}
          onClick={(e) => e.stopPropagation()}
          onMouseDown={revealStart}
          onMouseUp={() => setRevealed(false)}
          onMouseLeave={() => setRevealed(false)}
          onTouchStart={revealStart}
          onTouchEnd={() => setRevealed(false)}
          className={cm.cn(
            cm.display('inline-flex'),
            cm.h(8),
            cm.w(8),
            cm.flexShrink(0),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.cornerRadius('default'),
            cm.borderWidth(),
            cm.borderColor('border', undefined, 60),
            'text-muted',
            cm.transition('colors'),
            cm.when({ on: 'hover' }).borderColor('primary'),
            cm.when({ on: 'hover' }).textColor('primary'),
            !hasValue && cm.cn(cm.cursor('not-allowed'), cm.opacity(40)),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>
            {revealed ? 'visibility_off' : 'visibility'}
          </span>
        </button>
        <button
          type="button"
          aria-label={t('secretRow.copy', {}, { defaultValue: 'Copy value' })}
          disabled={!hasValue}
          onClick={handleCopy}
          className={cm.cn(
            // Always visible on touch (no hover to reveal it); hover-reveal on md+.
            cm.display('inline-flex'),
            cm.h(8),
            cm.w(8),
            cm.flexShrink(0),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.cornerRadius('default'),
            cm.borderWidth(),
            cm.borderColor('border', undefined, 60),
            'text-muted',
            cm.when({ from: 'md' }).opacity(0),
            cm.transition('all'),
            cm.when({ from: 'md', group: 'hover' }).opacity(100),
            cm.when({ on: 'hover' }).borderColor('primary'),
            cm.when({ on: 'hover' }).textColor('primary'),
            copied && cm.cn(cm.opacity(100), cm.borderColor('primary'), cm.textColor('primary')),
            !hasValue &&
              cm.cn(
                cm.cursor('not-allowed'),
                cm.opacity(40),
                cm.when({ from: 'md', group: 'hover' }).opacity(40),
              ),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>
            {copied ? 'check' : 'content_copy'}
          </span>
        </button>
      </div>

      <div className={cm.cn(cm.flexShrink(0))}>
        <SecretStatusPill tone={secret.status} label={statusLabel} compact />
      </div>

      <span
        className={cm.cn(
          cm.display('hidden'),
          cm.w(28),
          cm.textAlign('right'),
          cm.fontFamily('mono'),
          cm.textSize({ px: 11 }),
          'text-muted',
          cm.when({ from: 'md' }).display('inline'),
        )}
      >
        {secret.lastRotated ?? '—'}
      </span>
    </div>
  )
}
