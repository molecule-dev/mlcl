import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

const INACTIVE_CLS = () =>
  getClassMap().cn(
    getClassMap().sp('px', { px: 16 }),
    getClassMap().sp('py', { px: 10 }),
    getClassMap().textColor('on-surface-variant'),
    getClassMap().cornerRadius('lg'),
    getClassMap().transition('colors'),
    getClassMap().borderWidth({ px: 3 }, 'left'),
    getClassMap().borderColor('transparent'),
    getClassMap().textAlign('left'),
  )

export default function SettingsSubNav() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const ACTIVE_CLS = cm.cn(
    cm.textPrimary,
    cm.fontWeight('medium'),
    cm.sp('px', { px: 16 }),
    cm.sp('py', { px: 10 }),
    cm.bgColor('primary', 5),
    cm.borderWidth({ px: 3 }, 'left'),
    cm.borderColor('primary'),
    cm.cornerRadius('lg', 'right'),
    cm.textAlign('left'),
  )
  return (
    <aside
      className={cm.cn(
        cm.sp('py', 8),
        cm.sp('pl', 8),
        cm.sp('pr', 4),
        cm.w({ px: 240 }),
        cm.bgColor('surface-container-low'),
        cm.h('full'),
        cm.overflow('auto', 'y'),
      )}
    >
      <h3
        className={cm.cn(
          cm.textSize('sm'),
          cm.sp('mb', 4),
          cm.sp('pl', 4),
          cm.fontFamily('headline'),
          cm.textColor('outline-variant'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
        )}
      >
        {t('settingsSubNav.personalSection', {}, { defaultValue: 'Personal' })}
      </h3>
      <nav
        className={cm.cn(
          cm.flex({ direction: 'col', gap: 1 }),
          cm.sp('mb', 8),
          cm.textSize('sm'),
          cm.fontFamily('body'),
        )}
      >
        {/* Only the Profile tab is wired to the form on the right; other
            settings panels are intentionally hidden until they ship so we
            don't display dead-end nav items. */}
        <span data-mol-id="settings-subnav-profile" className={ACTIVE_CLS}>
          {t('nav.profile', {}, { defaultValue: 'Profile' })}
        </span>
        <span
          data-mol-id="settings-subnav-account"
          className={cm.cn(INACTIVE_CLS(), cm.opacity(50), cm.cursor('not-allowed'))}
          aria-disabled="true"
        >
          {t('settings.account', {}, { defaultValue: 'Account' })}
          <span
            className={cm.cn(cm.textSize('xs'), cm.sp('ml', 2), cm.textColor('outline-variant'))}
          >
            {t('common.comingSoon', {}, { defaultValue: 'Coming soon' })}
          </span>
        </span>
      </nav>
    </aside>
  )
}
export { SettingsSubNav }
