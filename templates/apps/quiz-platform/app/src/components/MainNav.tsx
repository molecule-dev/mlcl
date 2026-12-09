import { NavLink } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Primary in-app navigation for the PUBLIC pages' shared `AppHeader`
 * (`extraActions` slot, md+ — AppHeader owns the responsive collapse).
 *
 * The AUTHENTICATED shell's sidebar/drawer nav lives in `AppLayout.tsx` and
 * reuses this same `NAV_ITEMS` list, so the signed-in destinations stay in
 * one place.
 */

export const NAV_ITEMS = [
  { to: '/discover', glyph: 'travel_explore', key: 'nav.discover', label: 'Discover' },
  { to: '/my-quizzes', glyph: 'edit_note', key: 'nav.yourLibrary', label: 'My quizzes' },
  { to: '/leaderboard', glyph: 'leaderboard', key: 'nav.leaderboard', label: 'Leaderboard' },
  { to: '/notifications', glyph: 'notifications', key: 'nav.activity', label: 'Activity' },
] as const

export function MainNavLinks() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <nav
      aria-label="Primary"
      className={cm.cn(
        cm.flex({ align: 'center', gap: 5 }),
        cm.display('hidden'),
        cm.when({ from: 'md' }).display('flex'),
      )}
    >
      {NAV_ITEMS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            cm.cn(
              cm.flex({ align: 'center', gap: 1 }),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.cornerRadius('lg'),
              cm.sp('px', 1),
              cm.sp('py', 1),
              cm.transition('colors'),
              isActive
                ? cm.textColor('primary')
                : cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                  ),
            )
          }
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
            {item.glyph}
          </span>
          {t(item.key, {}, { defaultValue: item.label })}
        </NavLink>
      ))}
    </nav>
  )
}

export default MainNavLinks
