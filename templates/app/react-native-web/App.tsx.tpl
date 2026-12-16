import { Link, Route, Routes } from 'react-router'
import { MoleculeProvider, useTranslation } from '@molecule/app-react'
import { getClient as getHttpClient } from '@molecule/app-http'
import { BrowserRouter } from '@molecule/app-routing-react-router'
import { getProvider as getStorageProvider } from '@molecule/app-storage'
import { getClassMap } from '@molecule/app-ui'
{{#feature auth}}
import { authClient, themeProvider, i18nProvider } from './bonds/index.js'
import { AuthGuard } from './components/AuthGuard.js'
{{/feature}}
{{^feature auth}}
import { themeProvider, i18nProvider } from './bonds/index.js'
{{/feature}}
import { AppLayout } from './components/AppLayout.js'
{{#feature auth}}
import { Login } from './pages/Login.js'
import { Signup } from './pages/Signup.js'
{{/feature}}
import { About } from './pages/About.js'
{{#feature emails}}
import { ForgotPassword } from './pages/ForgotPassword.js'
import { ResetPassword } from './pages/ResetPassword.js'
{{/feature}}
import { Home } from './pages/Home.js'
{{#feature payments}}
import { PlanUpdated } from './pages/PlanUpdated.js'
{{/feature}}

{{#feature auth}}
// `awaitSession` holds every page until a returning visitor's session is restored,
// so public pages read the restored user when that request succeeds.
// 'unavailable' still renders and may have a null user; it is not sign-out. Keep it.
{{/feature}}
export function App() {
  return (
{{#feature auth}}
    <BrowserRouter>
{{/feature}}
{{^feature auth}}
    <BrowserRouter signInPath={false}>
{{/feature}}
      <MoleculeProvider
{{#feature auth}}
        auth={authClient}
        awaitSession
{{/feature}}
        http={getHttpClient()}
        theme={themeProvider}
        storage={getStorageProvider()}
        i18n={i18nProvider}
      >
        <Routes>
{{#feature auth}}
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
{{#feature emails}}
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
{{/feature}}
          <Route element={<AppLayout />}>
            <Route path="/about" element={<About />} />
            <Route element={<AuthGuard />}>
              <Route path="/" element={<Home />} />
{{#feature payments}}
              <Route path="/plan-updated" element={<PlanUpdated />} />
{{/feature}}
            </Route>
            <Route path="*" element={<NotFound />} />
          </Route>
{{/feature}}
{{^feature auth}}
          <Route element={<AppLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<About />} />
            <Route path="*" element={<NotFound />} />
          </Route>
{{/feature}}
        </Routes>
      </MoleculeProvider>
    </BrowserRouter>
  )
}

function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <section className={cm.cn(cm.textCenter, cm.sp('py', 12))}>
      <h1 className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.sp('mb', 4))}>
        {t('notFound.title')}
      </h1>
      <Link to="/" className={cm.link}>
        {t('common.goBack')}
      </Link>
    </section>
  )
}
