import { Component, effect, inject } from '@angular/core'
import { Router, RouterLink } from '@angular/router'

import { useAuth, useNavigate, useSignup, useTranslation } from '@molecule/app-angular'
import { getClassMap } from '@molecule/app-ui'
import { Button, Flex, Form } from '@molecule/app-ui-angular'

import { APP_NAME, LOGO_SIZE } from '../branding.js'
import { getSafeRedirectFrom } from '../components/auth.guard.js'
import { FloatingInput } from '../components/floating-input.component.js'
{{#feature footer}}
import { FooterComponent } from '../components/footer.component.js'
{{/feature}}
import { Icon } from '../components/icon.component.js'
{{#feature oauth}}
import { OAuthButtonsComponent } from '../components/oauth-buttons.component.js'
{{/feature}}
import { ThemeToggle } from '../components/theme-toggle.component.js'

/**
 * Signup page: email + password + optional name over the bonded auth client.
 */
@Component({
  selector: 'app-signup',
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
    Icon,
    OAuthButtonsComponent,
    RouterLink,
    ThemeToggle,
  ],
{{/feature}}
{{^feature footer}}
  imports: [
    Button,
    Flex,
    FloatingInput,
    Form,
    Icon,
    OAuthButtonsComponent,
    RouterLink,
    ThemeToggle,
  ],
{{/feature}}
{{/feature}}
{{^feature oauth}}
{{#feature footer}}
  imports: [Button, Flex, FloatingInput, FooterComponent, Form, Icon, RouterLink, ThemeToggle],
{{/feature}}
{{^feature footer}}
  imports: [Button, Flex, FloatingInput, Form, Icon, RouterLink, ThemeToggle],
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
          <h1 [class]="cm.cn(cm.pageHeaderTitle, cm.authField)">{{ t('auth.signup.signUp') }}</h1>
          <form mol-form [onFormSubmit]="handleSubmit">
            <div [class]="cm.authField">
              <span
                mol-floating-input
                id="signup-email"
                name="email"
                type="email"
                [value]="email"
                (valueChange)="email = $event"
                autocomplete="email"
                required
                [placeholder]="t('auth.signup.email')"
              ></span>
            </div>
            <div [class]="cm.authField">
              <span
                mol-floating-input
                id="signup-password"
                name="password"
                type="password"
                [value]="password"
                (valueChange)="password = $event"
                autocomplete="new-password"
                minlength="8"
                aria-describedby="signup-password-hint"
                required
                [placeholder]="t('auth.signup.password')"
              ></span>
              <p id="signup-password-hint" [class]="cm.textMuted">{{ passwordHint() }}</p>
            </div>
            <div [class]="cm.authField">
              <span
                mol-floating-input
                id="signup-name"
                name="name"
                type="text"
                [value]="name"
                (valueChange)="name = $event"
                autocomplete="name"
                [placeholder]="t('auth.signup.name')"
              ></span>
            </div>
            <div [class]="cm.authButtonRow">
              @if (!isSigningUp()) {
                <a
                  routerLink="/login"
                  [state]="redirectState"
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
                color="primary"
                [className]="isSigningUp() ? cm.authLoginSubmitFull : cm.authSubmitButton"
                [disabled]="isSigningUp()"
              >
                {{ isSigningUp() ? t('auth.signup.signingUp') : t('auth.signup.signUp') }}
              </button>
            </div>
          </form>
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
export class SignupComponent {
  private readonly auth = useAuth()
  private readonly signup = useSignup()
  private readonly navigate = useNavigate()
  private readonly i18n = useTranslation()
  private readonly router = inject(Router)

  /** The page to return to after signing up. */
  private readonly from: string

  /** State preserved when returning to the login page. */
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
  /** The optional display name. */
  protected name = ''

  constructor() {
    this.from = getSafeRedirectFrom(this.router.getCurrentNavigation()?.extras.state)
    this.redirectState = this.from !== '/' ? { from: { pathname: this.from } } : undefined
    // Route into the app whenever a session exists — covers the OAuth callback
    // completing on this page (its exchange sets auth state without a submit)
    // and an already-authenticated user landing on /signup directly.
    effect(() => {
      if (this.auth.isAuthenticated()) this.navigate(this.from, { replace: true })
    })
  }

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

  /** Whether a signup request is in flight (React's `status === 'pending'`). */
  protected isSigningUp(): boolean {
    return this.signup.status === 'pending'
  }

  /**
   * Registers the account and enters the app. The submit envelope is the
   * shared `<Form>`'s: a rejected handler renders its accessible server-error
   * list, a new submit clears the previous failure, and the controls sit in a
   * fieldset disabled while the handler runs.
   */
  protected readonly handleSubmit = async (): Promise<void> => {
    await this.signup.signup({
      email: this.email,
      password: this.password,
      name: this.name || undefined,
    })
    this.navigate(this.from, { replace: true })
  }
}
