import { useState } from 'react'
import { Link } from 'react-router'

import { useAuthFormState } from '@molecule/app-auth-shell-react'
import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Button, Flex, Icon } from '@molecule/app-ui-react'

import { AuthBrandHeader } from '../components/AuthBrandHeader.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { FloatingInput } from '../components/FloatingInput.js'
import { Footer } from '../components/Footer.js'
import { ThemeToggle } from '../components/ThemeToggle.js'

export function ForgotPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { requestStatus, requestError, requestReset } = usePasswordReset()
  const { fields: authFormFields, setField: setAuthFormField } = useAuthFormState()
  const email = authFormFields.email ?? ''
  const setEmail = (value: string): void => setAuthFormField('email', value)
  const [submitted, setSubmitted] = useState(false)
  const [message, setMessage] = useState('')

  const isSubmitting = requestStatus === 'pending'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await requestReset({ email })
      setMessage(t('auth.forgotPassword.success'))
      setSubmitted(true)
    } catch (_error) {
      // Error tracked in hook state
    }
  }

  return (
    <div className={cm.cn(cm.page, cm.flex({ direction: 'col' }))}>
      <header className={cm.cn(cm.headerBar, cm.headerFixed)}>
        <div className={cm.authHeaderInner}>
          <Flex align="center" justify="between" className={cm.h('full')}>
            <Link to="/" className={cm.flex({ align: 'center', gap: 'xs' })}>
              <BrandWordmark as="span" size="sm" />
            </Link>
            <ThemeToggle />
          </Flex>
        </div>
      </header>
      <main className={cm.authPageBody}>
        <div className={cm.authFormWrapper}>
          <div className={cm.cn(cm.sp('mb', 6))}>
            <AuthBrandHeader />
          </div>
          {!submitted ? (
            <>
              <form onSubmit={handleSubmit}>
                <div className={cm.authField}>
                  <FloatingInput
                    id="forgot-password-email"
                    name="email"
                    type="email"
                    value={email}
                    onChange={({ currentTarget }) => {
                      if (currentTarget instanceof HTMLInputElement) setEmail(currentTarget.value)
                    }}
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
              </form>
              {requestError && (
                <div className={cm.authFormError} role="alert">
                  {requestError.message}
                </div>
              )}
            </>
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
      </main>
      <Footer />
    </div>
  )
}
