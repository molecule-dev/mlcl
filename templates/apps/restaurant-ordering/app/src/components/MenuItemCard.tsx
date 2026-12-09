import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type DietaryTag = 'vegetarian' | 'vegan' | 'gluten_free' | 'spicy' | 'allergen'

export interface MenuItem {
  id: string
  name: string
  description?: string
  /** Unit price in cents. */
  priceCents: number
  /** Optional discount price in cents (renders both: strikethrough original + red discount). */
  discountCents?: number
  /** Image URL. Falls back to a gradient placeholder if missing. */
  imageUrl?: string
  /** Stable ordered list of dietary badges. */
  dietary?: ReadonlyArray<DietaryTag>
  /** When true, paints a translucent unavailable overlay. */
  unavailable?: boolean
  /** Optional category label (e.g. 'Appetizers'). */
  category?: string
}

interface MenuItemCardProps {
  item: MenuItem
  /** Optional click target — defaults to /menu/:id. */
  to?: string
}

const DIETARY_THEME: Record<DietaryTag, { letters: string; defaultLabel: string; bg: string }> = {
  vegetarian: {
    letters: 'V',
    defaultLabel: 'Vegetarian',
    get bg() {
      return getClassMap().bgColor('success')
    },
  },
  vegan: {
    letters: 'VG',
    defaultLabel: 'Vegan',
    get bg() {
      return getClassMap().bgColor('success')
    },
  },
  gluten_free: {
    letters: 'GF',
    defaultLabel: 'Gluten free',
    get bg() {
      return getClassMap().bgColor('tertiary')
    },
  },
  spicy: {
    letters: '🌶',
    defaultLabel: 'Spicy',
    get bg() {
      return getClassMap().bgColor('error')
    },
  },
  allergen: {
    letters: '!',
    defaultLabel: 'Allergen',
    get bg() {
      return getClassMap().bgColor('warning')
    },
  },
}

function fmtCents(cents: number) {
  return `$${(Math.abs(cents) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

/**
 * Bespoke menu item card — 4:3 image (or gradient fallback), title +
 * description with 2-line clamp, dietary badge row, price block bottom-
 * right with optional strikethrough discount, unavailable overlay.
 *
 * Pattern source: editorial card recipe (rounded-xl + shadow-sm + hover-
 * shadow + group-hover scale on imagery) from POLISHED-PATTERN-CATALOG
 * §3.1, adapted to the menu/category card pattern from online-store's
 * CategoryProductCard.
 */
export function MenuItemCard({ item, to }: MenuItemCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const onSale = typeof item.discountCents === 'number' && item.discountCents < item.priceCents
  const target = to ?? `/menu/${item.id}`

  return (
    <Link
      to={target}
      className={cm.cn(
        cm.display('block'),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.overflow('hidden'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('all'),
        'group',
        cm.position('relative'),
        item.unavailable && cm.opacity(90),
      )}
    >
      <div
        className={cm.cn(
          cm.position('relative'),
          cm.aspectRatio([4, 3]),
          cm.overflow('hidden'),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary', 20),
          cm.gradientTo('tertiary', 20),
        )}
      >
        {item.imageUrl ? (
          <img
            src={item.imageUrl}
            alt={item.name}
            className={cm.cn(
              cm.w('full'),
              cm.h('full'),
              cm.objectFit('cover'),
              cm.when({ group: 'hover' }).scale(105),
              cm.transition('transform'),
              cm.duration(500),
            )}
            loading="lazy"
          />
        ) : (
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.position('absolute'),
              cm.inset(0),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize('6xl'), cm.textColor('primary', 40))}
              aria-hidden="true"
            >
              restaurant
            </span>
          </div>
        )}
        {item.category && (
          <span
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.roundedFull,
              cm.position('absolute'),
              cm.offset('top', 3),
              cm.offset('left', 3),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.bgColor('surface', 90),
              cm.backdropBlur('md'),
              cm.textColor('primary'),
            )}
          >
            {item.category}
          </span>
        )}
        {item.unavailable && (
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.position('absolute'),
              cm.inset(0),
              cm.bgColor('surface', 70),
              cm.backdropBlur('sm'),
            )}
          >
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface'),
              )}
            >
              {t('menuItemCard.unavailable', {}, { defaultValue: 'Unavailable' })}
            </span>
          </div>
        )}
      </div>
      <div className={cm.cn(cm.sp('p', 4), cm.stack(2))}>
        <div className={cm.flex({ align: 'start', justify: 'between', gap: 'sm' })}>
          <h3
            className={cm.cn(
              cm.textSize('base'),
              cm.fontWeight('semibold'),
              cm.lineHeight('snug'),
              cm.lineClamp(2),
              cm.fontFamily('display'),
            )}
          >
            {item.name}
          </h3>
          <div className={cm.flex({ direction: 'col', align: 'end' })}>
            {onSale ? (
              <>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textDecoration('line-through'),
                    cm.textColor('on-surface-variant'),
                    cm.tabularNumbers,
                  )}
                >
                  {fmtCents(item.priceCents)}
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('extrabold'),
                    cm.textColor('error'),
                    cm.tabularNumbers,
                  )}
                >
                  {fmtCents(item.discountCents!)}
                </span>
              </>
            ) : (
              <span
                className={cm.cn(cm.textSize('lg'), cm.fontWeight('extrabold'), cm.tabularNumbers)}
              >
                {fmtCents(item.priceCents)}
              </span>
            )}
          </div>
        </div>
        {item.description && (
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.lineClamp(2),
              cm.lineHeight('relaxed'),
            )}
          >
            {item.description}
          </p>
        )}
        {item.dietary && item.dietary.length > 0 && (
          <div className={cm.flex({ align: 'center', gap: 'xs', wrap: 'wrap' })}>
            {item.dietary.map((tag) => {
              const theme = DIETARY_THEME[tag]
              return (
                <span
                  key={tag}
                  className={cm.cn(
                    cm.sp('px', 2),
                    cm.sp('py', 0),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.cornerRadius('default'),
                    cm.textColor('on-primary'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    theme.bg,
                  )}
                  title={t(`menuItemCard.dietary.${tag}`, {}, { defaultValue: theme.defaultLabel })}
                  aria-label={t(
                    `menuItemCard.dietary.${tag}`,
                    {},
                    { defaultValue: theme.defaultLabel },
                  )}
                >
                  {theme.letters}
                </span>
              )
            })}
          </div>
        )}
      </div>
    </Link>
  )
}
