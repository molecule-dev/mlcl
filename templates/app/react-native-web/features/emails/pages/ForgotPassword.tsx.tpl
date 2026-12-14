import { useState } from 'react'
import { Link } from 'react-router'
import { serverErrorMessage } from '@molecule/app-http'
import { usePasswordReset, useTranslation } from '@molecule/app-react'
import { Button, Flex, FormArea } from '@molecule/app-ui-react-native'
import { getClassMap } from '@molecule/app-ui'
import { Icon } from '../components/Icon.js'
import { APP_NAME, LOGO_SIZE } from '../branding.js'
import { FloatingInput } from '../components/FloatingInput.js'
import { Footer } from '../components/Footer.js'
import { ThemeToggle } from '../components/ThemeToggle.js'

export function ForgotPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { requestStatus, requestError, requestReset } = usePasswordReset()
  const [email, setEmail] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [message, setMessage] = useState('')

  const isSubmitting = requestStatus === 'pending'

  const handleSubmit = async () => {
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
            <Flex align="center" gap="xs">
              <img
                src="/logo.svg"
                width={LOGO_SIZE}
                height={LOGO_SIZE}
                alt=""
                className={cm.logoIcon}
              />
              <span className={cm.logoText}>{APP_NAME}</span>
            </Flex>
            <ThemeToggle />
          </Flex>
        </div>
      </header>
      <main className={cm.authPageBody}>
        <div className={cm.authFormWrapper}>
          <h1 className={cm.cn(cm.pageHeaderTitle, cm.authField)}>
            {t('auth.login.forgotPassword')}
          </h1>
          {!submitted ? (
            <>
              <FormArea as="form" onSubmit={handleSubmit}>
                <div className={cm.authField}>
                  <FloatingInput
                    id="forgot-password-email"
                    type="email"
                    name="email"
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
              </FormArea>
              {requestError && (
                <div className={cm.authFormError} role="alert">
                  {serverErrorMessage(requestError) ??
                    t('auth.error.requestFailed', {}, { defaultValue: 'Request failed' })}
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
