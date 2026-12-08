import type { UserProfile } from '@molecule/app-auth'
import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { SafeLink } from './SafeLink.js'

/**
 * Sidebar user-card that links to /profile via {@link SafeLink}, so
 * clicking from the profile route still produces an observable URL
 * change (fragment append) rather than a no-op navigation.
 *
 * `compact` renders the initials avatar only (44px tap target) — used in
 * the mobile top bar where the name/email block would crowd out the
 * hamburger and theme toggle at 390px.
 */
export function UserMenu({ compact = false }: { compact?: boolean }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user } = useAuth<UserProfile>()
  const name = user?.name || user?.email || t('userMenu.guest', {}, { defaultValue: 'Guest' })
  const initials = String(name).slice(0, 2).toUpperCase()

  if (compact) {
    return (
      <SafeLink
        to="/profile"
        aria-label={t('userMenu.open', {}, { defaultValue: 'Open account profile' })}
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.w(11),
          cm.h(11),
          cm.cornerRadius('full'),
          cm.when({ on: 'hover' }).bgColor('surface-container'),
          cm.transition('colors'),
          cm.flexShrink(0),
        )}
      >
        <span
          className={cm.cn(
            cm.w(8),
            cm.h(8),
            cm.cornerRadius('full'),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.textSize({ px: 11 }),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.textColor('white'),
          )}
          aria-hidden="true"
          style={{
            background:
              'linear-gradient(135deg, var(--color-chart-primary), var(--color-brand-accent))',
          }}
        >
          {initials}
        </span>
      </SafeLink>
    )
  }

  return (
    <SafeLink
      to="/profile"
      aria-label={t('userMenu.open', {}, { defaultValue: 'Open account profile' })}
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'sm' }),
        cm.sp('px', 3),
        cm.sp('py', 2),
        cm.w('full'),
        cm.cornerRadius('md'),
        cm.when({ on: 'hover' }).bgColor('surface-container'),
        cm.transition('colors'),
        cm.textAlign('left'),
      )}
    >
      <span
        className={cm.cn(
          cm.w(8),
          cm.h(8),
          cm.cornerRadius('full'),
          cm.display('inline-flex'),
          cm.alignItems('center'),
          cm.justifyContent('center'),
          cm.textSize({ px: 11 }),
          cm.fontWeight('bold'),
          cm.textTransform('uppercase'),
          cm.textColor('white'),
          cm.flexShrink(0),
        )}
        // chart-primary (violet in both modes) keeps the white initials readable —
        // primary-container flips to a pale tint in light mode (white-on-#dcfce7).
        style={{
          background:
            'linear-gradient(135deg, var(--color-chart-primary), var(--color-brand-accent))',
        }}
        aria-hidden="true"
      >
        {initials}
      </span>
      <span className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
        <span
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.textColor('on-surface'),
            cm.textTruncate,
            cm.display('block'),
          )}
        >
          {name}
        </span>
        {user?.email ? (
          <span
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.textColor('on-surface-variant'),
              cm.textTruncate,
              cm.display('block'),
            )}
          >
            {user.email}
          </span>
        ) : null}
      </span>
    </SafeLink>
  )
}
