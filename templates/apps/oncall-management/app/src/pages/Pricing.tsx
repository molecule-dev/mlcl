import { Link } from 'react-router'

import { LimitsItem, LimitsList, PricingPage } from '@molecule/app-billing-react'
import { ContentPageShell } from '@molecule/app-legal-pages-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, BRAND_COLOR } from '../branding.js'
import { Footer } from '../components/Footer.js'

/**
 * Public pricing page. Renders the tier ladder declared in the API's
 * `tiers.ts` (Free / Pro / Team) with month-or-yearly variants and a
 * Stripe-Checkout-backed upgrade CTA, plus the design's spec matrix,
 * billing FAQ and enterprise/CTA sections.
 *
 * @returns The rendered pricing page.
 */
export function Pricing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const yes = t('common.yes', {}, { defaultValue: '✓' })
  const no = t('common.no', {}, { defaultValue: '—' })
  return (
    <ContentPageShell bare containerSize="xl" footer={<Footer />}>
      <PricingPage
        period="month"
        headlineFontFamily="var(--font-display)"
        headingDefault={t(
          'pricing.heading',
          { app: APP_NAME },
          {
            defaultValue: `Choose your ${APP_NAME} plan`,
          },
        )}
        subheadingDefault={t(
          'pricing.subheading',
          {},
          { defaultValue: 'Predictable per-engineer pricing. Zero telecom surcharges.' },
        )}
        renderLimits={(limits) => (
          <LimitsList>
            <LimitsItem>
              {formatNum(read(limits, 'maxSchedules'))}{' '}
              {t('pricing.schedulesLabel', {}, { defaultValue: 'schedules' })}
            </LimitsItem>
            <LimitsItem>
              {formatNum(read(limits, 'maxPolicies'))}{' '}
              {t('pricing.policiesLabel', {}, { defaultValue: 'escalation policies' })}
            </LimitsItem>
            <LimitsItem>
              {formatNum(read(limits, 'maxOpenIncidents'))}{' '}
              {t('pricing.incidentsLabel', {}, { defaultValue: 'open incidents' })}
            </LimitsItem>
            <LimitsItem>
              {formatNum(read(limits, 'maxPostmortems'))}{' '}
              {t('pricing.postmortemsLabel', {}, { defaultValue: 'postmortems' })}
            </LimitsItem>
            <LimitsItem>
              {t('common.advancedFeatures', {}, { defaultValue: 'Advanced features' })}:{' '}
              {read(limits, 'advancedFeatures') ? yes : no}
            </LimitsItem>
            <LimitsItem>
              {t('common.dataExport', {}, { defaultValue: 'Data export' })}:{' '}
              {read(limits, 'canExport') ? yes : no}
            </LimitsItem>
          </LimitsList>
        )}
      />

      {/* Technical Specification Matrix (design: comparison table) */}
      <section
        className={cm.cn(
          cm.cornerRadius('2xl'),
          cm.sp('p', 6),
          cm.sp('mt', 10),
          cm.overflow('auto', 'x'),
        )}
        style={{
          backgroundColor: 'var(--color-surface)',
          border: '1px solid var(--color-border)',
        }}
        data-mol-id="pricing-spec-matrix"
      >
        <h2
          className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
          style={{ color: 'var(--color-text)' }}
        >
          {t('pricing.matrixHeading', {}, { defaultValue: 'Technical Specification Matrix' })}
        </h2>
        <p
          className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.sp('mb', 4))}
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {t(
            'pricing.matrixCopy',
            {},
            {
              defaultValue:
                'Deep telemetry comparison across all paging tiers, built for transparent vendor evaluation.',
            },
          )}
        </p>
        <table
          className={cm.cn(
            cm.w('full'),
            cm.minW({ px: 640 }),
            cm.textSize('sm'),
            cm.tableBorders('collapse'),
          )}
        >
          <thead>
            <tr
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textAlign('left'),
                cm.borderWidth(undefined, 'bottom'),
              )}
              style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-tertiary)' }}
            >
              <th className={cm.cn(cm.sp('py', 2), cm.sp('pr', 4), cm.fontWeight('black'))}>
                {t('pricing.matrixCapability', {}, { defaultValue: 'Platform capability' })}
              </th>
              <th className={cm.cn(cm.sp('py', 2), cm.sp('pr', 4), cm.fontWeight('black'))}>
                {t('pricing.matrixDeveloper', {}, { defaultValue: 'Developer (Free)' })}
              </th>
              <th className={cm.cn(cm.sp('py', 2), cm.sp('pr', 4), cm.fontWeight('black'))}>
                {t('pricing.matrixPro', {}, { defaultValue: 'SRE Pro' })}
              </th>
              <th className={cm.cn(cm.sp('py', 2), cm.fontWeight('black'))}>
                {t('pricing.matrixTeam', {}, { defaultValue: 'Team & Platform SRE' })}
              </th>
            </tr>
          </thead>
          <tbody>
            {SPEC_MATRIX.map((row) => (
              <tr
                key={row.key}
                className={cm.cn(
                  cm.borderWidth(undefined, 'bottom'),
                  cm.when({ last: true }).borderWidth(0, 'bottom'),
                )}
                style={{ borderColor: 'var(--color-border-subtle)' }}
              >
                <th
                  className={cm.cn(
                    cm.sp('py', 2.5),
                    cm.sp('pr', 4),
                    cm.textAlign('left'),
                    cm.fontWeight('medium'),
                  )}
                  style={{ color: 'var(--color-text)' }}
                >
                  {t(
                    `pricing.matrix.${row.key}.label` as 'pricing.matrix.schedules.label',
                    {},
                    {
                      defaultValue: row.label,
                    },
                  )}
                </th>
                <td
                  className={cm.cn(
                    cm.sp('py', 2.5),
                    cm.sp('pr', 4),
                    cm.fontFamily('mono'),
                    cm.textSize('xs'),
                  )}
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {row.free}
                </td>
                <td
                  className={cm.cn(
                    cm.sp('py', 2.5),
                    cm.sp('pr', 4),
                    cm.fontFamily('mono'),
                    cm.textSize('xs'),
                  )}
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {row.pro}
                </td>
                <td
                  className={cm.cn(cm.sp('py', 2.5), cm.fontFamily('mono'), cm.textSize('xs'))}
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {row.team}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Engineering & billing FAQ (design: FAQ accordion) */}
      <section
        className={cm.cn(cm.cornerRadius('2xl'), cm.sp('p', 6), cm.sp('mt', 6))}
        style={{
          backgroundColor: 'var(--color-surface)',
          border: '1px solid var(--color-border)',
        }}
        data-mol-id="pricing-faq"
      >
        <h2
          className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
          style={{ color: 'var(--color-text)' }}
        >
          {t('pricing.faqHeading', {}, { defaultValue: 'Engineering & Billing FAQ' })}
        </h2>
        <p
          className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.sp('mb', 4))}
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {t(
            'pricing.faqCopy',
            {},
            { defaultValue: 'Clear answers for incident commanders and procurement leads.' },
          )}
        </p>
        <div className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
          {FAQ_ITEMS.map((item) => (
            <details
              key={item.key}
              className={cm.cn(
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.sp('px', 4),
                cm.sp('py', 3),
              )}
              style={{ borderColor: 'var(--color-border)' }}
              data-mol-id={`pricing-faq-${item.key}`}
            >
              <summary
                className={cm.cn(
                  cm.cursor('pointer'),
                  cm.userSelect('none'),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                )}
                style={{ color: 'var(--color-text)' }}
              >
                {t(
                  `pricing.faq.${item.key}.q` as 'pricing.faq.surcharges.q',
                  {},
                  {
                    defaultValue: item.q,
                  },
                )}
              </summary>
              <p
                className={cm.cn(cm.sp('mt', 2), cm.textSize('sm'))}
                style={{ color: 'var(--color-text-secondary)' }}
              >
                {t(
                  `pricing.faq.${item.key}.a` as 'pricing.faq.surcharges.a',
                  {},
                  {
                    defaultValue: item.a,
                  },
                )}
              </p>
            </details>
          ))}
        </div>
      </section>

      {/* Air-gapped / regulated deployments (design: enterprise band) */}
      <section
        className={cm.cn(cm.cornerRadius('2xl'), cm.sp('p', 6), cm.sp('mt', 6))}
        style={{
          backgroundColor: 'var(--color-surface)',
          border: '1px solid color-mix(in srgb, var(--color-tertiary) 35%, transparent)',
        }}
        data-mol-id="pricing-enterprise"
      >
        <h2
          className={cm.cn(
            cm.textSize('xl'),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(2),
          )}
          style={{ color: 'var(--color-text)' }}
        >
          <span
            className={cm.cn(
              cm.display('inline-flex'),
              cm.h(8),
              cm.w(8),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.cornerRadius('lg'),
            )}
            style={{
              backgroundColor: 'color-mix(in srgb, var(--color-tertiary) 14%, transparent)',
              color: 'var(--color-tertiary)',
            }}
            aria-hidden="true"
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>shield</span>
          </span>
          {t(
            'pricing.enterpriseHeading',
            {},
            { defaultValue: 'Need Air-Gapped On-Premises or FedRAMP High Compliance?' },
          )}
        </h2>
        <p
          className={cm.cn(cm.textSize('sm'), cm.sp('mt', 2), cm.maxW('3xl'))}
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {t(
            'pricing.enterpriseCopy',
            {},
            {
              defaultValue:
                'Dedicated telecom routing, hardware FIDO2 key enforcement, zero-egress VPC peering, and a designated incident commander assigned to your engineering leadership. Custom invoicing, tailored agreements, and a dedicated 15-minute SLA support tier.',
            },
          )}
        </p>
        <div className={cm.cn(cm.sp('mt', 4), cm.display('flex'), cm.gap(3), cm.flexWrap('wrap'))}>
          <Link
            to="/about"
            data-mol-id="pricing-enterprise-cta"
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('md'),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.borderWidth(),
              cm.when({ on: 'hover' }).opacity(80),
            )}
            style={{ borderColor: 'var(--color-tertiary)', color: 'var(--color-tertiary)' }}
          >
            {t('pricing.enterpriseCta', {}, { defaultValue: 'Read the platform posture' })}
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        </div>
      </section>

      {/* Final CTA (design: zero-latency on-call band) */}
      <section
        className={cm.cn(
          cm.cornerRadius('2xl'),
          cm.sp('p', 8),
          cm.sp('mt', 6),
          cm.sp('mb', 10),
          cm.textAlign('center'),
        )}
        style={{
          backgroundColor: 'var(--color-surface)',
          border: '1px solid var(--color-border)',
        }}
        data-mol-id="pricing-final-cta"
      >
        <p
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.sp('mb', 2),
          )}
          style={{ color: BRAND_COLOR }}
        >
          {t('pricing.ctaEyebrow', {}, { defaultValue: '// zero-latency on-call' })}
        </p>
        <h2
          className={cm.cn(
            cm.textSize('2xl'),
            cm.when({ from: 'md' }).textSize('3xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
          style={{ color: 'var(--color-text)' }}
        >
          {t(
            'pricing.ctaHeading',
            { app: APP_NAME },
            { defaultValue: 'Stop sleeping through outages. Deploy {{app}} today.' },
          )}
        </h2>
        <p
          className={cm.cn(cm.textSize('sm'), cm.sp('mt', 2), cm.maxW('2xl'), cm.sp('mx', 'auto'))}
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {t(
            'pricing.ctaCopy',
            {},
            {
              defaultValue:
                'Equip your incident response rotation with carrier-guaranteed paging and automated post-mortem runbooks. 14 days free.',
            },
          )}
        </p>
        <Link
          to="/signup"
          data-mol-id="pricing-final-cta-start"
          className={cm.cn(
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.sp('mt', 5),
            cm.sp('px', 6),
            cm.sp('py', 3),
            cm.cornerRadius('md'),
            cm.fontFamily('mono'),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.when({ on: 'hover' }).opacity(90),
          )}
          style={{ backgroundColor: BRAND_COLOR, color: 'var(--color-on-primary)' }}
        >
          {t('pricing.ctaStart', {}, { defaultValue: 'Start 14-day trial' })}
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            arrow_forward
          </span>
        </Link>
      </section>
    </ContentPageShell>
  )
}

/** Spec-matrix rows — values mirror the API's tiers.ts limits. */
const SPEC_MATRIX = [
  { key: 'schedules', label: 'Rotation schedules', free: '5', pro: '500', team: 'Unlimited' },
  { key: 'policies', label: 'Escalation ladders', free: '5', pro: '500', team: 'Unlimited' },
  {
    key: 'retention',
    label: 'Telemetry log retention',
    free: '90 days',
    pro: '365 days',
    team: 'Unlimited',
  },
  { key: 'postmortems', label: 'Blameless postmortems', free: '5', pro: '500', team: 'Unlimited' },
  {
    key: 'advanced',
    label: 'Advanced correlation features',
    free: '—',
    pro: 'Included',
    team: 'Included',
  },
  { key: 'export', label: 'Data export', free: '—', pro: 'Included', team: 'Included' },
] as const

/** FAQ rows (design: engineering & billing accordion). */
const FAQ_ITEMS = [
  {
    key: 'surcharges',
    q: 'Do you charge extra for international emergency phone calls during a SEV-1?',
    a: 'No. There are strictly zero telephony surcharges on the paid tiers — every automated phone call, high-priority SMS blast, and multi-retry verification is included in the flat per-seat price.',
  },
  {
    key: 'trial',
    q: 'How does the 14-day free trial work?',
    a: 'The trial gives your entire engineering pod full access to the SRE Pro feature suite without asking for a credit card — cellular paging, DND-override tests on your physical phones, and simulated escalations included.',
  },
  {
    key: 'billing',
    q: 'Can we switch between monthly and annual billing at any time?',
    a: 'Yes. Upgrading to annual billing applies the discount across your active seats immediately, and mid-cycle downgrades keep prorated credits on your invoice balance.',
  },
  {
    key: 'invoicing',
    q: 'Do you support Purchase Orders and Net-30 invoicing?',
    a: 'Automated invoicing, ACH/wire transfers, and Net-30 terms are available for teams on the Team & Platform tier — reach out from your workspace settings to get onboarded.',
  },
] as const

const formatNum = (n: number): string => (n >= 999_999 ? '∞' : n.toLocaleString())

const read = (limits: unknown, key: string): never => {
  if (limits != null && typeof limits === 'object' && key in (limits as Record<string, unknown>)) {
    return (limits as Record<string, unknown>)[key] as never
  }
  return 0 as never
}
