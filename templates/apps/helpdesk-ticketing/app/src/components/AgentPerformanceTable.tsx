import { useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface AgentRow {
  id: string
  name: string
  tickets_resolved: number
  avg_time: string
  rating: number
}

function AgentPerformanceTable({
  agents = [],
  loading: _loading = false,
}: {
  agents?: AgentRow[]
  loading?: boolean
}) {
  const { t } = useTranslation()
  const [search, setSearch] = useState('')
  const cm = getClassMap()
  const filtered = agents.filter((a) => a.name.toLowerCase().includes(search.toLowerCase()))

  return (
    <div
      className={cm.cn(
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.shadow('sm'),
        cm.overflow('hidden'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ justify: 'between', align: 'center' }),
          cm.sp('px', 8),
          cm.sp('py', 6),
          cm.bgColor('surface-container-low', 30),
        )}
      >
        <h3
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('agentPerformanceTable.title', {}, { defaultValue: 'Agent Performance' })}
        </h3>
        <div className={cm.cn(cm.position('relative'))}>
          <input
            className={cm.cn(
              cm.textSize('xs'),
              cm.sp('pl', 8),
              cm.sp('pr', 4),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(0),
              cm.ring(1),
              cm.ringColor('outline-variant', 20),
              cm.cornerRadius('md'),
              cm.sp('py', 1.5),
              cm.when({ on: 'focus' }).ringColor('primary'),
              cm.transition('all'),
            )}
            placeholder={t(
              'agentPerformanceTable.searchPlaceholder',
              {},
              { defaultValue: 'Search agents...' },
            )}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.iconGlyphFont,
              cm.position('absolute'),
              cm.offset('left', 2.5),
              cm.offset('top', '1/2'),
              cm.translateY('-1/2'),
              cm.textColor('on-surface-variant'),
            )}
          >
            search
          </span>
        </div>
      </div>
      <div className={cm.cn(cm.overflow('auto', 'x'))}>
        <table className={cm.cn(cm.w('full'), cm.textAlign('left'), cm.tableBorders('collapse'))}>
          <thead>
            <tr
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant', 70),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor('outline-variant', undefined, 10),
              )}
            >
              <th className={cm.cn(cm.sp('px', 8), cm.sp('py', 4))}>
                {t('form.name', {}, { defaultValue: 'Name' })}
              </th>
              <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 4))}>
                {t(
                  'agentPerformanceTable.columnTicketsResolved',
                  {},
                  { defaultValue: 'Tickets Resolved' },
                )}
              </th>
              <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 4))}>
                {t('agentPerformanceTable.columnAvgTime', {}, { defaultValue: 'Avg Time' })}
              </th>
              <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 4))}>
                {t(
                  'agentPerformanceTable.columnSatisfactionRating',
                  {},
                  { defaultValue: 'Satisfaction Rating' },
                )}
              </th>
            </tr>
          </thead>
          <tbody className={cm.textSize('sm')}>
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className={cm.cn(
                    cm.sp('px', 8),
                    cm.sp('py', 10),
                    cm.textCenter,
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    'agentPerformanceTable.empty',
                    {},
                    { defaultValue: 'No agents match your search.' },
                  )}
                </td>
              </tr>
            ) : (
              filtered.map((agent, idx) => {
                const ini = agent.name
                  .split(' ')
                  .map((p: string) => p[0])
                  .join('')
                  .toUpperCase()
                  .slice(0, 2)
                const cc = [
                  cm.cn(cm.bgColor('primary-container', 20), cm.textColor('primary')),
                  cm.cn(cm.bgColor('secondary-container', 20), cm.textColor('secondary')),
                  cm.cn(cm.bgColor('tertiary-container', 20), cm.textColor('tertiary')),
                  cm.cn(cm.bgColor('error-container', 20), cm.textColor('error')),
                ][idx % 4]
                const stars = Math.round(agent.rating * 2) / 2
                return (
                  <tr
                    key={agent.id}
                    className={cm.cn(
                      cm.when({ on: 'hover' }).bgColor('surface-container-low', 30),
                      cm.transition('colors'),
                    )}
                  >
                    <td
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 3 }),
                        cm.sp('px', 8),
                        cm.sp('py', 5),
                      )}
                    >
                      <div
                        className={cm.cn(
                          cm.w(8),
                          cm.h(8),
                          cm.roundedFull,
                          cm.flex({ align: 'center', justify: 'center' }),
                          cm.fontWeight('bold'),
                          cm.textSize('xs'),
                          cc,
                        )}
                      >
                        {ini}
                      </div>
                      <span className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
                        {agent.name}
                      </span>
                    </td>
                    <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 5), cm.fontWeight('medium'))}>
                      {agent.tickets_resolved}
                    </td>
                    <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 5), cm.fontWeight('medium'))}>
                      {agent.avg_time}
                    </td>
                    <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 5))}>
                      <div className={cm.cn(cm.flex(), cm.textColor('warning'), cm.gap(0.5))}>
                        {Array.from({ length: 5 }).map((_, si: number) => (
                          <span
                            key={si}
                            className={cm.cn(cm.textSize('xs'), 'material-symbols-outlined')}
                            style={{
                              fontVariationSettings:
                                si < Math.floor(stars) ||
                                (si === Math.floor(stars) && stars % 1 >= 0.5)
                                  ? "'FILL' 1"
                                  : 'normal',
                            }}
                          >
                            {si < Math.floor(stars)
                              ? 'star'
                              : si === Math.floor(stars) && stars % 1 >= 0.5
                                ? 'star_half'
                                : 'star_outline'}
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default AgentPerformanceTable
export { AgentPerformanceTable }
