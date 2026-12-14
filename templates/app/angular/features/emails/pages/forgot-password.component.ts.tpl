import { Component } from '@angular/core'
import { RouterLink } from '@angular/router'

import { usePasswordReset, useTranslation } from '@molecule/app-angular'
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
 * Forgot-password page: requests a reset link for an email address.
 */
@Component({
  selector: 'app-forgot-password',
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
            {{ t('auth.login.forgotPassword') }}
          </h1>
          @if (!submitted) {
            <form mol-form [onFormSubmit]="handleSubmit">
              <div [class]="cm.authField">
                <span
                  mol-floating-input
                  id="forgot-password-email"
                  name="email"
                  type="email"
                  [value]="email"
                  (valueChange)="email = $event"
                  autocomplete="email"
                  required
                  [placeholder]="t('auth.forgotPassword.email')"
                ></span>
              </div>
              <div [class]="cm.authButtonRow">
                @if (!isSubmitting()) {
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
                  color="primary"
                  [className]="isSubmitting() ? cm.authLoginSubmitFull : cm.authSubmitButton"
                  [disabled]="isSubmitting()"
                >
                  {{ isSubmitting() ? t('auth.forgotPassword.submitting') : t('common.submit') }}
                </button>
              </div>
            </form>
          } @else {
            <p [class]="cm.authField">{{ message }}</p>
            <div [class]="cm.authButtonRow">
              <a
                routerLink="/login"
                [class]="backButtonClass()"
                [attr.aria-label]="t('common.goBack')"
              >
                <svg mol-icon-root name="arrow-left" [size]="25"></svg>
              </a>
              <a routerLink="/reset-password" [class]="continueButtonClass()">
                {{ t('common.continue') }}
                <svg
                  mol-icon-root
                  name="arrow-right"
                  [size]="20"
                  [className]="cm.authArrowIcon"
                ></svg>
              </a>
            </div>
          }
        </div>
      </main>
{{#feature footer}}
      <app-footer />
{{/feature}}
    </div>
  `,
})
export class ForgotPasswordComponent {
  private readonly reset = usePasswordReset()
  private readonly i18n = useTranslation()

  /** The bonded ClassMap (styling tokens resolve at render time). */
  protected readonly cm = getClassMap()

  /** The reactive translation function (re-evaluates on locale change). */
  protected readonly t = this.i18n.t

  /** The app's display name. */
  protected readonly APP_NAME = APP_NAME
  /** The logo size in pixels. */
  protected readonly LOGO_SIZE = LOGO_SIZE

  /** The requested email address. */
  protected email = ''
  /** Whether the request was accepted (shows the confirmation branch). */
  protected submitted = false
  /** The confirmation message shown after a successful request. */
  protected message = ''

  /** Back-link button classes. */
  protected backButtonClass(): string {
    return this.cm.cn(
      this.cm.button({ variant: 'solid', color: 'secondary', size: 'lg' }),
      this.cm.authBackButton,
    )
  }

  /** Continue-link button classes. */
  protected continueButtonClass(): string {
    return this.cm.cn(
      this.cm.button({ variant: 'solid', color: 'primary', size: 'lg' }),
      this.cm.authSubmitButton,
    )
  }

  /** Whether a request is in flight (React's `requestStatus === 'pending'`). */
  protected isSubmitting(): boolean {
    return this.reset.requestStatus === 'pending'
  }

  /** Requests a password-reset link for the entered email. */
  protected readonly handleSubmit = async (): Promise<void> => {
    await this.reset.requestReset({ email: this.email })
    this.message = this.t('auth.forgotPassword.success')
    this.submitted = true
  }
}
