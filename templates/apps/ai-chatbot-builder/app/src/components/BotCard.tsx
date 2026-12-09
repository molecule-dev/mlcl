import { useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
type BotCardProps = {
  id?: string
  name?: string
  description?: string
  status?: string
  conversations?: number
  lastActive?: string
  avatarUrl?: string
}
export default function BotCard({
  id,
  name = 'Customer Support Bot',
  description = 'Handles general inquiries, ticket status, and knowledge base lookups for current customers.',
  status = 'Online',
  conversations = 89,
  lastActive = '2h ago',
  avatarUrl = 'https://picsum.photos/seed/BotCard-1/1200/800',
}: BotCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const normalized = String(status).toLowerCase()
  const isLive = normalized === 'online' || normalized === 'active'
  const statusLabel = isLive ? 'ONLINE' : 'OFFLINE'
  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        'group',
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius({ rem: 1.5 }),
        cm.borderWidth(),
        cm.borderColor('transparent'),
        cm.when({ on: 'hover' }).borderColor('primary', undefined, 20),
        cm.when({ on: 'hover' }).shadow('xl'),
        cm.when({ on: 'hover' }).shadowColor('indigo-500', 5),
        cm.transition('all'),
        cm.duration(300),
      )}
    >
      <div className={cm.cn(cm.flex({ justify: 'between', align: 'start' }), cm.sp('mb', 4))}>
        <div
          className={cm.cn(
            cm.w(12),
            cm.h(12),
            cm.roundedFull,
            cm.flex({ align: 'center', justify: 'center' }),
            cm.textPrimary,
            cm.bgColor('indigo-100'),
            cm.borderWidth(4),
            cm.borderColor('surface'),
            cm.shadow('sm'),
            cm.overflow('hidden'),
          )}
        >
          <img
            alt={t('botCard.avatarAlt', {}, { defaultValue: 'Bot Avatar' })}
            className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
            data-alt="Futuristic robot avatar icon with neon indigo accents and clean geometric minimalist lines"
            src={avatarUrl}
          />
        </div>
        <span
          className={cm.cn(
            cm.sp('px', 2),
            cm.roundedFull,
            cm.fontWeight('bold'),
            cm.sp('py', 0.5),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wide'),
            cm.borderWidth(),
            isLive
              ? cm.cn(
                  cm.bgColor('success-light'),
                  cm.textColor('success'),
                  cm.borderColor('emerald-100'),
                )
              : cm.cn(
                  cm.bgColor('surface-secondary'),
                  cm.textColor('foreground-secondary'),
                  cm.borderColor('border'),
                ),
          )}
        >
          {statusLabel}
        </span>
      </div>
      <h5 className={cm.cn(cm.fontWeight('bold'), cm.sp('mb', 1), cm.textColor('on-surface'))}>
        {name}
      </h5>
      <p
        className={cm.cn(
          cm.textSize('xs'),
          cm.sp('mb', 4),
          cm.textColor('on-surface-variant'),
          cm.lineClamp(2),
        )}
      >
        {description}
      </p>
      <div
        className={cm.cn(
          cm.flex({ align: 'center' }),
          cm.sp('py', 3),
          cm.fontWeight('semibold'),
          cm.gap(4),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('surface-container'),
          cm.textSize({ px: 11 }),
          cm.textColor('on-surface-variant'),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(1))}>
          <span className={cm.cn(cm.textSize('xs'), 'material-symbols-outlined')} data-icon="forum">
            forum
          </span>
          {t(
            'botCard.conversations',
            { count: conversations },
            { defaultValue: '{{count}} convos' },
          )}
        </div>
        <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(1))}>
          <span
            className={cm.cn(cm.textSize('xs'), 'material-symbols-outlined')}
            data-icon="edit_calendar"
          >
            edit_calendar
          </span>
          {lastActive}
        </div>
      </div>
      <button
        className={cm.cn(
          cm.w('full'),
          cm.sp('mt', 2),
          cm.sp('py', 2),
          cm.textSize('sm'),
          cm.fontWeight('bold'),
          cm.bgColor('surface-container-low'),
          cm.when({ on: 'hover' }).bgColor('primary'),
          cm.when({ on: 'hover' }).textColor('white'),
          cm.cornerRadius('lg'),
          cm.transition('colors'),
          cm.when({ group: 'hover' }).bgColor('primary'),
          cm.when({ group: 'hover' }).textColor('white'),
        )}
        onClick={() => (id ? navigate(`/bots/${id}/editor`) : undefined)}
      >
        {t('botCard.editBot', {}, { defaultValue: 'Edit Bot' })}
      </button>
    </div>
  )
}
export { BotCard }
