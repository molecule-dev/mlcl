import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import type { PublicAgentProfile } from '../types/agent-public.js'

export function AgentProfileHero({ agent }: { agent: PublicAgentProfile }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <section
      className={cm.cn(
        cm.grid({ gap: 'xl', cols: 1 }),
        cm.when({ from: 'lg' }).gridColumns(12),
        cm.alignItems('center'),
        cm.sp('mb', 24),
      )}
    >
      <div
        className={cm.cn(
          cm.when({ from: 'lg' }).columnSpan(5),
          cm.aspectRatio([4, 5]),
          cm.overflow('hidden'),
          cm.cornerRadius('lg'),
          'ambient-shadow',
        )}
      >
        <img
          alt={agent.name || t('agentProfileHero.nameFallback', {}, { defaultValue: 'Agent' })}
          className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
          data-alt="Professional portrait of a male real estate agent in a dark tailored suit, standing in a bright modern office with warm natural light."
          src={
            agent.photo ||
            agent.avatar ||
            agent.image ||
            'https://picsum.photos/seed/AgentProfileHero-1/1200/800'
          }
        />
      </div>
      <div
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'start' }),
          cm.when({ from: 'lg' }).columnSpan(7),
        )}
      >
        <span
          className={cm.cn(
            cm.fontWeight('semibold'),
            cm.sp('mb', 4),
            cm.textColor('secondary'),
            cm.fontFamily('label'),
            cm.letterSpacing('wide'),
          )}
        >
          {agent.badge ||
            t('agentProfileHero.badgeFallback', {}, { defaultValue: 'PREMIER AGENT' })}
        </span>
        <h1
          className={cm.cn(
            cm.sp('mb', 2),
            cm.textPrimary,
            cm.textSize('6xl'),
            cm.when({ from: 'lg' }).textSize('7xl'),
            cm.fontFamily('headline'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tighter'),
          )}
        >
          {agent.name || t('agentProfileHero.nameFallback', {}, { defaultValue: 'Agent' })}
        </h1>
        <p
          className={cm.cn(
            cm.textSize('xl'),
            cm.fontWeight('medium'),
            cm.sp('mb', 6),
            cm.textColor('on-surface-variant'),
          )}
        >
          {agent.title ||
            t('agentProfileHero.titleFallback', {}, { defaultValue: 'Licensed Real Estate Agent' })}
          {agent.location
            ? t(
                'agentProfileHero.locationSeparator',
                { location: agent.location },
                { defaultValue: ' • {{location}}' },
              )
            : ''}
        </p>
        <div className={cm.cn(cm.flex({ wrap: 'wrap', gap: 'md' }), cm.sp('mt', 4))}>
          <a
            href={agent.phone ? `tel:${agent.phone}` : undefined}
            className={cm.cn(
              cm.sp('px', 8),
              cm.sp('py', 4),
              cm.fontWeight('bold'),
              cm.flex({ align: 'center', gap: 'sm' }),
              'btn-gradient',
              cm.textColor('on-primary'),
              cm.cornerRadius('lg'),
              cm.fontFamily('headline'),
              cm.transition('all'),
              cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
              cm.when({ on: 'active' }).scale(100),
            )}
          >
            <span className={cm.cn('material-symbols-outlined')} data-icon="call">
              call
            </span>
            {t('agentProfileHero.callButton', {}, { defaultValue: 'Call Agent' })}
          </a>
          <a
            href={agent.email ? `mailto:${agent.email}` : undefined}
            className={cm.cn(
              cm.sp('px', 8),
              cm.sp('py', 4),
              cm.fontWeight('bold'),
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.bgColor('secondary'),
              cm.textColor('on-secondary'),
              cm.cornerRadius('lg'),
              cm.fontFamily('headline'),
              cm.transition('all'),
              cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
              cm.when({ on: 'active' }).scale(100),
            )}
          >
            <span className={cm.cn('material-symbols-outlined')} data-icon="mail">
              mail
            </span>
            {t('agentProfileHero.emailButton', {}, { defaultValue: 'Email Agent' })}
          </a>
          <a
            href={
              agent.email
                ? `mailto:${agent.email}?subject=${encodeURIComponent(t('agentProfileHero.mailtoSubject', {}, { defaultValue: 'Property inquiry' }))}`
                : 'mailto:hello@propertyhub.demo?subject=Property%20inquiry'
            }
            className={cm.cn(
              cm.sp('px', 8),
              cm.sp('py', 4),
              cm.fontWeight('bold'),
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.textPrimary,
              cm.bgColor('surface-container-highest'),
              cm.cornerRadius('lg'),
              cm.fontFamily('headline'),
              cm.transition('all'),
              cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
              cm.when({ on: 'active' }).scale(100),
            )}
          >
            <span className={cm.cn('material-symbols-outlined')} data-icon="chat">
              chat
            </span>
            {t('agentProfileHero.messageButton', {}, { defaultValue: 'Message' })}
          </a>
        </div>
      </div>
    </section>
  )
}

export default AgentProfileHero
