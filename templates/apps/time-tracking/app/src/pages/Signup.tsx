import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { LegalModalLinks } from '@molecule/app-legal-pages-react'
import { useIsAuthenticated, useSignup, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { OAuthButtons } from '../components/OAuthButtons.js'
import { loadContent } from '../config.js'
import { AuthField } from './Login.js'

export function Signup() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const isAuthenticated = useIsAuthenticated()
  useEffect(() => {
    if (isAuthenticated) navigate('/dashboard', { replace: true })
  }, [isAuthenticated, navigate])
  const { status, error, signup } = useSignup()
  // Cross-view auth form persistence via the shared @molecule hook: the
  // non-secret identity fields (email, firstName, lastName) are shared across the auth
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
  const firstName = authFormFields.firstName ?? ''
  const setFirstName = (value: string): void => setAuthFormField('firstName', value)
  const lastName = authFormFields.lastName ?? ''
  const setLastName = (value: string): void => setAuthFormField('lastName', value)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')

  const isSigningUp = status === 'pending'
  const passwordMismatch = confirm.length > 0 && password !== confirm

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (passwordMismatch) return
    try {
      const name = `${firstName} ${lastName}`.trim() || undefined
      await signup({ email, password, name })
      clearAuthForm()
      navigate('/dashboard', { replace: true })
    } catch (_error) {
      // error state is tracked inside the signup hook
    }
  }

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.flex({}),
        cm.bgColor('surface-secondary'),
        cm.antialiased,
      )}
    >
      <aside
        className={cm.cn(
          cm.flex({ direction: 'col', justify: 'between' }),
          cm.sp('p', 12),
          cm.display('hidden'),
          cm.when({ from: 'lg' }).display('flex'),
          cm.w({ percent: 42 }),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.gradientDirection('br'),
          cm.gradientFrom('emerald-600'),
          cm.gradientVia('blue-700'),
          cm.gradientTo('blue-900'),
          cm.textColor('white'),
        )}
      >
        <Link
          to="/"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.position('relative'),
            cm.zIndex(10),
          )}
        >
          <BrandWordmark as="span" size="lg" invert />
        </Link>

        <div className={cm.cn(cm.position('relative'), cm.zIndex(10), cm.stack(8))}>
          <div className={cm.stack(4)}>
            <p
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('emerald-100', 80),
              )}
            >
              {t('signup.brand.eyebrow', {}, { defaultValue: 'Start tracking — free' })}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'xl' }).textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 1.05 }),
              )}
            >
              {t(
                'signup.brand.headline',
                { tagline: APP_TAGLINE },
                { defaultValue: '{{tagline}}' },
              )}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.textColor('emerald-50', 90),
                cm.maxW('md'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'signup.brand.subtitle',
                {},
                {
                  defaultValue:
                    'Three projects on the house. Stripe-backed invoices the moment you go pro.',
                },
              )}
            </p>
          </div>
          <ul className={cm.stack(3)}>
            {[
              {
                key: 'signup.brand.perkProjects',
                defaultValue: 'Track unlimited entries on up to 3 projects',
              },
              {
                key: 'signup.brand.perkBudgets',
                defaultValue: 'Color-coded budgets with live burn-down',
              },
              {
                key: 'signup.brand.perkExport',
                defaultValue: 'Export CSV anytime, no lock-in',
              },
            ].map((perk) => (
              <li
                key={perk.key}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.textSize('sm'),
                  cm.textColor('emerald-50', 90),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textColor('emerald-200'))}>
                  check_circle
                </span>
                {t(perk.key, {}, { defaultValue: perk.defaultValue })}
              </li>
            ))}
          </ul>
        </div>

        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.position('relative'),
            cm.zIndex(10),
            cm.textColor('emerald-100', 60),
          )}
        >
          {t(
            'signup.brand.legal',
            { year: new Date().getFullYear(), appName: APP_NAME },
            { defaultValue: '© {{year}} {{appName}}.' },
          )}
        </p>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -32),
            cm.offset('top', -32),
            cm.w(96),
            cm.h(96),
            cm.cornerRadius('full'),
            cm.bgColor('emerald-300', 20),
            cm.blur('3xl'),
          )}
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('left', -20),
            cm.offset('bottom', -20),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('blue-300', 20),
            cm.blur('3xl'),
          )}
        />
      </aside>

      <main
        className={cm.cn(cm.flex1, cm.flex({ align: 'center', justify: 'center' }), cm.sp('p', 6))}
      >
        <div className={cm.cn(cm.w('full'), cm.maxW('md'), cm.stack(8))}>
          <Link
            to="/"
            className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.hiddenFrom('lg'))}
          >
            <BrandWordmark as="span" />
          </Link>

          <div className={cm.stack(2)}>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('foreground'),
              )}
            >
              {t('auth.signup.createYourAccount', {}, { defaultValue: 'Create your account' })}
            </h2>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('foreground-secondary'))}>
              {t('signup.subheading', {}, { defaultValue: 'No credit card required.' })}
            </p>
          </div>

          <form onSubmit={handleSubmit} className={cm.stack(4)} data-test="signup-form">
            <div className={cm.cn(cm.display('grid'), cm.gridColumns(2), cm.gap(3))}>
              <AuthField
                label={t('form.firstName', {}, { defaultValue: 'First name' })}
                icon="person"
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                autoComplete="given-name"
                required
                data-test="signup-first-name"
              />
              <AuthField
                label={t('form.lastName', {}, { defaultValue: 'Last name' })}
                icon="person_outline"
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                autoComplete="family-name"
                data-test="signup-last-name"
              />
            </div>
            <AuthField
              label={t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
              icon="mail"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
              data-test="signup-email"
            />
            <AuthField
              label={t('auth.login.password', {}, { defaultValue: 'Password' })}
              icon="lock"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              required
              data-test="signup-password"
            />
            <AuthField
              label={t('auth.signup.confirmPassword', {}, { defaultValue: 'Confirm password' })}
              icon="lock"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
              required
              data-test="signup-confirm"
            />
            {passwordMismatch && (
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('error'))}>
                {t(
                  'auth.signup.passwordsDontMatchPeriod',
                  {},
                  { defaultValue: "Passwords don't match." },
                )}
              </p>
            )}
            {error && (
              <p
                className={cm.cn(
                  cm.sp('p', 3),
                  cm.textSize('xs'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('rose-50'),
                  cm.textColor('error'),
                  cm.borderWidth(),
                  cm.borderColor('rose-200'),
                )}
              >
                {error.message}
              </p>
            )}
            <button
              type="submit"
              disabled={isSigningUp || passwordMismatch}
              data-test="signup-submit"
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                cm.sp('py', 3),
                cm.fontWeight('bold'),
                cm.cornerRadius('xl'),
                cm.gradientDirection('br'),
                cm.gradientFrom('blue-600'),
                cm.gradientTo('emerald-500'),
                cm.textColor('white'),
                cm.shadow('lg'),
                cm.when({ on: 'hover' }).shadow('xl'),
                cm.when({ on: 'disabled' }).opacity(50),
                cm.transition('all'),
              )}
            >
              {isSigningUp
                ? t('common.creatingAccountEllipsis', {}, { defaultValue: 'Creating account…' })
                : t('auth.signup.createAccount', {}, { defaultValue: 'Create account' })}
              {!isSigningUp && (
                <span className={cm.cn(cm.textSize('base'), 'material-symbols-outlined')}>
                  arrow_forward
                </span>
              )}
            </button>
          </form>

          <OAuthButtons />

          <p
            className={cm.cn(
              cm.textCenter,
              cm.textSize('sm'),
              cm.textColor('foreground-secondary'),
            )}
          >
            {t('auth.login.alreadyHaveAccount', {}, { defaultValue: 'Already have an account?' })}{' '}
            <Link
              to="/login"
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textColor('blue-600'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
            </Link>
          </p>

          {/* Privacy/Terms open IN-PLACE modals (the bonded legal HTML is
              pre-loaded via loadContent); the standalone /privacy and /terms
              routes still exist for deep links. */}
          <div className={cm.cn(cm.flex({ align: 'center', justify: 'center', gap: 'md' }))}>
            <LegalModalLinks
              linkClassName={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).textColor('blue-600'),
                cm.transition('colors'),
              )}
              appName={APP_NAME}
              loadContent={loadContent}
              privacyLabel={t('nav.privacy', {}, { defaultValue: 'Privacy' })}
              termsLabel={t('nav.terms', {}, { defaultValue: 'Terms' })}
            />
          </div>
        </div>
      </main>
    </div>
  )
}

export default Signup
export { Signup as SignupPage }
