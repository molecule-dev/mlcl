import { useState } from 'react'
import { useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
interface Agent {
  id?: string
  name?: string
  title?: string
  phone?: string
  photo?: string
}
interface AgentCardProps {
  agent?: Agent | null
}
function PropertyAgentCard({ agent }: AgentCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [saved, setSaved] = useState(false)
  const name =
    agent?.name ?? t('propertyAgentCard.fallbackName', {}, { defaultValue: 'Marcus Thorne' })
  const agentTitle =
    agent?.title ??
    t('propertyAgentCard.fallbackTitle', {}, { defaultValue: 'Senior Listing Agent' })
  const phone =
    agent?.phone ?? t('propertyAgentCard.fallbackPhone', {}, { defaultValue: '(503) 555-0128' })
  const photo = agent?.photo ?? 'https://picsum.photos/seed/PropertyAgentCard-1/1200/800'
  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.shadow('sm'),
        cm.borderWidth(),
        cm.borderColor('border'),
      )}
      data-mol-id="property_agent_card"
    >
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.sp('mb', 6))}>
        <div
          className={cm.cn(
            cm.w(16),
            cm.h(16),
            cm.cornerRadius('2xl'),
            cm.overflow('hidden'),
            cm.ring(4),
            cm.ringColor('primary', 5),
          )}
        >
          <img
            alt={name}
            className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
            data-alt="professional portrait of a male real estate agent in a navy suit with confident expression and blurred office background"
            src={photo}
          />
        </div>
        <div>
          <h3 className={cm.cn(cm.fontWeight('bold'), cm.textSize('lg'))}>{name}</h3>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {agentTitle}
          </p>
          <p className={cm.cn(cm.textPrimary, cm.fontWeight('semibold'), cm.textSize('sm'))}>
            {phone}
          </p>
        </div>
      </div>
      <div className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
        <button
          onClick={() => navigate(agent?.id ? `/agent/${agent.id}` : '/')}
          className={cm.cn(
            cm.button(),
            cm.w('full'),
            cm.sp('py', 4),
            cm.fontWeight('bold'),
            cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-container'),
            cm.textColor('on-primary'),
            cm.cornerRadius('xl'),
            cm.fontFamily('headline'),
            cm.shadow('lg'),
            cm.when({ on: 'hover' }).brightness(110),
            cm.transition('all'),
          )}
        >
          <span className={cm.cn('material-symbols-outlined')}>calendar_month</span>
          {t('propertyAgentCard.scheduleTour', {}, { defaultValue: 'Schedule Tour' })}
        </button>
        <button
          onClick={() => setSaved((s) => !s)}
          className={cm.cn(
            cm.button(),
            cm.w('full'),
            cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
            cm.sp('py', 4),
            cm.fontWeight('bold'),
            cm.cornerRadius('xl'),
            cm.borderStyle('none'),
            cm.bgColor('surface-container-highest'),
            cm.textColor('on-surface'),
            cm.when({ on: 'hover' }).bgColor('surface-container-high'),
            cm.transition('colors'),
          )}
        >
          <span className={cm.cn('material-symbols-outlined')}>
            {saved ? 'favorite' : 'favorite_border'}
          </span>
          {saved
            ? t('common.saved', {}, { defaultValue: 'Saved' })
            : t('propertyAgentCard.saveProperty', {}, { defaultValue: 'Save Property' })}
        </button>
      </div>
    </div>
  )
}

export default PropertyAgentCard
export { PropertyAgentCard }
