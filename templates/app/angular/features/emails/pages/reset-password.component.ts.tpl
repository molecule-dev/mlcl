import { Component, inject } from '@angular/core'
import { ActivatedRoute, RouterLink } from '@angular/router'

import { useLogin, useNavigate, usePasswordReset, useTranslation } from '@molecule/app-angular'
import { getClassMap } from '@molecule/app-ui'
import { Button, Flex, Form } from '@molecule/app-ui-angular'

import { APP_NAME, LOGO_SIZE } from '../branding.js'
import { FloatingInput } from '../components/floating-input.component.js'
{{#feature footer}}
import { FooterComponent } from '../components/footer.component.js'
{{/feature}}
import { Icon } from '../components/icon.component.js'
import { ThemeToggle } from '../components/theme-toggle.component.js'

/**
 * Reset-password page: confirms a reset token with a new password, then signs in.
 */
@Component({
  selector: 'app-reset-password',
  // No box of its own, like the React component it stands in for: a flex or grid parent
  // lays out this component's root element, not a wrapper.
  host: { style: 'display: contents' },
  standalone: true,
{{#feature footer}}
  imports: [Button, Flex, FloatingInput, FooterComponent, Form, Icon, RouterLink, ThemeToggle],
{{/feature}}
{{^feature footer}}
  imports: [Button, Flex, FloatingInput, Form, Icon, RouterLink, ThemeToggle],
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
          <h1 [class]="cm.cn(cm.pageHeaderTitle, cm.authField)">
            {{ t('auth.resetPassword.submit') }}
          </h1>
          <form mol-form [onFormSubmit]="handleSubmit">
            <div [class]="cm.authField">
              <span
                mol-floating-input
                id="reset-password-email"
                name="email"
                type="email"
                [value]="email"
                (valueChange)="email = $event"
                autocomplete="email"
                required
                [placeholder]="t('auth.resetPassword.email')"
              ></span>
            </div>
            <div [class]="cm.authField">
              <span
                mol-floating-input
                id="reset-password-token"
                name="token"
                type="text"
                [value]="token"
                (valueChange)="token = $event"
                autocomplete="one-time-code"
                required
                [placeholder]="t('auth.resetPassword.token')"
              ></span>
            </div>
            <div [class]="cm.authField">
              <span
                mol-floating-input
                id="reset-password-new"
                name="password"
                type="password"
                [value]="password"
                (valueChange)="password = $event"
                autocomplete="new-password"
                minlength="8"
                aria-describedby="reset-password-hint"
                required
                [placeholder]="t('auth.resetPassword.newPassword')"
              ></span>
              <p id="reset-password-hint" [class]="cm.textMuted">{{ passwordHint() }}</p>
            </div>
{{#feature two-factor}}
            <div [class]="cm.authField">
              <span
                mol-floating-input
                id="reset-password-two-factor"
                name="twoFactorToken"
                type="text"
                inputmode="numeric"
                [value]="twoFactorToken"
                (valueChange)="twoFactorToken = $event"
                autocomplete="one-time-code"
                [placeholder]="t('auth.resetPassword.twoFactor')"
              ></span>
            </div>
{{/feature}}
            <div [class]="cm.authButtonRow">
              @if (!isLoggingIn()) {
                <a
                  routerLink="/login"
                  [class]="backButtonClass()"
                  [attr.aria-label]="t('common.goBack')"
                >
                  <svg mol-icon-root name="arrow-left" [size]="25"></svg>
                </a>
              }
              <button
                mol-button
                type="submit"
                size="lg"
                color="success"
                [className]="isLoggingIn() ? cm.authLoginSubmitFull : cm.authSubmitButton"
                [disabled]="isLoggingIn()"
              >
                {{
                  isLoggingIn() ? t('auth.resetPassword.loggingIn') : t('auth.resetPassword.submit')
                }}
              </button>
            </div>
          </form>
        </div>
      </main>
{{#feature footer}}
      <app-footer />
{{/feature}}
    </div>
  `,
})
export class ResetPasswordComponent {
  private readonly route = inject(ActivatedRoute)
  private readonly reset = usePasswordReset()
  private readonly login = useLogin()
  private readonly navigate = useNavigate()
  private readonly i18n = useTranslation()

  /** The bonded ClassMap (styling tokens resolve at render time). */
  protected readonly cm = getClassMap()

  /** The reactive translation function (re-evaluates on locale change). */
  protected readonly t = this.i18n.t

  /** The app's display name. */
  protected readonly APP_NAME = APP_NAME
  /** The logo size in pixels. */
  protected readonly LOGO_SIZE = LOGO_SIZE

  /** The reset token from the URL (React's `useState(searchParams.get('token'))`). */
  protected token = this.route.snapshot.queryParamMap.get('token') || ''
  /** The account email from the URL (React's `useState(searchParams.get('email'))`). */
  protected email = this.route.snapshot.queryParamMap.get('email') || ''
  /** The new password. */
  protected password = ''
{{#feature two-factor}}
  /** The optional two-factor code. */
  protected twoFactorToken = ''
{{/feature}}

  /** Password minimum-length helper copy. */
  protected passwordHint(): string {
    return this.t(
      'forms.minLength',
      { minLength: 8 },
      { defaultValue: 'Must be at least 8 characters' },
    )
  }

  /** Back-link button classes. */
  protected backButtonClass(): string {
    return this.cm.cn(
      this.cm.button({ variant: 'solid', color: 'secondary', size: 'lg' }),
      this.cm.authBackButton,
    )
  }

  /** Whether confirmation or the follow-up sign-in is in flight. */
  protected isLoggingIn(): boolean {
    return this.reset.confirmStatus === 'pending' || this.login.status === 'pending'
  }

  /** Confirms the token with the new password, then signs the user in. */
  protected readonly handleSubmit = async (): Promise<void> => {
    await this.reset.confirmReset({ token: this.token, password: this.password })
{{#feature two-factor}}
    const result = await this.login.login({
      email: this.email,
      password: this.password,
      ...(this.twoFactorToken.trim() ? { twoFactorToken: this.twoFactorToken.trim() } : {}),
    })
    // An account with two-factor on and no code typed signs in on the login page, which asks for it.
    this.navigate(result.twoFactorRequired ? '/login' : '/', { replace: true })
{{/feature}}
{{^feature two-factor}}
    await this.login.login({ email: this.email, password: this.password })
    this.navigate('/', { replace: true })
{{/feature}}
  }
}
