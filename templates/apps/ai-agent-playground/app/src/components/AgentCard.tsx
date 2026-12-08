// Pattern source: ai-chatbot-builder/components/BotCard.tsx
// Neuron Agent card — surface-container-low tile, status dot, provider badge, mono meta.
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type AgentStatus = 'running' | 'idle' | 'failed' | 'paused'

interface AgentCardProps {
  id: string
  name: string
  description: string
  provider: string
  status: AgentStatus
  lastRun: string
  iconName?: string
}

const STATUS_CONFIG: Record<AgentStatus, { dot: string; label: string; iconColor: string }> = {
  running: {
    get dot() {
      return getClassMap().bgColor('secondary')
    },
    label: 'Running',
    get iconColor() {
      return getClassMap().textColor('primary')
    },
  },
  idle: {
    get dot() {
      return getClassMap().bgColor('emerald-500')
    },
    label: 'Idle',
    get iconColor() {
      return getClassMap().textColor('tertiary')
    },
  },
  failed: {
    get dot() {
      return getClassMap().bgColor('error')
    },
    label: 'Failed',
    get iconColor() {
      return getClassMap().textColor('error')
    },
  },
  paused: {
    get dot() {
      return getClassMap().bgColor('warning')
    },
    label: 'Paused',
    get iconColor() {
      return getClassMap().textColor('tertiary')
    },
  },
}

export function AgentCard({
  id,
  name,
  description,
  provider,
  status,
  lastRun,
  iconName = 'smart_toy',
}: AgentCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const cfg = STATUS_CONFIG[status]

  return (
    <div
      className={cm.cn(
        cm.sp('p', 5),
        cm.bgColor('surface-container-low'),
        cm.cornerRadius('default'),
        cm.position('relative'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 15),
        cm.when({ on: 'hover' }).bgColor('surface-container-high'),
        cm.transition('colors'),
        'group',
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'start', justify: 'between' }), cm.sp('mb', 3))}>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }))}>
          <div
            className={cm.cn(
              cm.w(8),
              cm.h(8),
              cm.flex({ align: 'center', justify: 'center' }),
              cm.cornerRadius('default'),
              cm.bgColor('surface-container-highest'),
              cfg.iconColor,
            )}
          >
            <span className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}>
              {iconName}
            </span>
          </div>
          <div>
            <h3
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.fontFamily('headline'),
                cm.textColor('on-surface'),
                cm.when({ group: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {name}
            </h3>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }), cm.sp('mt', 0.5))}>
              <span className={cm.cn(cm.w(2), cm.h(2), cm.roundedFull, cfg.dot)} />
              <span
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 10 }),
                  cm.textColor('tertiary'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                )}
              >
                {t(`agentCard.status.${status}`, {}, { defaultValue: cfg.label })}
              </span>
            </div>
          </div>
        </div>
        <span
          className={cm.cn(
            cm.sp('py', 1),
            cm.sp('px', 2),
            cm.fontFamily('mono'),
            cm.textSize({ px: 10 }),
            cm.textColor('tertiary'),
            cm.bgColor('surface-container'),
            cm.cornerRadius('default'),
          )}
        >
          {provider}
        </span>
      </div>
      <p
        className={cm.cn(
          cm.textSize('xs'),
          cm.sp('mb', 4),
          cm.textColor('tertiary'),
          cm.lineClamp(2),
          cm.lineHeight('relaxed'),
        )}
      >
        {description}
      </p>
      <div
        className={cm.cn(
          cm.flex({ align: 'end', justify: 'between' }),
          cm.sp('pt', 3),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('surface', undefined, 5),
          cm.sp('mt', 'auto'),
        )}
      >
        <span
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize({ px: 10 }),
            cm.textColor('tertiary'),
          )}
        >
          {t('agentCard.lastRun', { time: lastRun }, { defaultValue: 'Last run: {{time}}' })}
        </span>
        <Link
          className={cm.cn(
            cm.sp('px', 2),
            cm.sp('py', 2),
            cm.sp('mr', -2),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.fontFamily('mono'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.when({ on: 'hover' }).brightness(125),
            status === 'failed' ? cm.textColor('error') : cm.textColor('secondary'),
          )}
          to={`/agents/${id}`}
        >
          {status === 'failed'
            ? t('agentCard.viewLogs', {}, { defaultValue: 'View Logs' })
            : t('agentCard.configure', {}, { defaultValue: 'Configure' })}
        </Link>
      </div>
    </div>
  )
}

export default AgentCard
