// Phase 1 baseline — verbatim JSX of design-ai-chatbot-builder-bots-list.html
// Do not hand-edit; Phase 2 will extract sections one at a time.
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton, LoadErrorBanner } from '@molecule/app-ui-react'

import { AppShell } from '../components/AppShell.js'
import UserMenu from '../components/UserMenu.js'

interface Bot {
  id: string
  name: string
  status?: string
  description?: string
  conversations?: number | string
  satisfaction?: number | string
  icon?: string
  updatedAt?: string
}

const iconContainerStyles = [
  () =>
    getClassMap().cn(
      getClassMap().w(14),
      getClassMap().h(14),
      getClassMap().cornerRadius('full'),
      getClassMap().bgColor('primary', 10),
      getClassMap().display('flex'),
      getClassMap().alignItems('center'),
      getClassMap().justifyContent('center'),
      getClassMap().textColor('primary'),
      getClassMap().borderWidth(2),
      getClassMap().borderColor('primary', undefined, 5),
    ),
  () =>
    getClassMap().cn(
      getClassMap().w(14),
      getClassMap().h(14),
      getClassMap().cornerRadius('full'),
      getClassMap().bgColor('secondary-container', 30),
      getClassMap().display('flex'),
      getClassMap().alignItems('center'),
      getClassMap().justifyContent('center'),
      getClassMap().textColor('secondary'),
      getClassMap().borderWidth(2),
      getClassMap().borderColor('secondary', undefined, 5),
    ),
  () =>
    getClassMap().cn(
      getClassMap().w(14),
      getClassMap().h(14),
      getClassMap().cornerRadius('full'),
      getClassMap().bgColor('surface-dim'),
      getClassMap().display('flex'),
      getClassMap().alignItems('center'),
      getClassMap().justifyContent('center'),
      getClassMap().textColor('on-surface-variant'),
      getClassMap().borderWidth(2),
      getClassMap().borderColor('outline-variant', undefined, 10),
    ),
  () =>
    getClassMap().cn(
      getClassMap().w(14),
      getClassMap().h(14),
      getClassMap().cornerRadius('full'),
      getClassMap().bgColor('tertiary-fixed-dim', 20),
      getClassMap().display('flex'),
      getClassMap().alignItems('center'),
      getClassMap().justifyContent('center'),
      getClassMap().textColor('tertiary'),
      getClassMap().borderWidth(2),
      getClassMap().borderColor('tertiary', undefined, 5),
    ),
]

function BotsList() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [bots, setBots] = useState<Bot[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  useEffect(() => {
    let active = true
    setLoadError(null)
    http
      .get<Bot[] | { data: Bot[] }>('/api/bots')
      .then((res) => {
        if (!active) return
        const body = (res as { data?: unknown } | null)?.data ?? res
        setBots(Array.isArray(body) ? (body as Bot[]) : [])
      })
      .catch(() => {
        if (!active) return
        setLoadError(
          t(
            'botsList.loadFailed',
            {},
            { defaultValue: 'Unable to load bots right now. Please refresh and try again.' },
          ),
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [http, t])

  const [openMenuId, setOpenMenuId] = useState<string | null>(null)

  useEffect(() => {
    if (!openMenuId) return
    const close = () => setOpenMenuId(null)
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [openMenuId])

  const filtered = search
    ? bots.filter((b) =>
        [b.name, b.description]
          .filter(Boolean)
          .some((s) => String(s).toLowerCase().includes(search.toLowerCase())),
      )
    : bots

  const shellLeading = (
    <>
      <h1
        className={cm.cn(
          cm.textSize('2xl'),
          cm.fontWeight('bold'),
          cm.letterSpacing('tight'),
          cm.textColor('on-surface'),
          cm.display('hidden'),
          cm.when({ from: 'sm' }).display('block'),
        )}
      >
        {t('nav.myBots', {}, { defaultValue: 'My Bots' })}
      </h1>
      <div
        className={cm.cn(
          cm.maxW('md'),
          cm.position('relative'),
          cm.display('hidden'),
          cm.when({ from: 'md' }).display('block'),
          cm.w('full'),
        )}
      >
        <span
          className={cm.cn(
            cm.textSize('xl'),
            cm.iconGlyphFont,
            cm.position('absolute'),
            cm.offset('left', 3),
            cm.offset('top', '1/2'),
            cm.translateY('-1/2'),
            cm.textColor('outline-variant'),
          )}
          aria-hidden="true"
        >
          search
        </span>
        <input
          aria-label={t('botsList.searchPlaceholder', {}, { defaultValue: 'Search your bots...' })}
          className={cm.cn(
            cm.textSize('sm'),
            cm.sp('py', 2),
            cm.sp('pr', 4),
            cm.sp('pl', 10),
            cm.w('full'),
            cm.bgColor('surface-container-highest'),
            cm.borderStyle('none'),
            cm.cornerRadius('lg'),
            cm.when({ on: 'focus' }).ring(2),
            cm.when({ on: 'focus' }).ringColor('primary', 40),
            cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
            cm.transition('all'),
          )}
          placeholder={t('botsList.searchPlaceholder', {}, { defaultValue: 'Search your bots...' })}
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
    </>
  )

  const shellActions = (
    <>
      <Link
        className={cm.cn(
          'btn-gradient',
          cm.textColor('on-primary'),
          cm.sp('px', 5),
          cm.sp('py', 2),
          cm.cornerRadius('lg'),
          cm.fontWeight('bold'),
          cm.textSize('sm'),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.gap(2),
          cm.when({ on: 'active' }).scale(95),
          cm.transition('transform'),
        )}
        to="/bots/new"
      >
        <span className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}>add</span>
        {t('botsList.createBot', {}, { defaultValue: 'Create Bot' })}
      </Link>
      <UserMenu />
    </>
  )

  return (
    <AppShell leading={shellLeading} actions={shellActions}>
      {/* Main Canvas */}
      {/* Content Area */}
      <div className={cm.cn(cm.sp('p', 4), cm.stack(8), cm.when({ from: 'md' }).sp('p', 8))}>
        {/* Mobile-only search (hidden in the header below md) */}
        <div className={cm.cn(cm.position('relative'), cm.hiddenFrom('md'))}>
          <span
            className={cm.cn(
              cm.textSize('xl'),
              cm.iconGlyphFont,
              cm.position('absolute'),
              cm.offset('left', 3),
              cm.offset('top', '1/2'),
              cm.translateY('-1/2'),
              cm.textColor('outline-variant'),
            )}
            aria-hidden="true"
          >
            search
          </span>
          <input
            aria-label={t(
              'botsList.searchPlaceholder',
              {},
              { defaultValue: 'Search your bots...' },
            )}
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('py', 2),
              cm.sp('pr', 4),
              cm.sp('pl', 10),
              cm.w('full'),
              cm.bgColor('surface-container-highest'),
              cm.borderStyle('none'),
              cm.cornerRadius('lg'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 40),
              cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
              cm.transition('all'),
            )}
            placeholder={t(
              'botsList.searchPlaceholder',
              {},
              { defaultValue: 'Search your bots...' },
            )}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {loadError && (
          <LoadErrorBanner
            message={loadError}
            retryLabel={t('common.retry', {}, { defaultValue: 'Retry' })}
            onRetry={() => window.location.reload()}
          />
        )}
        {actionError && (
          <div
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.flex({ align: 'center', justify: 'between' }),
              cm.cornerRadius('lg'),
              cm.bgColor('surface-container'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span className={cm.cn(cm.textSize('sm'))}>{actionError}</span>
            <button
              className={cm.cn(
                cm.textSize('sm'),
                cm.textDecoration('underline'),
                cm.underlineOffset(2),
              )}
              onClick={() => setActionError(null)}
            >
              {t('common.dismiss', {}, { defaultValue: 'Dismiss' })}
            </button>
          </div>
        )}
        {loading && (
          <section
            className={cm.cn(
              cm.grid({ cols: 1, gap: 'lg' }),
              cm.when({ from: 'xl' }).gridColumns(2),
            )}
          >
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                aria-hidden="true"
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 15),
                  cm.animation('pulse'),
                )}
                style={{ minHeight: 220 }}
              />
            ))}
          </section>
        )}
        {!loading && filtered.length > 0 && (
          <section
            className={cm.cn(
              cm.grid({ cols: 1, gap: 'lg' }),
              cm.when({ from: 'xl' }).gridColumns(2),
            )}
          >
            {filtered.map((bot, index) => (
              <div
                key={bot.id}
                role="link"
                tabIndex={0}
                data-bot-card-id={bot.id}
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest('a, button, [role="menu"]')) return
                  navigate(`/bots/${bot.id}/editor`)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') navigate(`/bots/${bot.id}/editor`)
                }}
              >
                <div
                  className={cm.cn(
                    cm.sp('p', 6),
                    cm.bgColor('surface-container-lowest'),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 15),
                    cm.when({ on: 'hover' }).shadow('xl'),
                    cm.when({ on: 'hover' }).shadowColor('on-surface', 5),
                    cm.transition('all'),
                    'group',
                    cm.position('relative'),
                    cm.overflow('hidden'),
                    cm.cursor('pointer'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'start', justify: 'between' }),
                      cm.sp('mb', 4),
                    )}
                  >
                    <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(4))}>
                      <div className={iconContainerStyles[index % iconContainerStyles.length]()}>
                        <span
                          aria-hidden="true"
                          className={cm.cn(cm.textSize('3xl'), 'material-symbols-outlined')}
                        >
                          {bot.icon ??
                            ['support_agent', 'trending_up', 'quiz', 'explore'][index % 4]}
                        </span>
                      </div>
                      <div>
                        <h3
                          className={cm.cn(
                            cm.textSize('lg'),
                            cm.fontWeight('bold'),
                            cm.textColor('on-surface'),
                          )}
                        >
                          {bot.name}
                        </h3>
                        <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(1.5))}>
                          <span
                            className={cm.cn(
                              cm.w(2),
                              cm.h(2),
                              cm.cornerRadius('full'),
                              bot.status?.toLowerCase() === 'online'
                                ? cm.bgColor('tertiary')
                                : cm.bgColor('outline-variant'),
                            )}
                          ></span>
                          <span
                            className={cm.cn(
                              cm.textSize({ px: 10 }),
                              cm.fontWeight('bold'),
                              cm.textTransform('uppercase'),
                              cm.letterSpacing('wider'),
                              bot.status?.toLowerCase() === 'online'
                                ? cm.textColor('tertiary')
                                : cm.textColor('outline-variant'),
                            )}
                          >
                            {bot.status ?? t('settings.offline', {}, { defaultValue: 'Offline' })}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className={cm.cn(cm.position('relative'))}>
                      <button
                        aria-label={t(
                          'botsList.botActions',
                          { name: bot.name },
                          { defaultValue: 'Actions for {{name}}' },
                        )}
                        className={cm.cn(
                          cm.sp('p', 1),
                          cm.iconGlyphFont,
                          cm.textColor('outline'),
                          cm.when({ on: 'hover' }).textColor('on-surface'),
                          cm.transition('colors'),
                        )}
                        onClick={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                          setOpenMenuId(openMenuId === bot.id ? null : bot.id)
                        }}
                      >
                        more_horiz
                      </button>
                      {openMenuId === bot.id && (
                        <div
                          role="presentation"
                          className={cm.cn(
                            cm.sp('mt', 1),
                            cm.position('absolute'),
                            cm.offset('right', 0),
                            cm.offset('top', 'full'),
                            cm.bgColor('surface-container-lowest'),
                            cm.borderWidth(),
                            cm.borderColor('outline-variant', undefined, 20),
                            cm.cornerRadius('lg'),
                            cm.shadow('lg'),
                            cm.zIndex(10),
                            cm.minW({ px: 140 }),
                          )}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Link
                            to={`/bots/${bot.id}/editor`}
                            className={cm.cn(
                              cm.textSize('sm'),
                              cm.sp('px', 4),
                              cm.sp('py', 2),
                              cm.display('block'),
                              cm.w('full'),
                              cm.textAlign('left'),
                              cm.when({ on: 'hover' }).bgColor('surface-container'),
                            )}
                            onClick={() => setOpenMenuId(null)}
                          >
                            {t('botsList.openEditor', {}, { defaultValue: 'Open Editor' })}
                          </Link>
                          <Link
                            to={`/bots/${bot.id}/analytics`}
                            className={cm.cn(
                              cm.textSize('sm'),
                              cm.sp('px', 4),
                              cm.sp('py', 2),
                              cm.display('block'),
                              cm.w('full'),
                              cm.textAlign('left'),
                              cm.when({ on: 'hover' }).bgColor('surface-container'),
                            )}
                            onClick={() => setOpenMenuId(null)}
                          >
                            {t('nav.analytics', {}, { defaultValue: 'Analytics' })}
                          </Link>
                          <Link
                            to={`/bots/${bot.id}/settings`}
                            className={cm.cn(
                              cm.textSize('sm'),
                              cm.sp('px', 4),
                              cm.sp('py', 2),
                              cm.display('block'),
                              cm.w('full'),
                              cm.textAlign('left'),
                              cm.when({ on: 'hover' }).bgColor('surface-container'),
                            )}
                            onClick={() => setOpenMenuId(null)}
                          >
                            {t('nav.settings', {}, { defaultValue: 'Settings' })}
                          </Link>
                          <Link
                            to={`/bots/${bot.id}/deploy`}
                            className={cm.cn(
                              cm.textSize('sm'),
                              cm.sp('px', 4),
                              cm.sp('py', 2),
                              cm.display('block'),
                              cm.w('full'),
                              cm.textAlign('left'),
                              cm.when({ on: 'hover' }).bgColor('surface-container'),
                            )}
                            onClick={() => setOpenMenuId(null)}
                          >
                            {t('botsList.deploy', {}, { defaultValue: 'Deploy' })}
                          </Link>
                          <ConfirmButton
                            label={t('common.delete', {}, { defaultValue: 'Delete' })}
                            confirmLabel={t(
                              'botsList.confirmDelete',
                              { name: bot.name },
                              { defaultValue: 'Delete "{{name}}"? This cannot be undone.' },
                            )}
                            onConfirm={() =>
                              http
                                .delete(`/api/bots/${bot.id}`)
                                .then(() => {
                                  setActionError(null)
                                  setBots((xs) => xs.filter((x) => x.id !== bot.id))
                                  setOpenMenuId(null)
                                  void track({
                                    name: 'bot.deleted',
                                    properties: { bot_id: bot.id },
                                  })
                                })
                                .catch(() => {
                                  setActionError(
                                    t(
                                      'botsList.deleteFailed',
                                      {},
                                      {
                                        defaultValue:
                                          'Delete failed. This bot may still be connected to backend resources.',
                                      },
                                    ),
                                  )
                                })
                            }
                            testId="bot-delete"
                            className={cm.cn(
                              cm.textSize('sm'),
                              cm.sp('px', 4),
                              cm.sp('py', 2),
                              cm.w('full'),
                              cm.justifyContent('start'),
                              cm.textAlign('left'),
                              cm.when({ on: 'hover' }).bgColor('surface-container'),
                              cm.borderWidth(undefined, 'top'),
                              cm.borderColor('outline-variant', undefined, 20),
                            )}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.sp('mb', 6),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {bot.description}
                  </p>
                  <div className={cm.cn(cm.grid({ cols: 2, gap: 'md' }), cm.sp('mb', 6))}>
                    <div
                      className={cm.cn(
                        cm.sp('p', 3),
                        cm.bgColor('surface-container-low'),
                        cm.cornerRadius('lg'),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.fontWeight('bold'),
                          cm.sp('mb', 1),
                          cm.display('block'),
                          cm.textSize({ px: 10 }),
                          cm.textColor('outline-variant'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('tight'),
                        )}
                      >
                        {t('botsList.conversations', {}, { defaultValue: 'Conversations' })}
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize('lg'),
                          cm.fontWeight('bold'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {bot.conversations ?? '—'}
                      </span>
                    </div>
                    <div
                      className={cm.cn(
                        cm.sp('p', 3),
                        cm.bgColor('surface-container-low'),
                        cm.cornerRadius('lg'),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.fontWeight('bold'),
                          cm.sp('mb', 1),
                          cm.display('block'),
                          cm.textSize({ px: 10 }),
                          cm.textColor('outline-variant'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('tight'),
                        )}
                      >
                        {t('botsList.satisfaction', {}, { defaultValue: 'Satisfaction' })}
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize('lg'),
                          cm.fontWeight('bold'),
                          cm.flex({ align: 'center' }),
                          cm.textColor('on-surface'),
                          cm.gap(1),
                        )}
                      >
                        {bot.satisfaction ?? '—'}
                        {bot.satisfaction != null && (
                          <span
                            aria-hidden="true"
                            className={cm.cn(
                              cm.textSize('sm'),
                              cm.iconGlyphFont,
                              cm.textColor('warning'),
                            )}
                            style={{ fontVariationSettings: "'FILL' 1" }}
                          >
                            star
                          </span>
                        )}
                      </span>
                    </div>
                  </div>
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('between'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor('outline-variant'),
                        cm.italic,
                      )}
                    >
                      {bot.updatedAt
                        ? t(
                            'botsList.updatedAt',
                            { date: bot.updatedAt },
                            { defaultValue: 'Updated {{date}}' },
                          )
                        : ''}
                    </span>
                    <Link
                      to={`/bots/${bot.id}/editor`}
                      className={cm.cn(
                        cm.bgColor('primary-fixed-dim', 20),
                        cm.textColor('on-primary-fixed-variant'),
                        cm.sp('px', 4),
                        cm.sp('py', 1.5),
                        cm.cornerRadius('lg'),
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.when({ on: 'hover' }).bgColor('primary-fixed-dim', 40),
                        cm.transition('colors'),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.gap(2),
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}
                        aria-hidden="true"
                      >
                        edit
                      </span>
                      {t('common.edit', {}, { defaultValue: 'Edit' })}
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </section>
        )}
        {!loading && search && filtered.length === 0 && (
          <p
            className={cm.cn(
              cm.textAlign('center'),
              cm.textColor('on-surface-variant'),
              cm.sp('py', 16),
            )}
          >
            {t(
              'botsList.noResults',
              { query: search },
              { defaultValue: 'No bots match "{{query}}".' },
            )}
          </p>
        )}
        {!loading && !search && bots.length === 0 && (
          <section
            className={cm.cn(
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('3xl'),
              cm.sp('p', 16),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.alignItems('center'),
              cm.textAlign('center'),
              cm.maxW('4xl'),
              cm.sp('mx', 'auto'),
              cm.borderWidth(2),
              cm.borderStyle('dashed'),
              cm.borderColor('outline-variant', undefined, 20),
            )}
          >
            <div
              className={cm.cn(
                cm.w(48),
                cm.h(48),
                cm.sp('mb', 8),
                cm.bgColor('surface-container-highest'),
                cm.cornerRadius('full'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.overflow('hidden'),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'), cm.opacity(80))}
                style={{ fontSize: '8rem', fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                smart_toy
              </span>
            </div>
            <h2
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
                cm.sp('mb', 4),
                cm.letterSpacing('tight'),
              )}
            >
              {t('botsList.emptyTitle', {}, { defaultValue: 'No bots yet' })}
            </h2>
            <p
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.maxW('md'),
                cm.sp('mb', 10),
                cm.textSize('lg'),
              )}
            >
              {t(
                'botsList.emptyBody',
                {},
                {
                  defaultValue:
                    'Every AI assistant begins with a single prompt. Start building your first intelligent agent to automate your workflow.',
                },
              )}
            </p>
            <Link
              className={cm.cn(
                'btn-gradient',
                cm.textColor('on-primary'),
                cm.sp('px', 8),
                cm.sp('py', 4),
                cm.cornerRadius('xl'),
                cm.fontWeight('bold'),
                cm.textSize('lg'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(3),
                cm.shadow('lg'),
                cm.shadowColor('primary', 20),
                cm.when({ on: 'hover' }).translateY(-1),
                cm.transition('all'),
                cm.when({ on: 'active' }).scale(95),
              )}
              to="/bots/new"
            >
              <span className={cm.cn('material-symbols-outlined')}>rocket_launch</span>
              {t('botsList.emptyCta', {}, { defaultValue: 'Create your first bot' })}
            </Link>
          </section>
        )}
      </div>
    </AppShell>
  )
}

export default BotsList
export { BotsList, BotsList as BotsListPage }
