import { useState } from 'react'
import { Link, useLocation } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from './BrandWordmark.js'

/**
 * Page-tree sidebar CONTENT — the spine of every authenticated Cairn
 * screen per DESIGN.md "Page tree sidebar is persistent on desktop".
 * Top section: workspace switcher + new-page CTA. Middle: top-level
 * navigation (Home / Search / Spaces / Templates / Notifications /
 * Comments / Trash). Bottom: recent pages with collapsible nesting per
 * "Page Tree Item" spec (32px row, 16px-per-level indent, hover +
 * active backgrounds).
 *
 * Renders inner content only — the shared `ResponsiveAppShell` owns the
 * `<aside>`/`<nav>` landmarks, the geometry and the breakpoint split, so
 * the SAME element mounts in the desktop Sidebar (≥768px) and the mobile
 * Drawer (<768px) with only the mounted copy instantiated.
 *
 * Translated from blog/SideNavBar.tsx + helpdesk-ticketing sidebar —
 * same anatomy (vertical stack, section headings in 10px tracking-widest,
 * active row primary background) with Cairn's editorial mood.
 */

export interface PageTreeNode {
  id: string
  title: string
  children?: PageTreeNode[]
}

export interface PageTreeSidebarProps {
  /** Recent pages (top 5-8). */
  recentPages?: { id: string; title: string }[]
  /** Hierarchical workspace tree, top-level spaces with nested pages. */
  tree?: PageTreeNode[]
  /** Workspace name shown in the top switcher. */
  workspaceName?: string
}

const NAV_ITEMS: Array<{ key: string; href: string; icon: string; defaultLabel: string }> = [
  { key: 'home', href: '/home', icon: 'home', defaultLabel: 'Home' },
  { key: 'search', href: '/search', icon: 'search', defaultLabel: 'Search' },
  { key: 'spaces', href: '/spaces', icon: 'workspaces', defaultLabel: 'Spaces' },
  { key: 'templates', href: '/templates', icon: 'description', defaultLabel: 'Templates' },
  {
    key: 'notifications',
    href: '/notifications',
    icon: 'notifications',
    defaultLabel: 'Notifications',
  },
  { key: 'comments', href: '/comments', icon: 'forum', defaultLabel: 'Comments' },
  { key: 'team', href: '/team', icon: 'group', defaultLabel: 'Team' },
  { key: 'trash', href: '/trash', icon: 'delete', defaultLabel: 'Trash' },
]

function TreeRow({
  node,
  depth,
  pathname,
}: {
  node: PageTreeNode
  depth: number
  pathname: string
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [expanded, setExpanded] = useState(depth === 0)
  const hasChildren = (node.children?.length ?? 0) > 0
  const href = `/page/${node.id}`
  const active = pathname === href

  return (
    <li>
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'xs' }),
          cm.h(8),
          cm.cornerRadius('md'),
          cm.textSize('sm'),
          cm.transition('colors'),
          active
            ? cm.cn(cm.bgColor('primary', 15), cm.textColor('primary'), cm.fontWeight('medium'))
            : cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-container-high'),
              ),
        )}
        style={{ paddingLeft: `${8 + depth * 16}px`, paddingRight: '8px' }}
      >
        {hasChildren ? (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize({ px: 14 }),
              cm.opacity(70),
              cm.when({ on: 'hover' }).opacity(100),
            )}
            aria-label={
              expanded
                ? t('pageTreeSidebar.collapse', {}, { defaultValue: 'Collapse' })
                : t('pageTreeSidebar.expand', {}, { defaultValue: 'Expand' })
            }
          >
            {expanded ? 'expand_more' : 'chevron_right'}
          </button>
        ) : (
          <span
            className={cm.cn(cm.display('inline-block'), cm.w({ px: 14 }))}
            aria-hidden="true"
          />
        )}
        <Link
          to={href}
          aria-current={active ? 'page' : undefined}
          className={cm.cn(
            cm.display('flex'),
            cm.minW(0),
            cm.flexFactor(1),
            cm.alignItems('center'),
            cm.gap(2),
          )}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }), cm.opacity(70))}
            aria-hidden="true"
          >
            {hasChildren ? 'folder' : 'description'}
          </span>
          <span className={cm.cn(cm.textTruncate)}>{node.title}</span>
        </Link>
      </div>
      {hasChildren && expanded ? (
        <ul>
          {node.children!.map((child) => (
            <TreeRow key={child.id} node={child} depth={depth + 1} pathname={pathname} />
          ))}
        </ul>
      ) : null}
    </li>
  )
}

export function PageTreeSidebar({ recentPages, tree, workspaceName }: PageTreeSidebarProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { pathname } = useLocation()

  return (
    <>
      <div
        className={cm.cn(
          cm.sp('p', 4),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <Link to="/home" className={cm.flex({ align: 'center', gap: 'sm' })}>
          <BrandWordmark
            as="span"
            size="sm"
            subtitle={
              workspaceName ??
              t('pageTreeSidebar.defaultWorkspace', {}, { defaultValue: 'Engineering' })
            }
          />
        </Link>
        <Link
          to="/page/new/edit"
          className={cm.cn(
            cm.sp('mt', 4),
            cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
            cm.h(9),
            cm.w('full'),
            cm.cornerRadius('lg'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.when({ on: 'hover' }).bgColor('primary-hover'),
            cm.transition('colors'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden="true">
            add
          </span>
          {t('pageTreeSidebar.newPage', {}, { defaultValue: 'New page' })}
        </Link>
      </div>

      <div className={cm.cn(cm.sp('p', 2), cm.flex1)}>
        <ul className={cm.cn(cm.stack(0))}>
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href
            return (
              <li key={item.key}>
                <Link
                  to={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'sm' }),
                    cm.sp('px', 3),
                    cm.h(8),
                    cm.cornerRadius('md'),
                    cm.textSize('sm'),
                    cm.transition('colors'),
                    active
                      ? cm.cn(
                          cm.bgColor('primary', 15),
                          cm.textColor('primary'),
                          cm.fontWeight('semibold'),
                        )
                      : cm.cn(
                          cm.textColor('on-surface-variant'),
                          cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                        ),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  {t(`pageTreeSidebar.nav.${item.key}`, {}, { defaultValue: item.defaultLabel })}
                </Link>
              </li>
            )
          })}
        </ul>

        {tree && tree.length > 0 ? (
          <div className={cm.sp('mt', 6)}>
            <p
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('mb', 2),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('pageTreeSidebar.workspaceHeader', {}, { defaultValue: 'Workspace' })}
            </p>
            <ul className={cm.stack(0)}>
              {tree.map((node) => (
                <TreeRow key={node.id} node={node} depth={0} pathname={pathname} />
              ))}
            </ul>
          </div>
        ) : null}

        {recentPages && recentPages.length > 0 ? (
          <div className={cm.sp('mt', 6)}>
            <p
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('mb', 2),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('status.recent', {}, { defaultValue: 'Recent' })}
            </p>
            <ul className={cm.stack(0)}>
              {recentPages.map((p) => {
                const href = `/page/${p.id}`
                const active = pathname === href
                return (
                  <li key={p.id}>
                    <Link
                      to={href}
                      aria-current={active ? 'page' : undefined}
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'sm' }),
                        cm.sp('px', 3),
                        cm.h(8),
                        cm.cornerRadius('md'),
                        cm.textSize('sm'),
                        cm.transition('colors'),
                        active
                          ? cm.cn(
                              cm.bgColor('primary', 15),
                              cm.textColor('primary'),
                              cm.fontWeight('medium'),
                            )
                          : cm.cn(
                              cm.textColor('on-surface-variant'),
                              cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                            ),
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }), cm.opacity(70))}
                        aria-hidden="true"
                      >
                        description
                      </span>
                      <span className={cm.cn(cm.textTruncate)}>{p.title}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ) : null}
      </div>
    </>
  )
}
