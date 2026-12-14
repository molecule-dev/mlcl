{{#feature settings}}
import { NgComponentOutlet } from '@angular/common'
import { Component, computed, effect, signal, type Type, viewChild } from '@angular/core'
import { RouterLink } from '@angular/router'

import { useAuth, useLocation, useTranslation } from '@molecule/app-angular'
import { getClassMap } from '@molecule/app-ui'
import { UserMenu } from '@molecule/app-ui-angular'

{{#feature emails}}
const AUTH_PATHS = new Set(['/login', '/signup', '/forgot-password', '/reset-password'])
{{/feature}}
{{^feature emails}}
const AUTH_PATHS = new Set(['/login', '/signup'])
{{/feature}}

function isAuthPath(pathname: string): boolean {
  const normalized =
    pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
  return AUTH_PATHS.has(normalized)
}

// The settings panel is split out of the entry: it mounts only when the user
// opens the drawer, and it is the heaviest thing the app shell can pull in
// (account, auth, billing, devices and notifications sections plus their
// translation bundles). A static import here ships all of that on every page.
// This is React's `lazy(() => import('./SettingsPanel.js'))` in Angular's
// idiom: the dynamic import below runs on the drawer's first open (its
// callback is scheduled inside the zone, so the write below renders the
// panel), and the outlet renders nothing until the chunk arrives (React's
// Suspense fallback={null}); closing the drawer unmounts the panel again.
/**
 * Header account controls: signed-in users get the icon trigger that opens the
 * app's settings panel in a drawer; signed-out visitors get Log in / Sign up
 * links on non-auth public pages (omitted on auth pages where the form already
 * renders them).
 */
@Component({
  selector: 'app-user-menu',
  // No box of its own, like the React component it stands in for: a flex or grid parent
  // lays out this component's root element, not a wrapper.
  host: { style: 'display: contents' },
  standalone: true,
  imports: [NgComponentOutlet, RouterLink, UserMenu],
  template: `
    @if (auth.isAuthenticated()) {
      <mol-user-menu #menu>
        @if (panelComponent(); as panel) {
          <ng-container [ngComponentOutlet]="panel"></ng-container>
        }
      </mol-user-menu>
    } @else if (!onAuthPage()) {
      <div [class]="cm.flex({ direction: 'row', align: 'center', gap: 'sm' })">
        <a
          routerLink="/login"
          [class]="cm.button({ variant: 'outline', color: 'success', size: 'sm' })"
          data-mol-id="log-in"
        >
          {{ t('auth.login.logIn', undefined, { defaultValue: 'Log in' }) }}
        </a>
        <a
          routerLink="/signup"
          [class]="cm.button({ variant: 'solid', color: 'primary', size: 'sm' })"
          data-mol-id="sign-up"
        >
          {{ t('auth.login.signUp', undefined, { defaultValue: 'Sign up' }) }}
        </a>
      </div>
    }
  `,
})
export class UserMenuComponent {
  /** Shared UI class map. */
  protected readonly cm = getClassMap()

  /** The signed-in state. */
  protected readonly auth = useAuth()

  private readonly location = useLocation()
  private readonly i18n = useTranslation()

  /** Translates a key. */
  protected readonly t = this.i18n.t

  /** Whether the current route is an auth page that renders its own form actions. */
  protected readonly onAuthPage = computed(() => isAuthPath(this.location().pathname))

  /** The shared menu's open state (the drawer the panel mounts into). */
  private readonly menu = viewChild('menu', { read: UserMenu })

  /** The lazily loaded panel component, or null while it is not mounted. */
  protected readonly panelComponent = signal<Type<unknown> | null>(null)

  constructor() {
    // React's lazy() mount point: the drawer's open signal drives both the load
    // and the unmount, so the panel's sections fetch only while it is shown.
    effect(() => {
      const menu = this.menu()
      if (!menu) return
      if (menu.isOpen()) {
        if (this.panelComponent() === null) {
          void import('./settings-panel.component.js').then(
            (module) => this.panelComponent.set(module.SettingsPanelComponent),
            (error: unknown) => {
              // A failed panel chunk must be visible, not a silently-empty drawer.
              console.error('Failed to load the settings panel', error)
            },
          )
        }
      } else if (this.panelComponent() !== null) {
        this.panelComponent.set(null)
      }
    })
  }
}
{{/feature}}
{{^feature settings}}
import { Component, computed, signal } from '@angular/core'
import { RouterLink } from '@angular/router'

import { useAuth, useLocation, useTranslation } from '@molecule/app-angular'
import type { UserProfile } from '@molecule/app-auth'
import { getClassMap } from '@molecule/app-ui'
import { Button } from '@molecule/app-ui-angular'

{{#feature emails}}
const AUTH_PATHS = new Set(['/login', '/signup', '/forgot-password', '/reset-password'])
{{/feature}}
{{^feature emails}}
const AUTH_PATHS = new Set(['/login', '/signup'])
{{/feature}}

function isAuthPath(pathname: string): boolean {
  const normalized =
    pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
  return AUTH_PATHS.has(normalized)
}

/**
 * Header account controls: Log in / Sign up links on non-auth public pages for signed-out
 * visitors (omitted on auth pages where the form already renders them), and the signed-in user's
 * name plus a Log out button when authenticated. A settings page and drawer come with the settings
 * panel package (`npx mlcl add @molecule/app-settings-panel-angular --inject`).
 */
@Component({
  selector: 'app-user-menu',
  // No box of its own, like the React component it stands in for: a flex or grid parent
  // lays out this component's root element, not a wrapper.
  host: { style: 'display: contents' },
  standalone: true,
  imports: [Button, RouterLink],
  template: `
    @if (!auth.isAuthenticated()) {
      @if (!onAuthPage()) {
        <div [class]="cm.flex({ direction: 'row', align: 'center', gap: 'sm' })">
          <a
            routerLink="/login"
            [class]="cm.button({ variant: 'outline', color: 'success', size: 'sm' })"
            data-mol-id="log-in"
          >
            {{ t('auth.login.logIn', undefined, { defaultValue: 'Log in' }) }}
          </a>
          <a
            routerLink="/signup"
            [class]="cm.button({ variant: 'solid', color: 'primary', size: 'sm' })"
            data-mol-id="sign-up"
          >
            {{ t('auth.login.signUp', undefined, { defaultValue: 'Sign up' }) }}
          </a>
        </div>
      }
    } @else {
      <div [class]="cm.flex({ direction: 'row', align: 'center', gap: 'sm' })">
        @if (displayName(); as name) {
          <span [class]="cm.cn(cm.textSize('sm'), cm.textMuted)" data-mol-id="user-display-name">
            {{ name }}
          </span>
        }
        <button
          mol-button
          type="button"
          variant="outline"
          size="sm"
          data-mol-id="log-out"
          [disabled]="loggingOut()"
          (click)="void logOut()"
        >
          {{ t('userMenu.logOut', undefined, { defaultValue: 'Log out' }) }}
        </button>
      </div>
    }
  `,
})
export class UserMenuComponent {
  /** Shared UI class map. */
  protected readonly cm = getClassMap()

  /** The signed-in state and the log-out call. */
  protected readonly auth = useAuth<UserProfile & { username?: string }>()

  private readonly location = useLocation()
  private readonly i18n = useTranslation()

  /** Translates a key. */
  protected readonly t = this.i18n.t

  /** Whether a logout request is in flight. */
  protected readonly loggingOut = signal(false)

  /** Whether the current route is an auth page that renders its own form actions. */
  protected readonly onAuthPage = computed(() => isAuthPath(this.location().pathname))

  /** The signed-in user's display name, username, or email. */
  protected displayName(): string | undefined {
    const current = this.auth.user()
    return current?.name?.trim() || current?.username?.trim() || current?.email?.trim()
  }

  /** Ends the session. */
  protected async logOut(): Promise<void> {
    if (this.loggingOut()) return
    this.loggingOut.set(true)
    try {
      await this.auth.logout()
    } catch (_error) {
      // Logout failure keeps the control interactive so the user can retry.
    } finally {
      this.loggingOut.set(false)
    }
  }
}
{{/feature}}
