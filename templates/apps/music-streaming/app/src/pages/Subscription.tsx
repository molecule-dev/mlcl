import { useState } from 'react'

import {
  type PricingTierEntry,
  useBillingStatus,
  useCancelSubscription,
  usePricingTiers,
  useStartCheckout,
} from '@molecule/app-billing-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

/** Mirror of the API's `MusicStreamingLimits` (api/src/tiers.ts). */
interface MusicStreamingLimits {
  maxAlbums: number
  maxArtists: number
  maxPlaylists: number
  maxTracks: number
  advancedFeatures: boolean
  canExport: boolean
  retentionDays: number
}

const fmtLimit = (n: number): string => (n >= 999_999 ? '∞' : n.toLocaleString())

export function Subscription() {
  const cm = getClassMap()
  const { t } = useTranslation()

  const {
    data: tiersResponse,
    loading: tiersLoading,
    error: tiersError,
  } = usePricingTiers<MusicStreamingLimits>()
  const { data: billing, execute: refetchStatus } = useBillingStatus<MusicStreamingLimits>()
  const { start, loading: startingCheckout, error: startError } = useStartCheckout()
  const { cancel, error: cancelError } = useCancelSubscription()

  const [period, setPeriod] = useState<'month' | 'year'>('month')
  const [actionMessage, setActionMessage] = useState<string | null>(null)

  const tiers = tiersResponse?.data ?? []
  const currentCategory = billing?.category ?? 'free'

  const tierPerks = (tier: PricingTierEntry<MusicStreamingLimits>): string[] => {
    const limits = tier.limits
    if (!limits) return []
    return [
      t(
        'subscription.limit.playlists',
        { count: fmtLimit(limits.maxPlaylists) },
        { defaultValue: '{{count}} playlists' },
      ),
      t(
        'subscription.limit.tracks',
        { count: fmtLimit(limits.maxTracks) },
        { defaultValue: '{{count}} tracks' },
      ),
      t(
        'subscription.limit.albums',
        { count: fmtLimit(limits.maxAlbums) },
        { defaultValue: '{{count}} albums' },
      ),
      t(
        'subscription.limit.artists',
        { count: fmtLimit(limits.maxArtists) },
        { defaultValue: '{{count}} artists' },
      ),
      limits.advancedFeatures
        ? t('subscription.limit.advanced', {}, { defaultValue: 'Advanced features' })
        : t('subscription.limit.basics', {}, { defaultValue: 'Core listening features' }),
      limits.canExport
        ? t('subscription.limit.export', {}, { defaultValue: 'Data export' })
        : t('subscription.limit.noExport', {}, { defaultValue: 'In-app library only' }),
      limits.retentionDays === 0
        ? t('subscription.limit.retentionUnlimited', {}, { defaultValue: 'Unlimited history' })
        : t(
            'subscription.limit.retention',
            { count: limits.retentionDays },
            { defaultValue: '{{count}} days of history' },
          ),
    ]
  }

  const handleUpgrade = async (priceId: string | null): Promise<void> => {
    setActionMessage(null)
    if (!priceId) {
      setActionMessage(
        t(
          'billing.error.priceUnavailable',
          {},
          { defaultValue: 'This plan is not configured for checkout in the current environment.' },
        ),
      )
      return
    }
    const response = await start(priceId)
    if (response?.checkoutUrl) {
      window.location.assign(response.checkoutUrl)
    } else if (response?.updated) {
      setActionMessage(t('subscription.updated', {}, { defaultValue: 'Subscription updated.' }))
      void refetchStatus()
    }
  }

  // Confirmation is handled inline by the two-step ConfirmButton
  // (arm → click again); this handler runs only on the confirming click.
  const handleCancel = async (): Promise<void> => {
    setActionMessage(null)
    const response = await cancel()
    if (response?.canceled) {
      setActionMessage(
        t(
          'billing.message.canceled',
          {},
          { defaultValue: 'Subscription will end at the close of the current period.' },
        ),
      )
      void refetchStatus()
    }
  }

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('7xl'),
        cm.mxAuto,
        cm.spaceBetween(12, 'vertical'),
      )}
    >
      <header className={cm.cn(cm.spaceBetween(2, 'vertical'))}>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('subscription.eyebrow', {}, { defaultValue: 'Plans & billing' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.when({ from: 'md' }).textSize('5xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.lineHeight({ ratio: 1.05 }),
          )}
        >
          {t('subscription.heading', {}, { defaultValue: 'Choose how you listen' })}
        </h1>
        <p
          className={cm.cn(cm.textSize('base'), cm.textColor('on-surface-variant'), cm.maxW('2xl'))}
        >
          {t(
            'subscription.subheading',
            {},
            {
              defaultValue: 'Switch tiers anytime. Cancel anytime. We’ll prorate the difference.',
            },
          )}
        </p>
      </header>

      {/* Current plan callout */}
      <section
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.textColor('white'),
          cm.sp('p', 8),
          cm.when({ from: 'md' }).sp('p', 10),
          cm.shadow('2xl'),
          cm.shadowColor('primary', 20),
        )}
        style={{
          background: 'linear-gradient(135deg, var(--color-tertiary) 0%, var(--color-accent) 100%)',
        }}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -16),
            cm.offset('bottom', -16),
            cm.w(56),
            cm.h(56),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 15),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(3),
            cm.gap(6),
            cm.alignItems('center'),
          )}
        >
          <div className={cm.cn(cm.when({ from: 'md' }).columnSpan(2))}>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 70),
              )}
            >
              {t('nav.currentPlan', {}, { defaultValue: 'Current plan' })}
            </p>
            <h2
              data-testid="current-plan-name"
              className={cm.cn(
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.sp('mt', 1),
              )}
            >
              {billing?.name ?? t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('white', 85),
                cm.lineHeight('relaxed'),
                cm.maxW('xl'),
                cm.sp('mt', 2),
              )}
            >
              {billing
                ? billing.isFree
                  ? t(
                      'subscription.freeFooter',
                      {},
                      { defaultValue: 'You’re on the free tier. Upgrade for higher limits.' },
                    )
                  : t(
                      'subscription.paidFooter',
                      {},
                      { defaultValue: 'Your subscription is active.' },
                    )
                : ''}
            </p>
          </div>
          {billing && !billing.isFree && (
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.gap(3),
                cm.when({ from: 'md' }).alignItems('end'),
              )}
            >
              <ConfirmButton
                label={t('nav.cancelSubscription', {}, { defaultValue: 'Cancel subscription' })}
                confirmLabel={t(
                  'billing.confirmCancel',
                  {},
                  { defaultValue: 'Cancel your subscription at the end of the current period?' },
                )}
                pendingLabel={t('subscription.canceling', {}, { defaultValue: 'Canceling…' })}
                onConfirm={handleCancel}
                disarmSeconds={6}
                data-testid="cancel-subscription"
                className={cm.cn(
                  cm.sp('px', 6),
                  cm.sp('py', 2.5),
                  cm.cornerRadius('full'),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.bgColor('surface'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('surface', 90),
                  cm.transition('colors'),
                  cm.when({ on: 'disabled' }).opacity(60),
                )}
              />
            </div>
          )}
        </div>
      </section>

      {(actionMessage || startError || cancelError) && (
        <p
          role="alert"
          data-testid="billing-action-message"
          className={cm.cn(
            cm.sp('p', 4),
            cm.textSize('sm'),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
          )}
        >
          {actionMessage ?? startError?.message ?? cancelError?.message ?? ''}
        </p>
      )}

      {/* Plan cards */}
      <section className={cm.cn(cm.spaceBetween(4, 'vertical'))}>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.flexWrap('wrap'),
            cm.gap(3),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('subscription.compareHeading', {}, { defaultValue: 'Compare plans' })}
          </h2>
          <div className={cm.flex({ gap: 'xs' })}>
            {(['month', 'year'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                aria-pressed={period === p}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('full'),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.transition('colors'),
                  period === p
                    ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                    : cm.cn(
                        cm.bgColor('surface-container-lowest'),
                        cm.textColor('on-surface-variant'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant'),
                        cm.when({ on: 'hover' }).textColor('on-surface'),
                      ),
                )}
              >
                {p === 'month'
                  ? t('subscription.period.month', {}, { defaultValue: 'Monthly' })
                  : t('subscription.period.year', {}, { defaultValue: 'Yearly' })}
              </button>
            ))}
          </div>
        </div>

        {tiersLoading ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('subscription.loadingPlans', {}, { defaultValue: 'Loading plans…' })}
          </p>
        ) : tiersError ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))} role="alert">
            {t(
              'billing.tiersError',
              {},
              { defaultValue: 'Could not load pricing. Try again later.' },
            )}
          </p>
        ) : (
          <ul
            className={cm.cn(
              cm.grid({ gap: 'md' }),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(3),
            )}
          >
            {tiers.map((tier) => {
              const price = tier.prices.find((p) => p.period === period) ?? tier.prices[0]
              const isCurrent = currentCategory === tier.key
              const recommended = tier.key === 'pro'
              return (
                <li key={tier.key}>
                  <article
                    data-testid={`subscription-tier-${tier.key}`}
                    className={cm.cn(
                      cm.accentCard({ tone: 'custom' }),
                      cm.h('full'),
                      cm.display('flex'),
                      cm.flexDirection('col'),
                      cm.bgColor('surface-container-lowest'),
                      cm.cornerRadius('2xl'),
                      cm.sp('p', 6),
                      cm.transition('all'),
                      cm.when({ on: 'hover' }).translateY(-0.5),
                      cm.when({ on: 'hover' }).shadow('2xl'),
                      cm.when({ on: 'hover' }).shadowColor('on-surface', 5),
                    )}
                    // The current plan carries the accent bar; the others keep
                    // the same layout with the bar invisible.
                    style={{
                      ['--mol-accent' as string]: isCurrent
                        ? 'var(--color-primary)'
                        : 'transparent',
                    }}
                  >
                    {recommended && (
                      <span
                        className={cm.cn(
                          cm.sp('px', 2),
                          cm.sp('py', 0.5),
                          cm.cornerRadius('full'),
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('black'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.bgColor('primary'),
                          cm.textColor('on-primary'),
                          cm.display('inline-block'),
                          cm.sp('mb', 2),
                          cm.alignSelf('start'),
                        )}
                      >
                        {t('subscription.recommended', {}, { defaultValue: 'Recommended' })}
                      </span>
                    )}
                    <p
                      className={cm.cn(
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {tier.name}
                    </p>
                    <p
                      className={cm.cn(
                        cm.textSize('3xl'),
                        cm.fontWeight('extrabold'),
                        cm.letterSpacing('tight'),
                        cm.tabularNumbers,
                        cm.sp('mt', 2),
                      )}
                    >
                      {price?.price ?? '—'}
                    </p>
                    <ul
                      className={cm.cn(
                        cm.sp('mt', 4),
                        cm.spaceBetween(1.5, 'vertical'),
                        cm.flexFactor(1),
                      )}
                    >
                      {tierPerks(tier).map((perk) => (
                        <li
                          key={perk}
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.textColor('on-surface'),
                            cm.display('flex'),
                            cm.alignItems('start'),
                            cm.gap(2),
                          )}
                        >
                          <span
                            className={cm.cn(
                              cm.iconGlyphFont,
                              cm.textSize({ px: 14 }),
                              cm.textColor('primary'),
                              cm.sp('mt', 0.5),
                            )}
                            aria-hidden="true"
                          >
                            check
                          </span>
                          {perk}
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      data-testid={`subscription-upgrade-${tier.key}`}
                      disabled={isCurrent || startingCheckout || !price?.stripePriceId}
                      onClick={() => {
                        void handleUpgrade(price?.stripePriceId ?? null)
                      }}
                      className={cm.cn(
                        cm.sp('mt', 5),
                        cm.w('full'),
                        cm.sp('py', 2.5),
                        cm.cornerRadius('full'),
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.transition('colors'),
                        cm.when({ on: 'disabled' }).opacity(60),
                        recommended && !isCurrent
                          ? cm.cn(
                              cm.bgColor('primary'),
                              cm.textColor('on-primary'),
                              cm.when({ on: 'hover' }).bgColor('primary', 90),
                            )
                          : cm.cn(
                              cm.borderWidth(),
                              cm.borderColor('outline-variant'),
                              cm.when({ on: 'hover' }).bgColor('surface-container'),
                            ),
                      )}
                    >
                      {isCurrent
                        ? t('nav.currentPlan', {}, { defaultValue: 'Current plan' })
                        : !price?.stripePriceId
                          ? t('subscription.unavailable', {}, { defaultValue: 'Not available' })
                          : startingCheckout
                            ? t('subscription.starting', {}, { defaultValue: 'Starting…' })
                            : t(
                                'subscription.upgradeTo',
                                { name: tier.name },
                                { defaultValue: 'Switch to {{name}}' },
                              )}
                    </button>
                  </article>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
