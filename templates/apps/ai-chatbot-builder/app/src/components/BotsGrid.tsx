import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import BotCard from './BotCard.js'

export type BotsGridBot = {
  id: string
  name?: string
  description?: string
  status?: string
  conversations?: number
  lastActive?: string
  avatarUrl?: string
}

function BotsGrid({
  bots = [],
  loading = false,
}: { bots?: BotsGridBot[]; loading?: boolean } = {}) {
  const cm = getClassMap()
  const { t } = useTranslation()

  if (loading) {
    return (
      <div
        className={cm.cn(cm.grid({ cols: 1, gap: 'lg' }), cm.when({ from: 'md' }).gridColumns(2))}
      >
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            data-mol-id="bots-grid-skeleton"
            className={cm.cn(
              cm.h(48),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('xl'),
              cm.animation('pulse'),
            )}
          />
        ))}
      </div>
    )
  }

  if (bots.length > 0) {
    return (
      <div
        className={cm.cn(cm.grid({ cols: 1, gap: 'lg' }), cm.when({ from: 'md' }).gridColumns(2))}
      >
        {bots.map((bot) => (
          <BotCard
            key={bot.id}
            id={bot.id}
            name={bot.name ?? bot.id}
            description={bot.description}
            status={bot.status ?? 'Online'}
            conversations={bot.conversations}
            lastActive={bot.lastActive}
            avatarUrl={bot.avatarUrl}
          />
        ))}
      </div>
    )
  }

  return (
    <div
      data-mol-id="bots-grid-empty"
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.sp('p', 12),
        cm.stack(4),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.borderWidth(),
        cm.borderStyle('dashed'),
        cm.borderColor('outline-variant', undefined, 30),
        cm.textAlign('center'),
      )}
    >
      <span
        aria-hidden="true"
        className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
        style={{ fontSize: '3rem', fontVariationSettings: "'FILL' 1" }}
      >
        smart_toy
      </span>
      <h3 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.textColor('on-surface'))}>
        {t('botsGrid.emptyTitle', {}, { defaultValue: 'No bots yet' })}
      </h3>
      <p
        className={cm.cn(
          cm.textSize('sm'),
          cm.maxW('sm'),
          cm.textColor('on-surface-variant'),
          cm.lineHeight('relaxed'),
        )}
      >
        {t(
          'botsGrid.emptyBody',
          {},
          {
            defaultValue:
              'Create your first chatbot to start handling conversations and automating support.',
          },
        )}
      </p>
      <Link
        to="/bots/new"
        data-mol-id="bots-grid-create-cta"
        className={cm.cn(
          cm.sp('px', 6),
          cm.sp('py', 3),
          cm.fontWeight('bold'),
          cm.bgColor('primary'),
          cm.textColor('on-primary'),
          cm.cornerRadius('xl'),
          cm.when({ on: 'hover' }).opacity(90),
          cm.transition('opacity'),
        )}
      >
        {t('botsGrid.createCta', {}, { defaultValue: 'Create your first bot' })}
      </Link>
    </div>
  )
}

export default BotsGrid
export { BotsGrid }
