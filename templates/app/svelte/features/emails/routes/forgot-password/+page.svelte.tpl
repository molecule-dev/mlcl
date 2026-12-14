<script lang="ts">
  import { APP_NAME, LOGO_SIZE } from '#lib/branding.js'

  import { Link, usePasswordReset, useTranslation } from '@molecule/app-svelte'
  import { getClassMap } from '@molecule/app-ui'
  import { Button, Flex, FloatingInput, Form, Icon, ThemeToggle } from '@molecule/app-ui-svelte'

{{#feature footer}}
  import Footer from '../../components/Footer.svelte'
{{/feature}}
  import { LOGO_SRC } from '../../lib/logo.js'

  const cm = getClassMap()
  const { t } = useTranslation()
  const { requestStatus, requestReset } = usePasswordReset()

  let email = $state('')
  let submitted = $state(false)
  let message = $state('')

  const isSubmitting = $derived($requestStatus === 'pending')

  async function handleSubmit(): Promise<void> {
    await requestReset({ email })
    message = t('auth.forgotPassword.success')
    submitted = true
  }
</script>

<div class={cm.cn(cm.page, cm.flex({ direction: 'col' }))}>
  <header class={cm.cn(cm.headerBar, cm.headerFixed)}>
    <div class={cm.authHeaderInner}>
      <Flex align="center" justify="between" className={cm.h('full')}>
        <Flex align="center" gap="xs">
          <img src={LOGO_SRC} width={LOGO_SIZE} height={LOGO_SIZE} alt="" class={cm.logoIcon} />
          <span class={cm.logoText}>{APP_NAME}</span>
        </Flex>
        <ThemeToggle />
      </Flex>
    </div>
  </header>
  <main class={cm.authPageBody}>
    <div class={cm.authFormWrapper}>
      <h1 class={cm.cn(cm.pageHeaderTitle, cm.authField)}>{t('auth.login.forgotPassword')}</h1>
      {#if !submitted}
        <Form onFormSubmit={handleSubmit}>
          <div class={cm.authField}>
            <FloatingInput
              id="forgot-password-email"
              name="email"
              type="email"
              value={email}
              onChange={(e) => (email = (e.target as HTMLInputElement).value)}
              autocomplete="email"
              required
              placeholder={t('auth.forgotPassword.email')}
            />
          </div>
          <div class={cm.authButtonRow}>
            {#if !isSubmitting}
              <Link
                to="/login"
                class={cm.cn(
                  cm.button({ variant: 'solid', color: 'secondary', size: 'lg' }),
                  cm.authBackButton,
                )}
                aria-label={t('common.goBack')}
              >
                <Icon name="arrow-left" size={25} />
              </Link>
            {/if}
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
      {:else}
        <p class={cm.authField}>{message}</p>
        <div class={cm.authButtonRow}>
          <Link
            to="/login"
            class={cm.cn(
              cm.button({ variant: 'solid', color: 'secondary', size: 'lg' }),
              cm.authBackButton,
            )}
            aria-label={t('common.goBack')}
          >
            <Icon name="arrow-left" size={25} />
          </Link>
          <Link
            to="/reset-password"
            class={cm.cn(
              cm.button({ variant: 'solid', color: 'primary', size: 'lg' }),
              cm.authSubmitButton,
            )}
          >
            {t('common.continue')}
            <Icon name="arrow-right" size={20} class={cm.authArrowIcon} />
          </Link>
        </div>
      {/if}
    </div>
  </main>
{{#feature footer}}
  <Footer />
{{/feature}}
</div>
