import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { SigilBrandHeader } from '../components/SigilBrandHeader.js'

export function ForgotPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { requestStatus, requestError, requestReset } = usePasswordReset()
  // Cross-view auth form persistence — the email typed here carries to
  // Reset Password (and back to Login/Signup). NOT cleared on submit so it
  // survives the navigation to the reset view.
  const { fields: authFormFields, setField: setAuthFormField } = useAuthFormState()
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const [submitted, setSubmitted] = useState(false)

  const isSubmitting = requestStatus === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await requestReset({ email })
      setSubmitted(true)
    } catch (_error) {
      // error surfaced via requestError from usePasswordReset hook state
    }
  }

  const inputClass = cm.cn(
    cm.w('full'),
    cm.sp('px', 4),
    cm.sp('py', 3),
    cm.textSize('sm'),
    cm.cornerRadius('lg'),
    cm.borderWidth(),
    cm.borderColor('primary-light', undefined, 40),
    cm.bgColor('surface'),
    cm.textColor('on-surface'),
    cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
    cm.when({ on: 'focus' }).outline('none'),
    cm.when({ on: 'focus' }).ring(2),
    cm.when({ on: 'focus' }).ringColor('primary', 30),
    cm.when({ on: 'focus' }).borderColor('primary'),
    cm.transition('all'),
  )

  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'center' }),
        cm.sp('p', 6),
        cm.minH('screen'),
        cm.bgColor('surface-container-low', 40),
        cm.fontFamily('body'),
        cm.textColor('on-surface'),
      )}
    >
      <main className={cm.cn(cm.w('full'), cm.maxW('md'))}>
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 'lg' }),
            cm.sp('p', 8),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.shadow('lg'),
            cm.shadowColor('primary-light', 40),
            cm.borderWidth(),
            cm.borderColor('primary-light', undefined, 30),
          )}
        >
          <SigilBrandHeader
            heading={
              submitted
                ? t('forgot.submittedHeading', {}, { defaultValue: 'Recovery instructions sent' })
                : t('forgot.heading', {}, { defaultValue: 'Recovery kit lookup' })
            }
            subhead={
              submitted
                ? t(
                    'forgot.submittedSubhead',
                    { email },
                    { defaultValue: 'Check {{email}} for the secure link to your Recovery Kit.' },
                  )
                : t(
                    'forgot.subhead',
                    {},
                    {
                      defaultValue:
                        'Since we never see your master password, we can only help you restore from your Recovery Kit.',
                    },
                  )
            }
          />

          {!submitted ? (
            <form
              onSubmit={handleSubmit}
              className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}
            >
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                required
                className={inputClass}
              />
              <button
                type="submit"
                disabled={isSubmitting}
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                  cm.w('full'),
                  cm.sp('py', 3),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('primary'),
                  cm.when({ on: 'hover' }).bgColor('primary-hover'),
                  cm.textColor('white'),
                  cm.shadow('md'),
                  cm.shadowColor('primary', 20),
                  cm.transition('all'),
                  cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                  cm.when({ on: 'disabled' }).opacity(60),
                  cm.when({ on: 'disabled' }).cursor('not-allowed'),
                  cm.sp('mt', 2),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                  aria-hidden="true"
                >
                  {isSubmitting ? 'progress_activity' : 'send'}
                </span>
                {isSubmitting
                  ? t('forgot.sending', {}, { defaultValue: 'Sending...' })
                  : t('forgot.submit', {}, { defaultValue: 'Send recovery instructions' })}
              </button>
              {requestError && (
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor('error'),
                    cm.textAlign('center'),
                  )}
                >
                  {requestError.message}
                </p>
              )}
            </form>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/login')}
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                cm.w('full'),
                cm.sp('py', 3),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.cornerRadius('lg'),
                cm.bgColor('primary'),
                cm.when({ on: 'hover' }).bgColor('primary-hover'),
                cm.textColor('white'),
                cm.shadow('md'),
                cm.shadowColor('primary', 20),
                cm.transition('all'),
                cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
                arrow_back
              </span>
              {t('forgot.backToLogin', {}, { defaultValue: 'Back to Sign In' })}
            </button>
          )}
        </div>

        <footer
          className={cm.cn(
            cm.sp('mt', 6),
            cm.textCenter,
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <Link
            to="/login"
            className={cm.cn(
              cm.textColor('primary-dark'),
              cm.fontWeight('bold'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('forgot.signInLink', {}, { defaultValue: 'Back to Sign In' })}
          </Link>
        </footer>
      </main>
    </div>
  )
}

export default ForgotPassword
