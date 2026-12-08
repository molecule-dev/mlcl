import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface FirmwareCampaign {
  id: string
  version: string
  channel: 'stable' | 'beta' | 'canary'
  status: 'current' | 'pending' | 'failed' | 'rolling'
  total_devices: number
  completed_devices: number
  failed_devices: number
  released_at?: string
}

interface FirmwareCampaignCardProps {
  campaign: FirmwareCampaign
}

const STATUS_ACCENT: Record<
  FirmwareCampaign['status'],
  'success' | 'warning' | 'primary' | 'error'
> = {
  current: 'success',
  pending: 'warning',
  rolling: 'primary',
  failed: 'error',
}

const STATUS_LABEL_TONE: Record<FirmwareCampaign['status'], string> = {
  get current() {
    return getClassMap().textColor('success')
  },
  get pending() {
    return getClassMap().textColor('warning')
  },
  get rolling() {
    return getClassMap().textColor('primary')
  },
  get failed() {
    return getClassMap().textColor('error')
  },
}

const CHANNEL_PILL: Record<FirmwareCampaign['channel'], string> = {
  get stable() {
    return getClassMap().cn(
      getClassMap().bgColor('success', 10),
      getClassMap().textColor('success'),
    )
  },
  get beta() {
    return getClassMap().cn(
      getClassMap().bgColor('secondary', 10),
      getClassMap().textColor('secondary'),
    )
  },
  get canary() {
    return getClassMap().cn(
      getClassMap().bgColor('warning', 10),
      getClassMap().textColor('warning'),
    )
  },
}

/**
 * Firmware-rollout card translated from project-management's StatsRow +
 * the §3 progress-bar pattern from POLISHED-PATTERN-CATALOG. Border-l-4
 * stage accent per DESIGN.md "Firmware Update Card", mono version
 * number, animated progress bar, completion ratio.
 */
export function FirmwareCampaignCard({ campaign }: FirmwareCampaignCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const completion =
    campaign.total_devices > 0
      ? Math.round((campaign.completed_devices / campaign.total_devices) * 100)
      : 0
  const failurePct =
    campaign.total_devices > 0
      ? Math.round((campaign.failed_devices / campaign.total_devices) * 100)
      : 0

  return (
    <article
      className={cm.cn(
        cm.sp('p', 5),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.transition('shadow'),
        cm.accentCard({ tone: STATUS_ACCENT[campaign.status] }),
      )}
    >
      <div className={cm.flex({ align: 'center', justify: 'between', gap: 'md' })}>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
          <span
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.fontFamily('mono'),
              cm.textColor('on-surface'),
            )}
          >
            v{campaign.version}
          </span>
          <span
            className={cm.cn(
              cm.sp('px', 2),
              cm.sp('py', 0.5),
              cm.cornerRadius('full'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              CHANNEL_PILL[campaign.channel],
            )}
          >
            {t(
              `firmwareCampaignCard.channel.${campaign.channel}`,
              {},
              { defaultValue: campaign.channel },
            )}
          </span>
        </div>
        <span
          className={cm.cn(
            cm.textSize({ px: 11 }),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            STATUS_LABEL_TONE[campaign.status],
          )}
        >
          {t(
            `firmwareCampaignCard.status.${campaign.status}`,
            {},
            { defaultValue: campaign.status },
          )}
        </span>
      </div>

      <div className={cm.sp('mt', 4)}>
        <div className={cm.flex({ align: 'baseline', justify: 'between' })}>
          <span
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('firmwareCampaignCard.rollout', {}, { defaultValue: 'Rollout' })}
          </span>
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('extrabold'),
              cm.fontFamily('mono'),
              cm.tabularNumbers,
              cm.textColor('on-surface'),
            )}
          >
            {completion}%
          </span>
        </div>
        <div
          className={cm.cn(
            cm.sp('mt', 2),
            cm.h(1.5),
            cm.cornerRadius('full'),
            cm.bgColor('surface-container'),
            cm.overflow('hidden'),
          )}
          aria-hidden="true"
        >
          <div
            className={cm.cn(cm.h('full'), cm.cornerRadius('full'), cm.transition('all'))}
            style={{
              width: `${Math.min(100, Math.max(2, completion))}%`,
              background:
                'linear-gradient(90deg, var(--color-primary) 0%, var(--color-accent) 100%)',
            }}
          />
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mt', 2))}>
          <span
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.textColor('on-surface-variant'),
              cm.fontFamily('mono'),
            )}
          >
            {t(
              'firmwareCampaignCard.completedRatio',
              { done: campaign.completed_devices, total: campaign.total_devices },
              { defaultValue: '{{done}} / {{total}} devices' },
            )}
          </span>
          {failurePct > 0 && (
            <span
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.textColor('error'),
                cm.tabularNumbers,
              )}
            >
              {t(
                'firmwareCampaignCard.failedPct',
                { pct: failurePct },
                { defaultValue: '{{pct}}% failed' },
              )}
            </span>
          )}
        </div>
      </div>
    </article>
  )
}
