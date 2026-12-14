import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { useIsAuthenticated, useSignup, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { FloatingInput } from '../components/FloatingInput.js'
import { Footer } from '../components/Footer.js'
import { OAuthButtons } from '../components/OAuthButtons.js'
import { SparqLogo } from '../components/SparqLogo.js'
import { ThemeToggle } from '../components/ThemeToggle.js'

export function Signup() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const isAuthenticated = useIsAuthenticated()
  useEffect(() => {
    if (isAuthenticated) navigate('/discover', { replace: true })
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
      navigate('/discover', { replace: true })
    } catch (_error) {
      // Error tracked in hook state (status/error from useAuth); no additional handling needed
    }
  }

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.antialiased,
        cm.display('flex'),
        cm.flexDirection('col'),
      )}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 8),
          cm.sp('py', 5),
        )}
      >
        <Link to="/" aria-label={`${APP_NAME} home`}>
          <SparqLogo size="md" />
        </Link>
        <ThemeToggle />
      </header>

      <main
        className={cm.cn(
          cm.flex1,
          cm.flex({ align: 'center', justify: 'center' }),
          cm.sp('px', 6),
          cm.sp('py', 8),
        )}
      >
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.cornerRadius({ rem: 2 }),
            cm.w('full'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 20),
            cm.shadow('2xl'),
            cm.shadowColor('primary', 10),
            cm.maxW('md'),
            cm.sp('p', 10),
          )}
        >
          <span
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', -24),
              cm.offset('right', -24),
              cm.w(56),
              cm.h(56),
              cm.cornerRadius('full'),
              cm.bgColor('amber-300', 25),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />
          <span
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('bottom', -24),
              cm.offset('left', -24),
              cm.w(56),
              cm.h(56),
              cm.cornerRadius('full'),
              cm.bgColor('primary', 15),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />
          <div className={cm.cn(cm.position('relative'))}>
            <span
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.cornerRadius('full'),
                cm.bgColor('primary-container', 40),
                cm.textColor('primary'),
                cm.borderWidth(),
                cm.borderColor('primary', undefined, 20),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.sp('mb', 5),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
                bolt
              </span>
              {t('signup.eyebrow', {}, { defaultValue: 'Free for hosts and players' })}
            </span>
            <h1
              className={cm.cn(
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight('tight'),
                cm.sp('mb', 2),
              )}
            >
              {t('signup.headline', {}, { defaultValue: 'Join the quizmasters!' })}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 6),
              )}
            >
              {t(
                'signup.subhead',
                { appName: APP_NAME },
                {
                  defaultValue:
                    'Create a {{appName}} account to draft quizzes, host live games, and collect badges as you go.',
                },
              )}
            </p>

            <form onSubmit={handleSubmit} className={cm.stack(4)}>
              <FloatingInput
                type="text"
                value={name}
                onChange={({ currentTarget }) => {
                  if (currentTarget instanceof HTMLInputElement) setName(currentTarget.value)
                }}
                autoComplete="name"
                placeholder={t('form.displayName', {}, { defaultValue: 'Display name' })}
              />
              <FloatingInput
                type="email"
                value={email}
                onChange={({ currentTarget }) => {
                  if (currentTarget instanceof HTMLInputElement) setEmail(currentTarget.value)
                }}
                autoComplete="email"
                required
                placeholder={t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
              />
              <FloatingInput
                type="password"
                value={password}
                onChange={({ currentTarget }) => {
                  if (currentTarget instanceof HTMLInputElement) setPassword(currentTarget.value)
                }}
                autoComplete="new-password"
                required
                placeholder={t('auth.login.password', {}, { defaultValue: 'Password' })}
              />
              <button
                type="submit"
                disabled={isSigningUp}
                className={cm.cn(
                  cm.w('full'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.gap(2),
                  cm.sp('px', 7),
                  cm.sp('py', 3),
                  cm.cornerRadius('2xl'),
                  cm.gradientDirection('r'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('tertiary'),
                  cm.textColor('white'),
                  cm.fontWeight('extrabold'),
                  cm.textSize('sm'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.shadow('xl'),
                  cm.shadowColor('primary', 30),
                  cm.when({ on: 'hover' }).scale({ ratio: 1.01 }),
                  cm.transition('transform'),
                  cm.when({ on: 'disabled' }).opacity(60),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                  aria-hidden="true"
                >
                  rocket_launch
                </span>
                {isSigningUp
                  ? t(
                      'common.creatingYourAccountEllipsis',
                      {},
                      { defaultValue: 'Creating your account…' },
                    )
                  : t('auth.signup.createAccount', {}, { defaultValue: 'Create account' })}
              </button>
              {error ? (
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.textColor('error'),
                    cm.textAlign('center'),
                  )}
                >
                  {error.message}
                </p>
              ) : null}
            </form>

            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(3),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.fontWeight('black'),
                cm.textColor('on-surface-variant'),
                cm.sp('my', 6),
              )}
            >
              <span
                className={cm.cn(cm.flexFactor(1), cm.h('px'), cm.bgColor('outline-variant', 40))}
              />
              {t('auth.signup.or', {}, { defaultValue: 'or sign up with' })}
              <span
                className={cm.cn(cm.flexFactor(1), cm.h('px'), cm.bgColor('outline-variant', 40))}
              />
            </div>

            <OAuthButtons />

            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textCenter,
                cm.sp('mt', 6),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('auth.login.alreadyHaveAccount', {}, { defaultValue: 'Already have an account?' })}{' '}
              <Link
                to="/login"
                className={cm.cn(
                  cm.fontWeight('extrabold'),
                  cm.textColor('primary'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
            </p>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  )
}

export default Signup
