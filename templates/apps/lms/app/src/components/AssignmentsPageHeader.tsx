import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function AssignmentsPageHeader() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div className={cm.cn(cm.flex({ align: 'end', justify: 'between' }))}>
      <div>
        <nav className={cm.cn(cm.flex({ align: 'center', gap: 2 }), cm.sp('mb', 2))}>
          <Link
            to="/dashboard"
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant', 60),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('nav.dashboard', {}, { defaultValue: 'Dashboard' })}
          </Link>
          <span className={cm.cn(cm.textPrimary, cm.textSize({ px: 10 }), cm.opacity(50))}>•</span>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textPrimary,
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            {t('assignmentsPageHeader.breadcrumbCurrent', {}, { defaultValue: 'Assignments' })}
          </span>
        </nav>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('assignmentsPageHeader.title', {}, { defaultValue: 'Your Assignments' })}
        </h1>
      </div>
    </div>
  )
}

export default AssignmentsPageHeader
export { AssignmentsPageHeader }
