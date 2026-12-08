import { Link, useLocation } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
export default function PropertyBottomNavBar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const location = useLocation()

  const getNavItemClass = (path: string) => {
    const isActive = location.pathname === path
    return cm.cn(
      cm.flex({ direction: 'col', align: 'center' }),
      isActive
        ? cm.cn(
            cm.fontWeight('bold'),
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.textColor('success'),
            cm.bgColor('success-light'),
            cm.cornerRadius('xl'),
          )
        : cm.textColor('foreground-secondary'),
    )
  }
  return (
    <nav
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'around' }),
        cm.sp('px', 4),
        cm.sp('py', 3),
        cm.sp('pb', 6),
        cm.hiddenFrom('md'),
        cm.position('fixed'),
        cm.offset('bottom', 0),
        cm.offset('left', 0),
        cm.w('full'),
        cm.bgColor('surface'),
        cm.shadow({ x: 0, y: -4, blur: 20, color: { rgb: [0, 0, 0], alpha: 0.05 } }),
        cm.zIndex(50),
      )}
      data-mol-id="bottom-nav"
    >
      <Link className={getNavItemClass('/')} to="/">
        <span className={cm.cn('material-symbols-outlined')}>search</span>
        <span
          className={cm.cn(
            cm.fontFamily('Inter'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wider'),
          )}
        >
          {t('common.search', {}, { defaultValue: 'Search' })}
        </span>
      </Link>
      <Link className={getNavItemClass('/saved')} to="/saved">
        <span className={cm.cn('material-symbols-outlined')}>favorite</span>
        <span
          className={cm.cn(
            cm.fontFamily('Inter'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wider'),
          )}
        >
          {t('common.saved', {}, { defaultValue: 'Saved' })}
        </span>
      </Link>
    </nav>
  )
}
export { PropertyBottomNavBar }
