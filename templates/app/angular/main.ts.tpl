import 'zone.js'
import { Component, inject, provideEnvironmentInitializer } from '@angular/core'
import { bootstrapApplication } from '@angular/platform-browser'
import { provideRouter, RouterLink, type Routes } from '@angular/router'
import { setupProviders } from './bonds/index.js'
import './index.css'
import './theme.css'
import { provideMolecule, ROUTER, useTranslation } from '@molecule/app-angular'
import { getClient as getHttpClient } from '@molecule/app-http'
import { setRouter } from '@molecule/app-routing'
import { provideMoleculeRouter } from '@molecule/app-routing-angular-router'
import { getProvider as getStorageProvider } from '@molecule/app-storage'
import { getClassMap } from '@molecule/app-ui'
{{#feature auth}}
import { authClient, i18nProvider, themeProvider } from './bonds/index.js'
import { AppComponent } from './app.component.js'
import { AuthGuardComponent } from './components/auth.guard.js'
import { AppLayoutComponent } from './components/app-layout.component.js'
{{/feature}}
{{^feature auth}}
import { i18nProvider, themeProvider } from './bonds/index.js'
import { AppComponent } from './app.component.js'
import { AppLayoutComponent } from './components/app-layout.component.js'
{{/feature}}

@Component({
  selector: 'app-not-found',
  standalone: true,
  host: { style: 'display: contents' },
  imports: [RouterLink],
  template: `
    <section [class]="cm.cn(cm.textCenter, cm.sp('py', 12))">
      <h1 [class]="cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.sp('mb', 4))">
        {{ t('notFound.title') }}
      </h1>
      <a routerLink="/" [class]="cm.link">{{ t('common.goBack') }}</a>
    </section>
  `,
})
class NotFoundComponent {
  protected readonly cm = getClassMap()
  private readonly i18n = useTranslation()
  protected readonly t = this.i18n.t
}

{{#feature auth}}
// The page set is small (about 45 KB gzip), so the routes below are the whole
// application. A full document load can land on ANY route here (a deep link, or
// a session restored from storage by `authClient.initialize()`), so the shell
// (`AuthGuardComponent` + `AppLayoutComponent`) is imported statically and only
// the page bodies are loaded on demand — Angular's idiom for the same decision
// the React template documents for its static page imports.
{{/feature}}
{{^feature auth}}
// The page set is small (about 45 KB gzip), so the routes below are the whole
// application. A full document load can land on ANY route here (a deep link),
// so the shell (`AppLayoutComponent`) is imported statically and only the page
// bodies are loaded on demand — Angular's idiom for the same decision the React
// template documents for its static page imports.
{{/feature}}
const routes: Routes = [
{{#feature auth}}
  {
    path: 'login',
    loadComponent: () => import('./pages/login.component.js').then((m) => m.LoginComponent),
  },
  {
    path: 'signup',
    loadComponent: () => import('./pages/signup.component.js').then((m) => m.SignupComponent),
  },
{{/feature}}
{{#feature footer}}
  {
    path: 'about',
    component: AppLayoutComponent,
    children: [
      {
        path: '',
        loadComponent: () => import('./pages/about.component.js').then((m) => m.AboutComponent),
      },
    ],
  },
{{/feature}}
{{#feature emails}}
  {
    path: 'forgot-password',
    loadComponent: () =>
      import('./pages/forgot-password.component.js').then((m) => m.ForgotPasswordComponent),
  },
  {
    path: 'reset-password',
    loadComponent: () =>
      import('./pages/reset-password.component.js').then((m) => m.ResetPasswordComponent),
  },
{{/feature}}
{{#feature auth}}
  {
    path: '',
    component: AuthGuardComponent,
    children: [
      {
        path: '',
        component: AppLayoutComponent,
        children: [
          {
            path: '',
            loadComponent: () => import('./pages/home.component.js').then((m) => m.HomeComponent),
          },
{{#feature settings}}
          {
            path: 'settings',
            loadComponent: () =>
              import('./pages/settings.component.js').then((m) => m.SettingsComponent),
          },
{{/feature}}
{{#feature payments}}
          {
            path: 'plan-updated',
            loadComponent: () =>
              import('./pages/plan-updated.component.js').then((m) => m.PlanUpdatedComponent),
          },
{{/feature}}
        ],
      },
    ],
  },
{{/feature}}
{{^feature auth}}
  {
    path: '',
    component: AppLayoutComponent,
    children: [
      {
        path: '',
        loadComponent: () => import('./pages/home.component.js').then((m) => m.HomeComponent),
      },
    ],
  },
{{/feature}}
  { path: '**', component: NotFoundComponent },
]

setupProviders()

{{#feature auth}}
// Restore the stored session before the first page renders. A rejected restore
// needs no handling here: the client keeps the stored token on a network/5xx
// failure, settles its status as 'unavailable', and publishes that through the
// auth store — AuthGuard and every page read the status, not this promise — so
// nothing is lost by not reporting it twice.
authClient.initialize().catch((_error) => {
  // Intentionally ignored: the failure is already published as auth status.
})
{{/feature}}

bootstrapApplication(AppComponent, {
  providers: [
{{#feature auth}}
    // Hold bootstrap while the initial session status is 'loading', so public
    // actions see the restored user when restoration succeeds. 'unavailable'
    // also renders and may have a null user. Without a session hint, an anonymous
    // visitor settles in microtasks without a request. Keep it.
{{/feature}}
    provideMolecule({
{{#feature auth}}
      auth: authClient,
      awaitSession: true,
{{/feature}}
      i18n: i18nProvider,
      theme: themeProvider,
      http: getHttpClient(),
      storage: getStorageProvider(),
    }),
    provideRouter(routes),
    // One molecule Router over Angular's Router: `inject(ROUTER)`,
    // @molecule/app-angular's router hooks and every molecule package that calls
    // `getRouter()` navigate through it (SPA navigation, the entry's state and
    // key kept), as React's `BrowserRouter` does.
{{#feature auth}}
    provideMoleculeRouter(),
{{/feature}}
{{^feature auth}}
    provideMoleculeRouter({ signInPath: false }),
{{/feature}}
    provideEnvironmentInitializer(() => setRouter(inject(ROUTER))),
  ],
})
