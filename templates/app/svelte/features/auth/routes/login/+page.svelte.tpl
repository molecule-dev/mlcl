<script lang="ts">
  import { APP_NAME, LOGO_SIZE } from '#lib/branding.js'

  import {
    Link,
    useAuth,
    useLocation,
    useLogin,
    useNavigate,
    useTranslation,
  } from '@molecule/app-svelte'
  import { getClassMap } from '@molecule/app-ui'
  import { Button, Flex, FloatingInput, Form, ThemeToggle } from '@molecule/app-ui-svelte'

{{#feature footer}}
  import Footer from '../../components/Footer.svelte'
{{/feature}}
{{#feature oauth}}
  import OAuthButtons from '../../components/OAuthButtons.svelte'
{{/feature}}
  import { LOGO_SRC } from '../../lib/logo.js'

  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  // Post-login restoration: the auth guard stashes the attempted location in
  // history state (`state.from`) before redirecting here. The state was
  // written by the guard from a real location, so it names a route.
  const from = $derived.by(() => {
    const raw = ($location.state as { from?: { pathname?: string } } | null)?.from?.pathname
    return raw && raw.startsWith('/') && !raw.startsWith('//') && !raw.includes('\\') ? raw : '/'
  })
  const { status, login } = useLogin()
  const { isAuthenticated } = useAuth()

  let email = $state('')
  let password = $state('')
{{#feature two-factor}}
  let twoFactorToken = $state('')
  let twoFactorRequired = $state(false)
{{/feature}}

  // Route into the app whenever a session exists — covers the OAuth callback
  // completing on this page (its exchange sets auth state without a submit)
  // and an already-authenticated user landing on /login directly.
  $effect(() => {
    if ($isAuthenticated) navigate(from, { replace: true })
  })

  const isLoggingIn = $derived($status === 'pending')

  async function handleSubmit(): Promise<void> {
{{#feature two-factor}}
    // Progressive 2FA disclosure: only reveal the authenticator code field when
    // the server challenges this account with `twoFactorRequired`.
    const result = await login({
      email,
      password,
      ...(twoFactorToken.trim() ? { twoFactorToken: twoFactorToken.trim() } : {}),
    })
    if (result.twoFactorRequired) {
      twoFactorRequired = true
      return
    }
{{/feature}}
{{^feature two-factor}}
    await login({ email, password })
{{/feature}}
    navigate(from, { replace: true })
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
      <h1 class={cm.cn(cm.pageHeaderTitle, cm.authField)}>{t('auth.login.logIn')}</h1>
      <Form onFormSubmit={handleSubmit}>
        <div class={cm.authField}>
          <FloatingInput
            id="login-email"
            name="email"
            type="email"
            value={email}
            onChange={(e) => (email = (e.target as HTMLInputElement).value)}
            autocomplete="email"
            required
            placeholder={t('auth.login.email')}
          />
        </div>
        <div class={cm.authField}>
          <FloatingInput
            id="login-password"
            name="password"
            type="password"
            value={password}
            onChange={(e) => (password = (e.target as HTMLInputElement).value)}
            autocomplete="current-password"
            required
            placeholder={t('auth.login.password')}
          />
        </div>
{{#feature two-factor}}
        {#if twoFactorRequired}
          <div class={cm.authField}>
            <FloatingInput
              id="login-two-factor"
              name="twoFactorToken"
              type="text"
              inputmode="numeric"
              value={twoFactorToken}
              onChange={(e) => (twoFactorToken = (e.target as HTMLInputElement).value)}
              autocomplete="one-time-code"
              required
              placeholder={t('auth.login.twoFactor')}
            />
          </div>
          <div class={cm.authFormError} role="alert">
            {t('user.error.tokenRequired', undefined, {
              defaultValue: 'Token is required.',
            })}
          </div>
        {/if}
{{/feature}}
        <div class={cm.authButtonRow}>
          {#if !isLoggingIn}
            <Link
              to="/signup"
              state={$location.state}
              class={cm.cn(
                cm.button({ variant: 'solid', color: 'primary', size: 'lg' }),
                cm.authLoginSignup,
              )}
            >
              {t('auth.login.signUp')}
            </Link>
          {/if}
          <Button
            type="submit"
            size="lg"
            color="success"
            className={isLoggingIn ? cm.authLoginSubmitFull : cm.authLoginSubmit}
            disabled={isLoggingIn}
          >
            {isLoggingIn ? t('auth.login.loggingIn') : t('auth.login.logIn')}
          </Button>
        </div>
      </Form>
{{#feature emails}}
      <div class={cm.authAfterSubmit}>
        <Link to="/forgot-password" class={cm.forgotPasswordLink}>
          {t('auth.login.forgotPassword')}
        </Link>
      </div>
{{/feature}}
{{#feature oauth}}
      <OAuthButtons />
{{/feature}}
    </div>
  </main>
{{#feature footer}}
  <Footer />
{{/feature}}
</div>
