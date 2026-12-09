import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { StatPill, type StatPillTone } from './StatPill.js'

/**
 * Editorial wiki page row — the workhorse list item for Home (recent),
 * Spaces (per-space pages), Search (results), Trash (archived) and
 * Profile (contributions). Mirrors DESIGN.md "Search Results" + page-tree
 * typography.
 *
 * Translated from blog/ArticleListItem.tsx + crm/ActivityFeed.tsx — same
 * anatomy (icon, title, breadcrumb metadata, status pill, hover lift)
 * with Cairn's slate-on-paper palette and indigo internal-link hue.
 */

export interface PageRowEntry {
  id: string
  title: string
  /** Breadcrumb segments (e.g. ['Engineering', 'Architecture']). */
  breadcrumb: string[]
  /** Optional snippet shown on the second line (search results). */
  snippet?: string
  /** Initials shown in the avatar circle. */
  authorInitials: string
  /** Free-form last-edited string (e.g. "2h ago" or "Updated Jan 4"). */
  lastEdited: string
  /** Page status — draft / published / archived / locked. */
  status?: StatPillTone
  /** Override the navigation target (default `/page/:id`). */
  href?: string
  /** Material symbol name shown in the leading icon tile. */
  icon?: string
}

export interface PageRowProps {
  entry: PageRowEntry
  onClick?: (entry: PageRowEntry) => void
}

export function PageRow({ entry, onClick }: PageRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const href = entry.href ?? `/page/${entry.id}`

  return (
    <Link
      to={href}
      onClick={onClick ? () => onClick(entry) : undefined}
      className={cm.cn(
        cm.flex({ align: 'start', gap: 'md' }),
        cm.sp('p', 4),
        'group',
        cm.cornerRadius('xl'),
        cm.bgColor('surface-container-lowest'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 40),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.when({ on: 'hover' }).shadow('sm'),
        cm.transition('all'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.h(10),
          cm.w(10),
          cm.flexShrink(0),
          cm.cornerRadius('lg'),
          cm.bgColor('primary', 10),
          cm.textColor('primary'),
        )}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))} aria-hidden="true">
          {entry.icon ?? 'description'}
        </span>
      </div>

      <div
        className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), cm.minW(0), cm.flexFactor(1))}
      >
        <div className={cm.flex({ align: 'center', gap: 'sm' })}>
          <h3
            className={cm.cn(
              cm.textSize('base'),
              cm.fontWeight('semibold'),
              cm.textTruncate,
              cm.textColor('on-surface'),
              cm.when({ group: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {entry.title}
          </h3>
          {entry.status ? (
            <StatPill tone={entry.status}>
              {t(
                `pageRow.status.${entry.status}`,
                {},
                { defaultValue: entry.status.charAt(0).toUpperCase() + entry.status.slice(1) },
              )}
            </StatPill>
          ) : null}
        </div>

        {entry.breadcrumb.length > 0 ? (
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.textTruncate,
              cm.textColor('on-surface-variant'),
            )}
          >
            {entry.breadcrumb.join(' / ')}
          </p>
        ) : null}

        {entry.snippet ? (
          <p
            className={cm.cn(
              cm.textSize('sm'),
              // /90 alpha dropped snippets to 3.9:1 on white (axe serious); solid = 4.8:1
              cm.lineClamp(2),
              cm.textColor('on-surface-variant'),
              cm.lineHeight('relaxed'),
            )}
          >
            {entry.snippet}
          </p>
        ) : null}

        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mt', 1))}>
          <span
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.h(6),
              cm.w(6),
              cm.cornerRadius('full'),
              cm.bgColor('secondary', 15),
              cm.textColor('secondary'),
            )}
            aria-hidden="true"
          >
            {entry.authorInitials}
          </span>
          <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {entry.lastEdited}
          </span>
        </div>
      </div>
    </Link>
  )
}
