import { useCallback, useEffect, useState } from 'react'

import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { KpiTile } from '../components/KpiTile.js'

interface BoardRow {
  id: string
  owner_id: string
  name: string
  is_archived: boolean
  updated_at: string
}

interface CardRow {
  id: string
  board_id: string
  is_archived: boolean
}

interface AuthUser {
  id?: string
  name?: string
  email?: string
}

function unwrap<T>(res: unknown): T {
  if (res && typeof res === 'object' && 'data' in (res as object)) {
    return (res as { data: T }).data
  }
  return res as T
}

export function Team() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { user } = useAuth<AuthUser>()

  const [boards, setBoards] = useState<BoardRow[]>([])
  const [cards, setCards] = useState<CardRow[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const [boardsRes, cardsRes] = await Promise.allSettled([
        http.get('/api/boards'),
        http.get('/api/cards?archived=all'),
      ])
      if (boardsRes.status === 'fulfilled') {
        const list = unwrap<BoardRow[]>(boardsRes.value) ?? []
        setBoards(Array.isArray(list) ? list : [])
      }
      if (cardsRes.status === 'fulfilled') {
        const list = unwrap<CardRow[]>(cardsRes.value) ?? []
        setCards(Array.isArray(list) ? list : [])
      }
      // Both halves failing = the page cannot do its job — say so instead of
      // rendering zeros that read as real data.
      setLoadError(boardsRes.status === 'rejected' && cardsRes.status === 'rejected')
    } finally {
      setLoading(false)
    }
  }, [http])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const totalCards = cards.length
  const openCards = cards.filter((c) => !c.is_archived).length
  const shippedCards = cards.filter((c) => c.is_archived).length
  const activeBoards = boards.filter((b) => !b.is_archived).length

  const initial = (user?.name ?? user?.email ?? '?').slice(0, 1).toUpperCase()
  const displayName = user?.name?.trim() || user?.email || t('nav.you', {}, { defaultValue: 'You' })

  return (
    <div className={cm.cn(cm.sp('p', 8), cm.flex({ direction: 'col' }), cm.stack(8))}>
      <header>
        <p
          className={cm.cn(
            cm.textSize({ px: 11 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.32 }),
            cm.textColor('primary-dark'),
          )}
        >
          {t('team.eyebrow', { appName: APP_NAME }, { defaultValue: '{{appName}} \u00b7 People' })}
        </p>
        <h1
          className={cm.cn(
            cm.sp('mt', 2),
            cm.textSize('3xl'),
            cm.when({ from: 'md' }).textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('team.heading', {}, { defaultValue: 'Your team' })}
        </h1>
        <p
          className={cm.cn(cm.sp('mt', 1), cm.textSize('base'), cm.textColor('on-surface-variant'))}
        >
          {t(
            'team.subline',
            { appName: APP_NAME },
            {
              defaultValue:
                '{{appName}} is a personal workspace today \u2014 every board belongs to you.',
            },
          )}
        </p>
      </header>

      {loadError ? (
        <div
          role="alert"
          className={cm.cn(
            cm.sp('p', 4),
            cm.display('flex'),
            cm.flexWrap('wrap'),
            cm.alignItems('center'),
            cm.gap(3),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('error', undefined, 40),
            cm.bgColor('error', 5),
          )}
        >
          <p className={cm.cn(cm.textColor('error'), cm.fontWeight('semibold'), cm.flexFactor(1))}>
            {t('team.loadError', {}, { defaultValue: 'Could not load team stats.' })}
          </p>
          <button
            type="button"
            onClick={() => void refresh()}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('xl'),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.textColor('white'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-container'),
              cm.when({ on: 'hover' }).opacity(95),
              cm.transition('opacity'),
            )}
          >
            {t('common.retry', {}, { defaultValue: 'Retry' })}
          </button>
        </div>
      ) : null}

      <div
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'sm' }).gridColumns(2),
          cm.when({ from: 'lg' }).gridColumns(4),
          cm.gap(5),
        )}
      >
        <KpiTile
          icon="group"
          label={t('team.kpis.total', {}, { defaultValue: 'Total members' })}
          value={1}
          accent="primary"
        />
        <KpiTile
          icon="view_kanban"
          label={t('team.kpis.boards', {}, { defaultValue: 'Active boards' })}
          value={activeBoards}
          accent="primary"
        />
        <KpiTile
          icon="task_alt"
          label={t('team.kpis.shipped', {}, { defaultValue: 'Cards shipped' })}
          value={shippedCards}
          accent="success"
        />
        <KpiTile
          icon="pending_actions"
          label={t('team.kpis.open', {}, { defaultValue: 'Open cards' })}
          value={openCards}
          accent="warning"
        />
      </div>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.shadow('sm'),
        )}
      >
        <header
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('between'),
            cm.sp('mb', 4),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('team.directory.heading', {}, { defaultValue: 'Directory' })}
          </h2>
          <span
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('bold'),
              cm.textColor('on-surface-variant'),
              cm.letterSpacing('widest'),
              cm.textTransform('uppercase'),
            )}
          >
            {t(
              'team.directory.totalCards',
              { count: totalCards },
              { defaultValue: '{{count}} cards owned' },
            )}
          </span>
        </header>
        {loading && !user ? (
          <p className={cm.cn(cm.sp('py', 8), cm.textCenter, cm.textMuted)}>
            {t('team.loading', {}, { defaultValue: 'Loading directory\u2026' })}
          </p>
        ) : (
          <article
            className={cm.cn(
              cm.sp('p', 5),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-low', 40),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 20),
            )}
            data-testid="team-member-self"
          >
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('start'),
                cm.justifyContent('between'),
              )}
            >
              <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(3))}>
                <span
                  className={cm.cn(
                    cm.w(12),
                    cm.h(12),
                    cm.cornerRadius('full'),
                    cm.gradientDirection('br'),
                    cm.gradientFrom('primary'),
                    cm.gradientTo('primary-container'),
                    cm.textColor('white'),
                    cm.fontWeight('bold'),
                    cm.textSize('lg'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.ring(2),
                    cm.ringColor('surface-container-lowest'),
                  )}
                >
                  {initial}
                </span>
                <div>
                  <p
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                      cm.lineHeight('tight'),
                    )}
                    data-testid="team-self-name"
                  >
                    {displayName}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize({ px: 11 }),
                      cm.textColor('on-surface-variant'),
                      cm.fontWeight('semibold'),
                    )}
                  >
                    {user?.email ?? t('team.noEmail', {}, { defaultValue: 'Owner' })}
                  </p>
                </div>
              </div>
              <span
                className={cm.cn(
                  cm.sp('px', 2),
                  cm.sp('py', 0.5),
                  cm.cornerRadius('full'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.bgColor('primary', 10),
                  cm.textColor('primary'),
                )}
              >
                {t('team.roleOwner', {}, { defaultValue: 'Owner' })}
              </span>
            </div>
          </article>
        )}
      </section>
    </div>
  )
}

export default Team
