import { useCallback, useState } from 'react'
import { Link } from 'react-router'

import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AiImageGeneratorLayout } from '../components/AiImageGeneratorLayout.js'
import { AiImageGeneratorTopBar } from '../components/AiImageGeneratorTopBar.js'
import { EmptyState } from '../components/EmptyState.js'
import { adaptPrompt } from '../lib/api-adapters.js'
import { useFetchList } from '../lib/use-fetch-list.js'

export function Prompts() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [query, setQuery] = useState('')
  const [pendingId, setPendingId] = useState<string | null>(null)

  const promptsState = useFetchList(
    '/api/prompts',
    useCallback((row: Record<string, unknown>) => adaptPrompt(row), []),
  )

  const prompts = promptsState.data ?? []
  const filtered = query
    ? prompts.filter((p) => p.prompt.toLowerCase().includes(query.toLowerCase()))
    : prompts
  // Community picks rail: the newest saved prompts double as what the
  // community is playing with right now — data-driven, never fixture copy.
  const picks = prompts.slice(0, 3)

  const runPrompt = useCallback(
    async (id: string) => {
      setPendingId(id)
      try {
        await http.post(`/api/prompts/${id}/use`, {})
        await promptsState.refetch()
      } catch (error) {
        logError('prompts.runPrompt', error)
      } finally {
        setPendingId(null)
      }
    },
    [http, promptsState],
  )

  return (
    <AiImageGeneratorLayout>
      <AiImageGeneratorTopBar
        title={t('prompts.title', {}, { defaultValue: 'Prompt lab' })}
        subtitle={t(
          'prompts.subtitle',
          {},
          { defaultValue: 'Saved prompts, scaffolds and reusable seeds' },
        )}
      />

      <div className={cm.cn(cm.sp('p', 8), cm.flex({ direction: 'col', gap: 'lg' }))}>
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gap(6),
            cm.when({ from: 'lg' }).gridTemplate([{ min: 0, max: { fr: 1 } }, { px: 320 }]),
            cm.when({ from: 'lg' }).alignItems('start'),
          )}
        >
          <div className={cm.flex({ direction: 'col', gap: 'lg' })}>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.sp('px', 4),
                cm.h(12),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 15),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}>
                search
              </span>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t(
                  'prompts.search',
                  {},
                  { defaultValue: 'Search prompts, tags or seeds…' },
                )}
                className={cm.cn(
                  cm.w('full'),
                  cm.fontWeight('medium'),
                  cm.bgColor('transparent'),
                  cm.borderStyle('none'),
                  cm.outline('none'),
                  cm.textColor('on-surface'),
                  cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
                )}
              />
            </div>

            {promptsState.loading ? (
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t('prompts.loading', {}, { defaultValue: 'Loading prompts…' })}
              </p>
            ) : filtered.length === 0 ? (
              <EmptyState
                icon="search_off"
                title={t('prompts.empty.title', {}, { defaultValue: 'No saved prompts match' })}
                description={t(
                  'prompts.empty.body',
                  {},
                  { defaultValue: 'Try a different keyword or save a new prompt from the studio.' },
                )}
                action={
                  <Link
                    to="/generate"
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.sp('px', 4),
                      cm.sp('py', 2),
                      cm.fontWeight('bold'),
                      cm.cornerRadius('xl'),
                      cm.gradientDirection('r'),
                      cm.gradientFrom('primary'),
                      cm.gradientTo('secondary'),
                      cm.textColor('white'),
                      cm.shadow('lg'),
                      cm.shadowColor('primary', 30),
                    )}
                  >
                    <span className="material-symbols-outlined">auto_awesome</span>
                    {t('prompts.empty.cta', {}, { defaultValue: 'Open studio' })}
                  </Link>
                }
              />
            ) : (
              <ul className={cm.flex({ direction: 'col', gap: 'sm' })}>
                {filtered.map((prompt) => (
                  <li
                    key={prompt.id}
                    className={cm.cn(
                      cm.flex({ direction: 'col', gap: 'sm' }),
                      cm.sp('p', 5),
                      cm.cornerRadius('2xl'),
                      cm.bgColor('surface-container-lowest'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 15),
                      cm.shadow('sm'),
                    )}
                  >
                    <p
                      className={cm.cn(
                        cm.textSize('base'),
                        cm.fontFamily('mono'),
                        cm.textColor('on-surface'),
                        cm.lineHeight('relaxed'),
                      )}
                    >
                      {prompt.prompt}
                    </p>
                    {prompt.negative && (
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontFamily('mono'),
                          cm.textColor('error'),
                        )}
                      >
                        {t('prompts.negativeLabel', {}, { defaultValue: 'NEG' })}: {prompt.negative}
                      </p>
                    )}
                    <div className={cm.flex({ align: 'center', justify: 'between', gap: 'sm' })}>
                      <div className={cm.cn(cm.flex({ gap: 'xs' }), cm.flexWrap('wrap'))}>
                        {prompt.tags.map((tag) => (
                          <span
                            key={tag}
                            className={cm.cn(
                              cm.fontWeight('semibold'),
                              cm.textSize('xs'),
                              cm.sp('px', 2),
                              cm.cornerRadius('full'),
                              cm.bgColor('primary-container', 30),
                              cm.textColor('primary'),
                              cm.textTransform('uppercase'),
                              cm.letterSpacing('widest'),
                            )}
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                      <div className={cm.flex({ align: 'center', gap: 'xs' })}>
                        <span
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.fontFamily('mono'),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {t(
                            'prompts.lastUsed',
                            { when: prompt.lastUsed },
                            { defaultValue: 'Used {{when}}' },
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() => runPrompt(prompt.id)}
                          disabled={pendingId === prompt.id}
                          className={cm.cn(
                            cm.flex({ align: 'center', gap: 'xs' }),
                            cm.fontWeight('bold'),
                            cm.textSize('xs'),
                            cm.sp('px', 3),
                            cm.sp('py', 1),
                            cm.cornerRadius('full'),
                            cm.bgColor('primary'),
                            cm.textColor('on-primary'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                            cm.when({ on: 'disabled' }).opacity(50),
                          )}
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: 14 }}>
                            replay
                          </span>
                          {pendingId === prompt.id
                            ? t('prompts.running', {}, { defaultValue: 'Running…' })
                            : t('prompts.runAgain', {}, { defaultValue: 'Run' })}
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <aside
            data-mol-id="prompts-community-picks"
            className={cm.cn(
              cm.sp('p', 6),
              cm.display('hidden'),
              cm.when({ from: 'lg' }).display('flex'),
              cm.flexDirection('col'),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-low'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 15),
              cm.shadow('sm'),
              cm.when({ from: 'lg' }).position('sticky'),
              cm.when({ from: 'lg' }).offset('top', 24),
            )}
          >
            <h3
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.fontWeight('bold'),
                cm.textSize('lg'),
                cm.textColor('on-surface'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}>explore</span>
              {t('prompts.communityPicks.title', {}, { defaultValue: 'Community Picks' })}
            </h3>
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'sm' }),
                cm.sp('mt', 4),
                cm.sp('mb', 4),
              )}
            >
              {picks.map((prompt) => (
                <Link
                  key={prompt.id}
                  to="/generate"
                  data-mol-id="community-pick"
                  className={cm.cn(
                    cm.flex({ direction: 'col', gap: 'xs' }),
                    cm.sp('p', 3),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-lowest'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 15),
                    cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
                    cm.transition('colors'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('xs'),
                      cm.textColor('on-surface'),
                      cm.textTruncate,
                    )}
                  >
                    {prompt.tags[0]
                      ? t(
                          'prompts.communityPicks.tagged',
                          { tag: prompt.tags[0] },
                          { defaultValue: 'Trending {{tag}}' },
                        )
                      : t(
                          'prompts.communityPicks.recent',
                          {},
                          { defaultValue: 'Fresh from the studio' },
                        )}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontFamily('mono'),
                      cm.textColor('on-surface-variant'),
                      cm.lineClamp(2),
                    )}
                  >
                    {prompt.prompt}
                  </span>
                </Link>
              ))}
            </div>
            <Link
              to="/gallery"
              data-mol-id="community-picks-browse"
              className={cm.cn(
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textAlign('center'),
                cm.cornerRadius('lg'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).bgColor('surface-container-highest'),
                cm.transition('colors'),
              )}
            >
              {t('prompts.communityPicks.browse', {}, { defaultValue: 'Browse Explore' })}
            </Link>
          </aside>
        </div>
      </div>
    </AiImageGeneratorLayout>
  )
}

export default Prompts
