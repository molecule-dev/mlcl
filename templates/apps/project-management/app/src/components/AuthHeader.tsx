import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

interface AuthHeaderProps {
  /** Override heading. Defaults to `t('login.title')` ("Welcome back"). */
  title?: string
  /** Override subtitle. Defaults to `t('login.subtitle')`. */
  subtitle?: string
}

export function AuthHeader({ title, subtitle }: AuthHeaderProps = {}) {
  const { t } = useTranslation()
  const cm = getClassMap()
  const heading = title ?? t('auth.login.signInTitle', {}, { defaultValue: 'Welcome back' })
  const sub =
    subtitle ?? t('login.subtitle', {}, { defaultValue: 'Sign in to keep your projects on track' })
  return (
    <>
      {/* Branding Section */}
      <div className={cm.cn(cm.stack(4), cm.textCenter)}>
        <div className={cm.cn(cm.flex({ align: 'center', justify: 'center', gap: 'sm' }))}>
          <div
            className={cm.cn(
              cm.w(10),
              cm.h(10),
              cm.flex({ align: 'center', justify: 'center' }),
              'indigo-gradient',
              cm.cornerRadius('xl'),
              cm.textColor('on-primary'),
            )}
          >
            <span
              aria-hidden="true"
              className={cm.cn('material-symbols-outlined')}
              data-icon="auto_awesome"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              auto_awesome
            </span>
          </div>
          <Link to="/">
            <span
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('black'),
                cm.letterSpacing('tighter'),
                cm.textColor('on-background'),
              )}
            >
              {t('app.name', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
            </span>
          </Link>
        </div>
        <h1
          className={cm.cn(
            cm.textSize('2xl'),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-background'),
          )}
        >
          {heading}
        </h1>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('medium'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {sub}
        </p>
      </div>
    </>
  )
}
export default AuthHeader
