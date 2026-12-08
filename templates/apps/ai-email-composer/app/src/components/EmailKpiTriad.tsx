import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface KpiSpec {
  key: string
  defaultLabel: string
  value: string
  hint: string
  icon: string
  accent: 'primary' | 'secondary' | 'info' | 'success'
}

interface EmailKpiTriadProps {
  drafts: number
  scheduled: number
  openRatePct: number
  replyRatePct: number
}

/** The card's accent bar color, read by `cm.accentCard({ tone: 'custom' })`. */
const ACCENT_VAR: Record<KpiSpec['accent'], string> = {
  primary: 'var(--color-primary)',
  secondary: 'var(--color-secondary)',
  info: 'var(--color-info)',
  success: 'var(--color-success)',
}

const ACCENT_TINT: Record<KpiSpec['accent'], string> = {
  get primary() {
    return getClassMap().textColor('primary')
  },
  get secondary() {
    return getClassMap().textColor('secondary-dark')
  },
  get info() {
    return getClassMap().textColor('info')
  },
  get success() {
    return getClassMap().textColor('success')
  },
}

/**
 * Four-up KPI strip used on Signet dashboard + analytics — left-edge accent
 * stripe in the brand palette, uppercase 10px label, hover lift + shadow.
 *
 * Translated from personal-finance's StatsRow + ai-chatbot-builder's
 * BotAnalyticsKpiRow patterns for the email-composer domain.
 */
export function EmailKpiTriad({
  drafts,
  scheduled,
  openRatePct,
  replyRatePct,
}: EmailKpiTriadProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const items: KpiSpec[] = [
    {
      key: 'drafts',
      defaultLabel: 'Drafts',
      value: String(drafts),
      hint: t('emailKpiTriad.draftsHint', {}, { defaultValue: 'Awaiting your review' }),
      icon: 'drafts',
      accent: 'primary',
    },
    {
      key: 'scheduled',
      defaultLabel: 'Scheduled',
      value: String(scheduled),
      hint: t('emailKpiTriad.scheduledHint', {}, { defaultValue: 'Queued to send' }),
      icon: 'schedule',
      accent: 'info',
    },
    {
      key: 'openRate',
      defaultLabel: 'Open Rate',
      value: `${openRatePct}%`,
      hint: t('emailKpiTriad.openRateHint', {}, { defaultValue: 'Above your baseline' }),
      icon: 'visibility',
      accent: 'secondary',
    },
    {
      key: 'replyRate',
      defaultLabel: 'Reply Rate',
      value: `${replyRatePct}%`,
      hint: t('emailKpiTriad.replyRateHint', {}, { defaultValue: 'Highly engaged' }),
      icon: 'reply',
      accent: 'success',
    },
  ]

  return (
    <section
      className={cm.cn(
        cm.grid({ gap: 'lg' }),
        cm.gridColumns(1),
        cm.when({ from: 'sm' }).gridColumns(2),
        cm.when({ from: 'lg' }).gridColumns(4),
      )}
    >
      {items.map((item) => (
        <div
          key={item.key}
          data-mol-id={`kpi-${item.key}`}
          className={cm.cn(
            cm.sp('p', 6),
            cm.accentCard({ tone: 'custom' }),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
            cm.when({ on: 'hover' }).translateY(-0.5),
            cm.when({ on: 'hover' }).shadow('md'),
            cm.transition('all'),
          )}
          style={{ ['--mol-accent' as string]: ACCENT_VAR[item.accent] }}
        >
          <div className={cm.cn(cm.flex({ justify: 'between', align: 'start' }), cm.sp('mb', 4))}>
            <p className={cm.accentCardLabel({ tone: 'custom' })}>
              {t(`emailKpiTriad.${item.key}Label`, {}, { defaultValue: item.defaultLabel })}
            </p>
            <span
              className={cm.cn(
                cm.sp('p', 2),
                cm.roundedFull,
                cm.bgColor('surface-container'),
                ACCENT_TINT[item.accent],
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                {item.icon}
              </span>
            </span>
          </div>
          <p
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.tabularNumbers,
              cm.textColor('on-surface'),
            )}
          >
            {item.value}
          </p>
          <p
            className={cm.cn(cm.textSize('xs'), cm.sp('mt', 2), cm.textColor('on-surface-variant'))}
          >
            {item.hint}
          </p>
        </div>
      ))}
    </section>
  )
}
