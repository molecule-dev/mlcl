import { Link } from 'react-router'

import { ContentPageShell } from '@molecule/app-legal-pages-react'
import { useAuth, useTranslation, useVerifyPaymentReturn } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Flex, LoadErrorBanner, Spinner } from '@molecule/app-ui-react'

import { APP_NAME, BRAND_COLOR } from '../branding.js'
import { Footer } from '../components/Footer.js'
import { Header } from '../components/Header.js'

export function PlanUpdated() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { state } = useAuth()
  const initialized = state.initialized
  // The checkout provider returns the buyer here with the payment id in the
  // query (`?provider=…&sessionId=…`). Confirming it from THIS origin, where
  // the session cookie applies, is what actually grants the plan.
  const verification = useVerifyPaymentReturn()

  if (verification.status === 'verifying') {
    return (
      <ContentPageShell
        dataMolId="page-plan-updated"
        header={<Header />}
        footer={<Footer />}
        eyebrow={t('settings.billing', {}, { defaultValue: 'Billing' })}
        title={t('planUpdated.verifying', {}, { defaultValue: 'Confirming your payment…' })}
      >
        <Flex align="center" justify="center" className={cm.sp('py', 12)}>
          <Spinner />
        </Flex>
      </ContentPageShell>
    )
  }

  if (verification.status === 'failed') {
    return (
      <ContentPageShell
        dataMolId="page-plan-updated"
        header={<Header />}
        footer={<Footer />}
        eyebrow={t('settings.billing', {}, { defaultValue: 'Billing' })}
        title={t(
          'planUpdated.verifyFailed',
          {},
          { defaultValue: 'We could not confirm your payment yet.' },
        )}
      >
        {/* LoadErrorBanner spreads extra props onto its root at runtime but
            its published props type doesn't declare them — keep the fleet
            locator + centering on this wrapper. */}
        <div className={cm.cn(cm.textCenter, cm.stack(4))} data-mol-id="plan-updated-error">
          <LoadErrorBanner
            message={t(
              'planUpdated.verifyFailedBody',
              {},
              { defaultValue: 'Your payment may still be processing. Try again in a moment.' },
            )}
            onRetry={verification.retry}
            retryLabel={t('planUpdated.retry', {}, { defaultValue: 'Try again' })}
            retryMolId="plan-updated-retry"
          />
        </div>
      </ContentPageShell>
    )
  }

  return (
    <ContentPageShell
      dataMolId="page-plan-updated"
      header={<Header />}
      footer={<Footer />}
      eyebrow={t('settings.billing', {}, { defaultValue: 'Billing' })}
      title={t('planUpdated.message', {}, { defaultValue: 'Your plan has been updated.' })}
      subtitle={t(
        'planUpdated.thankYou',
        {},
        {
          defaultValue: "Thanks for upgrading. Every payload counts — let's deliver them.",
        },
      )}
    >
      <div className={cm.cn(cm.textCenter, cm.stack(6))}>
        <div
          className={cm.cn(
            cm.sp('mx', 'auto'),
            cm.display('inline-flex'),
            cm.h(16),
            cm.w(16),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.cornerRadius('full'),
          )}
          style={{
            backgroundColor: 'color-mix(in srgb, var(--mol-color-primary) 15%, transparent)',
            color: BRAND_COLOR,
            boxShadow: '0 0 0 6px color-mix(in srgb, var(--mol-color-primary) 10%, transparent)',
          }}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('4xl'))} aria-hidden="true">
            task_alt
          </span>
        </div>
        <p
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
          )}
          style={{ color: BRAND_COLOR }}
        >
          {t('planUpdated.eyebrow', { app: APP_NAME }, { defaultValue: '{{app}} · subscription' })}
        </p>
        <Link
          to={initialized ? '/dashboard' : '/'}
          data-mol-id="plan-updated-back"
          className={cm.cn(
            cm.sp('mx', 'auto'),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.sp('px', 6),
            cm.sp('py', 3),
            cm.fontFamily('mono'),
            cm.fontWeight('semibold'),
            cm.cornerRadius('md'),
            cm.transition('all'),
            cm.when({ on: 'hover' }).opacity(90),
            cm.shadow('xl'),
          )}
          style={{
            backgroundColor: BRAND_COLOR,
            color: 'var(--color-on-primary)',
            boxShadow:
              '0 12px 32px -10px color-mix(in srgb, var(--mol-color-primary) 45%, transparent)',
          }}
        >
          {t('auth.backToDashboard', {}, { defaultValue: 'Back to dashboard' })}
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            arrow_forward
          </span>
        </Link>
      </div>
    </ContentPageShell>
  )
}
