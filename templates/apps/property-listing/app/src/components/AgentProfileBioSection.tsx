import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import type { PublicAgentProfile } from '../types/agent-public.js'

function AgentProfileBioSection({ agent }: { agent: PublicAgentProfile }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <section
      className={cm.cn(
        cm.sp('p', 10),
        cm.when({ from: 'lg' }).columnSpan(7),
        cm.bgColor('surface-container-lowest'),
        cm.when({ from: 'lg' }).sp('p', 12),
        cm.cornerRadius('lg'),
        'ambient-shadow',
      )}
    >
      <h2
        className={cm.cn(
          cm.textSize('3xl'),
          cm.textPrimary,
          cm.sp('mb', 8),
          cm.fontFamily('headline'),
          cm.fontWeight('extrabold'),
          cm.letterSpacing('tight'),
        )}
      >
        {t('agentProfileBioSection.heading', {}, { defaultValue: 'Biography' })}
      </h2>
      <div
        className={cm.cn(
          cm.stack(6),
          cm.textSize('lg'),
          cm.textColor('on-surface-variant'),
          cm.lineHeight('relaxed'),
        )}
      >
        {agent.bio ? (
          <p>{agent.bio}</p>
        ) : (
          <>
            <p>
              {t(
                'agentProfileBioSection.fallbackDescription',
                {
                  name:
                    agent.name ||
                    t('agentProfileBioSection.defaultName', {}, { defaultValue: 'Marcus Thorne' }),
                },
                {
                  defaultValue:
                    '{{name}} is dedicated to helping clients find exceptional homes and building lasting relationships rooted in trust and expertise.',
                },
              )}
            </p>
            <p>
              {t(
                'agentProfileBioSection.fallbackTagline',
                {},
                {
                  defaultValue:
                    'He prides himself on transparent communication and a low-pressure, high-value consulting style.',
                },
              )}
            </p>
          </>
        )}
      </div>
    </section>
  )
}

export default AgentProfileBioSection
export { AgentProfileBioSection }
