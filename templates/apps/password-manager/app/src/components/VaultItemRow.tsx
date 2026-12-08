import { useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { PasswordStrengthMeter } from './PasswordStrengthMeter.js'

export type VaultCategoryId = 'login' | 'card' | 'identity' | 'note' | 'api' | 'wifi'

export interface VaultItem {
  id: string
  name: string
  username: string
  category: VaultCategoryId
  /** Strength segments 1-4. Use null for items where strength is N/A (cards, notes). */
  strength: 1 | 2 | 3 | 4 | null
  shared: boolean
  /** Whether the user starred this item — surfaced as a row marker + the Favorites filter. */
  favorite: boolean
  lastUsed: string
  /** Optional 1-2 letter favicon initials. */
  initials?: string
  /** Optional Material icon name to render in the favicon tile (overrides initials). */
  icon?: string
  /** When true, the row is rendered with a soft red wash (weak/breached). */
  weakHighlight?: boolean
}

interface VaultItemRowProps {
  item: VaultItem
}

const CATEGORY_BADGE: Record<
  VaultCategoryId,
  { label: string; bg: string; text: string; dot: string }
> = {
  login: {
    label: 'Login',
    get bg() {
      return getClassMap().bgColor('indigo-50')
    },
    get text() {
      return getClassMap().textColor('indigo-700')
    },
    get dot() {
      return getClassMap().bgColor('primary')
    },
  },
  card: {
    label: 'Credit Card',
    get bg() {
      return getClassMap().bgColor('cyan-50')
    },
    get text() {
      return getClassMap().textColor('cyan-700')
    },
    get dot() {
      return getClassMap().bgColor('cyan-500')
    },
  },
  identity: {
    label: 'Identity',
    get bg() {
      return getClassMap().bgColor('purple-50')
    },
    get text() {
      return getClassMap().textColor('purple-700')
    },
    get dot() {
      return getClassMap().bgColor('purple-600')
    },
  },
  note: {
    label: 'Secure Note',
    get bg() {
      return getClassMap().bgColor('success-light')
    },
    get text() {
      return getClassMap().textColor('success')
    },
    dot: 'bg-emerald-500',
  },
  api: {
    label: 'API Key',
    get bg() {
      return getClassMap().bgColor('warning-light')
    },
    get text() {
      return getClassMap().textColor('warning')
    },
    get dot() {
      return getClassMap().bgColor('amber-500')
    },
  },
  wifi: {
    label: 'Wi-Fi',
    get bg() {
      return getClassMap().bgColor('surface-secondary')
    },
    get text() {
      return getClassMap().textColor('foreground')
    },
    get dot() {
      return getClassMap().bgColor('gray-500')
    },
  },
}

const FAVICON_BG: Record<VaultCategoryId, string> = {
  get login() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container'),
      getClassMap().textColor('on-surface'),
    )
  },
  get card() {
    return getClassMap().cn(getClassMap().bgColor('blue-50'), getClassMap().textColor('blue-600'))
  },
  get identity() {
    return getClassMap().cn(
      getClassMap().bgColor('purple-50'),
      getClassMap().textColor('purple-600'),
    )
  },
  get note() {
    return getClassMap().cn(
      getClassMap().bgColor('success-light'),
      getClassMap().textColor('success'),
    )
  },
  get api() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-light'),
      getClassMap().textColor('warning'),
    )
  },
  get wifi() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-secondary'),
      getClassMap().textColor('foreground-secondary'),
    )
  },
}

/**
 * One vault item rendered as a clickable row on the Vault list.
 * Favicon tile (initials or icon) → name + truncated username (mono) →
 * category pill with coloured dot → strength meter → shared icon →
 * last-used relative timestamp → overflow trigger.
 *
 * Translated from personal-finance's TransactionRow editorial rhythm
 * + crm/ContactRow's pill+meter combo, recoloured for Sigil categories.
 */
export function VaultItemRow({ item }: VaultItemRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const badge = CATEGORY_BADGE[item.category]
  const faviconBg = FAVICON_BG[item.category]

  return (
    <button
      type="button"
      onClick={() => navigate(`/vault/${item.id}`)}
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'lg' }),
        cm.sp('p', 4),
        cm.w('full'),
        cm.cursorPointer,
        item.weakHighlight
          ? cm.cn(
              cm.bgColor('error-light', 40),
              cm.when({ on: 'hover' }).bgColor('error-light', 70),
              cm.borderWidth(),
              cm.borderColor('transparent'),
              cm.when({ on: 'hover' }).borderColor('red-100'),
            )
          : cm.cn(
              cm.bgColor('transparent'),
              cm.when({ on: 'hover' }).bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('transparent'),
              cm.when({ on: 'hover' }).borderColor('surface-container'),
              cm.when({ on: 'hover' }).shadow('sm'),
            ),
        cm.cornerRadius('xl'),
        cm.transition('all'),
        'group',
        cm.textAlign('left'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.fontWeight('bold'),
          cm.textSize('sm'),
          cm.w(9),
          cm.h(9),
          cm.cornerRadius('lg'),
          cm.flexShrink(0),
          faviconBg,
        )}
        aria-hidden="true"
      >
        {item.icon ? (
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>{item.icon}</span>
        ) : (
          <span>{item.initials ?? item.name.slice(0, 1).toUpperCase()}</span>
        )}
      </div>

      <div className={cm.cn(cm.flex({ direction: 'col' }), cm.flex1, cm.minW(0))}>
        <span className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.minW(0))}>
          {item.favorite && (
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize({ px: 14 }),
                cm.textColor('warning'),
                cm.flexShrink(0),
              )}
              style={{ fontVariationSettings: "'FILL' 1" }}
              aria-label={t('vaultItemRow.favorite', {}, { defaultValue: 'Favorite' })}
            >
              star
            </span>
          )}
          <span
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.textColor('on-surface'),
              cm.textTruncate,
            )}
          >
            {item.name}
          </span>
        </span>
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.textColor('on-surface-variant'),
            cm.fontFamily('mono'),
            cm.textTruncate,
          )}
        >
          {item.username}
        </span>
      </div>

      <span
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'xs' }),
          cm.sp('px', 2),
          cm.fontWeight('medium'),
          cm.textSize('xs'),
          cm.display('hidden'),
          cm.when({ from: 'md' }).display('inline-flex'),
          cm.cornerRadius('md'),
          cm.sp('py', 0.5),
          badge.bg,
          badge.text,
        )}
      >
        <span
          className={cm.cn(cm.w(1.5), cm.h(1.5), cm.cornerRadius('full'), badge.dot)}
          aria-hidden="true"
        />
        {t(`vaultItemRow.category.${item.category}`, {}, { defaultValue: badge.label })}
      </span>

      <div
        className={cm.cn(
          cm.w({ px: 100 }),
          cm.display('hidden'),
          cm.when({ from: 'md' }).display('flex'),
          cm.justifyContent('start'),
        )}
      >
        {item.strength !== null ? (
          <PasswordStrengthMeter segments={item.strength} width="sm" label="" />
        ) : (
          <span className={cm.cn(cm.textSize({ px: 10 }), cm.textColor('on-surface-variant'))}>
            {t('vaultItemRow.strengthNotApplicable', {}, { defaultValue: 'N/A' })}
          </span>
        )}
      </div>

      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.w(6),
          cm.display('hidden'),
          cm.when({ from: 'md' }).display('flex'),
        )}
      >
        {item.shared && (
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize({ px: 16 }),
              cm.textColor('on-surface-variant', 60),
            )}
            aria-label={t('vaultItemRow.shared', {}, { defaultValue: 'Shared' })}
          >
            group
          </span>
        )}
      </div>

      <span
        className={cm.cn(
          cm.textSize('xs'),
          cm.display('hidden'),
          cm.when({ from: 'md' }).display('inline-block'),
          cm.textColor('on-surface-variant'),
          cm.textAlign('right'),
          cm.w(20),
        )}
      >
        {item.lastUsed}
      </span>

      <span
        className={cm.cn(
          cm.iconGlyphFont,
          cm.textSize({ px: 18 }),
          cm.textColor('on-surface-variant', 40),
          cm.when({ group: 'hover' }).textColor('on-surface-variant'),
          cm.transition('colors'),
        )}
        aria-hidden="true"
      >
        chevron_right
      </span>
    </button>
  )
}

export default VaultItemRow
