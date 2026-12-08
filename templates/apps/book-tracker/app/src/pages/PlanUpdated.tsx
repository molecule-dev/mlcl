import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { ContentPageShell } from '@molecule/app-legal-pages-react'
import { useAuth, useHttpClient, useTranslation, useVerifyPaymentReturn } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Button, Flex, LoadErrorBanner, Spinner } from '@molecule/app-ui-react'

import { unwrapSingle } from '../lib/unwrap.js'

interface ProfileMe {
  id: string
  email: string | null
  planKey: string
}

export function PlanUpdated() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { state } = useAuth()
  const http = useHttpClient()
  const [planKey, setPlanKey] = useState<string | null>(null)
  // The checkout provider returns the buyer here with the payment id in the
  // query (`?provider=…&sessionId=…`). Confirming it from THIS origin, where
  // the session cookie applies, is what actually grants the plan.
  const verification = useVerifyPaymentReturn()

  useEffect(() => {
    // Reading the plan before the checkout return is confirmed would show the
    // pre-purchase plan; re-runs once verification settles.
    if (verification.status === 'verifying') return
    let cancelled = false
    void http
      .get('/profile/me')
      .then((res) => {
        if (cancelled) return
        const me = unwrapSingle<ProfileMe>(res)
        setPlanKey(me?.planKey ?? null)
      })
      .catch(() => {
        /* fall through to generic copy */
      })
    return () => {
      cancelled = true
    }
  }, [http, verification.status])

  if (!state.initialized) {
    return (
      <Flex align="center" justify="center" className={cm.sp('py', 12)}>
        <Spinner />
      </Flex>
    )
  }

  if (verification.status === 'verifying') {
    return (
      <ContentPageShell
        dataMolId="page-plan-updated"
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
        eyebrow={t('settings.billing', {}, { defaultValue: 'Billing' })}
        title={t(
          'planUpdated.verifyFailed',
          {},
          { defaultValue: 'We could not confirm your payment yet.' },
        )}
      >
        {/* data-mol-id + the old retry button's id ride along so existing
            locators keep working; the banner owns the retry pending state. */}
        <LoadErrorBanner
          data-mol-id="plan-updated-error"
          message={t(
            'planUpdated.verifyFailedBody',
            {},
            { defaultValue: 'Your payment may still be processing. Try again in a moment.' },
          )}
          retryLabel={t('planUpdated.retry', {}, { defaultValue: 'Try again' })}
          retryMolId="plan-updated-retry"
          onRetry={verification.retry}
        />
      </ContentPageShell>
    )
  }

  return (
    <ContentPageShell
      dataMolId="page-plan-updated"
      eyebrow={t('settings.billing', {}, { defaultValue: 'Billing' })}
      title={t('planUpdated.message', {}, { defaultValue: 'Your plan has been updated.' })}
      subtitle={t('planUpdated.thankYou', {}, { defaultValue: 'Thank you!' })}
    >
      <div className={cm.cn(cm.textCenter, cm.stack(4))}>
        <span
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.sp('mx', 'auto'),
            cm.h(16),
            cm.w(16),
            cm.cornerRadius('full'),
            cm.bgColor('primary', 10),
            cm.textColor('primary'),
          )}
          aria-hidden="true"
        >
          <span className={cm.cn('material-symbols-outlined')} style={{ fontSize: '2rem' }}>
            check_circle
          </span>
        </span>
        <h2 className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'))}>
          {t('planUpdated.message', {}, { defaultValue: 'Your plan has been updated.' })}
        </h2>
        <h2
          className={cm.cn(
            cm.textSize('xl'),
            cm.fontWeight('semibold'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('planUpdated.thankYou', {}, { defaultValue: 'Thank you!' })}
        </h2>
        {planKey ? (
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mb', 2))}
            data-testid="plan-updated-plan"
          >
            {t(
              'planUpdated.currentPlan',
              { plan: planKey },
              { defaultValue: 'Current plan: {{plan}}' },
            )}
          </p>
        ) : null}
        <Link to="/dashboard" data-mol-id="plan-updated-back">
          <Button>{t('planUpdated.returnHome', {}, { defaultValue: 'Return home' })}</Button>
        </Link>
      </div>
    </ContentPageShell>
  )
}
