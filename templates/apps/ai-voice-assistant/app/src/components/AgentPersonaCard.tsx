import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface AgentPersonaCardProps {
  to: string
  name: string
  voice: string
  description: string
  capabilities: ReadonlyArray<string>
  initials: string
  active?: boolean
}

/**
 * AgentPersonaCard — a tile in the Agents grid.
 *
 * Glass-style surface with a violet→cyan avatar disc, voice tag, short
 * description, and a capability chip strip. Hover lifts the card slightly
 * (translate + shadow) to make the grid feel tactile. The "Active" state
 * adds a green pulse dot per DESIGN.md `Agent Status Indicator` spec.
 */
export function AgentPersonaCard({
  to,
  name,
  voice,
  description,
  capabilities,
  initials,
  active = false,
}: AgentPersonaCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <Link
      to={to}
      className={cm.cn(
        cm.flex({ direction: 'col', gap: 'md' }),
        cm.sp('p', 6),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface'),
        cm.borderWidth(),
        cm.borderColor('border'),
        cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('all'),
        cm.duration(200),
        cm.shadow('sm'),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
        <div
          className={cm.cn(
            cm.roundedFull,
            cm.flex({ align: 'center', justify: 'center' }),
            cm.fontWeight('bold'),
            cm.h(14),
            cm.w(14),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('secondary'),
            cm.textColor('white'),
            cm.textSize('lg'),
          )}
          aria-hidden="true"
        >
          {initials}
        </div>
        <div className={cm.cn(cm.flex({ direction: 'col' }), cm.flexFactor(1), cm.minW(0))}>
          <span className={cm.cn(cm.fontWeight('bold'), cm.textSize('lg'), cm.textTruncate)}>
            {name}
          </span>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.textMuted,
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            {voice}
          </span>
        </div>
        {active ? (
          <span
            className={cm.cn(
              cm.roundedFull,
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.fontWeight('bold'),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.bgColor('success', 15),
              cm.textColor('success'),
            )}
          >
            <span
              className={cm.cn(
                cm.roundedFull,
                cm.h(1.5),
                cm.w(1.5),
                cm.bgColor('success'),
                cm.animation('pulse'),
              )}
            />
            {t('agentPersonaCard.active', {}, { defaultValue: 'Active' })}
          </span>
        ) : null}
      </div>
      <p className={cm.cn(cm.textSize('sm'), cm.textMuted, cm.lineHeight('relaxed'))}>
        {description}
      </p>
      <div className={cm.cn(cm.flex({ wrap: 'wrap', gap: 'xs' }))}>
        {capabilities.map((c) => (
          <span
            key={c}
            className={cm.cn(
              cm.roundedFull,
              cm.sp('px', 2.5),
              cm.sp('py', 0.5),
              cm.textSize({ px: 11 }),
              cm.fontWeight('semibold'),
              cm.bgColor('primary', 10),
              cm.textColor('primary'),
              cm.borderWidth(),
              cm.borderColor('primary', undefined, 25),
            )}
          >
            {c}
          </span>
        ))}
      </div>
    </Link>
  )
}
