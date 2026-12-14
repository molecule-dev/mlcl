import { A } from '@solidjs/router'
import { createSignal, Show } from 'solid-js'

import { usePasswordReset, useTranslation } from '@molecule/app-solid'
import { getClassMap } from '@molecule/app-ui'
import { Button, Flex, Form } from '@molecule/app-ui-solid'

import { APP_NAME, LOGO_SIZE } from '../branding.js'
import { FloatingInput } from '../components/FloatingInput.js'
{{#feature footer}}
import { Footer } from '../components/Footer.js'
{{/feature}}
import { Icon } from '../components/Icon.js'
import { ThemeToggle } from '../components/ThemeToggle.js'

export function ForgotPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { requestStatus, requestReset } = usePasswordReset()
  const [email, setEmail] = createSignal('')
  const [submitted, setSubmitted] = createSignal(false)
  const [message, setMessage] = createSignal('')

  const isSubmitting = (): boolean => requestStatus() === 'pending'

  const handleSubmit = async () => {
    await requestReset({ email: email() })
    setMessage(t('auth.forgotPassword.success'))
    setSubmitted(true)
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
        <div class={cm.authFormWrapper}>
          <h1 class={cm.cn(cm.pageHeaderTitle, cm.authField)}>{t('auth.login.forgotPassword')}</h1>
          <Show
            when={!submitted()}
            fallback={
              <>
                <p class={cm.authField}>{message()}</p>
                <div class={cm.authButtonRow}>
                  <A
                    href="/login"
                    class={cm.cn(
                      cm.button({ variant: 'solid', color: 'secondary', size: 'lg' }),
                      cm.authBackButton,
                    )}
                    aria-label={t('common.goBack')}
                  >
                    <Icon name="arrow-left" size={25} />
                  </A>
                  <A
                    href="/reset-password"
                    class={cm.cn(
                      cm.button({ variant: 'solid', color: 'primary', size: 'lg' }),
                      cm.authSubmitButton,
                    )}
                  >
                    {t('common.continue')}
                    <Icon name="arrow-right" size={20} className={cm.authArrowIcon} />
                  </A>
                </div>
              </>
            }
          >
            <Form onFormSubmit={handleSubmit}>
              <div class={cm.authField}>
                <FloatingInput
                  id="forgot-password-email"
                  name="email"
                  type="email"
                  value={email()}
                  onValueChange={setEmail}
                  autocomplete="email"
                  required
                  placeholder={t('auth.forgotPassword.email')}
                />
              </div>
              <div class={cm.authButtonRow}>
                <Show when={!isSubmitting()}>
                  <A
                    href="/login"
                    class={cm.cn(
                      cm.button({ variant: 'solid', color: 'secondary', size: 'lg' }),
                      cm.authBackButton,
                    )}
                    aria-label={t('common.goBack')}
                  >
                    <Icon name="arrow-left" size={25} />
                  </A>
                </Show>
                <Button
                  type="submit"
                  size="lg"
                  color="primary"
                  className={isSubmitting() ? cm.authLoginSubmitFull : cm.authSubmitButton}
                  disabled={isSubmitting()}
                >
                  {isSubmitting() ? t('auth.forgotPassword.submitting') : t('common.submit')}
                </Button>
              </div>
            </Form>
          </Show>
        </div>
      </main>
{{#feature footer}}
      <Footer />
{{/feature}}
    </div>
  )
}
