<script lang="ts">
  import { APP_NAME, LOGO_SIZE } from '#lib/branding.js'

  import {
    Link,
    useLocation,
    useLogin,
    useNavigate,
    usePasswordReset,
    useTranslation,
  } from '@molecule/app-svelte'
  import { getClassMap } from '@molecule/app-ui'
  import { Button, Flex, FloatingInput, Form, Icon, ThemeToggle } from '@molecule/app-ui-svelte'

{{#feature footer}}
  import Footer from '../../components/Footer.svelte'
{{/feature}}
  import { LOGO_SRC } from '../../lib/logo.js'

  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const { confirmStatus, confirmReset } = usePasswordReset()
  const { status: loginStatus, login } = useLogin()

  // The reset link carries its token and the address it was sent to in the
  // query; seed the fields from them once, the way React's useState
  // initializers do.
  const search = new URLSearchParams($location.search)
  let token = $state(search.get('token') || '')
  let email = $state(search.get('email') || '')
  let password = $state('')
{{#feature two-factor}}
  let twoFactorToken = $state('')
{{/feature}}

  const isLoggingIn = $derived($confirmStatus === 'pending' || $loginStatus === 'pending')

  async function handleSubmit(): Promise<void> {
    await confirmReset({ token, password })
{{#feature two-factor}}
    const result = await login({
      email,
      password,
      ...(twoFactorToken.trim() ? { twoFactorToken: twoFactorToken.trim() } : {}),
    })
    // An account with two-factor on and no code typed signs in on the login page, which asks for it.
    navigate(result.twoFactorRequired ? '/login' : '/', { replace: true })
{{/feature}}
{{^feature two-factor}}
    await login({ email, password })
    navigate('/', { replace: true })
{{/feature}}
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
      <h1 class={cm.cn(cm.pageHeaderTitle, cm.authField)}>{t('auth.resetPassword.submit')}</h1>
      <Form onFormSubmit={handleSubmit}>
        <div class={cm.authField}>
          <FloatingInput
            id="reset-password-email"
            name="email"
            type="email"
            value={email}
            onChange={(e) => (email = (e.target as HTMLInputElement).value)}
            autocomplete="email"
            required
            placeholder={t('auth.resetPassword.email')}
          />
        </div>
        <div class={cm.authField}>
          <FloatingInput
            id="reset-password-token"
            name="token"
            type="text"
            value={token}
            onChange={(e) => (token = (e.target as HTMLInputElement).value)}
            autocomplete="one-time-code"
            required
            placeholder={t('auth.resetPassword.token')}
          />
        </div>
        <div class={cm.authField}>
          <FloatingInput
            id="reset-password-new"
            name="password"
            type="password"
            value={password}
            onChange={(e) => (password = (e.target as HTMLInputElement).value)}
            autocomplete="new-password"
            minlength={8}
            aria-describedby="reset-password-hint"
            required
            placeholder={t('auth.resetPassword.newPassword')}
          />
          <p id="reset-password-hint" class={cm.textMuted}>
            {t(
              'forms.minLength',
              { minLength: 8 },
              { defaultValue: 'Must be at least 8 characters' },
            )}
          </p>
        </div>
{{#feature two-factor}}
        <div class={cm.authField}>
          <FloatingInput
            id="reset-password-two-factor"
            name="twoFactorToken"
            type="text"
            inputmode="numeric"
            value={twoFactorToken}
            onChange={(e) => (twoFactorToken = (e.target as HTMLInputElement).value)}
            autocomplete="one-time-code"
            placeholder={t('auth.resetPassword.twoFactor')}
          />
        </div>
{{/feature}}
        <div class={cm.authButtonRow}>
          {#if !isLoggingIn}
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
            color="success"
            className={isLoggingIn ? cm.authLoginSubmitFull : cm.authSubmitButton}
            disabled={isLoggingIn}
          >
            {isLoggingIn ? t('auth.resetPassword.loggingIn') : t('auth.resetPassword.submit')}
          </Button>
        </div>
      </Form>
    </div>
  </main>
{{#feature footer}}
  <Footer />
{{/feature}}
</div>
