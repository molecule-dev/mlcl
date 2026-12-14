import { Component, effect, inject } from '@angular/core'
import { Router, RouterLink } from '@angular/router'

import { useAuth, useLogin, useNavigate, useTranslation } from '@molecule/app-angular'
import type { UserProfile } from '@molecule/app-auth'
import { getClassMap } from '@molecule/app-ui'
import { Button, Flex, Form } from '@molecule/app-ui-angular'

import { APP_NAME, LOGO_SIZE } from '../branding.js'
import { getSafeRedirectFrom } from '../components/auth.guard.js'
import { FloatingInput } from '../components/floating-input.component.js'
{{#feature footer}}
import { FooterComponent } from '../components/footer.component.js'
{{/feature}}
{{#feature oauth}}
import { OAuthButtonsComponent } from '../components/oauth-buttons.component.js'
{{/feature}}
import { ThemeToggle } from '../components/theme-toggle.component.js'

/**
 * Login page: email and password over the bonded auth client.
 */
@Component({
  selector: 'app-login',
  // No box of its own, like the React component it stands in for: a flex or grid parent
  // lays out this component's root element, not a wrapper.
  host: { style: 'display: contents' },
  standalone: true,
{{#feature oauth}}
{{#feature footer}}
  imports: [
    Button,
    Flex,
    FloatingInput,
    FooterComponent,
    Form,
    OAuthButtonsComponent,
    RouterLink,
    ThemeToggle,
  ],
{{/feature}}
{{^feature footer}}
  imports: [Button, Flex, FloatingInput, Form, OAuthButtonsComponent, RouterLink, ThemeToggle],
{{/feature}}
{{/feature}}
{{^feature oauth}}
{{#feature footer}}
  imports: [Button, Flex, FloatingInput, FooterComponent, Form, RouterLink, ThemeToggle],
{{/feature}}
{{^feature footer}}
  imports: [Button, Flex, FloatingInput, Form, RouterLink, ThemeToggle],
{{/feature}}
{{/feature}}
  template: `
    <div [class]="cm.cn(cm.page, cm.flex({ direction: 'col' }))">
      <header [class]="cm.cn(cm.headerBar, cm.headerFixed)">
        <div [class]="cm.authHeaderInner">
          <div mol-flex [align]="'center'" [justify]="'between'" [className]="cm.h('full')">
            <div mol-flex [align]="'center'" [gap]="'xs'">
              <img
                src="/logo.svg"
                [width]="LOGO_SIZE"
                [height]="LOGO_SIZE"
                alt=""
                [class]="cm.logoIcon"
              />
              <span [class]="cm.logoText">{{ APP_NAME }}</span>
            </div>
            <button mol-theme-toggle></button>
          </div>
        </div>
      </header>
      <main [class]="cm.authPageBody">
        <div [class]="cm.authFormWrapper">
          <h1 [class]="cm.cn(cm.pageHeaderTitle, cm.authField)">{{ t('auth.login.logIn') }}</h1>
          <form mol-form [onFormSubmit]="handleSubmit">
            <div [class]="cm.authField">
              <span
                mol-floating-input
                id="login-email"
                name="email"
                type="email"
                [value]="email"
                (valueChange)="email = $event"
                autocomplete="email"
                required
                [placeholder]="t('auth.login.email')"
              ></span>
            </div>
            <div [class]="cm.authField">
              <span
                mol-floating-input
                id="login-password"
                name="password"
                type="password"
                [value]="password"
                (valueChange)="password = $event"
                autocomplete="current-password"
                required
                [placeholder]="t('auth.login.password')"
              ></span>
            </div>
{{#feature two-factor}}
            @if (twoFactorRequired) {
              <div [class]="cm.authField">
                <span
                  mol-floating-input
                  id="login-two-factor"
                  name="twoFactorToken"
                  type="text"
                  inputmode="numeric"
                  [value]="twoFactorToken"
                  (valueChange)="twoFactorToken = $event"
                  autocomplete="one-time-code"
                  required
                  [placeholder]="t('auth.login.twoFactor')"
                ></span>
              </div>
              <div [class]="cm.authFormError" role="alert">{{ twoFactorRequiredMessage() }}</div>
            }
{{/feature}}
            <div [class]="cm.authButtonRow">
              @if (!isLoggingIn()) {
                <a routerLink="/signup" [state]="redirectState" [class]="signupButtonClass()">
                  {{ t('auth.login.signUp') }}
                </a>
              }
              <button
                mol-button
                type="submit"
                size="lg"
                color="success"
                [className]="isLoggingIn() ? cm.authLoginSubmitFull : cm.authLoginSubmit"
                [disabled]="isLoggingIn()"
              >
                {{ isLoggingIn() ? t('auth.login.loggingIn') : t('auth.login.logIn') }}
              </button>
            </div>
          </form>
{{#feature emails}}
          <div [class]="cm.authAfterSubmit">
            <a routerLink="/forgot-password" [class]="cm.forgotPasswordLink">
              {{ t('auth.login.forgotPassword') }}
            </a>
          </div>
{{/feature}}
{{#feature oauth}}
          <app-oauth-buttons />
{{/feature}}
        </div>
      </main>
{{#feature footer}}
      <app-footer />
{{/feature}}
    </div>
  `,
})
export class LoginComponent {
  private readonly auth = useAuth<UserProfile>()
  private readonly login = useLogin()
  private readonly navigate = useNavigate()
  private readonly i18n = useTranslation()
  private readonly router = inject(Router)

  /** The page to return to after a successful login. */
  private readonly from: string

  /** State preserved when switching to the signup page. */
  protected readonly redirectState: { from: { pathname: string } } | undefined

  /** The bonded ClassMap (styling tokens resolve at render time). */
  protected readonly cm = getClassMap()

  /** The reactive translation function (re-evaluates on locale change). */
  protected readonly t = this.i18n.t

  /** The app's display name. */
  protected readonly APP_NAME = APP_NAME
  /** The logo size in pixels. */
  protected readonly LOGO_SIZE = LOGO_SIZE

  /** The entered email address. */
  protected email = ''
  /** The entered password. */
  protected password = ''
{{#feature two-factor}}
  /** The authenticator two-factor code. */
  protected twoFactorToken = ''
  /** Whether the server challenged this account for a 2FA code. */
  protected twoFactorRequired = false
{{/feature}}

  constructor() {
    // React reads `location.state` in the first render; a component built for
    // an in-flight navigation reads it here — `getCurrentNavigation()` is only
    // readable while the navigation that created this component is in flight.
    this.from = getSafeRedirectFrom(this.router.getCurrentNavigation()?.extras.state)
    this.redirectState = this.from !== '/' ? { from: { pathname: this.from } } : undefined
    // Route into the app whenever a session exists — covers the OAuth callback
    // completing on this page (its exchange sets auth state without a submit)
    // and an already-authenticated user landing on /login directly.
    effect(() => {
      if (this.auth.isAuthenticated()) this.navigate(this.from, { replace: true })
    })
  }

  /** Sign-up link button classes. */
  protected signupButtonClass(): string {
    return this.cm.cn(
      this.cm.button({ variant: 'solid', color: 'primary', size: 'lg' }),
      this.cm.authLoginSignup,
    )
  }

{{#feature two-factor}}
  /** Prompt shown when the account requires a two-factor code. */
  protected twoFactorRequiredMessage(): string {
    return this.t('user.error.tokenRequired', undefined, {
      defaultValue: 'Token is required.',
    })
  }

{{/feature}}
  /** Whether a login request is in flight (React's `status === 'pending'`). */
  protected isLoggingIn(): boolean {
    return this.login.status === 'pending'
  }

  /**
   * Logs in with the entered credentials. The submit envelope is the shared
   * `<Form>`'s: a rejected handler renders its accessible server-error list,
   * a new submit clears the previous failure, and the controls sit in a
   * fieldset disabled while the handler runs.
{{#feature two-factor}}
   *
   * Progressive 2FA disclosure: only reveal the authenticator code field when
   * the server challenges this account with `twoFactorRequired`.
{{/feature}}
   */
  protected readonly handleSubmit = async (): Promise<void> => {
{{#feature two-factor}}
    const result = await this.login.login({
      email: this.email,
      password: this.password,
      ...(this.twoFactorToken.trim() ? { twoFactorToken: this.twoFactorToken.trim() } : {}),
    })
    if (result.twoFactorRequired) {
      this.twoFactorRequired = true
      return
    }
{{/feature}}
{{^feature two-factor}}
    await this.login.login({ email: this.email, password: this.password })
{{/feature}}
    this.navigate(this.from, { replace: true })
  }
}
