import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { getClient as getHttpClient } from '@molecule/app-http'
import { useIsAuthenticated, useSignup, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { AuthBrandHeader } from '../components/AuthBrandHeader.js'
import { Footer } from '../components/Footer.js'
import { OAuthButtons } from '../components/OAuthButtons.js'

const POPULAR_LANGUAGES = [
  { code: 'es', flag: '🇪🇸', name: 'Spanish' },
  { code: 'fr', flag: '🇫🇷', name: 'French' },
  { code: 'ja', flag: '🇯🇵', name: 'Japanese' },
  { code: 'ko', flag: '🇰🇷', name: 'Korean' },
  { code: 'de', flag: '🇩🇪', name: 'German' },
  { code: 'it', flag: '🇮🇹', name: 'Italian' },
] as const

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
  const [targetLang, setTargetLang] = useState<string>('es')

  const isSigningUp = status === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await signup({ email, password, name: name || undefined })
      clearAuthForm()
      // Persist the chosen target language so the backend (and future
      // sessions) honor it. Non-blocking — if the PATCH fails, signup
      // still succeeded; the user can re-pick from /settings later.
      getHttpClient()
        .patch('/api/users/me/preferences', { target_languages: [targetLang] })
        .catch(() => {})
      navigate('/dashboard', { replace: true })
    } catch (_error) {
      // Error tracked in hook state; no additional logging needed.
    }
  }

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary-container', 60),
        cm.gradientVia('background'),
        cm.gradientTo('surface'),
        cm.textColor('on-surface'),
        cm.fontFamily('body'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
    >
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', -32),
          cm.offset('left', -32),
          cm.w(96),
          cm.h(96),
          cm.cornerRadius('full'),
          cm.bgColor('primary', 20),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('bottom', -32),
          cm.offset('right', -32),
          cm.w(96),
          cm.h(96),
          cm.cornerRadius('full'),
          cm.bgColor('secondary', 20),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
        aria-hidden="true"
      />

      <main
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.flex1,
          cm.sp('p', 6),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <div className={cm.cn(cm.w('full'), cm.maxW('md'))}>
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'xl' }),
              cm.sp('p', 10),
              cm.cornerRadius('3xl'),
              cm.bgColor('surface-container-lowest'),
              cm.shadow('2xl'),
              cm.shadowColor('primary', 10),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
            )}
          >
            <AuthBrandHeader />

            <div className={cm.cn(cm.textCenter)}>
              <h2
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('signup.heading', { appName: APP_NAME }, { defaultValue: 'Join {{appName}}' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.sp('mt', 1),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'signup.subheading',
                  {},
                  { defaultValue: 'Start a 7-day streak in under a minute.' },
                )}
              </p>
            </div>

            <form
              className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}
              onSubmit={handleSubmit}
            >
              <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
                <label
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.sp('ml', 1),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                  htmlFor="name"
                >
                  {t('form.name', {}, { defaultValue: 'Name' })}
                </label>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center' }),
                    cm.sp('px', 4),
                    cm.bgColor('surface-container-low'),
                    cm.cornerRadius('2xl'),
                    cm.sp('py', 3.5),
                    cm.ring(2),
                    cm.ringColor('transparent'),
                    cm.when({ on: 'focus-within' }).ringColor('primary'),
                    cm.transition('all'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.sp('mr', 3),
                      cm.textSize('xl'),
                      cm.iconGlyphFont,
                      cm.textColor('primary'),
                    )}
                    aria-hidden="true"
                  >
                    person
                  </span>
                  <input
                    id="name"
                    type="text"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t(
                      'signup.namePlaceholder',
                      {},
                      { defaultValue: 'How should we greet you?' },
                    )}
                    className={cm.cn(
                      cm.w('full'),
                      cm.sp('p', 0),
                      cm.fontWeight('medium'),
                      cm.bgColor('transparent'),
                      cm.borderStyle('none'),
                      cm.when({ on: 'focus' }).ring(0),
                      cm.when({ on: 'focus' }).outline('none'),
                      cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
                    )}
                  />
                </div>
              </div>

              <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
                <label
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.sp('ml', 1),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                  htmlFor="email"
                >
                  {t('auth.emailAddress', {}, { defaultValue: 'Email address' })}
                </label>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center' }),
                    cm.sp('px', 4),
                    cm.bgColor('surface-container-low'),
                    cm.cornerRadius('2xl'),
                    cm.sp('py', 3.5),
                    cm.ring(2),
                    cm.ringColor('transparent'),
                    cm.when({ on: 'focus-within' }).ringColor('primary'),
                    cm.transition('all'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.sp('mr', 3),
                      cm.textSize('xl'),
                      cm.iconGlyphFont,
                      cm.textColor('primary'),
                    )}
                    aria-hidden="true"
                  >
                    mail
                  </span>
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t(
                      'auth.passwordPlaceholderNameExample',
                      {},
                      { defaultValue: 'name@example.com' },
                    )}
                    className={cm.cn(
                      cm.w('full'),
                      cm.sp('p', 0),
                      cm.fontWeight('medium'),
                      cm.bgColor('transparent'),
                      cm.borderStyle('none'),
                      cm.when({ on: 'focus' }).ring(0),
                      cm.when({ on: 'focus' }).outline('none'),
                      cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
                    )}
                  />
                </div>
              </div>

              <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
                <label
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.sp('ml', 1),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                  htmlFor="password"
                >
                  {t('auth.login.password', {}, { defaultValue: 'Password' })}
                </label>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center' }),
                    cm.sp('px', 4),
                    cm.bgColor('surface-container-low'),
                    cm.cornerRadius('2xl'),
                    cm.sp('py', 3.5),
                    cm.ring(2),
                    cm.ringColor('transparent'),
                    cm.when({ on: 'focus-within' }).ringColor('primary'),
                    cm.transition('all'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.sp('mr', 3),
                      cm.textSize('xl'),
                      cm.iconGlyphFont,
                      cm.textColor('primary'),
                    )}
                    aria-hidden="true"
                  >
                    lock
                  </span>
                  <input
                    id="password"
                    type="password"
                    autoComplete="new-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t(
                      'signup.passwordPlaceholder',
                      {},
                      { defaultValue: 'Eight characters or more' },
                    )}
                    className={cm.cn(
                      cm.w('full'),
                      cm.sp('p', 0),
                      cm.fontWeight('medium'),
                      cm.bgColor('transparent'),
                      cm.borderStyle('none'),
                      cm.when({ on: 'focus' }).ring(0),
                      cm.when({ on: 'focus' }).outline('none'),
                      cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
                    )}
                  />
                </div>
              </div>

              <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.sp('ml', 1),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    'signup.targetLanguageLabel',
                    {},
                    { defaultValue: 'Pick a language to start' },
                  )}
                </span>
                <div className={cm.cn(cm.grid({ gap: 'sm' }), cm.gridColumns(3))}>
                  {POPULAR_LANGUAGES.map((lang) => (
                    <button
                      key={lang.code}
                      type="button"
                      aria-pressed={targetLang === lang.code}
                      onClick={() => setTargetLang(lang.code)}
                      className={cm.cn(
                        cm.sp('p', 3),
                        cm.flex({ direction: 'col', align: 'center', gap: 'xs' }),
                        cm.cornerRadius('2xl'),
                        cm.borderWidth(2),
                        cm.transition('all'),
                        targetLang === lang.code
                          ? cm.cn(
                              cm.borderColor('primary'),
                              cm.bgColor('primary-container', 40),
                              cm.textColor('primary'),
                            )
                          : cm.cn(
                              cm.borderColor('outline-variant', undefined, 40),
                              cm.when({ on: 'hover' }).borderColor('primary'),
                            ),
                      )}
                    >
                      <span className={cm.cn(cm.textSize('2xl'))} aria-hidden="true">
                        {lang.flag}
                      </span>
                      <span className={cm.cn(cm.textSize('xs'), cm.fontWeight('semibold'))}>
                        {t(`signup.lang.${lang.code}`, {}, { defaultValue: lang.name })}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.textSize('sm'),
                    cm.textCenter,
                    cm.bgColor('error-container'),
                    cm.textColor('on-error-container'),
                    cm.cornerRadius('2xl'),
                  )}
                >
                  {error.message}
                </div>
              )}

              <button
                type="submit"
                disabled={isSigningUp}
                className={cm.cn(
                  cm.sp('py', 4),
                  cm.roundedFull,
                  cm.textSize('lg'),
                  cm.sp('mt', 2),
                  cm.fontWeight('bold'),
                  cm.gradientDirection('r'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('primary-dark'),
                  cm.textColor('on-primary'),
                  cm.shadow('lg'),
                  cm.shadowColor('primary', 30),
                  cm.when({ on: 'hover' }).shadow('xl'),
                  cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                  cm.transition('all'),
                  cm.when({ on: 'disabled' }).opacity(60),
                )}
              >
                {isSigningUp
                  ? t('signup.submitting', {}, { defaultValue: 'Creating account…' })
                  : t('auth.signup.createAccount', {}, { defaultValue: 'Create account' })}
              </button>
            </form>

            <OAuthButtons />
          </div>

          <footer className={cm.cn(cm.sp('mt', 8), cm.textCenter)}>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'signup.haveAccount',
                { appName: APP_NAME },
                { defaultValue: 'Already on {{appName}}?' },
              )}{' '}
              <Link
                to="/login"
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textPrimary,
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                  cm.decorationThickness(2),
                  cm.underlineOffset(4),
                  cm.sp('ml', 1),
                )}
              >
                {t('signup.signIn', {}, { defaultValue: 'Sign in →' })}
              </Link>
            </p>
          </footer>
        </div>
      </main>
      <Footer />
    </div>
  )
}
