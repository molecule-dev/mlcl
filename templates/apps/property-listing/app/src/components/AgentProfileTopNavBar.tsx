import React from 'react'
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

export function AgentProfileTopNavBar() {
  const { t } = useTranslation()
  const cm = getClassMap()
  return (
    <header
      className={cm.cn(
        cm.w('full'),
        cm.offset('top', 0),
        cm.position('sticky'),
        cm.bgColor('surface'),
        cm.zIndex(50),
        cm.shadow('sm'),
        cm.when({ dark: true }).shadow('none'),
      )}
    >
      <nav
        className={cm.cn(
          cm.flex({ justify: 'between', align: 'center' }),
          cm.w('full'),
          cm.sp('px', 8),
          cm.sp('py', 3),
          cm.mxAuto,
          cm.maxW('screen-2xl'),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'xl' }))}>
          <span
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('bold'),
              cm.textColor('success'),
              cm.fontFamily('Manrope'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('brand.name', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
          </span>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'lg' }),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('flex'),
            )}
          >
            <Link
              className={cm.cn(
                cm.fontWeight('medium'),
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).textColor('success'),
                cm.when({ dark: true, on: 'hover' }).textColor('emerald-300'),
                cm.transition('colors'),
              )}
              to="/"
            >
              {t('navigation.properties', {}, { defaultValue: 'Properties' })}
            </Link>
          </div>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
          <Link
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textColor('success'),
              cm.fontFamily('Manrope'),
              cm.letterSpacing('tight'),
              cm.when({ on: 'hover' }).opacity(80),
              cm.transition('all'),
              cm.duration(200),
            )}
            to="/login"
          >
            {t('common.signIn', {}, { defaultValue: 'Sign In' })}
          </Link>
        </div>
      </nav>
    </header>
  )
}

export default AgentProfileTopNavBar
