import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { PromptDialog } from '../components/PromptDialog.js'

interface CardRow {
  id: string
  board_id: string
  list_id: string | null
  title: string
  priority: 'low' | 'normal' | 'high' | 'urgent'
  is_archived: boolean
  created_at: string
  updated_at: string
}

interface BoardRow {
  id: string
  name: string
  background_color: string
}

const PRIORITY_TONE: Record<CardRow['priority'], string> = {
  get urgent() {
    return getClassMap().cn(getClassMap().bgColor('rose-500', 15), getClassMap().textColor('error'))
  },
  get high() {
    return getClassMap().cn(
      getClassMap().bgColor('amber-500', 15),
      getClassMap().textColor('warning'),
    )
  },
  get normal() {
    return getClassMap().cn(
      getClassMap().bgColor('blue-500', 15),
      getClassMap().textColor('blue-700'),
      getClassMap().when({ dark: true }).textColor('blue-300'),
    )
  },
  get low() {
    return getClassMap().cn(
      getClassMap().bgColor('slate-500', 15),
      getClassMap().textColor('foreground'),
    )
  },
}

function unwrap<T>(res: unknown): T {
  if (res && typeof res === 'object' && 'data' in (res as object)) {
    return (res as { data: T }).data
  }
  return res as T
}

export function Backlog() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [items, setItems] = useState<CardRow[]>([])
  const [boards, setBoards] = useState<BoardRow[]>([])
  const [loading, setLoading] = useState(true)
  const [createOpen, setCreateOpen] = useState(false)
  const [createBusy, setCreateBusy] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [boardChoice, setBoardChoice] = useState<string>('')
  const [loadError, setLoadError] = useState(false)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const [backlogRes, boardsRes] = await Promise.allSettled([
        http.get('/api/cards/backlog'),
        http.get('/api/boards'),
      ])
      if (backlogRes.status === 'fulfilled') {
        const list = unwrap<CardRow[]>(backlogRes.value) ?? []
        setItems(Array.isArray(list) ? list : [])
      }
      if (boardsRes.status === 'fulfilled') {
        const list = unwrap<BoardRow[]>(boardsRes.value) ?? []
        setBoards(Array.isArray(list) ? list : [])
        if (!boardChoice && list.length > 0) {
          setBoardChoice(list[0].id)
        }
      }
      // Both halves failing = the page cannot do its job — say so instead of
      // rendering an empty backlog.
      setLoadError(backlogRes.status === 'rejected' && boardsRes.status === 'rejected')
    } finally {
      setLoading(false)
    }
  }, [http, boardChoice])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const handleCreate = async (title: string) => {
    if (!boardChoice) {
      setCreateError(
        t(
          'backlog.create.needBoard',
          {},
          { defaultValue: 'Create a board first to add backlog items.' },
        ),
      )
      return
    }
    setCreateBusy(true)
    setCreateError(null)
    try {
      await http.post('/api/cards', {
        board_id: boardChoice,
        list_id: null,
        title,
      })
      setCreateOpen(false)
      await refresh()
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status
      setCreateError(
        status === 402
          ? t(
              'backlog.upgradeRequired',
              {},
              { defaultValue: 'You\u2019ve reached your plan\u2019s card limit.' },
            )
          : t('backlog.create.error', {}, { defaultValue: 'Could not add the item.' }),
      )
    } finally {
      setCreateBusy(false)
    }
  }

  const sortedItems = useMemo(
    () => [...items].sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at)),
    [items],
  )

  return (
    <div className={cm.cn(cm.sp('p', 8), cm.flex({ direction: 'col' }), cm.stack(8))}>
      <header className={cm.flex({ justify: 'between', align: 'start', wrap: 'wrap', gap: 'md' })}>
        <div>
          <p
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.32 }),
              cm.textColor('primary-dark'),
            )}
          >
            {t(
              'backlog.eyebrow',
              { appName: APP_NAME },
              { defaultValue: '{{appName}} \u00b7 Backlog' },
            )}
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
            {t('backlog.heading', {}, { defaultValue: 'Backlog' })}
          </h1>
          <p
            className={cm.cn(
              cm.sp('mt', 1),
              cm.textSize('base'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {boards.length === 0
              ? t(
                  'backlog.noBoards',
                  {},
                  { defaultValue: 'Create a board first to use the backlog.' },
                )
              : t(
                  'backlog.subline',
                  { count: items.length },
                  { defaultValue: '{{count}} cards waiting to be picked up.' },
                )}
          </p>
        </div>
        <div className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
          {boards.length > 0 ? (
            <select
              value={boardChoice}
              onChange={(e) => setBoardChoice(e.target.value)}
              className={cm.cn(
                cm.h(10),
                cm.sp('px', 3),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('on-surface'),
              )}
              data-testid="backlog-board-select"
            >
              {boards.map((board) => (
                <option key={board.id} value={board.id}>
                  {board.name}
                </option>
              ))}
            </select>
          ) : null}
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            disabled={boards.length === 0}
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 5),
              cm.sp('py', 2.5),
              cm.cornerRadius('xl'),
              cm.fontWeight('bold'),
              cm.textColor('white'),
              cm.shadow('md'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-container'),
              cm.when({ on: 'hover' }).opacity(95),
              cm.transition('opacity'),
              cm.when({ on: 'disabled' }).opacity(50),
            )}
            data-testid="backlog-new-item"
          >
            <span className="material-symbols-outlined">add</span>
            {t('backlog.newItem', {}, { defaultValue: 'New item' })}
          </button>
        </div>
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
            {t('backlog.loadError', {}, { defaultValue: 'Could not load the backlog.' })}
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

      {loading && items.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 8), cm.textCenter, cm.textMuted)}>
          {t('backlog.loading', {}, { defaultValue: 'Loading backlog\u2026' })}
        </p>
      ) : sortedItems.length === 0 ? (
        <section
          className={cm.cn(
            cm.sp('p', 12),
            cm.textAlign('center'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(2),
            cm.borderStyle('dashed'),
            cm.borderColor('outline-variant', undefined, 40),
            cm.bgColor('surface-container-lowest', 40),
          )}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize('5xl'), cm.textColor('primary', 70))}
          >
            inventory
          </span>
          <h2
            className={cm.cn(
              cm.sp('mt', 4),
              cm.textSize('2xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('backlog.empty.heading', {}, { defaultValue: 'Backlog is empty' })}
          </h2>
          <p
            className={cm.cn(
              cm.sp('mt', 2),
              cm.textColor('on-surface-variant'),
              cm.maxW('md'),
              cm.sp('mx', 'auto'),
            )}
          >
            {boards.length === 0
              ? t('backlog.empty.noBoards', {}, { defaultValue: 'Create a board first.' })
              : t(
                  'backlog.empty.subline',
                  {},
                  { defaultValue: 'Capture an idea here, then drag it onto a list when ready.' },
                )}
          </p>
          {boards.length > 0 ? (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className={cm.cn(
                cm.sp('mt', 6),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 5),
                cm.sp('py', 2.5),
                cm.cornerRadius('xl'),
                cm.fontWeight('bold'),
                cm.textColor('white'),
                cm.shadow('md'),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('primary-container'),
                cm.when({ on: 'hover' }).opacity(95),
                cm.transition('opacity'),
              )}
              data-testid="backlog-empty-create"
            >
              <span className="material-symbols-outlined">add</span>
              {t('backlog.empty.cta', {}, { defaultValue: 'Add a backlog item' })}
            </button>
          ) : (
            <Link
              to="/boards"
              className={cm.cn(
                cm.sp('mt', 6),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 5),
                cm.sp('py', 2.5),
                cm.cornerRadius('xl'),
                cm.fontWeight('bold'),
                cm.textColor('white'),
                cm.shadow('md'),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('primary-container'),
                cm.when({ on: 'hover' }).opacity(95),
                cm.transition('opacity'),
              )}
            >
              <span className="material-symbols-outlined">view_kanban</span>
              {t('backlog.goToBoards', {}, { defaultValue: 'Go to boards' })}
            </Link>
          )}
        </section>
      ) : (
        <section
          className={cm.cn(
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 20),
            cm.shadow('sm'),
            cm.overflow('hidden'),
          )}
        >
          <ul className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 20))}>
            {sortedItems.map((item, idx) => {
              const board = boards.find((b) => b.id === item.board_id)
              return (
                <li key={item.id} data-testid={`backlog-item-${item.id}`}>
                  <Link
                    to={`/cards/${item.id}`}
                    className={cm.cn(
                      cm.sp('px', 6),
                      cm.sp('py', 4),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(4),
                      cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                      cm.transition('colors'),
                      cm.cursor('pointer'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.textSize({ px: 11 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                        cm.w(6),
                        cm.textAlign('right'),
                      )}
                    >
                      #{idx + 1}
                    </span>
                    <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
                      <p
                        className={cm.cn(
                          cm.fontWeight('bold'),
                          cm.textColor('on-surface'),
                          cm.lineHeight('tight'),
                        )}
                      >
                        {item.title}
                      </p>
                      <div
                        className={cm.cn(
                          cm.sp('mt', 1.5),
                          cm.display('flex'),
                          cm.flexWrap('wrap'),
                          cm.alignItems('center'),
                          cm.gap(2),
                          cm.textSize({ px: 11 }),
                          cm.textColor('on-surface-variant'),
                          cm.fontWeight('semibold'),
                        )}
                      >
                        <span
                          className={cm.cn(
                            cm.sp('px', 2),
                            cm.sp('py', 0.5),
                            cm.cornerRadius('full'),
                            cm.textSize({ px: 10 }),
                            cm.fontWeight('black'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                            PRIORITY_TONE[item.priority],
                          )}
                        >
                          {t(`priority.${item.priority}`, {}, { defaultValue: item.priority })}
                        </span>
                        {board ? (
                          <span
                            className={cm.cn(
                              cm.sp('px', 2),
                              cm.sp('py', 0.5),
                              cm.cornerRadius('full'),
                              cm.bgColor('surface-container-high'),
                              cm.textSize({ px: 10 }),
                              cm.fontWeight('bold'),
                              cm.letterSpacing('widest'),
                              cm.textTransform('uppercase'),
                            )}
                          >
                            {board.name}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <PromptDialog
        open={createOpen}
        title={t('backlog.create.title', {}, { defaultValue: 'New backlog item' })}
        label={t('form.title', {}, { defaultValue: 'Title' })}
        placeholder={t(
          'backlog.create.placeholder',
          {},
          { defaultValue: 'e.g. Investigate the slow query on the dashboard' },
        )}
        submitLabel={t('backlog.create.submit', {}, { defaultValue: 'Add to backlog' })}
        multiline
        busy={createBusy}
        error={createError}
        onCancel={() => {
          if (!createBusy) {
            setCreateOpen(false)
            setCreateError(null)
          }
        }}
        onSubmit={handleCreate}
      />
    </div>
  )
}

export default Backlog
