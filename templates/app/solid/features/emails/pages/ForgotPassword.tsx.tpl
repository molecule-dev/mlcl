import { useNavigate } from '@solidjs/router'
import { createSignal, Show } from 'solid-js'

import { usePasswordReset, useTranslation } from '@molecule/app-solid'
import { getClassMap } from '@molecule/app-ui'
import { Button, Flex } from '@molecule/app-ui-solid'

import { Icon } from '../components/Icon.js'
import { APP_NAME, LOGO_SIZE } from '../branding.js'
import { FloatingInput } from '../components/FloatingInput.js'
{{#feature footer}}
import { Footer } from '../components/Footer.js'
{{/feature}}
import { ThemeToggle } from '../components/ThemeToggle.js'

export function ForgotPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { requestStatus, requestError, requestReset } = usePasswordReset()
  const [email, setEmail] = createSignal('')
  const [submitted, setSubmitted] = createSignal(false)
  const [message, setMessage] = createSignal('')

  const isSubmitting = (): boolean => requestStatus() === 'pending'

  const handleSubmit = async (e: Event) => {
    e.preventDefault()
    try {
      await requestReset({ email: email() })
      setMessage(t('auth.forgotPassword.success'))
      setSubmitted(true)
    } catch (_error) {
      // Error tracked in hook state
    }
  }

  return (
    <div class={cm.cn(cm.page, cm.flex({ direction: 'col' }))}>
      <header class={cm.cn(cm.headerBar, cm.headerFixed)}>
        <div class={cm.authHeaderInner}>
          <Flex align="center" justify="between" className={cm.h('full')}>
            <Flex align="center" gap="xs">
              <img
                src="/logo.svg"
                width={LOGO_SIZE}
                height={LOGO_SIZE}
                alt=""
                class={cm.logoIcon}
              />
              <span class={cm.logoText}>{APP_NAME}</span>
            </Flex>
            <ThemeToggle />
          </Flex>
        </div>
      </header>
      <main class={cm.authPageBody}>
        {/* Screen-reader-only page heading — every page needs exactly one h1
            (axe page-has-heading-one); the visual design has no heading. */}
        <h1 class={cm.srOnly}>{t('auth.login.forgotPassword')}</h1>
        <div class={cm.authFormWrapper}>
          {!submitted() ? (
            <>
              <form onSubmit={handleSubmit}>
                <div class={cm.authField}>
                  <FloatingInput
                    type="email"
                    value={email()}
                    onChange={(e: Event) => setEmail((e.target as HTMLInputElement).value)}
                    autocomplete="email"
                    required
                    placeholder={t('auth.forgotPassword.email')}
                  />
                </div>
                <div class={cm.authButtonRow}>
                  <Button
                    type="button"
                    size="lg"
                    color="secondary"
                    className={cm.authBackButton}
                    onClick={() => navigate('/login')}
                    aria-label={t('common.goBack')}
                  >
                    <Icon name="arrow-left" size={25} />
                  </Button>
                  <Button
                    type="submit"
                    size="lg"
                    color="success"
                    className={cm.authSubmitButton}
                    disabled={isSubmitting()}
                  >
                    {isSubmitting() ? t('auth.forgotPassword.submitting') : t('common.submit')}
                  </Button>
                </div>
              </form>
              <Show when={requestError()}>
                <div class={cm.authFormError} role="alert">
                  {requestError()?.message}
                </div>
              </Show>
            </>
          ) : (
            <>
              <p class={cm.authField}>{message()}</p>
              <div class={cm.authButtonRow}>
                <Button
                  type="button"
                  size="lg"
                  color="secondary"
                  className={cm.authBackButton}
                  onClick={() => navigate('/login')}
                  aria-label={t('common.goBack')}
                >
                  <Icon name="arrow-left" size={25} />
                </Button>
                <Button
                  size="lg"
                  color="success"
                  className={cm.authSubmitButton}
                  onClick={() => navigate('/reset-password')}
                >
                  {t('common.continue')}
                  <Icon name="arrow-right" size={20} className={cm.authArrowIcon} />
                </Button>
              </div>
            </>
          )}
        </div>
      </main>
{{#feature footer}}
      <Footer />
{{/feature}}
    </div>
  )
}
