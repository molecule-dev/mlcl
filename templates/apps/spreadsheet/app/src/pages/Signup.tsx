import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useIsAuthenticated, useSignup, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { CalciteAuthHeader } from '../components/CalciteAuthHeader.js'
import { OAuthButtons } from '../components/OAuthButtons.js'
import { ThemeToggle } from '../components/ThemeToggle.js'

export function Signup() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const isAuthenticated = useIsAuthenticated()
  useEffect(() => {
    if (isAuthenticated) navigate('/workbooks', { replace: true })
  }, [isAuthenticated, navigate])
  const { status, error, signup } = useSignup()
  // Cross-view auth form persistence via the shared @molecule hook: the
  // non-secret identity fields (email, name) are shared across the auth
  // views (Login/Signup/Forgot/Reset) and cleared on success. Secrets
  // (password) are deliberately kept in LOCAL state, never shared — see
  // useAuthFormState's docs for the rationale.
  const {
    fields: authFormFields,
    setField: setAuthFormField,
    clear: clearAuthForm,
  } = useAuthFormState()
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const name = authFormFields.name ?? ''
  const setName = (value: string): void => setAuthFormField('name', value)
  const [password, setPassword] = useState('')

  const isSigningUp = status === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await signup({ email, password, name: name || undefined })
      clearAuthForm()
      navigate('/workbooks', { replace: true })
    } catch (_error) {
      // error is tracked in error state by useSignup; nothing to do here
    }
  }

  const benefits = [
    t('signup.benefit1', {}, { defaultValue: 'Real-time collaboration · cell-level presence' }),
    t('signup.benefit2', {}, { defaultValue: 'Formula library with 400+ functions and lambdas' }),
    t('signup.benefit3', {}, { defaultValue: 'Native automations · webhook & cron triggers' }),
  ]

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.sp('p', 6),
        cm.bgColor('surface-container-low'),
        cm.textColor('on-surface'),
        cm.position('relative'),
      )}
    >
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.inset(0),
          cm.opacity(30),
          cm.pointerEvents('none'),
        )}
        style={{
          backgroundImage:
            'linear-gradient(rgba(37,99,235,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(37,99,235,0.06) 1px, transparent 1px)',
          backgroundSize: '32px 32px',
        }}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', 6),
          cm.offset('right', 6),
          cm.zIndex(10),
        )}
      >
        <ThemeToggle />
      </div>
      <main className={cm.cn(cm.w('full'), cm.maxW('md'), cm.position('relative'), cm.zIndex(10))}>
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 'xl' }),
            cm.sp('p', 10),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.shadow('xl'),
            cm.shadowColor('primary', 5),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <CalciteAuthHeader
            tagline={t(
              'signup.tagline',
              {},
              { defaultValue: 'Spin up your first workbook in 30 seconds' },
            )}
            title={t(
              'auth.signup.createYourWorkspace',
              {},
              { defaultValue: 'Create your workspace' },
            )}
            subtitle={t(
              'signup.subtitle',
              {},
              { defaultValue: 'A 30-second sign-up. No credit card.' },
            )}
          />
          <ul className={cm.stack(2)}>
            {benefits.map((benefit) => (
              <li
                key={benefit}
                className={cm.cn(
                  cm.flex({ align: 'start', gap: 'sm' }),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize('base'),
                    cm.textColor('secondary'),
                    cm.sp('mt', 0.5),
                  )}
                  style={{ fontVariationSettings: "'FILL' 1" }}
                  aria-hidden="true"
                >
                  check_circle
                </span>
                <span>{benefit}</span>
              </li>
            ))}
          </ul>

          <form className={cm.cn(cm.w('full'), cm.stack(5))} onSubmit={handleSubmit}>
            {error && (
              <div
                role="alert"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.textSize('sm'),
                  cm.textColor('error'),
                  cm.bgColor('error-container', 40),
                  cm.cornerRadius('xl'),
                )}
              >
                {error.message}
              </div>
            )}
            <div className={cm.stack(2)}>
              <label
                htmlFor="signup-name"
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('form.fullName', {}, { defaultValue: 'Full name' })}
              </label>
              <input
                id="signup-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                placeholder={t('signup.namePlaceholder', {}, { defaultValue: 'Avery Chen' })}
                disabled={isSigningUp}
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(0),
                  cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('primary', 30),
                  cm.outline('none'),
                  cm.textColor('on-surface'),
                  cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
                  cm.transition('all'),
                )}
              />
            </div>
            <div className={cm.stack(2)}>
              <label
                htmlFor="signup-email"
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('auth.workEmail', {}, { defaultValue: 'Work email' })}
              </label>
              <input
                id="signup-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
                placeholder={t(
                  'auth.passwordPlaceholderNameCompany',
                  {},
                  { defaultValue: 'name@company.com' },
                )}
                disabled={isSigningUp}
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(0),
                  cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('primary', 30),
                  cm.outline('none'),
                  cm.textColor('on-surface'),
                  cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
                  cm.transition('all'),
                )}
              />
            </div>
            <div className={cm.stack(2)}>
              <label
                htmlFor="signup-password"
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('auth.login.password', {}, { defaultValue: 'Password' })}
              </label>
              <input
                id="signup-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                required
                placeholder="••••••••"
                disabled={isSigningUp}
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(0),
                  cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('primary', 30),
                  cm.outline('none'),
                  cm.textColor('on-surface'),
                  cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
                  cm.transition('all'),
                )}
              />
            </div>
            <button
              type="submit"
              disabled={isSigningUp}
              className={cm.cn(
                cm.w('full'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.gap(2),
                cm.sp('px', 5),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textColor('on-primary'),
                cm.cornerRadius('xl'),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('primary-dark'),
                cm.shadow('lg'),
                cm.shadowColor('primary', 25),
                cm.when({ on: 'hover' }).scale({ ratio: 1.01 }),
                cm.when({ on: 'active' }).scale({ ratio: 0.99 }),
                cm.transition('transform'),
                cm.when({ on: 'disabled' }).opacity(60),
                cm.when({ on: 'disabled' }).cursor('not-allowed'),
              )}
            >
              {isSigningUp
                ? t('signup.creating', {}, { defaultValue: 'Provisioning workspace…' })
                : t('signup.cta', {}, { defaultValue: 'Create my workspace' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </form>
          <OAuthButtons />
        </div>
        <p
          className={cm.cn(
            cm.sp('mt', 8),
            cm.textCenter,
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('signup.haveAccount', { name: APP_NAME }, { defaultValue: 'Already on {{name}}?' })}{' '}
          <Link
            to="/login"
            className={cm.cn(
              cm.textColor('primary'),
              cm.fontWeight('bold'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
              cm.decorationThickness(2),
              cm.underlineOffset(4),
            )}
          >
            {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
          </Link>
        </p>
      </main>
    </div>
  )
}

export default Signup
