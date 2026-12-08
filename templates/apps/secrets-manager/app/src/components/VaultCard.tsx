import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { SecretStatusPill, type SecretStatusTone } from './SecretStatusPill.js'

/**
 * Arcanum vault card — terminal-aesthetic card with a coloured `border-l`
 * stripe keyed to environment, an inline mono path/host header, a
 * 3-up KPI grid (secrets / members / next rotation), and an action
 * footer with a status badge + Open button.
 *
 * Translated from database-admin's ConnectionCard.tsx (engine accent +
 * env badge + 3-col KPI grid + footer button) with the engine swapped
 * for environment tone and the KPI columns recoloured to Arcanum's
 * secret-state palette in DESIGN.md.
 */

export interface VaultCardData {
  id: string
  /** Display name (e.g. `acme-prod`). */
  name: string
  /** Full vault path / namespace (rendered as inline mono). */
  path: string
  environment: 'production' | 'staging' | 'dev'
  /** Number of secrets stored. */
  secretCount: number
  /** Number of team members with access. */
  memberCount: number
  /** Friendly next-rotation hint (e.g. `in 3 days`, `overdue`). */
  nextRotation?: string
  /** Tone for the next-rotation pill. */
  rotationTone?: SecretStatusTone
  /** Free-form footer message ("Updated 2m ago", "Locked 14m ago"). */
  lastEvent?: string
}

interface VaultCardProps {
  vault: VaultCardData
  /** Slot for an action button — defaults to "Open vault" link. */
  action?: React.ReactNode
}

const ENV_ACCENT: Record<VaultCardData['environment'], string> = {
  production: 'var(--color-red)',
  staging: 'var(--color-violet)',
  dev: 'var(--color-sky)',
}

const ENV_ICON: Record<VaultCardData['environment'], string> = {
  production: 'shield_lock',
  staging: 'science',
  dev: 'developer_mode',
}

export function VaultCard({ vault, action }: VaultCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const accent = ENV_ACCENT[vault.environment]
  const accentBg = `color-mix(in srgb, ${accent} 12%, transparent)`

  return (
    <article
      data-mol-id={`vault-card-${vault.id}`}
      className={cm.cn(
        'group',
        cm.position('relative'),
        cm.display('flex'),
        cm.flexDirection('col'),
        cm.overflow('hidden'),
        cm.cornerRadius('lg'),
        cm.borderWidth(),
        cm.borderColor('border'),
        cm.bgColor('surface'),
        cm.transition('colors'),
        cm.when({ on: 'hover' }).borderColor('primary', undefined, 50),
      )}
    >
      <span
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('left', 0),
          cm.offset('top', 0),
          cm.offset('bottom', 0),
          cm.w(1),
          cm.opacity(80),
        )}
        style={{ backgroundColor: accent }}
      />

      <div
        className={cm.cn(
          cm.flexFactor(1),
          cm.sp('p', 4),
          cm.sp('pl', 5),
          cm.display('flex'),
          cm.flexDirection('col'),
          cm.gap(3),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'start', justify: 'between', gap: 'sm' }))}>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
            <span
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.cornerRadius('md'),
                cm.sp('p', 1.5),
              )}
              style={{ backgroundColor: accentBg, color: accent }}
              aria-hidden="true"
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>
                {ENV_ICON[vault.environment]}
              </span>
            </span>
            <div className={cm.cn(cm.flex({ direction: 'col' }))}>
              <h3
                className={cm.cn(
                  cm.fontFamily('headline'),
                  cm.fontWeight('semibold'),
                  'text-text',
                  cm.lineHeight('tight'),
                )}
              >
                {vault.name}
              </h3>
              <span
                className={cm.cn(
                  cm.sp('mt', 0.5),
                  cm.display('inline-block'),
                  cm.alignSelf('start'),
                  cm.cornerRadius('default'),
                  cm.borderWidth(),
                  cm.borderColor('border'),
                  'bg-surface2',
                  cm.sp('px', 1.5),
                  cm.sp('py', 0.5),
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 10 }),
                  'text-muted',
                )}
              >
                {t('vaultCard.vaultLabel', {}, { defaultValue: 'Vault' })}
              </span>
            </div>
          </div>
          <SecretStatusPill tone={vault.environment} />
        </div>

        <p
          className={cm.cn(
            cm.textTruncate,
            cm.cornerRadius('default'),
            cm.borderWidth(),
            cm.borderColor('border', undefined, 50),
            cm.bgColor('background'),
            cm.sp('p', 1.5),
            cm.fontFamily('mono'),
            cm.textSize({ px: 11 }),
            'text-muted',
          )}
          title={vault.path}
        >
          {vault.path}
        </p>

        <dl
          className={cm.cn(
            cm.sp('mt', 'auto'),
            cm.display('grid'),
            cm.gridColumns(3),
            cm.gap(2),
            cm.textSize('xs'),
          )}
        >
          <div>
            <dt
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                'text-muted',
              )}
            >
              {t('vaultCard.secrets', {}, { defaultValue: 'Secrets' })}
            </dt>
            <dd
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.fontWeight('extrabold'),
                cm.tabularNumbers,
                'text-text',
              )}
            >
              {vault.secretCount}
            </dd>
          </div>
          <div>
            <dt
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                'text-muted',
              )}
            >
              {t('nav.members', {}, { defaultValue: 'Members' })}
            </dt>
            <dd
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.fontWeight('extrabold'),
                cm.tabularNumbers,
                'text-text',
              )}
            >
              {vault.memberCount}
            </dd>
          </div>
          <div className={cm.cn(cm.textAlign('right'))}>
            <dt
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                'text-muted',
              )}
            >
              {t('vaultCard.nextRotation', {}, { defaultValue: 'Next rotation' })}
            </dt>
            <dd
              className={cm.cn(
                cm.fontFamily('mono'),
                'text-text',
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('end'),
                cm.gap(1),
              )}
            >
              {vault.rotationTone ? <SecretStatusPill tone={vault.rotationTone} compact /> : null}
              <span>{vault.nextRotation ?? '—'}</span>
            </dd>
          </div>
        </dl>
      </div>

      <footer
        className={cm.cn(
          cm.display('flex'),
          cm.h(10),
          cm.alignItems('center'),
          cm.justifyContent('between'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('border'),
          'bg-surface2/50',
          cm.sp('px', 4),
        )}
      >
        <span className={cm.cn(cm.fontFamily('mono'), cm.textSize({ px: 10 }), 'text-muted')}>
          {vault.lastEvent ?? ''}
        </span>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
          {action ?? (
            <Link
              to={`/vaults/${vault.id}`}
              className={cm.cn(
                cm.cornerRadius('default'),
                cm.borderWidth(),
                cm.borderColor('primary', undefined, 20),
                cm.bgColor('primary', 10),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.fontFamily('headline'),
                cm.textSize({ px: 11 }),
                cm.fontWeight('semibold'),
                cm.textColor('primary'),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).borderColor('primary'),
                cm.when({ on: 'hover' }).bgColor('primary'),
                cm.when({ on: 'hover' }).textColor('on-primary'),
              )}
            >
              {t('vaultCard.open', {}, { defaultValue: 'Open vault' })}
            </Link>
          )}
        </div>
      </footer>
    </article>
  )
}
