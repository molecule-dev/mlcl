import { useState } from 'react'

import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { Link } from '@molecule/app-react/link'
import { getClassMap } from '@molecule/app-ui'
import { Button, Form } from '@molecule/app-ui-react'

import { FloatingInput } from './FloatingInput.js'
import { Icon } from './Icon.js'
import { AstroPageShell } from './Providers.js'

export function ForgotPasswordPage() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { requestStatus, requestReset } = usePasswordReset()
  const [email, setEmail] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [message, setMessage] = useState('')

  const isSubmitting = requestStatus === 'pending'

  const handleSubmit = async () => {
    await requestReset({ email })
    setMessage(t('auth.forgotPassword.success'))
    setSubmitted(true)
  }

  return (
    <section className={cm.authPageBody}>
      <div className={cm.authFormWrapper}>
        <h1 className={cm.cn(cm.pageHeaderTitle, cm.authField)}>
          {t('auth.login.forgotPassword')}
        </h1>
        {!submitted ? (
          <Form onFormSubmit={handleSubmit}>
            <div className={cm.authField}>
              <FloatingInput
                id="forgot-email"
                name="email"
                type="email"
                value={email}
                onValueChange={setEmail}
                autoComplete="email"
                required
                placeholder={t('auth.forgotPassword.email')}
              />
            </div>
            <div className={cm.authButtonRow}>
              {!isSubmitting && (
                <Link
                  to="/login"
                  className={cm.cn(
                    cm.button({ variant: 'solid', color: 'secondary', size: 'lg' }),
                    cm.authBackButton,
                  )}
                  aria-label={t('common.goBack')}
                >
                  <Icon name="arrow-left" size={25} />
                </Link>
              )}
              <Button
                type="submit"
                size="lg"
                color="primary"
                className={isSubmitting ? cm.authLoginSubmitFull : cm.authSubmitButton}
                disabled={isSubmitting}
              >
                {isSubmitting ? t('auth.forgotPassword.submitting') : t('common.submit')}
              </Button>
            </div>
          </Form>
        ) : (
          <>
            <p className={cm.authField}>{message}</p>
            <div className={cm.authButtonRow}>
              <Link
                to="/login"
                className={cm.cn(
                  cm.button({ variant: 'solid', color: 'secondary', size: 'lg' }),
                  cm.authBackButton,
                )}
                aria-label={t('common.goBack')}
              >
                <Icon name="arrow-left" size={25} />
              </Link>
              <Link
                to="/reset-password"
                className={cm.cn(
                  cm.button({ variant: 'solid', color: 'primary', size: 'lg' }),
                  cm.authSubmitButton,
                )}
              >
                {t('common.continue')}
                <Icon name="arrow-right" size={20} className={cm.authArrowIcon} />
              </Link>
            </div>
          </>
        )}
      </div>
    </section>
  )
}

export function ForgotPasswordIsland({ initialPath }: { initialPath?: string }) {
  return (
    <AstroPageShell initialPath={initialPath}>
      <ForgotPasswordPage />
    </AstroPageShell>
  )
}
